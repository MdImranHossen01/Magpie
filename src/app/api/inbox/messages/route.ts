/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatConversation from '@/models/ChatConversation';
import ChatMessage from '@/models/ChatMessage';
import { safeDecrypt, sendChannelMessage, triggerPusherEvent } from '@/lib/messaging';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const conversationId = req.nextUrl.searchParams.get('conversationId');
    if (!conversationId) {
      return NextResponse.json({ message: 'conversationId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const messages = await ChatMessage.find({ conversationId })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    // Clear unread count when admin opens the thread
    const updatedConv: any = await ChatConversation.findByIdAndUpdate(
      conversationId,
      { $set: { unreadCount: 0 } },
      { new: true }
    );

    if (updatedConv && updatedConv.channel === 'fb_comment' && updatedConv.postId && !updatedConv.postImage) {
      const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
      const pageToken = safeDecrypt(settings?.messagingConfig?.metaPageAccessToken)?.trim();
      if (pageToken) {
        try {
          const postRes = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(updatedConv.postId)}?fields=message,full_picture,permalink_url,attachments.limit(1){media{image{src}},subattachments.limit(1){media{image{src}}}}&access_token=${encodeURIComponent(pageToken)}`,
            { signal: AbortSignal.timeout(4000) }
          );
          if (postRes.ok) {
            const postData = await postRes.json();
            const img =
              postData?.full_picture ||
              postData?.attachments?.data?.[0]?.media?.image?.src ||
              postData?.attachments?.data?.[0]?.subattachments?.data?.[0]?.media?.image?.src ||
              '';
            let dirty = false;
            if (img) {
              updatedConv.postImage = String(img).trim();
              dirty = true;
            }
            if (postData?.permalink_url && !updatedConv.postUrl) {
              updatedConv.postUrl = String(postData.permalink_url).trim();
              dirty = true;
            }
            if (postData?.message && (!updatedConv.postMessage || updatedConv.postMessage.length < 305)) {
              updatedConv.postMessage = String(postData.message).trim().slice(0, 1000);
              dirty = true;
            }
            if (dirty) await updatedConv.save();
          }
        } catch {
          // non-blocking
        }
      }
    }

    return NextResponse.json({
      messages,
      conversation: updatedConv ? updatedConv.toObject() : undefined,
    });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to load messages' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const MAX_DIRECT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel serverless body limit safe)
    const contentType = req.headers.get('content-type') || '';

    let conversationId = '';
    let trimmedText = '';
    let trimmedMedia: string | undefined;
    let replyMode: any;
    let directFile:
      | {
          buffer: Buffer;
          fileName: string;
          mimeType: string;
          mediaType: 'image' | 'file' | 'audio' | 'video';
        }
      | undefined;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      conversationId = String(formData.get('conversationId') || '').trim();
      trimmedText = String(formData.get('text') || '').trim();
      replyMode = formData.get('replyMode');
      const file = formData.get('file') as File | null;
      if (file && file.size > 0) {
        if (file.size > MAX_DIRECT_FILE_BYTES) {
          return NextResponse.json(
            { message: 'File size must be 4 MB or smaller.' },
            { status: 400 }
          );
        }
        const mimeType = file.type || 'application/octet-stream';
        const mediaType: 'image' | 'file' | 'audio' | 'video' = mimeType.startsWith('image/')
          ? 'image'
          : mimeType.startsWith('video/')
          ? 'video'
          : mimeType.startsWith('audio/')
          ? 'audio'
          : 'file';
        directFile = {
          buffer: Buffer.from(await file.arrayBuffer()),
          fileName: file.name || 'attachment',
          mimeType,
          mediaType,
        };
      }
    } else {
      const body = await req.json();
      conversationId = String(body?.conversationId || '').trim();
      trimmedText = String(body?.text || '').trim();
      trimmedMedia = body?.mediaUrl ? String(body.mediaUrl).trim() : undefined;
      replyMode = body?.replyMode;
    }

    const commentReplyMode: 'public' | 'private' = replyMode === 'private' ? 'private' : 'public';

    if (!conversationId || (!trimmedText && !trimmedMedia && !directFile)) {
      return NextResponse.json({ message: 'conversationId and text or attachment are required' }, { status: 400 });
    }

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const mc = settings?.messagingConfig || {};

    if (!mc.enabled && role !== 'super_admin') {
      return NextResponse.json({ message: 'Unified Inbox is disabled.' }, { status: 403 });
    }

    const conversation = await ChatConversation.findById(conversationId);
    if (!conversation) {
      return NextResponse.json({ message: 'Conversation not found' }, { status: 404 });
    }

    // Dispatch outbound message to the channel (Messenger / Instagram / WhatsApp / Website / FB Comment)
    const dispatch = await sendChannelMessage(mc, conversation, trimmedText, trimmedMedia, {
      commentReplyMode,
      directFile,
    });
    if (!dispatch.ok) {
      return NextResponse.json(
        { message: dispatch.error || 'Failed to send message via channel API' },
        { status: 400 }
      );
    }

    const baseAdminName = session.user.name || 'Admin';
    const senderLabel =
      conversation.channel === 'fb_comment'
        ? `${baseAdminName} (${commentReplyMode === 'private' ? 'Private DM' : 'Public Reply'})`
        : baseAdminName;

    const savedText = directFile
      ? trimmedText
        ? `📎 ${directFile.fileName}\n${trimmedText}`
        : `📎 ${directFile.fileName}`
      : trimmedText;

    const savedMessage = await ChatMessage.create({
      conversationId: conversation._id,
      sender: 'admin',
      senderName: senderLabel,
      text: savedText,
      mediaUrl: trimmedMedia,
      mediaType: directFile ? directFile.mediaType : trimmedMedia ? 'image' : undefined,
      externalMessageId: dispatch.externalMessageId,
    });

    // Auto-pause AI when human admin replies manually
    conversation.lastMessageText = savedText || '[Attachment]';
    conversation.lastMessageSender = 'admin';
    conversation.lastMessageAt = new Date();
    conversation.unreadCount = 0;
    conversation.aiPaused = true;
    await conversation.save();

    // Notify other open admin tabs via Pusher
    await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
      conversationId: String(conversation._id),
      message: savedMessage.toObject(),
    });

    return NextResponse.json({ message: savedMessage, conversation });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to send message' }, { status: 500 });
  }
}

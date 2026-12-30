/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatConversation, { ChatChannel } from '@/models/ChatConversation';
import ChatMessage from '@/models/ChatMessage';
import {
  extractBdPhoneFromText,
  generateAiAutoReply,
  normalizeBdPhone,
  safeDecrypt,
  sendChannelMessage,
  triggerPusherEvent,
} from '@/lib/messaging';

/**
 * Meta Webhook Verification (GET) — works for Messenger, Instagram DM, WhatsApp & FB Comments
 */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const mode = sp.get('hub.mode');
    const token = sp.get('hub.verify_token');
    const challenge = sp.get('hub.challenge');

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const verifyToken =
      settings?.messagingConfig?.metaWebhookVerifyToken?.trim() ||
      process.env.META_WEBHOOK_VERIFY_TOKEN ||
      '';

    if (mode === 'subscribe' && token && verifyToken && token === verifyToken) {
      return new NextResponse(challenge || '', { status: 200 });
    }

    return NextResponse.json({ message: 'Webhook verification failed' }, { status: 403 });
  } catch (err: any) {
    return NextResponse.json({ message: err?.message || 'Verification error' }, { status: 500 });
  }
}

async function fetchMetaSenderName(
  channel: ChatChannel,
  senderId: string,
  pageToken: string
): Promise<string | undefined> {
  if (!pageToken || !senderId) return undefined;
  try {
    const fields =
      channel === 'instagram' ? 'name,username' : 'first_name,last_name,name';
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(senderId)}?fields=${fields}&access_token=${encodeURIComponent(pageToken)}`,
      { signal: AbortSignal.timeout(3000) }
    );
    if (!res.ok) return undefined;
    const data = await res.json();
    const fullName =
      String(data?.name || '').trim() ||
      [data?.first_name, data?.last_name].filter(Boolean).join(' ').trim() ||
      (data?.username ? `@${String(data.username).trim()}` : '');
    return fullName || undefined;
  } catch {
    return undefined;
  }
}

async function handleIncomingChannelMessage(params: {
  settings: any;
  channel: ChatChannel;
  externalId: string;
  customerName?: string;
  customerPhone?: string;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'file' | 'audio' | 'video';
  externalMessageId?: string;
}) {
  const { settings, channel, externalId, customerName, customerPhone, text, mediaUrl, mediaType, externalMessageId } = params;
  const mc = settings?.messagingConfig || {};

  // Deduplicate webhook retries
  if (externalMessageId) {
    const exists = await ChatMessage.exists({ externalMessageId });
    if (exists) return;
  }

  const rawPhone = customerPhone || (channel === 'whatsapp' ? externalId : '');
  const normalizedRawPhone = rawPhone ? normalizeBdPhone(rawPhone) : '';
  const detectedPhone =
    (/^01[3-9]\d{8}$/.test(normalizedRawPhone) ? normalizedRawPhone : normalizedRawPhone || '') ||
    extractBdPhoneFromText(text) ||
    '';

  let conversation = await ChatConversation.findOne({ channel, externalId });

  let resolvedName = customerName?.trim() || '';
  const needsProfileLookup =
    !resolvedName &&
    (channel === 'messenger' || channel === 'instagram') &&
    (!conversation ||
      !conversation.customerName ||
      conversation.customerName.endsWith('User'));

  if (needsProfileLookup) {
    const pageToken = safeDecrypt(mc.metaPageAccessToken)?.trim();
    if (pageToken) {
      const fetchedName = await fetchMetaSenderName(channel, externalId, pageToken);
      if (fetchedName) resolvedName = fetchedName;
    }
  }

  if (!conversation) {
    conversation = await ChatConversation.create({
      channel,
      externalId,
      customerName: resolvedName || `${channel.toUpperCase()} User`,
      customerPhone: detectedPhone || undefined,
      status: 'open',
      unreadCount: 1,
      lastMessageText: text || '[Attachment]',
      lastMessageSender: 'customer',
      lastMessageAt: new Date(),
    });
  } else {
    if (resolvedName && (!conversation.customerName || conversation.customerName.endsWith('User'))) {
      conversation.customerName = resolvedName;
    }
    if (detectedPhone && !conversation.customerPhone) {
      conversation.customerPhone = detectedPhone;
    }
    conversation.lastMessageText = text || '[Attachment]';
    conversation.lastMessageSender = 'customer';
    conversation.lastMessageAt = new Date();
    conversation.unreadCount = (conversation.unreadCount || 0) + 1;
    if (conversation.status === 'resolved') conversation.status = 'open';
    if (conversation.isArchived) conversation.isArchived = false;
    await conversation.save();
  }

  const savedMsg = await ChatMessage.create({
    conversationId: conversation._id,
    sender: 'customer',
    senderName: conversation.customerName,
    text,
    mediaUrl,
    mediaType: mediaUrl ? (mediaType || 'image') : undefined,
    externalMessageId,
  });

  await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
    conversationId: String(conversation._id),
    conversation: conversation.toObject(),
    message: savedMsg.toObject(),
  });

  // Trigger Gemini AI Auto-Reply if enabled by Super Admin and not paused for this chat
  if (mc.aiAutoReply && !conversation.aiPaused && text) {
    const history = await ChatMessage.find({ conversationId: conversation._id })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();
    const aiText = await generateAiAutoReply(
      settings,
      text,
      history.reverse().map((m: any) => ({ sender: m.sender, text: m.text }))
    );

    if (aiText) {
      const dispatch = await sendChannelMessage(mc, conversation, aiText);
      if (dispatch.ok) {
        const aiMsg = await ChatMessage.create({
          conversationId: conversation._id,
          sender: 'ai',
          senderName: 'AI Assistant',
          text: aiText,
          externalMessageId: dispatch.externalMessageId,
        });
        conversation.lastMessageText = aiText;
        conversation.lastMessageSender = 'ai';
        conversation.lastMessageAt = new Date();
        await conversation.save();

        await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
          conversationId: String(conversation._id),
          message: aiMsg.toObject(),
        });
      }
    }
  }
}

/**
 * Meta Webhook Receiver (POST) — Messenger, Instagram DM, WhatsApp Cloud API & FB Comment Auto-Reply
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const mc = settings?.messagingConfig || {};

    // Master switch OFF -> acknowledge immediately with zero processing
    if (!mc.enabled) {
      return NextResponse.json({ status: 'ignored_disabled' }, { status: 200 });
    }

    const objectType = body?.object;
    const entries = Array.isArray(body?.entry) ? body.entry : [];

    // 1. WhatsApp Business Cloud API
    if (objectType === 'whatsapp_business_account' && mc.whatsapp) {
      for (const entry of entries) {
        const changes = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const value = change?.value;
          const contacts = Array.isArray(value?.contacts) ? value.contacts : [];
          const messages = Array.isArray(value?.messages) ? value.messages : [];
          for (const msg of messages) {
            const from = msg?.from;
            if (!from) continue;
            const contactName =
              contacts.find((c: any) => c.wa_id === from)?.profile?.name || from;
            const waMediaId =
              msg?.image?.id ||
              msg?.sticker?.id ||
              msg?.document?.id ||
              msg?.video?.id ||
              msg?.audio?.id ||
              '';
            const waMediaType: 'image' | 'file' | 'audio' | 'video' | undefined = waMediaId
              ? msg?.image?.id || msg?.sticker?.id
                ? 'image'
                : msg?.video?.id
                ? 'video'
                : msg?.audio?.id
                ? 'audio'
                : 'file'
              : undefined;
            const waCaption =
              msg?.image?.caption ||
              msg?.document?.caption ||
              msg?.video?.caption ||
              '';
            const waFileName = msg?.document?.filename ? `📎 ${msg.document.filename}` : '';
            const text =
              msg?.text?.body ||
              waCaption ||
              waFileName ||
              msg?.button?.text ||
              msg?.interactive?.button_reply?.title ||
              '';
            await handleIncomingChannelMessage({
              settings,
              channel: 'whatsapp',
              externalId: from,
              customerName: contactName,
              customerPhone: from,
              text: text || (waMediaId ? '' : `[${msg?.type || 'media'}]`),
              mediaUrl: waMediaId ? `/api/inbox/wa-media?id=${encodeURIComponent(waMediaId)}` : undefined,
              mediaType: waMediaType,
              externalMessageId: msg?.id,
            });
          }
        }
      }
      return NextResponse.json({ status: 'ok' }, { status: 200 });
    }

    // 2. Facebook Messenger & FB Post Comment Auto-Reply
    if (objectType === 'page') {
      for (const entry of entries) {
        // 2a. Messenger DM
        if (mc.messenger && Array.isArray(entry?.messaging)) {
          for (const event of entry.messaging) {
            if (event?.message?.is_echo) continue;
            const senderId = event?.sender?.id;
            if (!senderId || !event?.message) continue;
            const text = event.message.text || '';
            const firstAtt = event.message.attachments?.[0];
            const attachmentUrl = firstAtt?.payload?.url;
            const rawAttType = String(firstAtt?.type || '').toLowerCase();
            const attachmentType: 'image' | 'file' | 'audio' | 'video' | undefined = attachmentUrl
              ? rawAttType === 'video'
                ? 'video'
                : rawAttType === 'audio'
                ? 'audio'
                : rawAttType === 'image'
                ? 'image'
                : 'file'
              : undefined;
            await handleIncomingChannelMessage({
              settings,
              channel: 'messenger',
              externalId: senderId,
              text,
              mediaUrl: attachmentUrl,
              mediaType: attachmentType,
              externalMessageId: event.message.mid,
            });
          }
        }

        // 2b. Facebook Post / Ad Comment Inbox + Auto-Reply
        if ((mc.messenger || mc.fbCommentAutoReply) && Array.isArray(entry?.changes)) {
          const pageToken = safeDecrypt(mc.metaPageAccessToken)?.trim();
          const keywords = String(mc.fbCommentKeywords || 'price,dam,দাম,কত,order,অর্ডার,inbox')
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean);

          for (const change of entry.changes) {
            if (change?.field !== 'feed') continue;
            const val = change?.value;
            if (val?.item !== 'comment' || val?.verb !== 'add') continue;
            if (!val?.comment_id || !val?.message) continue;
            if (mc.metaPageId && val?.from?.id === mc.metaPageId) continue; // Ignore own page replies

            const alreadySaved = await ChatMessage.exists({ externalMessageId: val.comment_id });
            if (alreadySaved) continue;

            const rawComment = String(val.message).trim();
            const commenterName = String(val?.from?.name || '').trim() || 'FB Commenter';
            const postId = val?.post_id ? String(val.post_id) : '';
            const threadExternalId = `${postId || 'post'}_${val?.from?.id || val.comment_id}`;
            const detectedPhone = extractBdPhoneFromText(rawComment) || '';

            let conversation = await ChatConversation.findOne({
              channel: 'fb_comment',
              externalId: threadExternalId,
            });

            // Fetch post caption, image & permalink once (cached on conversation)
            let postCaption = conversation?.postMessage || '';
            let postImage = conversation?.postImage || '';
            let postUrl = conversation?.postUrl || '';
            if ((!postCaption || !postImage) && postId && pageToken) {
              try {
                const postRes = await fetch(
                  `https://graph.facebook.com/v21.0/${encodeURIComponent(postId)}?fields=message,full_picture,permalink_url&access_token=${encodeURIComponent(pageToken)}`,
                  { signal: AbortSignal.timeout(3000) }
                );
                if (postRes.ok) {
                  const postData = await postRes.json();
                  if (!postCaption && postData?.message) {
                    postCaption = String(postData.message).trim().slice(0, 1200);
                  }
                  if (!postImage && postData?.full_picture) {
                    postImage = String(postData.full_picture).trim();
                  }
                  if (!postUrl && postData?.permalink_url) {
                    postUrl = String(postData.permalink_url).trim();
                  }
                }
              } catch {
                // non-blocking
              }
            }

            if (!conversation) {
              conversation = await ChatConversation.create({
                channel: 'fb_comment',
                externalId: threadExternalId,
                postId: postId || undefined,
                postMessage: postCaption ? postCaption.slice(0, 1000) : undefined,
                postImage: postImage || undefined,
                postUrl: postUrl || undefined,
                commentId: val.comment_id,
                customerName: commenterName,
                customerPhone: detectedPhone || undefined,
                status: 'open',
                unreadCount: 1,
                lastMessageText: rawComment,
                lastMessageSender: 'customer',
                lastMessageAt: new Date(),
              });
            } else {
              conversation.commentId = val.comment_id;
              if (postId && !conversation.postId) conversation.postId = postId;
              if (postCaption && !conversation.postMessage) {
                conversation.postMessage = postCaption.slice(0, 1000);
              }
              if (postImage && !conversation.postImage) {
                conversation.postImage = postImage;
              }
              if (postUrl && !conversation.postUrl) {
                conversation.postUrl = postUrl;
              }
              if (commenterName && conversation.customerName === 'FB Commenter') {
                conversation.customerName = commenterName;
              }
              if (detectedPhone && !conversation.customerPhone) {
                conversation.customerPhone = detectedPhone;
              }
              conversation.lastMessageText = rawComment;
              conversation.lastMessageSender = 'customer';
              conversation.lastMessageAt = new Date();
              conversation.unreadCount = (conversation.unreadCount || 0) + 1;
              if (conversation.status === 'resolved') conversation.status = 'open';
              if (conversation.isArchived) conversation.isArchived = false;
              await conversation.save();
            }

            const savedCommentMsg = await ChatMessage.create({
              conversationId: conversation._id,
              sender: 'customer',
              senderName: conversation.customerName,
              text: rawComment,
              externalMessageId: val.comment_id,
            });

            await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
              conversationId: String(conversation._id),
              conversation: conversation.toObject(),
              message: savedCommentMsg.toObject(),
            });

            if (!mc.fbCommentAutoReply || !mc.aiAutoReply || !pageToken) continue;

            const commentText = rawComment.toLowerCase();
            const matched = keywords.length === 0 || keywords.some((k) => commentText.includes(k));
            if (!matched) continue;

            let privateReplyText = String(mc.fbCommentPrivateReply || '').trim();
            if (mc.aiAutoReply) {
              try {
                const promptText = postCaption
                  ? `A customer commented "${rawComment}" on our Facebook post.\n\nFacebook Post Content:\n${postCaption}\n\nWrite a helpful, friendly private inbox DM reply specifically relevant to this post/product and the customer's comment. Reply in the same language (Bengali/English) as the customer, keep it concise (2-4 lines), and invite them to order or share their phone/address.`
                  : `A customer commented "${rawComment}" on our Facebook post. Write a short, friendly private inbox DM reply addressing their comment in the same language.`;
                const aiDm = await generateAiAutoReply(settings, promptText, []);
                if (aiDm && aiDm.trim()) {
                  privateReplyText = aiDm.trim();
                }
              } catch {
                // fallback to static fbCommentPrivateReply
              }
            }

            // Public comment reply
            if (mc.fbCommentPublicReply) {
              const pubRes = await fetch(
                `https://graph.facebook.com/v21.0/${val.comment_id}/comments?access_token=${encodeURIComponent(pageToken)}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ message: mc.fbCommentPublicReply }),
                }
              ).catch(() => null);
              if (pubRes?.ok) {
                const pubMsg = await ChatMessage.create({
                  conversationId: conversation._id,
                  sender: 'ai',
                  senderName: 'Auto-Reply (Public)',
                  text: mc.fbCommentPublicReply,
                });
                await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
                  conversationId: String(conversation._id),
                  message: pubMsg.toObject(),
                });
              }
            }

            // Private inbox reply linked to comment (post-relevant AI reply or static fallback)
            if (privateReplyText) {
              const dmRes = await fetch(
                `https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(pageToken)}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    recipient: { comment_id: val.comment_id },
                    message: { text: privateReplyText },
                  }),
                }
              ).catch(() => null);
              if (dmRes?.ok) {
                const dmMsg = await ChatMessage.create({
                  conversationId: conversation._id,
                  sender: 'ai',
                  senderName: 'Auto-Reply (Private DM)',
                  text: privateReplyText,
                });
                await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
                  conversationId: String(conversation._id),
                  message: dmMsg.toObject(),
                });
              }
            }
          }
        }
      }
      return NextResponse.json({ status: 'ok' }, { status: 200 });
    }

    // 3. Instagram DM
    if (objectType === 'instagram' && mc.instagram) {
      for (const entry of entries) {
        if (!Array.isArray(entry?.messaging)) continue;
        for (const event of entry.messaging) {
          if (event?.message?.is_echo) continue;
          const senderId = event?.sender?.id;
          if (!senderId || !event?.message) continue;
          const text = event.message.text || '';
          const firstAtt = event.message.attachments?.[0];
          const attachmentUrl = firstAtt?.payload?.url;
          const rawAttType = String(firstAtt?.type || '').toLowerCase();
          const attachmentType: 'image' | 'file' | 'audio' | 'video' | undefined = attachmentUrl
            ? rawAttType === 'video'
              ? 'video'
              : rawAttType === 'audio'
              ? 'audio'
              : rawAttType === 'image'
              ? 'image'
              : 'file'
            : undefined;
          await handleIncomingChannelMessage({
            settings,
            channel: 'instagram',
            externalId: senderId,
            text,
            mediaUrl: attachmentUrl,
            mediaType: attachmentType,
            externalMessageId: event.message.mid,
          });
        }
      }
      return NextResponse.json({ status: 'ok' }, { status: 200 });
    }

    return NextResponse.json({ status: 'ignored' }, { status: 200 });
  } catch (error: any) {
    console.error('[Meta Webhook Error]', error);
    return NextResponse.json({ status: 'error', message: error?.message }, { status: 200 });
  }
}

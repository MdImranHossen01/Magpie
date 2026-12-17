/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatConversation from '@/models/ChatConversation';
import ChatMessage from '@/models/ChatMessage';
import { normalizeBdPhone } from '@/lib/messaging';
import { deleteMultipleFromR2 } from '@/lib/r2';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    // Auto-archive chats with no activity for 3 months (90 days)
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    await ChatConversation.updateMany(
      { resellerId: null, isArchived: { $ne: true }, lastMessageAt: { $lt: ninetyDaysAgo } },
      { $set: { isArchived: true } }
    );
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const mc = settings?.messagingConfig || {};

    if (!mc.enabled && role !== 'super_admin') {
      return NextResponse.json({ message: 'Unified Inbox is disabled by Super Admin.' }, { status: 403 });
    }

    const sp = req.nextUrl.searchParams;
    const channel = sp.get('channel') || 'all';
    const status = sp.get('status') || 'all';
    const label = sp.get('label')?.trim() || '';
    const search = sp.get('search')?.trim() || '';

    const query: any = { resellerId: null };
    if (channel === 'archived') {
      query.isArchived = true;
    } else {
      query.isArchived = { $ne: true };
      if (channel !== 'all' && channel !== 'unread') {
        query.channel = channel;
      }
      if (channel === 'unread') {
        query.unreadCount = { $gt: 0 };
      }
    }
    if (status !== 'all') {
      query.status = status;
    }
    if (label && label !== 'all') {
      query.tags = label;
    }
    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const matchedMsgConvIds = await ChatMessage.distinct('conversationId', {
        text: { $regex: safeSearch, $options: 'i' },
      });
      query.$or = [
        { customerName: { $regex: safeSearch, $options: 'i' } },
        { customerPhone: { $regex: safeSearch, $options: 'i' } },
        { customerEmail: { $regex: safeSearch, $options: 'i' } },
        { businessName: { $regex: safeSearch, $options: 'i' } },
        { customerAddress: { $regex: safeSearch, $options: 'i' } },
        { externalId: { $regex: safeSearch, $options: 'i' } },
        { lastMessageText: { $regex: safeSearch, $options: 'i' } },
        ...(matchedMsgConvIds.length > 0 ? [{ _id: { $in: matchedMsgConvIds } }] : []),
      ];
    }

    const [conversations, unreadTotal, websiteCount, messengerCount, instagramCount, whatsappCount, fbCommentCount, archivedCount] =
      await Promise.all([
        ChatConversation.find(query).sort({ lastMessageAt: -1 }).limit(100).lean(),
        ChatConversation.countDocuments({ resellerId: null, isArchived: { $ne: true }, unreadCount: { $gt: 0 } }),
        ChatConversation.countDocuments({ resellerId: null, isArchived: { $ne: true }, channel: 'website' }),
        ChatConversation.countDocuments({ resellerId: null, isArchived: { $ne: true }, channel: 'messenger' }),
        ChatConversation.countDocuments({ resellerId: null, isArchived: { $ne: true }, channel: 'instagram' }),
        ChatConversation.countDocuments({ resellerId: null, isArchived: { $ne: true }, channel: 'whatsapp' }),
        ChatConversation.countDocuments({ resellerId: null, isArchived: { $ne: true }, channel: 'fb_comment' }),
        ChatConversation.countDocuments({ resellerId: null, isArchived: true }),
      ]);

    return NextResponse.json({
      conversations,
      counts: {
        all: websiteCount + messengerCount + instagramCount + whatsappCount + fbCommentCount,
        unread: unreadTotal,
        website: websiteCount,
        messenger: messengerCount,
        instagram: instagramCount,
        whatsapp: whatsappCount,
        fb_comment: fbCommentCount,
        archived: archivedCount,
      },
      config: {
        enabled: Boolean(mc.enabled),
        websiteLiveChat: Boolean(mc.websiteLiveChat),
        messenger: Boolean(mc.messenger),
        instagram: Boolean(mc.instagram),
        whatsapp: Boolean(mc.whatsapp),
        aiAutoReply: Boolean(mc.aiAutoReply),
        fbCommentAutoReply: Boolean(mc.fbCommentAutoReply),
        pusherKey: mc.pusherKey || '',
        pusherCluster: mc.pusherCluster || 'ap2',
        supportOnline: mc.supportOnline !== false,
        quickReplies: Array.isArray(mc.quickReplies) ? mc.quickReplies : [],
      },
    });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to load conversations' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { conversationId, status, tags, notes, aiPaused, isArchived, markRead, customerName, customerPhone, customerEmail, businessName, customerAddress } = body || {};
    if (!conversationId) {
      return NextResponse.json({ message: 'conversationId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const update: any = {};
    if (status && ['open', 'pending', 'resolved'].includes(status)) update.status = status;
    if (Array.isArray(tags)) update.tags = tags.map((t: any) => String(t).trim()).filter(Boolean);
    if (typeof notes === 'string') update.notes = notes;
    if (typeof aiPaused === 'boolean') update.aiPaused = aiPaused;
    if (typeof isArchived === 'boolean') update.isArchived = isArchived;
    if (markRead) update.unreadCount = 0;
    if (typeof customerName === 'string') update.customerName = customerName.trim();
    if (typeof customerEmail === 'string') update.customerEmail = customerEmail.trim().toLowerCase();
    if (typeof businessName === 'string') update.businessName = businessName.trim();
    if (typeof customerAddress === 'string') update.customerAddress = customerAddress.trim();
    if (typeof customerPhone === 'string') {
      const cleaned = customerPhone.trim();
      const norm = cleaned ? normalizeBdPhone(cleaned) : '';
      update.customerPhone = /^01[3-9]\d{8}$/.test(norm) ? norm : cleaned;
    }

    const updated = await ChatConversation.findByIdAndUpdate(
      conversationId,
      { $set: update },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ message: 'Conversation not found' }, { status: 404 });
    }

    return NextResponse.json({ conversation: updated });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to update conversation' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const conversationId = req.nextUrl.searchParams.get('conversationId')?.trim();
    if (!conversationId) {
      return NextResponse.json({ message: 'conversationId is required' }, { status: 400 });
    }

    await connectToDatabase();

    // Clean up any R2 chat-media/ attachments belonging to this conversation
    const msgs = await ChatMessage.find({ conversationId, mediaUrl: { $exists: true, $ne: '' } })
      .select('mediaUrl')
      .lean();
    const r2Urls = msgs
      .map((m: any) => String(m.mediaUrl || ''))
      .filter((u) => u.includes('chat-media/'));
    if (r2Urls.length > 0) {
      await deleteMultipleFromR2(r2Urls).catch(() => {});
    }

    await ChatMessage.deleteMany({ conversationId });
    const deleted = await ChatConversation.findByIdAndDelete(conversationId);
    if (!deleted) {
      return NextResponse.json({ message: 'Conversation not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, deletedMediaCount: r2Urls.length });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to delete conversation' }, { status: 500 });
  }
}

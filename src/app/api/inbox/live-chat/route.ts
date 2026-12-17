/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatConversation from '@/models/ChatConversation';
import ChatMessage from '@/models/ChatMessage';
import User from '@/models/User';
import { auth } from '@/auth';
import { extractBdPhoneFromText, generateAiAutoReply, normalizeBdPhone, triggerPusherEvent } from '@/lib/messaging';

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get('sessionId')?.trim();
    if (!sessionId) {
      return NextResponse.json({ messages: [] });
    }

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const mc = settings?.messagingConfig || {};

    if (!mc.enabled || !mc.websiteLiveChat) {
      return NextResponse.json({ message: 'Live chat is disabled' }, { status: 403 });
    }

    const conversation = await ChatConversation.findOne({
      channel: 'website',
      externalId: sessionId,
    }).lean();

    const pusherMeta = {
      pusherKey: mc.pusherKey || '',
      pusherCluster: mc.pusherCluster || 'ap2',
      supportOnline: mc.supportOnline !== false,
    };

    if (!conversation) {
      return NextResponse.json({ messages: [], ...pusherMeta });
    }

    const messages = await ChatMessage.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    return NextResponse.json({ messages, conversationId: String(conversation._id), ...pusherMeta });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to load chat' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId = String(body?.sessionId || '').trim().slice(0, 120);
    const text = String(body?.text || '').trim().slice(0, 2000);
    const mediaUrl = body?.mediaUrl ? String(body.mediaUrl).trim().slice(0, 500) : undefined;
    let customerName = String(body?.customerName || '').trim().slice(0, 80);
    let customerEmail = String(body?.customerEmail || '').trim().toLowerCase().slice(0, 120);
    let rawCustomerPhone = String(body?.customerPhone || '').trim().slice(0, 30);
    let customerAddress = '';

    await connectToDatabase();

    // Auto-enrich from authenticated session/User profile when logged in (supports email-only or phone-only login)
    try {
      const session: any = await auth();
      const sUser = session?.user;
      if (sUser) {
        const sId = sUser.id || sUser._id;
        const sEmail = sUser.email ? String(sUser.email).trim().toLowerCase() : '';
        const sPhone = sUser.phone ? String(sUser.phone).trim() : '';
        if (!customerEmail && sEmail) customerEmail = sEmail;
        if (!customerName && sUser.name) customerName = String(sUser.name).trim();
        if (!rawCustomerPhone && sPhone) rawCustomerPhone = sPhone;

        const userLookup = sId
          ? { _id: sId }
          : sEmail
          ? { email: sEmail }
          : sPhone
          ? { phone: sPhone }
          : null;
        if (userLookup) {
          const dbUser: any = await User.findOne(userLookup).select('name email phone address').lean();
          if (dbUser) {
            if (!customerName && dbUser.name) customerName = String(dbUser.name).trim();
            if (!customerEmail && dbUser.email) customerEmail = String(dbUser.email).trim().toLowerCase();
            if (!rawCustomerPhone && dbUser.phone) rawCustomerPhone = String(dbUser.phone).trim();
            if (dbUser.address) customerAddress = String(dbUser.address).trim();
          }
        }
      }
    } catch {
      // non-blocking for guest visitors
    }

    const normalizedInputPhone = rawCustomerPhone ? normalizeBdPhone(rawCustomerPhone) : '';
    const detectedPhone =
      (/^01[3-9]\d{8}$/.test(normalizedInputPhone) ? normalizedInputPhone : '') ||
      extractBdPhoneFromText(text) ||
      '';

    if (!sessionId || (!text && !mediaUrl)) {
      return NextResponse.json({ message: 'sessionId and text or mediaUrl are required' }, { status: 400 });
    }

    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const mc = settings?.messagingConfig || {};

    if (!mc.enabled || !mc.websiteLiveChat) {
      return NextResponse.json({ message: 'Website Live Chat is currently disabled.' }, { status: 403 });
    }

    let conversation = await ChatConversation.findOne({
      channel: 'website',
      externalId: sessionId,
    });

    if (!conversation) {
      conversation = await ChatConversation.create({
        channel: 'website',
        externalId: sessionId,
        customerName: customerName || `Visitor #${sessionId.slice(-4).toUpperCase()}`,
        customerPhone: detectedPhone || undefined,
        customerEmail: customerEmail || undefined,
        customerAddress: customerAddress || undefined,
        status: 'open',
        unreadCount: 1,
        lastMessageText: text || '[Image]',
        lastMessageSender: 'customer',
        lastMessageAt: new Date(),
      });
    } else {
      if (customerName) conversation.customerName = customerName;
      if (customerEmail && !conversation.customerEmail) conversation.customerEmail = customerEmail;
      if (customerAddress && !conversation.customerAddress) conversation.customerAddress = customerAddress;
      if (detectedPhone && (!conversation.customerPhone || normalizedInputPhone)) {
        conversation.customerPhone = detectedPhone;
      }
      conversation.lastMessageText = text || '[Image]';
      conversation.lastMessageSender = 'customer';
      conversation.lastMessageAt = new Date();
      conversation.unreadCount = (conversation.unreadCount || 0) + 1;
      if (conversation.status === 'resolved') conversation.status = 'open';
      if (conversation.isArchived) conversation.isArchived = false;
      await conversation.save();
    }

    const customerMsg = await ChatMessage.create({
      conversationId: conversation._id,
      sender: 'customer',
      senderName: conversation.customerName,
      text,
      mediaUrl,
      mediaType: mediaUrl ? 'image' : undefined,
    });

    // Push real-time update to admin inbox
    await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
      conversationId: String(conversation._id),
      conversation: conversation.toObject(),
      message: customerMsg.toObject(),
    });

    // Optional AI Auto-Reply if enabled by Super Admin and not paused for this chat
    let aiMessage: any = null;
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
        aiMessage = await ChatMessage.create({
          conversationId: conversation._id,
          sender: 'ai',
          senderName: 'AI Assistant',
          text: aiText,
        });
        conversation.lastMessageText = aiText;
        conversation.lastMessageSender = 'ai';
        conversation.lastMessageAt = new Date();
        await conversation.save();

        await triggerPusherEvent(mc, 'unified-inbox', 'new-message', {
          conversationId: String(conversation._id),
          message: aiMessage.toObject(),
        });
      }
    }

    return NextResponse.json({
      message: customerMsg,
      aiMessage,
      conversationId: String(conversation._id),
    });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to send message' }, { status: 500 });
  }
}

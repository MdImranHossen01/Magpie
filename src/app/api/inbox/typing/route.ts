/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatConversation from '@/models/ChatConversation';
import { triggerPusherEvent } from '@/lib/messaging';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const conversationId = String(body?.conversationId || '').trim();
    if (!conversationId) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    await connectToDatabase();
    const [settings, conversation]: any = await Promise.all([
      GlobalSettings.findOne().sort({ updatedAt: -1 }).select('messagingConfig').lean(),
      ChatConversation.findById(conversationId).select('channel externalId').lean(),
    ]);

    if (!conversation || conversation.channel !== 'website') {
      return NextResponse.json({ ok: true });
    }

    const mc = settings?.messagingConfig || {};
    await triggerPusherEvent(mc, `website-chat-${conversation.externalId}`, 'typing', {
      sender: 'admin',
      at: Date.now(),
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

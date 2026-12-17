/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatMessage from '@/models/ChatMessage';
import { generateAiAutoReply } from '@/lib/messaging';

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
      return NextResponse.json({ message: 'conversationId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const history = await ChatMessage.find({ conversationId })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    const ordered = history.reverse();
    const lastCustomerMsg = [...ordered].reverse().find((m: any) => m.sender === 'customer');
    const incomingText = lastCustomerMsg?.text || ordered[ordered.length - 1]?.text || 'Hello';

    const draft = await generateAiAutoReply(
      settings,
      incomingText,
      ordered.map((m: any) => ({ sender: m.sender, text: m.text }))
    );

    if (!draft) {
      return NextResponse.json(
        { message: 'Gemini API key is not configured or failed to generate reply.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ draft });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'AI draft failed' }, { status: 500 });
  }
}

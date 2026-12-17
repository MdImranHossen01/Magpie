/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import ChatMessage from '@/models/ChatMessage';
import { safeDecrypt } from '@/lib/messaging';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const commentId = String(body?.commentId || '').trim();
    const action = String(body?.action || '').trim();
    const messageId = body?.messageId ? String(body.messageId).trim() : '';

    if (!commentId || !['like', 'unlike', 'hide', 'unhide', 'delete'].includes(action)) {
      return NextResponse.json({ message: 'Valid commentId and action are required' }, { status: 400 });
    }

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const pageToken = safeDecrypt(settings?.messagingConfig?.metaPageAccessToken)?.trim();
    if (!pageToken) {
      return NextResponse.json({ message: 'Meta Page Access Token is not configured.' }, { status: 400 });
    }

    let url = '';
    let method: 'POST' | 'DELETE' = 'POST';
    let payload: Record<string, any> | undefined;

    if (action === 'like') {
      url = `https://graph.facebook.com/v21.0/${encodeURIComponent(commentId)}/likes?access_token=${encodeURIComponent(pageToken)}`;
      method = 'POST';
    } else if (action === 'unlike') {
      url = `https://graph.facebook.com/v21.0/${encodeURIComponent(commentId)}/likes?access_token=${encodeURIComponent(pageToken)}`;
      method = 'DELETE';
    } else if (action === 'hide' || action === 'unhide') {
      url = `https://graph.facebook.com/v21.0/${encodeURIComponent(commentId)}?access_token=${encodeURIComponent(pageToken)}`;
      method = 'POST';
      payload = { is_hidden: action === 'hide' };
    } else if (action === 'delete') {
      url = `https://graph.facebook.com/v21.0/${encodeURIComponent(commentId)}?access_token=${encodeURIComponent(pageToken)}`;
      method = 'DELETE';
    }

    const res = await fetch(url, {
      method,
      ...(payload
        ? {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }
        : {}),
      signal: AbortSignal.timeout(8000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { message: data?.error?.message || `Meta Comment API HTTP ${res.status}` },
        { status: 400 }
      );
    }

    if (action === 'delete' && messageId) {
      await ChatMessage.updateOne(
        { _id: messageId },
        { $set: { text: '[Comment deleted from Facebook]' } }
      ).catch(() => {});
    }

    return NextResponse.json({ success: true, action, commentId });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Comment action failed' }, { status: 500 });
  }
}

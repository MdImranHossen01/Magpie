/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import { safeDecrypt } from '@/lib/messaging';

/**
 * Streams WhatsApp Cloud API media directly from Meta to the authenticated admin
 * without storing anything in Cloudflare R2 (zero R2 storage/egress cost).
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const mediaId = req.nextUrl.searchParams.get('id')?.trim();
    if (!mediaId || !/^[a-zA-Z0-9._-]+$/.test(mediaId)) {
      return NextResponse.json({ message: 'Invalid media id' }, { status: 400 });
    }

    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const waToken = safeDecrypt(settings?.messagingConfig?.whatsappAccessToken)?.trim();
    if (!waToken) {
      return NextResponse.json({ message: 'WhatsApp Access Token not configured' }, { status: 400 });
    }

    const metaRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`, {
      headers: { Authorization: `Bearer ${waToken}` },
      signal: AbortSignal.timeout(8000),
    });
    const metaData = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok || !metaData?.url) {
      return NextResponse.json(
        { message: metaData?.error?.message || 'Failed to resolve WhatsApp media URL' },
        { status: 502 }
      );
    }

    const binRes = await fetch(metaData.url, {
      headers: { Authorization: `Bearer ${waToken}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!binRes.ok) {
      return NextResponse.json({ message: 'Failed to download WhatsApp media' }, { status: 502 });
    }

    const contentType = binRes.headers.get('content-type') || metaData.mime_type || 'application/octet-stream';
    const buf = await binRes.arrayBuffer();

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Media proxy error' }, { status: 500 });
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import { r2Client, R2_BUCKET_NAME, R2_PUBLIC_URL } from '@/lib/r2';

const MAX_VISITOR_FILE_BYTES = 3 * 1024 * 1024; // 3 MB max for storefront visitors
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const settings: any = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const mc = settings?.messagingConfig || {};

    if (!mc.enabled || !mc.websiteLiveChat) {
      return NextResponse.json({ message: 'Live chat is disabled' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ message: 'No image file provided' }, { status: 400 });
    }

    if (!ALLOWED_MIME.includes(file.type)) {
      return NextResponse.json({ message: 'Only JPG, PNG, WebP, or GIF images are allowed' }, { status: 400 });
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    if (rawBuffer.length > MAX_VISITOR_FILE_BYTES) {
      return NextResponse.json({ message: 'Image must be 3 MB or smaller' }, { status: 400 });
    }

    let uploadBuffer: Buffer = rawBuffer;
    let ext = file.type === 'image/gif' ? 'gif' : 'webp';
    let contentType = file.type === 'image/gif' ? 'image/gif' : 'image/webp';

    if (file.type !== 'image/gif') {
      try {
        const sharp = (await import('sharp')).default;
        uploadBuffer = await sharp(rawBuffer)
          .rotate()
          .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 78 })
          .toBuffer();
      } catch {
        ext = file.type.split('/')[1] || 'jpg';
        contentType = file.type;
      }
    }

    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = Math.random().toString(36).slice(2, 8);
    const key = `chat-media/${ym}/visitor-${Date.now()}-${rand}.${ext}`;

    await r2Client.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
        Body: uploadBuffer,
        ContentType: contentType,
        CacheControl: 'public, max-age=7776000',
      })
    );

    const baseUrl = R2_PUBLIC_URL.replace(/\/+$/, '');
    return NextResponse.json({ url: `${baseUrl}/${key}`, key });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Upload failed' }, { status: 500 });
  }
}

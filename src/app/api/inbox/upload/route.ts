/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import {
  PutObjectCommand,
  GetBucketLifecycleConfigurationCommand,
  PutBucketLifecycleConfigurationCommand,
} from '@aws-sdk/client-s3';
import { auth } from '@/auth';
import { r2Client, R2_BUCKET_NAME, R2_PUBLIC_URL } from '@/lib/r2';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

let lifecycleEnsured = false;

/**
 * Ensures a 90-day auto-delete lifecycle rule exists for the `chat-media/` prefix
 * in this project's own R2 bucket (preserving any existing bucket rules).
 */
async function ensureChatMediaLifecycleRule() {
  if (lifecycleEnsured || !R2_BUCKET_NAME) return;
  lifecycleEnsured = true;
  try {
    let existingRules: any[] = [];
    try {
      const current = await r2Client.send(
        new GetBucketLifecycleConfigurationCommand({ Bucket: R2_BUCKET_NAME })
      );
      existingRules = Array.isArray(current.Rules) ? current.Rules : [];
    } catch {
      existingRules = [];
    }

    const alreadyExists = existingRules.some(
      (r) =>
        r.ID === 'chat-media-90d-expiry' ||
        r.Filter?.Prefix === 'chat-media/'
    );
    if (alreadyExists) return;

    await r2Client.send(
      new PutBucketLifecycleConfigurationCommand({
        Bucket: R2_BUCKET_NAME,
        LifecycleConfiguration: {
          Rules: [
            ...existingRules,
            {
              ID: 'chat-media-90d-expiry',
              Status: 'Enabled',
              Filter: { Prefix: 'chat-media/' },
              Expiration: { Days: 90 },
            },
          ],
        },
      })
    );
  } catch (err) {
    // Non-blocking: bucket token may be object-only; rule can also be set in Cloudflare R2 dashboard
    console.warn('[R2 chat-media lifecycle skip]', (err as any)?.message || err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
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
    if (rawBuffer.length > MAX_FILE_BYTES) {
      return NextResponse.json({ message: 'Image must be 5 MB or smaller' }, { status: 400 });
    }

    let uploadBuffer: Buffer = rawBuffer;
    let ext = file.type === 'image/gif' ? 'gif' : 'webp';
    let contentType = file.type === 'image/gif' ? 'image/gif' : 'image/webp';

    if (file.type !== 'image/gif') {
      try {
        const sharp = (await import('sharp')).default;
        uploadBuffer = await sharp(rawBuffer)
          .rotate()
          .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
      } catch {
        // Fallback to original buffer if sharp is unavailable
        ext = file.type.split('/')[1] || 'jpg';
        contentType = file.type;
      }
    }

    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = Math.random().toString(36).slice(2, 8);
    const key = `chat-media/${ym}/${Date.now()}-${rand}.${ext}`;

    await r2Client.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
        Body: uploadBuffer,
        ContentType: contentType,
        CacheControl: 'public, max-age=7776000',
      })
    );

    // Best-effort 90-day lifecycle rule check (runs at most once per cold start)
    ensureChatMediaLifecycleRule().catch(() => {});

    const baseUrl = R2_PUBLIC_URL.replace(/\/+$/, '');
    const url = `${baseUrl}/${key}`;

    return NextResponse.json({ url, key });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Upload failed' }, { status: 500 });
  }
}

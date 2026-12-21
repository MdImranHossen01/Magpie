import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag, revalidatePath } from 'next/cache';
import connectToDatabase from '@/lib/db';
import Banner from '@/models/Banner';
import { auth } from '@/auth';
import { purgeHomeCache } from '@/lib/cloudflareCache';
import mongoose from 'mongoose';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!session || !(['admin', 'super_admin', 'manager', 'moderator'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ message: 'Invalid Banner ID' }, { status: 400 });
    }

    const body = await req.json();
    await connectToDatabase();
    
    // Whitelist update fields to prevent corrupting resellerId or other properties
    const updateData: any = {};
    const allowedFields = ['title', 'subtitle', 'image', 'link', 'primaryBtnText', 'primaryBtnLink', 'secondaryBtnText', 'secondaryBtnLink', 'order', 'isActive'];
    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    });

    const existingBanner = await Banner.findOne({
      _id: id,
      $or: [{ resellerId: null }, { resellerId: { $exists: false } }]
    }).lean();

    if (!existingBanner) {
      return NextResponse.json({ message: 'Banner not found' }, { status: 404 });
    }

    const banner = await Banner.findOneAndUpdate(
      {
        _id: id,
        $or: [{ resellerId: null }, { resellerId: { $exists: false } }]
      },
      { $set: updateData },
      { new: true }
    );

    if (existingBanner.image && updateData.image && existingBanner.image !== updateData.image) {
      try {
        const { deleteFromR2 } = await import('@/lib/r2');
        await deleteFromR2(existingBanner.image);
      } catch (r2Err) {
        console.error('Failed to delete old banner image from Cloudflare R2:', r2Err);
      }
    }

    revalidateTag('banners', 'max');
    revalidatePath('/');
    await purgeHomeCache().catch(() => {});

    return NextResponse.json(banner);
  } catch (error) {
    console.error('Update Banner Error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!session || !(['admin', 'super_admin', 'manager', 'moderator'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ message: 'Invalid Banner ID' }, { status: 400 });
    }

    await connectToDatabase();
    
    const banner = await Banner.findOneAndDelete({
      _id: id,
      $or: [{ resellerId: null }, { resellerId: { $exists: false } }]
    });

    if (!banner) {
      return NextResponse.json({ message: 'Banner not found' }, { status: 404 });
    }

    revalidateTag('banners', 'max');
    revalidatePath('/');
    await purgeHomeCache().catch(() => {});

    return NextResponse.json({ message: 'Banner deleted successfully' });
  } catch (error) {
    console.error('Delete Banner Error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

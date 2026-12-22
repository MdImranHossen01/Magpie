import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import PortfolioItem from '@/models/PortfolioItem';
import { logActivity } from '@/lib/activityLogger';
import { canManageCatalogAndQuotations, getEffectiveRole } from '@/lib/magpiePermissions';
import { getMotherOrigins, purgeCloudflareCache } from '@/lib/cloudflareCache';

async function purgePortfolioPage() {
  revalidateTag('portfolio', 'max');
  revalidatePath('/portfolio');
  revalidatePath('/portfolio/[slug]', 'page');
  revalidatePath('/');
  const files = getMotherOrigins().flatMap((o) => [`${o}/portfolio`, `${o}/`]);
  if (files.length > 0) {
    await purgeCloudflareCache({ files });
  }
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `project-${Date.now()}`
  );
}

export async function GET(request: NextRequest) {
  await dbConnect();
  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get('all') === 'true';

  let query: any = { isActive: true };
  if (includeInactive) {
    const session = await auth();
    if (canManageCatalogAndQuotations(session)) {
      query = {};
    }
  }

  const items = await PortfolioItem.find(query)
    .sort({ featured: -1, sortOrder: 1, createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, items });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageCatalogAndQuotations(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      title,
      clientName,
      category,
      description,
      images,
      quantityDelivered,
      completedDate,
      featured,
      isActive,
      sortOrder,
    } = body;

    if (!title?.trim() || !description?.trim()) {
      return NextResponse.json({ error: 'Title and description are required' }, { status: 400 });
    }

    await dbConnect();
    const baseSlug = slugify(title.trim());
    const slug = `${baseSlug}-${String(Date.now()).slice(-4)}`;

    const item = await PortfolioItem.create({
      title: title.trim(),
      slug,
      clientName: clientName?.trim() || '',
      category: category?.trim() || 'Corporate Gifts',
      description: description.trim(),
      images: Array.isArray(images) ? images.filter(Boolean) : [],
      quantityDelivered: quantityDelivered?.trim() || '',
      completedDate: completedDate ? new Date(completedDate) : null,
      featured: Boolean(featured),
      isActive: isActive !== false,
      sortOrder: Number(sortOrder) || 0,
    });

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'CREATE_PORTFOLIO_ITEM',
      resource: 'PortfolioItem',
      resourceId: String(item._id),
      details: { title: item.title, clientName: item.clientName },
    });

    await purgePortfolioPage();
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (err: any) {
    console.error('[Portfolio POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to create portfolio item' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!canManageCatalogAndQuotations(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { itemId, ...updates } = body;
    if (!itemId) {
      return NextResponse.json({ error: 'itemId is required' }, { status: 400 });
    }

    await dbConnect();
    const item = await PortfolioItem.findByIdAndUpdate(
      itemId,
      {
        $set: {
          ...(updates.title !== undefined ? { title: String(updates.title).trim() } : {}),
          ...(updates.clientName !== undefined ? { clientName: String(updates.clientName).trim() } : {}),
          ...(updates.category !== undefined ? { category: String(updates.category).trim() } : {}),
          ...(updates.description !== undefined ? { description: String(updates.description).trim() } : {}),
          ...(updates.images !== undefined ? { images: Array.isArray(updates.images) ? updates.images : [] } : {}),
          ...(updates.quantityDelivered !== undefined
            ? { quantityDelivered: String(updates.quantityDelivered).trim() }
            : {}),
          ...(updates.completedDate !== undefined
            ? { completedDate: updates.completedDate ? new Date(updates.completedDate) : null }
            : {}),
          ...(updates.featured !== undefined ? { featured: Boolean(updates.featured) } : {}),
          ...(updates.isActive !== undefined ? { isActive: Boolean(updates.isActive) } : {}),
          ...(updates.sortOrder !== undefined ? { sortOrder: Number(updates.sortOrder) || 0 } : {}),
        },
      },
      { new: true }
    );

    if (!item) {
      return NextResponse.json({ error: 'Portfolio item not found' }, { status: 404 });
    }

    await purgePortfolioPage();
    return NextResponse.json({ success: true, item });
  } catch (err: any) {
    console.error('[Portfolio PATCH] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update portfolio item' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!canManageCatalogAndQuotations(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const itemId = searchParams.get('id');
  if (!itemId) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 });
  }

  await dbConnect();
  await PortfolioItem.findByIdAndDelete(itemId);
  await purgePortfolioPage();
  return NextResponse.json({ success: true });
}

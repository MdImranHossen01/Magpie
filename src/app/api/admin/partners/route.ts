import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import Partner from '@/models/Partner';
import PartnerShareHistory from '@/models/PartnerShareHistory';
import User from '@/models/User';
import { logActivity } from '@/lib/activityLogger';
import {
  canManagePartners,
  canViewPartners,
  generateCode,
  getEffectiveRole,
} from '@/lib/magpiePermissions';

export async function GET() {
  const session = await auth();
  if (!canViewPartners(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const role = getEffectiveRole(session);
  const userEmail = session?.user?.email?.toLowerCase();

  const [partners, shareHistory] = await Promise.all([
    Partner.find().sort({ status: 1, joinedDate: 1 }).lean(),
    PartnerShareHistory.find().sort({ effectiveDate: -1, createdAt: -1 }).limit(50).lean(),
  ]);

  const myPartner =
    role === 'partner' && userEmail
      ? partners.find((p) => p.email?.toLowerCase() === userEmail) || null
      : null;

  const activePartners = partners.filter((p) => p.status === 'active');
  const totalProfitPercent = activePartners.reduce((sum, p) => sum + (p.profitSharePercent || 0), 0);
  const totalLossPercent = activePartners.reduce((sum, p) => sum + (p.lossSharePercent || 0), 0);

  return NextResponse.json({
    success: true,
    partners: role === 'partner' && myPartner ? [myPartner] : partners,
    allPartnerCount: partners.length,
    activePartnerCount: activePartners.length,
    totalProfitPercent: Number(totalProfitPercent.toFixed(2)),
    totalLossPercent: Number(totalLossPercent.toFixed(2)),
    myPartner,
    shareHistory,
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManagePartners(session)) {
    return NextResponse.json({ error: 'Only Super Admin or Admin can add partners' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      name,
      email,
      phone,
      address,
      nidNumber,
      designation,
      image,
      joinedDate,
      notes,
      createLogin,
      password,
    } = body;

    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: 'Partner name and email are required' }, { status: 400 });
    }

    await dbConnect();
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await Partner.findOne({ email: normalizedEmail });
    if (existing) {
      return NextResponse.json({ error: 'A partner with this email already exists' }, { status: 409 });
    }

    let linkedUserId = null;
    if (createLogin) {
      let user = await User.findOne({ email: normalizedEmail });
      if (!user) {
        if (!password || password.length < 6) {
          return NextResponse.json(
            { error: 'Password must be at least 6 characters when creating a partner login' },
            { status: 400 }
          );
        }
        user = await User.create({
          name: name.trim(),
          email: normalizedEmail,
          password,
          phone: phone?.trim() || undefined,
          role: 'partner',
        });
      } else if (user.role === 'user') {
        user.role = 'partner';
        if (password && password.length >= 6) {
          user.password = password;
        }
        await user.save();
      }
      linkedUserId = user._id;
    }

    const partner = await Partner.create({
      partnerCode: generateCode('PRT'),
      userId: linkedUserId,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone?.trim() || '',
      address: address?.trim() || '',
      nidNumber: nidNumber?.trim() || '',
      designation: designation?.trim() || 'Partner',
      image: image?.trim() || '',
      status: 'active',
      profitSharePercent: 0,
      lossSharePercent: 0,
      joinedDate: joinedDate ? new Date(joinedDate) : new Date(),
      notes: notes?.trim() || '',
    });

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'CREATE_PARTNER',
      resource: 'Partner',
      resourceId: String(partner._id),
      details: {
        partnerCode: partner.partnerCode,
        name: partner.name,
        email: partner.email,
        createLogin: Boolean(createLogin),
      },
    });

    return NextResponse.json({ success: true, partner }, { status: 201 });
  } catch (err: any) {
    console.error('[Partners POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to create partner' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!canManagePartners(session)) {
    return NextResponse.json({ error: 'Only Super Admin or Admin can edit partners' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { partnerId, name, phone, address, nidNumber, designation, image, status, notes, resetPassword } = body;

    if (!partnerId) {
      return NextResponse.json({ error: 'partnerId is required' }, { status: 400 });
    }

    await dbConnect();
    const partner = await Partner.findById(partnerId);
    if (!partner) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 });
    }

    const previousStatus = partner.status;
    if (name !== undefined) partner.name = String(name).trim();
    if (phone !== undefined) partner.phone = String(phone).trim();
    if (address !== undefined) partner.address = String(address).trim();
    if (nidNumber !== undefined) partner.nidNumber = String(nidNumber).trim();
    if (designation !== undefined) partner.designation = String(designation).trim();
    if (image !== undefined) partner.image = String(image).trim();
    if (notes !== undefined) partner.notes = String(notes).trim();

    if (status === 'active' || status === 'inactive') {
      partner.status = status;
      if (status === 'inactive') {
        partner.inactiveDate = new Date();
        partner.profitSharePercent = 0;
        partner.lossSharePercent = 0;
      } else {
        partner.inactiveDate = null;
      }
    }

    if (resetPassword && String(resetPassword).length >= 6) {
      let user = partner.userId
        ? await User.findById(partner.userId)
        : await User.findOne({ email: partner.email });
      if (!user) {
        user = await User.create({
          name: partner.name,
          email: partner.email,
          password: String(resetPassword),
          phone: partner.phone || undefined,
          role: 'partner',
        });
        partner.userId = user._id;
      } else {
        user.password = String(resetPassword);
        if (user.role === 'user') user.role = 'partner';
        await user.save();
      }
    }

    await partner.save();

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'UPDATE_PARTNER',
      resource: 'Partner',
      resourceId: String(partner._id),
      details: {
        partnerCode: partner.partnerCode,
        previousStatus,
        newStatus: partner.status,
      },
    });

    return NextResponse.json({ success: true, partner });
  } catch (err: any) {
    console.error('[Partners PATCH] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update partner' }, { status: 500 });
  }
}

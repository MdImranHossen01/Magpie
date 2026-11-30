import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Quotation from '@/models/Quotation';
import { generateCode } from '@/lib/magpiePermissions';

/**
 * Public GET: Track quotation status by unique quotationCode (?code=QTN-2026-...)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code')?.trim().toUpperCase();

  if (!code) {
    return NextResponse.json({ error: 'Please enter a Quotation ID (e.g. QTN-2026-...)' }, { status: 400 });
  }

  await dbConnect();
  const quotation = await Quotation.findOne({ quotationCode: code })
    .select('quotationCode customerName companyName items status quotedAmount expectedDeliveryDate convertedOrderCode createdAt updatedAt')
    .lean();

  if (!quotation) {
    return NextResponse.json({ error: 'No quotation found with this ID' }, { status: 404 });
  }

  return NextResponse.json({ success: true, quotation });
}

/**
 * Public POST: Submit a Request a Quotation (RFQ)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      customerName,
      companyName,
      phone,
      email,
      address,
      items,
      message,
      expectedDeliveryDate,
    } = body;

    if (!customerName?.trim() || !phone?.trim()) {
      return NextResponse.json({ error: 'Your name and phone number are required' }, { status: 400 });
    }

    const parsedItems = Array.isArray(items)
      ? items
          .filter((it: any) => it.productName?.trim())
          .map((it: any) => ({
            productId: it.productId || null,
            productName: String(it.productName).trim(),
            quantity: Math.max(1, Number(it.quantity) || 1),
            customizationNote: it.customizationNote ? String(it.customizationNote).trim() : '',
            targetUnitPrice: it.targetUnitPrice ? Math.max(0, Number(it.targetUnitPrice)) : undefined,
          }))
      : [];

    if (parsedItems.length === 0) {
      return NextResponse.json({ error: 'Please specify at least one product for quotation' }, { status: 400 });
    }

    await dbConnect();
    const quotation = await Quotation.create({
      quotationCode: generateCode('QTN'),
      customerName: customerName.trim(),
      companyName: companyName?.trim() || '',
      phone: phone.trim(),
      email: email?.trim()?.toLowerCase() || '',
      address: address?.trim() || '',
      items: parsedItems,
      message: message?.trim() || '',
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
      status: 'Pending',
    });

    return NextResponse.json(
      {
        success: true,
        quotationCode: quotation.quotationCode,
        quotation,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[Public Quotations POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to submit quotation request' }, { status: 500 });
  }
}

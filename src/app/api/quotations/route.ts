import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import dbConnect from '@/lib/db';
import Quotation from '@/models/Quotation';
import GlobalSettings from '@/models/GlobalSettings';
import { generateCode } from '@/lib/magpiePermissions';
import { verifySpamAndCaptcha } from '@/lib/turnstile';

async function notifyAdminByEmail(quotation: any) {
  try {
    const settings: any = await GlobalSettings.findOne().select('brandName contact').lean();
    const adminEmail =
      settings?.contact?.email || process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;
    if (!adminEmail) return;

    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    if (!user || !pass) return;

    const transporter = host
      ? nodemailer.createTransport({
          host,
          port: Number(process.env.SMTP_PORT) || 2525,
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: { user, pass },
          connectionTimeout: 5000,
        })
      : nodemailer.createTransport({
          service: 'gmail',
          auth: { user, pass },
          connectionTimeout: 5000,
        });

    const brand = settings?.brandName || 'MAGPIE';
    const itemsList = (quotation.items || [])
      .map((i: any) => `<li><strong>${i.productName}</strong> — Qty: ${i.quantity}</li>`)
      .join('');

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"${brand}" <${user}>`,
      to: adminEmail,
      subject: `[${brand}] New Corporate Quotation Request: ${quotation.quotationCode}`,
      html: `
        <h2>New Quotation Request (${quotation.quotationCode})</h2>
        <p><strong>Customer:</strong> ${quotation.customerName} ${quotation.companyName ? `(${quotation.companyName})` : ''}</p>
        <p><strong>Phone:</strong> ${quotation.phone} | <strong>Email:</strong> ${quotation.email || 'N/A'}</p>
        <p><strong>Items Requested:</strong></p>
        <ul>${itemsList}</ul>
        ${quotation.message ? `<p><strong>Message:</strong> ${quotation.message}</p>` : ''}
      `,
    });
  } catch (err) {
    console.warn('[Quotation Email Notification] Skipped/failed:', (err as any)?.message);
  }
}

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
    .select(
      'quotationCode customerName companyName items attachments status quotedAmount revisionNumber expectedDeliveryDate convertedOrderCode createdAt updatedAt'
    )
    .lean();

  if (!quotation) {
    return NextResponse.json({ error: 'No quotation found with this ID' }, { status: 404 });
  }

  return NextResponse.json({ success: true, quotation });
}

/**
 * Public POST: Submit a Request a Quotation (RFQ) with Spam Protection & Admin Email Notification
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
      attachments,
      message,
      expectedDeliveryDate,
      turnstileToken,
      website_url, // honeypot
    } = body;

    await dbConnect();

    const captchaCheck = await verifySpamAndCaptcha({
      turnstileToken,
      honeypot: website_url,
      remoteIp: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    });
    if (!captchaCheck.ok) {
      return NextResponse.json({ error: captchaCheck.error || 'Verification failed' }, { status: 400 });
    }

    if (!customerName?.trim() || !phone?.trim()) {
      return NextResponse.json({ error: 'Your name and phone number are required' }, { status: 400 });
    }

    const parsedItems = Array.isArray(items)
      ? items
          .filter((it: any) => it.productName?.trim())
          .map((it: any) => ({
            productId: it.productId || null,
            productName: String(it.productName).trim(),
            productImage: it.productImage ? String(it.productImage).trim() : '',
            quantity: Math.max(1, Number(it.quantity) || 1),
            customizationNote: it.customizationNote ? String(it.customizationNote).trim() : '',
            targetUnitPrice: it.targetUnitPrice ? Math.max(0, Number(it.targetUnitPrice)) : undefined,
          }))
      : [];

    if (parsedItems.length === 0) {
      return NextResponse.json({ error: 'Please specify at least one product for quotation' }, { status: 400 });
    }

    const parsedAttachments = Array.isArray(attachments)
      ? attachments
          .filter((a: any) => a?.url?.trim())
          .map((a: any) => ({
            name: String(a.name || 'Attachment').trim(),
            url: String(a.url).trim(),
            type: a.type || 'document',
            uploadedAt: new Date(),
          }))
      : [];

    const quotation = await Quotation.create({
      quotationCode: generateCode('QTN'),
      customerName: customerName.trim(),
      companyName: companyName?.trim() || '',
      phone: phone.trim(),
      email: email?.trim()?.toLowerCase() || '',
      address: address?.trim() || '',
      items: parsedItems,
      attachments: parsedAttachments,
      message: message?.trim() || '',
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
      status: 'Pending',
      revisionNumber: 1,
      revisions: [
        {
          version: 1,
          date: new Date(),
          status: 'Pending',
          items: parsedItems,
          adminNotes: 'Initial customer RFQ submission',
        },
      ],
    });

    // Fire-and-forget admin email notification
    notifyAdminByEmail(quotation).catch(() => {});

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

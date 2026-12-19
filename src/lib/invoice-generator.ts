import { format, isValid } from 'date-fns';

export function getSellingStoreInfo(order: any, settings?: any) {
  // 1. Direct explicit sellingStore from API
  if (order?.sellingStore && typeof order.sellingStore === 'object' && order.sellingStore.storeName) {
    return {
      isReseller: Boolean(order.sellingStore.isReseller),
      name: order.sellingStore.storeName,
      logoUrl: order.sellingStore.logoUrl || '',
      email: order.sellingStore.email || '',
      phone: order.sellingStore.phone || '',
      address: order.sellingStore.address || '',
      website: order.sellingStore.domain || '',
    };
  }

  const isFulfillment = Boolean(order?.shortId?.includes('-F'));
  const motherOrder = order?.motherOrderId;

  // 2. Fulfillment order: the selling store is the storefront reseller on the linked mother order
  let targetReseller: any = null;
  if (isFulfillment && motherOrder && typeof motherOrder === 'object') {
    targetReseller = (motherOrder.storefrontResellerId?.storeName ? motherOrder.storefrontResellerId : null)
      || (motherOrder.resellerId?.storeName ? motherOrder.resellerId : null);
  }

  // 3. Storefront order: direct storefront reseller or resellerId
  if (!targetReseller) {
    if (order?.storefrontResellerId && typeof order.storefrontResellerId === 'object' && order.storefrontResellerId.storeName) {
      targetReseller = order.storefrontResellerId;
    } else if (!isFulfillment && order?.resellerId && typeof order.resellerId === 'object' && order.resellerId.storeName) {
      targetReseller = order.resellerId;
    }
  }

  // 4. Fallback: Parse from systemNote (e.g. "Storefront Order (Imran)")
  let parsedNameFromNote = '';
  if (!targetReseller && order?.systemNote) {
    const match = order.systemNote.match(/Storefront Order \(([^ -)]+)/i);
    if (match && match[1]) {
      parsedNameFromNote = match[1];
    }
  }

  if (targetReseller && targetReseller.storeName) {
    const domain = targetReseller.customDomain || (targetReseller.subdomain ? `${targetReseller.subdomain}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'swapnobaz.com'}` : '');
    return {
      isReseller: true,
      name: targetReseller.storeName,
      logoUrl: targetReseller.logoUrl || '',
      email: targetReseller.contact?.email || '',
      phone: targetReseller.contact?.phone || targetReseller.pickupAddress?.phone || '',
      address: targetReseller.contact?.address || targetReseller.pickupAddress?.address || '',
      website: domain,
    };
  }

  if (parsedNameFromNote) {
    return {
      isReseller: true,
      name: parsedNameFromNote,
      logoUrl: '',
      email: '',
      phone: '',
      address: '',
      website: `${parsedNameFromNote.toLowerCase()}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'swapnobaz.com'}`,
    };
  }

  // 5. Default Mother Shop info
  return {
    isReseller: false,
    name: settings?.brandName || settings?.siteName || process.env.NEXT_PUBLIC_STORE_NAME || "SWAPNOBAZ",
    logoUrl: settings?.logoUrl || settings?.brandLogo || '',
    email: settings?.contact?.email || "swapnobaz@gmail.com",
    phone: settings?.contact?.phone || "+88013148177112",
    address: settings?.contact?.address || "Dhaka, Bangladesh.",
    website: process.env.NEXT_PUBLIC_ROOT_DOMAIN || "swapnobaz.com",
  };
}

export async function generateInvoicePDF(orderOrOrders: any | any[], settings: any, mode: 'download' | 'print' = 'download') {
  const orders = Array.isArray(orderOrOrders) ? orderOrOrders : [orderOrOrders];
  if (orders.length === 0) return;

  // Dynamic colors based on shadcn/tailwind config (HSL values usually)
  let primary = '#00D1B2';
  let primaryForeground = '#ffffff';
  let border = '#e2e8f0';
  let mutedForeground = '#64748b';
  let foreground = '#0f172a';
  let background = '#ffffff';

  if (typeof window !== 'undefined') {
    const rootStyle = getComputedStyle(document.documentElement);
    const getHsl = (varName: string, fallback: string) => {
      const val = rootStyle.getPropertyValue(varName).trim();
      if (!val) return fallback;
      if (val.startsWith('#') || val.includes('(')) return val;
      return `hsl(${val})`;
    };
    primary = getHsl('--primary', primary);
    primaryForeground = getHsl('--primary-foreground', primaryForeground);
    border = getHsl('--border', border);
    mutedForeground = getHsl('--muted-foreground', mutedForeground);
    foreground = getHsl('--foreground', foreground);
    background = getHsl('--background', background);
  }

  const invoicesHtml = orders.map((order, index) => {
    const store = getSellingStoreInfo(order, settings);
    const brandName = store.name;
    const brandEmail = store.email;
    const brandPhone = store.phone;
    const brandAddress = store.address;
    const brandWebsite = store.website;

    const invoiceId = order.orderNumber || order.shortId || order.orderId || String(order._id || "").slice(-8).toUpperCase();
    const createdAt = order.createdAt ? new Date(order.createdAt) : null;
    const formattedDate = createdAt && isValid(createdAt) ? format(createdAt, "dd MMM yyyy") : "N/A";

    const items = Array.isArray(order.items) ? order.items : [];
    const subtotalRaw = items.reduce((acc: number, item: any) => {
      const price = item.price !== undefined ? Number(item.price) : Number(item.retailPrice) || 0;
      const quantity = Number(item.quantity) || 0;
      return acc + price * quantity;
    }, 0);
    const subtotal = Number.isFinite(subtotalRaw) ? subtotalRaw : 0;
    const deliveryCharge = order.deliveryCharge !== undefined
      ? Number(order.deliveryCharge) || 0
      : (order.shippingCharge !== undefined ? Number(order.shippingCharge) || 0 : Math.max(0, (Number(order.totalAmount || order.total) || 0) - subtotal));
    const couponDiscount = Number(order.couponDiscountAmount || order.couponDiscount) || 0;
    const walletUsed = Number(order.walletAmountUsed) || 0;
    const totalAmount = Math.round(
      order.totalAmount !== undefined 
        ? Number(order.totalAmount) - couponDiscount - walletUsed 
        : (order.total !== undefined ? Number(order.total) : subtotal + deliveryCharge - couponDiscount - walletUsed)
    );

    const customerName = order.shippingAddress?.fullName || order.customerName || order.customer?.name || "Customer";
    const customerStreet = order.shippingAddress?.street || order.customer?.address?.street || "";
    const customerCityRaw = String(order.shippingAddress?.city || order.customer?.address?.city || "").trim();
    const customerCity = customerCityRaw && customerCityRaw !== 'Inside Dhaka' && customerCityRaw !== 'Outside Dhaka' ? customerCityRaw : "";
    const customerZipRaw = String(order.shippingAddress?.zipCode || order.customer?.address?.zipCode || "").trim();
    const customerZip = customerZipRaw && customerZipRaw !== '0000' ? customerZipRaw : "";
    const customerCityZipLine = [customerCity, customerZip].filter(Boolean).join(', ');
    const customerPhone = order.shippingAddress?.phone || order.customerPhone || order.customer?.phone || "";

    const isPaid = String(order.paymentStatus || '').toLowerCase() === 'paid';
    const paymentBadgeHtml = `<div class="pay-badge ${isPaid ? 'paid' : 'due'}">${isPaid ? '✓ PAID' : '● DUE'}</div>`;

    return `
      <div class="invoice-container" style="${index < orders.length - 1 ? 'page-break-after: always; break-after: page;' : ''}">
        <div class="header">
          <div class="brand-logo-container">
            <div class="brand-logo">${brandName}</div>
            <div class="brand-details">
              ${brandAddress ? `<div>${brandAddress}</div>` : ''}
              <div>
                ${brandEmail ? `Email: ${brandEmail}` : ''}
                ${brandEmail && brandPhone ? ' | ' : ''}
                ${brandPhone ? `Phone: ${brandPhone}` : ''}
              </div>
              ${brandWebsite ? `<div>Web: ${brandWebsite}</div>` : ''}
            </div>
          </div>
          <div class="header-right">
            <h1 class="invoice-title">INVOICE</h1>
            ${paymentBadgeHtml}
          </div>
        </div>

        <div class="details-grid">
          <div class="bill-to">
            <h3>Bill To</h3>
            <p><strong>${customerName}</strong></p>
            ${customerStreet ? `<p>${customerStreet}</p>` : ''}
            ${customerCityZipLine ? `<p>${customerCityZipLine}</p>` : ''}
            <p>Phone: ${customerPhone}</p>
          </div>
          <div class="order-info">
            <h3>Order Info</h3>
            <div class="info-row">
              <span class="info-label">Invoice #</span>
              <span>${invoiceId}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Date</span>
              <span>${formattedDate}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Payment</span>
              <span>${order.paymentMethod || "N/A"}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Status</span>
              <span>${order.status || "Pending"}</span>
            </div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 50px;">#</th>
              <th>Product</th>
              <th class="text-center" style="width: 80px;">Qty</th>
              <th class="text-right" style="width: 120px;">Unit Price</th>
              <th class="text-right" style="width: 120px;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((item: any, idx: number) => {
              const unitPrice = item.price !== undefined ? Number(item.price) : Number(item.retailPrice) || 0;
              return `
              <tr>
                <td>${idx + 1}</td>
                <td>
                  <strong>${item.name}</strong>
                  ${item.color || item.size ? `<br><small style="color: var(--muted-foreground)">Color: ${item.color || 'N/A'} | Size: ${item.size || 'N/A'}</small>` : ''}
                </td>
                <td class="text-center">${item.quantity}</td>
                <td class="text-right">৳${Math.round(unitPrice)}</td>
                <td class="text-right">৳${Math.round(unitPrice * item.quantity)}</td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>

        <div class="totals-container">
          <div class="totals-box">
            <div class="total-row">
              <span>Subtotal:</span>
              <span>৳${Math.round(subtotal)}</span>
            </div>
            <div class="total-row">
              <span>Shipping Charge:</span>
              <span>৳${Math.round(deliveryCharge)}</span>
            </div>
            <div class="total-row" style="${couponDiscount > 0 ? 'color: var(--foreground);' : ''}">
              <span>Coupon Discount:</span>
              <span>${couponDiscount > 0 ? `- ৳${Math.round(couponDiscount)}` : '৳0'}</span>
            </div>
            <div class="total-row" style="${walletUsed > 0 ? 'color: var(--foreground);' : ''}">
              <span>Loyalty Discount:</span>
              <span>${walletUsed > 0 ? `- ৳${Math.round(walletUsed)}` : '৳0'}</span>
            </div>
            <div class="total-row grand-total">
              <span>Total Amount:</span>
              <span>৳${totalAmount}</span>
            </div>
          </div>
        </div>

        <div class="footer">
          <div>Thank you for choosing <strong>${brandName}</strong>! <span style="margin: 0 6px;">|</span> This is a computer-generated invoice.</div>
        </div>
      </div>
    `;
  }).join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Invoice Print</title>
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          :root {
            --primary: ${primary};
            --primary-foreground: ${primaryForeground};
            --border: ${border};
            --muted-foreground: ${mutedForeground};
            --foreground: ${foreground};
            --background: ${background};
            --primary-dark: color-mix(in srgb, var(--primary) 70%, black);
            --primary-tint: color-mix(in srgb, var(--primary) 8%, var(--background));
            --primary-soft: color-mix(in srgb, var(--primary) 30%, var(--background));
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: 'Inter', 'Noto Sans Bengali', sans-serif;
            margin: 0;
            padding: 20px;
            color: var(--foreground);
            background-color: var(--background);
            font-size: 14px;
            line-height: 1.5;
          }
          .invoice-container {
            max-width: 800px;
            margin: 0 auto;
            background: var(--background);
            padding: 20px;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .invoice-container {
            border-radius: 8px;
            display: flex;
            flex-direction: column;
            min-height: 262mm;
          }
          .header-right {
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            gap: 10px;
          }
          .pay-badge {
            display: inline-block;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 1.5px;
            padding: 5px 16px;
            border-radius: 999px;
            border: 2px solid var(--primary-foreground);
          }
          .pay-badge.paid {
            background: var(--primary-foreground);
            color: var(--primary);
          }
          .pay-badge.due {
            background: transparent;
            color: var(--primary-foreground);
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            background: linear-gradient(135deg, var(--primary), var(--primary-dark));
            color: var(--primary-foreground);
            border-radius: 10px;
            padding: 22px 24px;
            margin-bottom: 24px;
          }
          .brand-logo-container {
            display: flex;
            flex-direction: column;
          }
          .brand-logo {
            font-size: 26px;
            font-weight: 700;
            color: var(--primary-foreground);
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 6px;
          }
          .brand-details {
            font-size: 12px;
            color: var(--primary-foreground);
          }
          .invoice-title {
            font-size: 30px;
            font-weight: 700;
            letter-spacing: 3px;
            color: var(--primary-foreground);
            text-align: right;
            margin: 0;
          }
          .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 30px;
          }
          .bill-to, .order-info {
            background: var(--primary-tint);
            border-left: 4px solid var(--primary);
            border-radius: 8px;
            padding: 14px 16px;
          }
          .bill-to h3, .order-info h3 {
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin: 0 0 10px 0;
            color: var(--primary);
          }
          .bill-to p, .order-info p {
            margin: 4px 0;
          }
          .info-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 4px;
          }
          .info-label {
            font-weight: 600;
            color: var(--muted-foreground);
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
          }
          th {
            background: linear-gradient(135deg, var(--primary), var(--primary-dark));
            color: var(--primary-foreground);
            text-align: left;
            padding: 11px 10px;
            font-size: 12px;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          }
          th:first-child { border-top-left-radius: 8px; }
          th:last-child { border-top-right-radius: 8px; }
          td {
            padding: 12px 10px;
            border-bottom: 1px solid var(--border);
          }
          tbody tr:nth-child(even) td {
            background: var(--primary-tint);
          }
          .text-right {
            text-align: right;
          }
          .text-center {
            text-align: center;
          }
          .totals-container {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 40px;
          }
          .totals-box {
            width: 300px;
            background: var(--primary-tint);
            border: 1px solid var(--primary-soft);
            border-radius: 10px;
            padding: 10px 14px;
          }
          .total-row {
            display: flex;
            justify-content: space-between;
            padding: 6px 0;
            font-size: 13px;
          }
          .total-row.grand-total {
            background: linear-gradient(135deg, var(--primary), var(--primary-dark));
            color: var(--primary-foreground);
            border-radius: 8px;
            font-size: 16px;
            font-weight: 700;
            padding: 10px 12px;
            margin-top: 8px;
          }
          .footer {
            text-align: center;
            font-size: 11px;
            color: var(--muted-foreground);
            background: var(--primary-tint);
            border-bottom: 4px solid var(--primary);
            border-radius: 8px;
            padding: 12px 20px;
            white-space: nowrap;
            margin-top: auto;
          }
          .footer strong { color: var(--primary); }
          @media print {
            body {
              padding: 0;
            }
            .invoice-container {
              padding: 0;
              max-width: 100%;
              min-height: 266mm;
            }
            @page {
              size: A4;
              margin: 15mm;
            }
          }
        </style>
      </head>
      <body>
        ${invoicesHtml}
      </body>
    </html>
  `;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    
    let hasPrinted = false;
    const triggerPrint = () => {
      if (hasPrinted) return;
      hasPrinted = true;
      printWindow.focus();
      if (mode === 'print') {
        printWindow.onafterprint = () => {
          try {
            printWindow.close();
          } catch (e) {}
        };
      }
      printWindow.print();
    };

    printWindow.onload = triggerPrint;
    
    setTimeout(() => {
      if (!hasPrinted) {
        triggerPrint();
      }
    }, 500);
  }
}

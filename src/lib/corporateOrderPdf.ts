/**
 * Printable / Save-as-PDF Document Generator for MAGPIE:
 * 1. Corporate Order Invoice PDF
 * 2. Money Receipt PDF
 * 3. Delivery Challan PDF (Partial & Final)
 * 4. Corporate Quotation (RFQ) PDF
 */

const fmt = (n: number) =>
  `৳${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function openPrintableWindow(title: string, bodyHtml: string) {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=900,height=750');
  if (!win) {
    alert('Please allow pop-ups to generate PDF documents.');
    return;
  }

  win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; margin: 0; padding: 32px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 24px; font-weight: 800; letter-spacing: 0.5px; }
    .sub { font-size: 12px; color: #4b5563; margin-top: 4px; }
    .doc-title { text-align: right; }
    .doc-title h2 { margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 1px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; font-size: 13px; }
    .box { border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px; }
    .box h4 { margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; color: #6b7280; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
    th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
    th { background: #f9fafb; font-weight: 600; font-size: 12px; }
    .right { text-align: right; }
    .totals { width: 320px; margin-left: auto; font-size: 13px; }
    .totals tr td { border: none; padding: 5px 8px; }
    .totals tr.grand td { border-top: 2px solid #111827; font-weight: 700; font-size: 15px; padding-top: 8px; }
    .signatures { display: flex; justify-content: space-between; margin-top: 64px; font-size: 12px; }
    .sig { width: 200px; text-align: center; border-top: 1px solid #111827; padding-top: 6px; }
    .no-print { text-align: right; margin-bottom: 16px; }
    .btn { background: #111827; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 13px; }
    @media print { .no-print { display: none; } body { padding: 12px; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  ${bodyHtml}
</body>
</html>`);
  win.document.close();
}

export function generateCorporateInvoicePdf(order: any, brandName = 'MAGPIE') {
  const rows = (order.items || [])
    .map(
      (it: any, idx: number) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${it.productName}${it.sku ? ` <small>(${it.sku})</small>` : ''}</td>
        <td class="right">${it.quantity}</td>
        <td class="right">${fmt(it.sellingPrice)}</td>
        <td class="right">${fmt(it.lineSalesTotal)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <div class="brand">${brandName}</div>
        <div class="sub">Corporate Gift Items & Merchandising Solutions</div>
      </div>
      <div class="doc-title">
        <h2>Corporate Invoice</h2>
        <div class="sub">Invoice #: <strong>${order.orderCode}</strong></div>
        <div class="sub">Date: ${new Date(order.orderDate).toLocaleDateString()}</div>
      </div>
    </div>
    <div class="meta">
      <div class="box">
        <h4>Bill To</h4>
        <div><strong>${order.companyName || order.customerName}</strong></div>
        <div>Attn: ${order.customerName}</div>
        <div>Phone: ${order.customerPhone}</div>
        ${order.customerEmail ? `<div>Email: ${order.customerEmail}</div>` : ''}
        ${order.customerAddress ? `<div>Address: ${order.customerAddress}</div>` : ''}
      </div>
      <div class="box">
        <h4>Order Summary</h4>
        <div>Status: <strong>${order.status}</strong></div>
        ${order.quotationCode ? `<div>Quotation Ref: ${order.quotationCode}</div>` : ''}
        ${order.deliveryDate ? `<div>Delivery Date: ${new Date(order.deliveryDate).toLocaleDateString()}</div>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Item Description</th>
          <th class="right">Qty</th>
          <th class="right">Unit Price</th>
          <th class="right">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <table class="totals">
      <tr><td>Subtotal</td><td class="right">${fmt(order.totalSales)}</td></tr>
      ${order.vatAmount ? `<tr><td>VAT/Tax (${order.vatPercent || 0}%)</td><td class="right">${fmt(order.vatAmount)}</td></tr>` : ''}
      ${Number(order.previousDue || 0) > 0 ? `<tr><td>Previous Due</td><td class="right">${fmt(order.previousDue)}</td></tr>` : ''}
      ${Number(order.previousDue || 0) > 0 ? `<tr><td><strong>Grand Total</strong></td><td class="right"><strong>${fmt((Number(order.totalSales) || 0) + (Number(order.previousDue) || 0))}</strong></td></tr>` : ''}
      <tr><td>Paid / Advance</td><td class="right">${fmt(order.customerPaid)}</td></tr>
      <tr class="grand"><td>Amount Due</td><td class="right">${fmt(Math.max(0, (Number(order.totalSales) || 0) + (Number(order.previousDue) || 0) - (Number(order.customerPaid) || 0)))}</td></tr>
    </table>
    <div class="signatures">
      <div class="sig">Customer Signature</div>
      <div class="sig">Authorized Signature (${brandName})</div>
    </div>
  `;

  openPrintableWindow(`Invoice-${order.orderCode}`, html);
}

export function generateMoneyReceiptPdf(order: any, payment?: any, brandName = 'MAGPIE') {
  const receiptNo = payment?.receiptCode || `RCP-${order.orderCode}`;
  const paidDate = payment?.date ? new Date(payment.date).toLocaleDateString() : new Date().toLocaleDateString();
  const amount = payment ? payment.amount : order.customerPaid;
  const method = payment?.method || 'Bank / Cash';
  const typeLabel = payment?.type ? payment.type.toUpperCase() : 'PAYMENT';

  const html = `
    <div class="header">
      <div>
        <div class="brand">${brandName}</div>
        <div class="sub">Official Money Receipt</div>
      </div>
      <div class="doc-title">
        <h2>Money Receipt</h2>
        <div class="sub">Receipt #: <strong>${receiptNo}</strong></div>
        <div class="sub">Date: ${paidDate}</div>
      </div>
    </div>
    <div class="box" style="margin-bottom: 20px; font-size: 14px; line-height: 1.8;">
      <div><strong>Received With Thanks From:</strong> ${order.companyName ? `${order.companyName} (${order.customerName})` : order.customerName}</div>
      <div><strong>Phone:</strong> ${order.customerPhone}</div>
      <div><strong>Against Order #:</strong> ${order.orderCode}</div>
      <div><strong>Payment Type:</strong> ${typeLabel} &nbsp;|&nbsp; <strong>Method:</strong> ${method} ${payment?.reference ? `(${payment.reference})` : ''}</div>
      <div><strong>Amount Received:</strong> <span style="font-size: 18px; font-weight: 800;">${fmt(amount)}</span></div>
      ${payment?.note ? `<div><strong>Note:</strong> ${payment.note}</div>` : ''}
    </div>
    <table class="totals">
      <tr><td>Total Order Value</td><td class="right">${fmt(order.totalSales)}</td></tr>
      ${Number(order.previousDue || 0) > 0 ? `<tr><td>Previous Due</td><td class="right">${fmt(order.previousDue)}</td></tr>` : ''}
      ${Number(order.previousDue || 0) > 0 ? `<tr><td><strong>Grand Total</strong></td><td class="right"><strong>${fmt((Number(order.totalSales) || 0) + (Number(order.previousDue) || 0))}</strong></td></tr>` : ''}
      <tr><td>Total Paid To Date</td><td class="right">${fmt(order.customerPaid)}</td></tr>
      <tr class="grand"><td>Remaining Due</td><td class="right">${fmt(Math.max(0, (Number(order.totalSales) || 0) + (Number(order.previousDue) || 0) - (Number(order.customerPaid) || 0)))}</td></tr>
    </table>
    <div class="signatures">
      <div class="sig">Depositor Signature</div>
      <div class="sig">Received By (${brandName})</div>
    </div>
  `;

  openPrintableWindow(`MoneyReceipt-${receiptNo}`, html);
}

export function generateDeliveryChallanPdf(order: any, delivery?: any, brandName = 'MAGPIE') {
  const challanNo = delivery?.challanCode || `CHL-${order.orderCode}`;
  const delDate = delivery?.date ? new Date(delivery.date).toLocaleDateString() : new Date().toLocaleDateString();
  const items = delivery?.items || (order.items || []).map((i: any) => ({ productName: i.productName, quantityDelivered: i.quantity }));

  const rows = items
    .map(
      (it: any, idx: number) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${it.productName}</td>
        <td class="right">${it.quantityDelivered}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <div class="brand">${brandName}</div>
        <div class="sub">Delivery Challan (${delivery?.status || 'Final'} Delivery)</div>
      </div>
      <div class="doc-title">
        <h2>Delivery Challan</h2>
        <div class="sub">Challan #: <strong>${challanNo}</strong></div>
        <div class="sub">Date: ${delDate}</div>
      </div>
    </div>
    <div class="meta">
      <div class="box">
        <h4>Deliver To</h4>
        <div><strong>${order.companyName || order.customerName}</strong></div>
        <div>Receiver: ${delivery?.receiverName || order.customerName}</div>
        <div>Phone: ${order.customerPhone}</div>
        ${order.customerAddress ? `<div>Address: ${order.customerAddress}</div>` : ''}
      </div>
      <div class="box">
        <h4>Dispatch Details</h4>
        <div>Order Ref: <strong>${order.orderCode}</strong></div>
        ${delivery?.courierOrVehicle ? `<div>Transport / Courier: ${delivery.courierOrVehicle}</div>` : ''}
        ${delivery?.notes ? `<div>Notes: ${delivery.notes}</div>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Product / Gift Item</th>
          <th class="right">Delivered Quantity</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="signatures">
      <div class="sig">Received in Good Condition</div>
      <div class="sig">Dispatched By (${brandName})</div>
    </div>
  `;

  openPrintableWindow(`DeliveryChallan-${challanNo}`, html);
}

export function generateQuotationPdf(quotation: any, brandName = 'MAGPIE') {
  const rows = (quotation.items || [])
    .map(
      (it: any, idx: number) => `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <strong>${it.productName}</strong>
          ${it.customizationNote ? `<div style="font-size:11px;color:#4b5563;">${it.customizationNote}</div>` : ''}
        </td>
        <td class="right">${it.quantity}</td>
        <td class="right">${it.targetUnitPrice ? fmt(it.targetUnitPrice) : 'TBD'}</td>
        <td class="right">${it.targetUnitPrice ? fmt(it.targetUnitPrice * it.quantity) : 'TBD'}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <div class="brand">${brandName}</div>
        <div class="sub">Official Corporate Gift Quotation (RFQ)</div>
      </div>
      <div class="doc-title">
        <h2>Quotation</h2>
        <div class="sub">Ref #: <strong>${quotation.quotationCode}</strong> ${quotation.revisionNumber ? `(Rev v${quotation.revisionNumber})` : ''}</div>
        <div class="sub">Date: ${new Date(quotation.createdAt || Date.now()).toLocaleDateString()}</div>
      </div>
    </div>
    <div class="meta">
      <div class="box">
        <h4>Prepared For</h4>
        <div><strong>${quotation.companyName || quotation.customerName}</strong></div>
        <div>Attn: ${quotation.customerName}</div>
        <div>Phone: ${quotation.phone}</div>
        ${quotation.email ? `<div>Email: ${quotation.email}</div>` : ''}
        ${quotation.address ? `<div>Address: ${quotation.address}</div>` : ''}
      </div>
      <div class="box">
        <h4>Quotation Details</h4>
        <div>Status: <strong>${quotation.status}</strong></div>
        ${quotation.expectedDeliveryDate ? `<div>Expected Delivery: ${new Date(quotation.expectedDeliveryDate).toLocaleDateString()}</div>` : ''}
        ${quotation.quotedAmount ? `<div>Quoted Total: <strong>${fmt(quotation.quotedAmount)}</strong></div>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Product & Customization</th>
          <th class="right">Qty</th>
          <th class="right">Unit Price</th>
          <th class="right">Line Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${quotation.adminNotes ? `<div class="box"><h4>Terms & Remarks</h4><div>${quotation.adminNotes}</div></div>` : ''}
    <div class="signatures">
      <div class="sig">Client Approval</div>
      <div class="sig">Prepared By (${brandName})</div>
    </div>
  `;

  openPrintableWindow(`Quotation-${quotation.quotationCode}`, html);
}

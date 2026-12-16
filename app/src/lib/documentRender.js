// =====================================================================
// EXACT PORT of the printable invoice/quote renderer from the verified
// app/index.html (root). Do not modify this file's markup, class names,
// or CSS — the printed document must stay pixel-identical to the
// original. Only the surrounding editor chrome may be redesigned.
// =====================================================================

export function formatCurrency(val) {
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(val || 0);
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-AU');
}

export function parseNumber(value) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

export function esc(value) {
  return (value === null || value === undefined ? '' : String(value))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function calculateTotals(formData) {
  const subtotal = formData.lineItems.reduce(
    (sum, it) => sum + parseNumber(it.qty) * parseNumber(it.price),
    0
  );
  const gst = formData.gstRegistered ? subtotal * 0.1 : 0;
  return { subtotal, gst, total: subtotal + gst };
}

function logoSrcFor(logo) {
  if (!logo) return '';
  return logo.indexOf('data:') === 0 ? logo : encodeURI(logo);
}

export function renderDocumentHTML({ selectedTemplate, theme, formData, bizSettings, logo, docType }) {
  const totals = calculateTotals(formData);
  const filteredItems = formData.lineItems.filter((item) => item.desc || item.price > 0);
  const layoutClass = `layout-${selectedTemplate}`;
  const t = theme;
  const f = formData;
  const b = bizSettings;
  let headerContent = '';

  if (selectedTemplate === 'professional') {
    headerContent = `
        <div class="doc-header" style="border-color: ${t.primary};">
            <div class="brand-side">
                ${logo ? `<img src="${logoSrcFor(logo)}" alt="Logo" class="brand-logo">` : ''}
                <div class="brand-text">
                    <h1 style="color: ${t.primary};">${esc(b.bizName)}</h1>
                </div>
            </div>
            <div class="meta-side" style="text-align: right;">
                <h2 style="font-size: 2rem; color: ${t.secondary}; margin-bottom: 1rem; font-weight: 800; letter-spacing: 2px;">${docType.toUpperCase()}</h2>
                <div style="font-size: 0.9rem; line-height: 1.8;">
                    <div><strong style="color: ${t.primary};">No:</strong> ${esc(f.docNumber)}</div>
                    <div><strong style="color: ${t.primary};">Date:</strong> ${formatDate(f.docDate)}</div>
                    ${docType === 'invoice' && f.dueDate ? `<div><strong style="color: ${t.primary};">Due:</strong> ${formatDate(f.dueDate)}</div>` : ''}
                </div>
            </div>
        </div>
    `;
  } else if (selectedTemplate === 'modern') {
    headerContent = `
        <div class="doc-header" style="--primary: ${t.primary}; --secondary: ${t.secondary};">
            <div style="display: flex; align-items: center; gap: 1.5rem;">
                ${logo ? `<img src="${logoSrcFor(logo)}" alt="Logo" class="brand-logo">` : ''}
                <div class="brand-text">
                    <h1>${esc(b.bizName)}</h1>
                    <div style="font-size: 1.5rem; font-weight: 800; letter-spacing: 2px; opacity: 0.9;">${docType.toUpperCase()}</div>
                </div>
            </div>
            <div style="text-align: right; font-size: 0.9rem; line-height: 1.8;">
                <div><strong>No:</strong> ${esc(f.docNumber)}</div>
                <div><strong>Date:</strong> ${formatDate(f.docDate)}</div>
                ${docType === 'invoice' && f.dueDate ? `<div><strong>Due:</strong> ${formatDate(f.dueDate)}</div>` : ''}
            </div>
        </div>
    `;
  } else {
    headerContent = `
        <div class="doc-header">
            ${logo ? `<img src="${logoSrcFor(logo)}" alt="Logo" class="brand-logo">` : ''}
            <div class="brand-text">
                <h1 style="color: ${t.primary};">${esc(b.bizName)}</h1>
                <div style="font-size: 1.5rem; font-weight: 800; letter-spacing: 2px; color: ${t.secondary}; margin: 0.5rem 0;">${docType.toUpperCase()}</div>
                <div style="font-size: 0.9rem; color: #64748b;">
                    ${esc(f.docNumber)} • ${formatDate(f.docDate)}
                    ${docType === 'invoice' && f.dueDate ? ` • Due: ${formatDate(f.dueDate)}` : ''}
                </div>
            </div>
        </div>
    `;
  }

  return `
        <div class="preview-container">
            <div class="document ${layoutClass}">
                ${headerContent}

                <div class="contacts">
                    <div class="contact-box">
                        <div class="contact-label" style="color: ${t.primary};">FROM</div>
                        ${b.bizAddress ? `<div>${esc(b.bizAddress)}</div>` : ''}
                        ${b.bizABN ? `<div>ABN: ${esc(b.bizABN)}</div>` : ''}
                        ${b.bizPhone ? `<div>${esc(b.bizPhone)}</div>` : ''}
                        ${b.bizEmail ? `<div>${esc(b.bizEmail)}</div>` : ''}
                    </div>
                    <div class="contact-box">
                        <div class="contact-label" style="color: ${t.primary};">BILL TO</div>
                        <strong>${esc(f.clientName || 'Client Name')}</strong>
                        ${f.clientAddress ? `<div>${esc(f.clientAddress).replace(/\n/g, '<br>')}</div>` : ''}
                        ${f.clientEmail ? `<div>${esc(f.clientEmail)}</div>` : ''}
                        ${f.clientPhone ? `<div>${esc(f.clientPhone)}</div>` : ''}
                    </div>
                </div>

                ${f.clientRef ? `
                    <div style="padding: 1rem; margin-bottom: 2rem; border-radius: 0.5rem; background: ${t.secondary}15; border-left: 4px solid ${t.secondary};">
                        <strong>Project:</strong> ${esc(f.clientRef)}
                    </div>
                ` : ''}

                <table class="invoice-table">
                    <thead>
                        <tr>
                            <th style="color: ${t.primary}; border-color: ${t.primary};">DESCRIPTION</th>
                            <th class="text-right" style="color: ${t.primary}; border-color: ${t.primary};">QTY</th>
                            <th class="text-right" style="color: ${t.primary}; border-color: ${t.primary};">PRICE</th>
                            <th class="text-right" style="color: ${t.primary}; border-color: ${t.primary};">TOTAL</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filteredItems.map(item => `
                            <tr>
                                <td>${esc(item.desc)}</td>
                                <td class="text-right">${esc(item.qty)}</td>
                                <td class="text-right">${formatCurrency(item.price)}</td>
                                <td class="text-right">${formatCurrency(parseNumber(item.qty) * parseNumber(item.price))}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="3" class="text-right">Subtotal:</td>
                            <td class="text-right">${formatCurrency(totals.subtotal)}</td>
                        </tr>
                        ${formData.gstRegistered ? `
                            <tr>
                                <td colspan="3" class="text-right">GST (10%):</td>
                                <td class="text-right">${formatCurrency(totals.gst)}</td>
                            </tr>
                        ` : ''}
                        <tr class="total-row">
                            <td colspan="3" class="text-right" style="color: ${t.primary}; border-color: ${t.primary};">TOTAL AUD:</td>
                            <td class="text-right" style="color: ${t.primary}; border-color: ${t.primary};">${formatCurrency(totals.total)}</td>
                        </tr>
                    </tfoot>
                </table>

                <div class="doc-footer">
                    <div>
                        <h4 style="color: ${t.primary}; font-size: 0.9rem; font-weight: 700; margin-bottom: 0.5rem;">Notes</h4>
                        <p style="font-size: 0.85rem; color: #64748b; line-height: 1.8;">${esc(f.notes)}</p>
                    </div>
                    <div style="padding: 1rem; border-radius: 0.5rem; background: ${t.secondary}10;">
                        <h4 style="color: ${t.primary}; font-size: 0.9rem; font-weight: 700; margin-bottom: 0.5rem;">Payment Details</h4>
                        <div style="font-size: 0.85rem; line-height: 1.8;">
                            ${b.bankName ? `Acc Name: ${esc(b.bankName)}<br>` : ''}
                            ${b.bankBSB ? `BSB: ${esc(b.bankBSB)}<br>` : ''}
                            ${b.bankAcc ? `Acc No: ${esc(b.bankAcc)}` : ''}
                        </div>
                    </div>
                </div>

                <div style="text-align: center; font-size: 0.75rem; color: #94a3b8; margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #f1f5f9;">
                    ${[b.bizEmail, b.bizPhone, b.bizWeb].filter(Boolean).map(esc).join(' | ')}
                    ${b.bizABN ? `<br>ABN: ${esc(b.bizABN)}` : ''}
                </div>
            </div>
        </div>
    `;
}

// Exact CSS from the original document renderer (section 8 of app/index.html),
// unmodified, plus the identical body-level font/line-height it was authored
// against so the printed output stays pixel-identical.
export const DOCUMENT_CSS = `
.cva-document-scope {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #1e293b;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
}

.preview-container {
    max-width: 850px;
    margin: 0 auto;
    background: white;
    box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    border-radius: 0.5rem;
}

.document {
    padding: 3rem;
}

/* Layout 1: Professional */
.layout-professional .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    margin-bottom: 3rem;
    padding-bottom: 2rem;
    border-bottom: 3px solid;
}

.layout-professional .brand-logo {
    width: 120px;
    height: 120px;
    object-fit: contain;
    margin-bottom: 1rem;
}

.layout-professional .brand-text h1 {
    font-size: 2.5rem;
    margin-bottom: 0.25rem;
    font-weight: 800;
}

/* Layout 2: Modern */
.layout-modern .doc-header {
    background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%);
    margin: -3rem -3rem 2rem -3rem;
    padding: 3rem;
    color: white;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.layout-modern .brand-logo {
    width: 100px;
    height: 100px;
    object-fit: contain;
    background: white;
    padding: 0.5rem;
    border-radius: 0.5rem;
}

.layout-modern .brand-text h1 {
    font-size: 2rem;
    color: white;
    margin-bottom: 0.5rem;
}

/* Layout 3: Minimal */
.layout-minimal .doc-header {
    text-align: center;
    margin-bottom: 3rem;
    padding-bottom: 2rem;
    border-bottom: 1px solid #e2e8f0;
}

.layout-minimal .brand-logo {
    width: 80px;
    height: 80px;
    object-fit: contain;
    margin: 0 auto 1rem;
    display: block;
}

.layout-minimal .brand-text h1 {
    font-size: 2rem;
    margin-bottom: 0.5rem;
}

/* Common Document Styles */
.contacts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
    margin-bottom: 2rem;
}

.contact-box {
    font-size: 0.9rem;
    line-height: 1.6;
}

.contact-label {
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: #94a3b8;
    font-weight: 700;
    margin-bottom: 0.5rem;
}

.invoice-table {
    width: 100%;
    border-collapse: collapse;
    margin: 2rem 0;
}

.invoice-table thead th {
    text-align: left;
    padding: 1rem 0.5rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 1px;
    font-weight: 700;
    border-bottom: 2px solid;
}

.invoice-table tbody td {
    padding: 1rem 0.5rem;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.9rem;
}

.invoice-table .text-right {
    text-align: right;
}

.invoice-table tfoot td {
    padding: 0.75rem 0.5rem;
    font-weight: 600;
}

.invoice-table .total-row td {
    padding-top: 1rem;
    border-top: 2px solid;
    font-size: 1.1rem;
    font-weight: 700;
}

.doc-footer {
    display: grid;
    grid-template-columns: 1.5fr 1fr;
    gap: 2rem;
    padding-top: 2rem;
    border-top: 1px solid #e2e8f0;
    margin-top: 2rem;
}

@media print {
    body * { visibility: hidden; }
    .preview-container, .preview-container * { visibility: visible; }
    .preview-container {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        margin: 0;
        box-shadow: none !important;
        border-radius: 0 !important;
    }
    .preview-toolbar { display: none !important; }
}
`;

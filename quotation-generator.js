/**
 * Creative Souls 3D - Quotation Generator & PDF Export
 * Builds itemized customer quotations with Quotation ID, customer details,
 * product specifications, catalog quick-add, live A4 preview, and PDF export.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.QuotationGenerator = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'cs3d_admin_quotation_draft_v1';
  const SAVED_QUOTATIONS_STORAGE_KEY = 'cs3d_admin_saved_quotations_v1';

  const DEFAULT_TERMS = [
    '1. This quotation is valid for 24 hours from the date of creation. Prices may change after that.',
    '2. Custom 3D prints begin production after advance payment & design approval.',
    '3. Minor layer lines are natural to FDM/SLA 3D printing.'
  ].join('\n');

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function formatInr(value) {
    const num = Number(value) || 0;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    }).format(num);
  }

  function toIsoDate(date) {
    const d = date instanceof Date ? date : new Date(date);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function addDaysIso(isoDate, days) {
    const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
    if (Number.isNaN(base.getTime())) return toIsoDate(new Date());
    base.setDate(base.getDate() + Number(days || 0));
    return toIsoDate(base);
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '-';
    const d = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return String(isoDate);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function toIsoTime(date) {
    const d = date instanceof Date ? date : new Date(date);
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${min}`;
  }

  function formatDisplayDateTime(isoDate, isoTime) {
    const datePart = formatDisplayDate(isoDate);
    if (!isoTime) return datePart;
    const match = /^(\d{2}):(\d{2})/.exec(String(isoTime).trim());
    if (!match) return `${datePart} ${isoTime}`;
    const hours24 = Number(match[1]);
    const mins = match[2];
    const period = hours24 >= 12 ? 'PM' : 'AM';
    const hours12 = hours24 % 12 || 12;
    return `${datePart}, ${String(hours12).padStart(2, '0')}:${mins} ${period}`;
  }

  function generateQuotationId(date) {
    const d = date instanceof Date ? date : new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `CS3D-QT-${stamp}-${rand}`;
  }

  function createDefaultItem(overrides) {
    return Object.assign(
      {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: 'Custom 3D Printed Part',
        specs: 'PLA+ · 0.2mm Layer · 20% Infill',
        sku: '',
        qty: 1,
        unitPrice: 499,
        discountPct: 0,
        imageUrl: '',
        bulkRates: ''
      },
      overrides || {}
    );
  }

  function createDefaultState() {
    const now = new Date();
    const today = toIsoDate(now);
    const nowTime = toIsoTime(now);
    return {
      quotationId: generateQuotationId(now),
      mode: 'quotation',
      bulkImageLayout: 'grid',
      bulkImageSize: 'large',
      bulkProductLayout: 'list',
      status: 'Sent to Client',
      issueDate: today,
      issueTime: nowTime,
      reference: '',
      accentColor: '#f59e0b',
      preparedBy: 'Creative Souls 3D',
      customer: {
        name: '',
        company: '',
        phone: '',
        email: '',
        address: '',
        gstin: ''
      },
      items: [createDefaultItem()],
      shipping: 0,
      extraDiscount: 0,
      taxRate: 0,
      paymentTerms: '50% Advance on confirmation, 50% prior to dispatch.',
      notes: DEFAULT_TERMS
    };
  }

  function computeLineTotal(item) {
    const qty = Math.max(0, Number(item?.qty) || 0);
    const unitPrice = Math.max(0, Number(item?.unitPrice) || 0);
    const discountPct = Math.min(100, Math.max(0, Number(item?.discountPct) || 0));
    const gross = qty * unitPrice;
    const net = gross * (1 - discountPct / 100);
    return Math.round(net * 100) / 100;
  }

  function computeTotals(state) {
    const items = Array.isArray(state?.items) ? state.items : [];
    const lineTotals = items.map(computeLineTotal);
    const itemsSubtotal = Math.round(lineTotals.reduce((sum, v) => sum + v, 0) * 100) / 100;
    const extraDiscount = Math.max(0, Number(state?.extraDiscount) || 0);
    const taxableAmount = Math.max(0, Math.round((itemsSubtotal - extraDiscount) * 100) / 100);
    const taxRate = Math.max(0, Number(state?.taxRate) || 0);
    const taxAmount = Math.round((taxableAmount * taxRate / 100) * 100) / 100;
    const shipping = Math.max(0, Number(state?.shipping) || 0);
    const grandTotal = Math.round((taxableAmount + taxAmount + shipping) * 100) / 100;

    return {
      lineTotals,
      itemsSubtotal,
      extraDiscount,
      taxableAmount,
      taxRate,
      taxAmount,
      shipping,
      grandTotal
    };
  }

  function buildQuotationBodyHtml(state) {
    if (state?.mode === 'bulk') return buildBulkRateBodyHtml(state);
    const totals = computeTotals(state);
    const accent = /^#[0-9a-fA-F]{6}$/.test(String(state?.accentColor || ''))
      ? state.accentColor
      : '#f59e0b';
    const cust = state?.customer || {};
    const items = Array.isArray(state?.items) ? state.items : [];

    const rowsHtml = items.length
      ? items
          .map((item, idx) => {
            const lineTotal = totals.lineTotals[idx] || 0;
            const specParts = [item.sku ? `SKU: ${item.sku}` : '', item.specs || ''].filter(Boolean);
            const itemImage = parseItemImages(item.imageUrls || item.imageUrl)[0];
            return `
              <tr>
                <td>${idx + 1}</td>
                <td>
                  ${itemImage ? `<img class="quote-item-thumb" src="${escapeHtml(itemImage)}" alt="" />` : ''}<div class="quote-paper-item-name">${escapeHtml(item.name || 'Unnamed Item')}</div>
                  ${specParts.length ? `<div class="quote-paper-item-spec">${escapeHtml(specParts.join(' · '))}</div>` : ''}
                </td>
                <td class="num">${Number(item.qty) || 0}</td>
                <td class="num">${Number(item.discountPct) ? `<span class="quote-price-was">${formatInr(item.unitPrice)}</span><strong class="quote-price-now">${formatInr(Number(item.unitPrice) * (1 - Math.min(100, Math.max(0, Number(item.discountPct) || 0)) / 100))}</strong>` : formatInr(item.unitPrice)}</td>
                <td class="num">${Number(item.discountPct) ? `${Number(item.discountPct)}%` : '—'}</td>
                <td class="num"><strong>${formatInr(lineTotal)}</strong></td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">No product items added yet.</td></tr>`;

    const customerLines = [
      cust.name ? `<strong>${escapeHtml(cust.name)}</strong>` : '<strong>Walk-in / Prospective Client</strong>',
      cust.company ? escapeHtml(cust.company) : '',
      cust.phone ? `Phone: ${escapeHtml(cust.phone)}` : '',
      cust.email ? `Email: ${escapeHtml(cust.email)}` : '',
      cust.address ? escapeHtml(cust.address).replaceAll('\n', '<br>') : '',
      cust.gstin ? `GSTIN: ${escapeHtml(cust.gstin)}` : ''
    ].filter(Boolean);

    const metaLines = [
      `<div><strong>Issued:</strong> ${escapeHtml(formatDisplayDateTime(state.issueDate, state.issueTime))}</div>`,
      `<div><strong>Validity:</strong> 24 Hours from creation</div>`,
      state.reference ? `<div><strong>Reference:</strong> ${escapeHtml(state.reference)}</div>` : '',
      state.preparedBy ? `<div><strong>Prepared By:</strong> ${escapeHtml(state.preparedBy)}</div>` : ''
    ].filter(Boolean);

    const notesHtml = String(state.notes || '')
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => `<p>${escapeHtml(line)}</p>`)
      .join('');

    return `
      <div class="quote-paper" style="--quote-accent: ${accent};">
        <div class="quote-paper-header">
          <div class="quote-paper-brand">
            <img src="logo_creativesouls.jpg" alt="Creative Souls 3D" onerror="this.style.display='none'" />
            <div>
              <h3>Creative Souls 3D</h3>
              <p>Custom 3D Printing, Prototyping &amp; Design Studio</p>
              <p>creativesouls3d.github.io · hello.creative.souls3d@gmail.com</p>
            </div>
          </div>
          <div class="quote-paper-meta">
            <div class="quote-paper-title">Quotation</div>
            <div class="quote-paper-id">${escapeHtml(state.quotationId || 'CS3D-QT-DRAFT')}</div>
            <span class="quote-paper-status">${escapeHtml(state.status || 'Draft')}</span>
          </div>
        </div>

        <div class="quote-paper-parties">
          <div class="quote-paper-box">
            <div class="quote-paper-box-label">Prepared For (Customer)</div>
            <div>${customerLines.join('<br>')}</div>
          </div>
          <div class="quote-paper-box">
            <div class="quote-paper-box-label">Quotation Metadata</div>
            ${metaLines.join('')}
          </div>
        </div>

        <table class="quote-paper-table">
          <thead>
            <tr>
              <th style="width:30px;">#</th>
              <th>Product / Description</th>
              <th class="num" style="width:46px;">Qty</th>
              <th class="num" style="width:82px;">Unit Price</th>
              <th class="num" style="width:54px;">Disc.</th>
              <th class="num" style="width:92px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="quote-summary-label">Investment Summary</div>
        <div class="quote-paper-totals">
          <div class="quote-paper-total-row">
            <span>Items Subtotal</span>
            <strong>${formatInr(totals.itemsSubtotal)}</strong>
          </div>
          ${totals.extraDiscount > 0 ? `
          <div class="quote-paper-total-row">
            <span>Extra Discount</span>
            <strong>- ${formatInr(totals.extraDiscount)}</strong>
          </div>` : ''}
          ${totals.taxRate > 0 ? `
          <div class="quote-paper-total-row">
            <span>GST (${totals.taxRate}%)</span>
            <strong>${formatInr(totals.taxAmount)}</strong>
          </div>` : ''}
          <div class="quote-paper-total-row">
            <span>Shipping / Delivery</span>
            <strong>${totals.shipping > 0 ? formatInr(totals.shipping) : 'Free / As Actuals'}</strong>
          </div>
          <div class="quote-paper-total-row grand">
            <span><small>ESTIMATED TOTAL</small><strong>${formatInr(totals.grandTotal)}</strong></span>
            <span class="quote-total-caption">INR</span>
          </div>
        </div>

        <div class="quote-paper-validity-note">
          <strong>Validity Notice:</strong> This quotation is valid for 24 hours from the date of creation. Prices may change after that.
        </div>

        <div class="quote-paper-footer">
          ${state.paymentTerms ? `<p><strong>Payment Terms:</strong> ${escapeHtml(state.paymentTerms)}</p>` : ''}
          ${notesHtml ? `<div style="margin-top:6px;"><strong>Terms &amp; Notes:</strong>${notesHtml}</div>` : ''}
        </div>
      </div>
    `;
  }

  function parseBulkRates(value) {
    return String(value || '').split(/[\n,;]+/).map(part => {
      const match = /^\s*(\d+)\s*[:=@-]\s*(\d+(?:\.\d{1,2})?)\s*$/.exec(part);
      return match ? { qty: Number(match[1]), price: Number(match[2]) } : null;
    }).filter(tier => tier && tier.qty > 0 && tier.price >= 0).sort((a, b) => a.qty - b.qty);
  }

  function formatBulkRateRange(tiers, index) {
    const tier = tiers[index];
    const nextTier = tiers[index + 1];
    if (!tier) return '';
    if (!nextTier) return `${tier.qty}+ units`;
    const upper = nextTier.qty - 1;
    return upper <= tier.qty
      ? `${tier.qty} units`
      : `${tier.qty}–${upper} units`;
  }

  function parseItemImages(value) {
    const values = Array.isArray(value) ? value : String(value || '').split(/[\n,;]+/);
    return [...new Set(values.map(url => String(url || '').trim()).filter(Boolean))];
  }

  function buildBulkRateBodyHtml(state) {
    const accent = /^#[0-9a-fA-F]{6}$/.test(String(state?.accentColor || '')) ? state.accentColor : '#f59e0b';
    const items = Array.isArray(state?.items) ? state.items : [];
    const rows = items.map((item, index) => {
      const images = parseItemImages(item.imageUrls || item.imageUrl);
      const galleryClass = images.length === 1
        ? ' is-single'
        : images.length > 4
          ? ' has-multiple has-many'
          : images.length > 1
            ? ' has-multiple'
            : '';
      const imageGallery = images.length
        ? `<div class="bulk-product-gallery${galleryClass}">${images.map((url, imgIdx) => `<img class="bulk-product-image" src="${escapeHtml(url)}" alt="${escapeHtml(item.name || 'Product')} image ${imgIdx + 1}" onerror="this.style.display='none'" />`).join('')}</div>`
        : `<div class="bulk-product-gallery is-single"><div class="bulk-product-image bulk-image-empty">No image</div></div>`;
      const tiers = parseBulkRates(item.bulkRates);
      const basePrice = tiers.length ? tiers[0].price : 0;
      const bestPrice = tiers.length ? Math.min(...tiers.map(t => t.price)) : 0;
      const tierHtml = tiers.length
        ? `<div class="bulk-tier-list">${tiers.map((t, tierIndex) => {
            const savingPct = tiers.length > 1 && basePrice > 0 && t.price < basePrice
              ? Math.round(((basePrice - t.price) / basePrice) * 100)
              : 0;
            const isBest = tiers.length > 1 && savingPct > 0 && t.price === bestPrice;
            return `<div class="bulk-tier${isBest ? ' best-value' : ''}">
              <div class="bulk-tier-left">
                <span class="bulk-tier-qty">${formatBulkRateRange(tiers, tierIndex)}</span>
                ${savingPct > 0 ? `<span class="bulk-tier-saving">${isBest ? 'Best value · ' : ''}Save ${savingPct}%</span>` : ''}
              </div>
              <strong class="bulk-tier-price">${formatInr(t.price)} <small>/ unit</small></strong>
            </div>`;
          }).join('')}</div>`
        : `<div class="bulk-tier-empty">Pricing to be confirmed</div>`;
      return `<article class="bulk-product-card">
        <div class="bulk-card-heading">
          <span class="bulk-product-number">${String(index + 1).padStart(2, '0')}</span>
          <strong class="bulk-product-title">${escapeHtml(item.name || 'Unnamed Item')}</strong>
          ${item.sku ? `<span class="bulk-product-sku">SKU: ${escapeHtml(item.sku)}</span>` : ''}
        </div>
        ${imageGallery}
        <div class="bulk-product-content">
          ${item.specs ? `<div class="bulk-product-specs">${escapeHtml(item.specs)}</div>` : ''}
          <div class="bulk-rate-heading">Bulk rates (per unit)</div>
          ${tierHtml}
        </div>
      </article>`;
    }).join('');
    const cust = state?.customer || {};
    const clientDetails = [
      cust.name ? `<strong>${escapeHtml(cust.name)}</strong>` : '<strong>Prospective / Bulk Client</strong>',
      cust.company ? escapeHtml(cust.company) : '',
      cust.phone ? `Phone: ${escapeHtml(cust.phone)}` : '',
      cust.email ? `Email: ${escapeHtml(cust.email)}` : '',
      cust.address ? escapeHtml(cust.address).replaceAll('\n', '<br>') : '',
      cust.gstin ? `GSTIN: ${escapeHtml(cust.gstin)}` : ''
    ].filter(Boolean).map(line => `<div>${line}</div>`).join('');
    const metaDetails = [
      `<div><strong>Issued:</strong> ${escapeHtml(formatDisplayDateTime(state.issueDate, state.issueTime))}</div>`,
      `<div><strong>Products:</strong> ${items.length}</div>`,
      state.reference ? `<div><strong>Reference:</strong> ${escapeHtml(state.reference)}</div>` : '',
      state.preparedBy ? `<div><strong>Prepared By:</strong> ${escapeHtml(state.preparedBy)}</div>` : ''
    ].filter(Boolean).join('');
    const documentDetails = `<section class="bulk-document-details">
      <div class="quote-paper-box"><div class="quote-paper-box-label">Prepared For (Client)</div>${clientDetails}</div>
      <div class="quote-paper-box"><div class="quote-paper-box-label">Price List Details</div>${metaDetails}</div>
    </section>`;
    const layout = ['grid', 'compact', 'stacked'].includes(state?.bulkImageLayout) ? state.bulkImageLayout : 'grid';
    const imageSize = ['small', 'medium', 'large'].includes(state?.bulkImageSize) ? state.bulkImageSize : 'large';
    const imageHeight = { small: 120, medium: 200, large: 280 }[imageSize];
    const productLayout = state?.bulkProductLayout === 'grid' ? 'grid' : 'list';
    return `<div class="quote-paper bulk-quote-paper product-layout-${productLayout} image-layout-${layout} image-size-${imageSize}" style="--quote-accent:${accent};--bulk-image-height:${imageHeight}px">
      <header class="quote-paper-header"><div class="quote-paper-brand"><img src="logo_creativesouls.jpg" alt="Creative Souls 3D" onerror="this.style.display='none'" /><div><h3>Creative Souls 3D</h3><p>Custom 3D Printing, Prototyping &amp; Design Studio</p><p>creativesouls3d.github.io · hello.creative.souls3d@gmail.com</p></div></div>
      <div class="quote-paper-meta"><div class="quote-paper-title">Bulk Price List</div><div class="quote-paper-id">${escapeHtml(state.quotationId || 'CS3D-QT-DRAFT')}</div><span class="quote-paper-status">${escapeHtml(state.status || 'Draft')}</span></div></header>
      ${documentDetails}<p class="bulk-intro">Quantity-based bulk pricing in INR. All prices shown are per unit.</p>
      <div class="bulk-product-grid">${rows || '<p>No products added.</p>'}</div>
      <footer class="quote-paper-footer"><p><strong>Pricing &amp; Ordering</strong> · Prices are in INR per unit at the stated quantity tier. Confirm availability, shipping, taxes, and final order details before placing an order.</p>${state.notes ? `<p>${escapeHtml(state.notes).replaceAll('\n','<br>')}</p>` : ''}</footer></div>`;
  }

  const BULK_PAGE_WIDTH = 718;
  const BULK_PAGE_HEIGHT = 1015;

  function createBulkPreviewPages(docState) {
    const templateHost = document.createElement('div');
    templateHost.innerHTML = buildBulkRateBodyHtml(docState);
    const source = templateHost.firstElementChild;
    const sourceHeader = source.querySelector('.quote-paper-header');
    const sourceDetails = source.querySelector('.bulk-document-details');
    const sourceIntro = source.querySelector('.bulk-intro');
    const sourceGrid = source.querySelector('.bulk-product-grid');
    const sourceFooter = source.querySelector('.quote-paper-footer');
    const cards = Array.from(sourceGrid?.children || []);
    const measureHost = document.createElement('div');
    measureHost.className = 'bulk-page-measure-host';
    measureHost.style.width = `${BULK_PAGE_WIDTH}px`;
    document.body.appendChild(measureHost);

    const pages = [];
    let page;
    let grid;
    const startPage = first => {
      page = source.cloneNode(false);
      page.classList.add('bulk-preview-page');
      page.style.width = `${BULK_PAGE_WIDTH}px`;
      page.style.height = 'auto';
      page.style.minHeight = '0';
      page.style.maxHeight = 'none';
      page.style.overflow = 'visible';
      if (first) {
        if (sourceHeader) page.appendChild(sourceHeader.cloneNode(true));
        if (sourceDetails) page.appendChild(sourceDetails.cloneNode(true));
        if (sourceIntro) page.appendChild(sourceIntro.cloneNode(true));
      } else {
        const contHeader = document.createElement('div');
        contHeader.className = 'bulk-continuation-header';
        contHeader.innerHTML = `<strong>Creative Souls 3D · Bulk Price List</strong><span>${escapeHtml(docState?.quotationId || 'CS3D-QT-DRAFT')} · Continued</span>`;
        page.appendChild(contHeader);
      }
      grid = sourceGrid.cloneNode(false);
      page.appendChild(grid);
      measureHost.appendChild(page);
      pages.push(page);
    };

    startPage(true);
    for (const card of cards) {
      const clone = card.cloneNode(true);
      grid.appendChild(clone);
      if (page.scrollHeight > BULK_PAGE_HEIGHT && grid.children.length > 1) {
        clone.remove();
        startPage(false);
        grid.appendChild(clone);
      }
      if (page.scrollHeight > BULK_PAGE_HEIGHT && grid.children.length === 1) {
        // Keep a product with a large image gallery on one page without
        // clipping its lower images or pricing details.
        clone.classList.add('bulk-card-compact');
      }
    }

    if (sourceFooter) {
      page.appendChild(sourceFooter.cloneNode(true));
      if (page.scrollHeight > BULK_PAGE_HEIGHT && grid.children.length) {
        const footer = page.querySelector('.quote-paper-footer');
        footer.remove();
        startPage(false);
        page.appendChild(footer);
      }
    }

    pages.forEach((pageEl, index) => {
      pageEl.style.height = `${BULK_PAGE_HEIGHT}px`;
      pageEl.style.minHeight = `${BULK_PAGE_HEIGHT}px`;
      pageEl.style.maxHeight = `${BULK_PAGE_HEIGHT}px`;
      pageEl.style.overflow = 'hidden';
      const pageNumber = document.createElement('div');
      pageNumber.className = 'bulk-page-number';
      pageNumber.textContent = `Page ${index + 1} of ${pages.length}`;
      pageEl.appendChild(pageNumber);
    });
    measureHost.remove();
    return pages;
  }

  function buildBulkPrintableHtml(state, pages) {
    const title = `Bulk-Price-List-${String(state?.quotationId || 'CS3D').replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const base = typeof document !== 'undefined' ? `<base href="${escapeHtml(document.baseURI)}" />` : '';
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>${escapeHtml(title)}</title>${base}<link rel="stylesheet" href="admin.css" /><style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}@media print{body *{visibility:visible!important}}.bulk-preview-page{width:${BULK_PAGE_WIDTH}px!important;height:${BULK_PAGE_HEIGHT}px!important;min-height:${BULK_PAGE_HEIGHT}px!important;max-height:${BULK_PAGE_HEIGHT}px!important;margin:0 auto!important;padding:20px 22px 38px!important;border-radius:0!important;box-shadow:none!important;overflow:hidden!important;break-after:page;page-break-after:always}.bulk-preview-page:last-child{break-after:auto;page-break-after:auto}</style></head><body>${pages.map(page => page.outerHTML).join('')}</body></html>`;
  }

  function buildQuotationHtml(state, options) {
    const body = buildQuotationBodyHtml(state);
    if (!options?.standalone) return body;

    const accent = /^#[0-9a-fA-F]{6}$/.test(String(state?.accentColor || ''))
      ? state.accentColor
      : '#f59e0b';
    const title = `${state?.mode === 'bulk' ? 'Bulk-Price-List' : 'Quotation'}-${String(state?.quotationId || 'CS3D').replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const documentBase = typeof document !== 'undefined'
      ? `<base href="${escapeHtml(document.baseURI)}" />`
      : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  ${documentBase}
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .quote-paper {
      --quote-accent: ${accent};
      width: 100%;
      max-width: 100%;
      padding: 24px 26px;
      border-radius: 6px;
      box-shadow: none;
      font-size: 12px;
      line-height: 1.48;
    }
    .quote-paper-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 2.5px solid var(--quote-accent);
      margin-bottom: 16px;
    }
    .quote-paper-brand { display: flex; align-items: center; gap: 12px; }
    .quote-paper-brand img { width: 46px; height: 46px; border-radius: 8px; object-fit: cover; border: 1px solid #e2e8f0; }
    .quote-paper-brand h3 { margin: 0; font-size: 16px; color: #0f172a; }
    .quote-paper-brand p { margin: 2px 0 0; font-size: 10.5px; color: #475569; }
    .quote-paper-meta { text-align: right; }
    .quote-paper-title { font-size: 20px; font-weight: 900; letter-spacing: 0.06em; color: var(--quote-accent); text-transform: uppercase; }
    .quote-paper-id { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; font-weight: 700; margin-top: 3px; }
    .quote-paper-status { display: inline-block; margin-top: 5px; padding: 2px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; background: #f1f5f9; color: #334155; }
    .quote-paper-parties { display: grid; grid-template-columns: 1.25fr 1fr; gap: 14px; margin-bottom: 16px; }
    .quote-paper-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 11px 13px; }
    .quote-paper-box-label { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 5px; }
    .quote-paper-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .quote-paper-table th { text-align: left; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #ffffff; background: #0f172a; padding: 8px; }
    .quote-paper-table th.num, .quote-paper-table td.num { text-align: right; }
    .quote-paper-table td { padding: 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .quote-paper-item-name { font-weight: 700; color: #0f172a; }
    .quote-paper-item-spec { font-size: 10.5px; color: #475569; margin-top: 2px; }
    .quote-paper-totals { margin-left: auto; width: 250px; margin-bottom: 16px; }
    .quote-paper-total-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 11.5px; color: #334155; }
    .quote-paper-total-row.grand { border-top: 2px solid var(--quote-accent); margin-top: 5px; padding-top: 7px; font-size: 14px; font-weight: 900; color: #0f172a; }
    .quote-paper-footer { border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 10.5px; color: #475569; }
    .quote-paper-footer p { margin: 0 0 4px; }
    .quote-paper-validity-note { margin: 0 0 12px; padding: 8px 12px; border-left: 3px solid var(--quote-accent); background: #fffbeb; color: #78350f; border-radius: 0 6px 6px 0; font-size: 11px; font-weight: 600; }
    .bulk-product-grid { display:grid; grid-template-columns:1fr; gap:8px; margin:10px 0; }
    .bulk-product-card { position:relative; display:grid; grid-template-columns:minmax(0,1fr); gap:10px; border:1px solid #dbe3ef; border-radius:10px; padding:10px; background:linear-gradient(135deg,#fff 60%,#fff8e8); box-shadow:0 2px 8px #0f172a10; }
    .bulk-card-heading { grid-column:1 / -1; display:flex; align-items:center; gap:10px; padding-bottom:10px; border-bottom:1px solid #e2e8f0; font-size:16px; }
    .bulk-product-number { display:grid; place-items:center; width:30px; height:30px; border-radius:9px; background:#0f172a; color:#fff; font-size:11px; font-weight:800; }
    .bulk-product-gallery { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); align-content:start; gap:7px; width:100%; }
    .bulk-product-gallery.is-single { grid-template-columns:minmax(0,1fr); }
    .bulk-product-image { display:block; width:100%; height:140px; max-height:140px; object-fit:contain; object-position:center; border-radius:8px; padding:3px; background:#f8fafc; border:1px solid #e2e8f0; break-inside:avoid; page-break-inside:avoid; }
    .image-layout-compact .bulk-product-gallery, .image-layout-stacked .bulk-product-gallery { grid-template-columns:repeat(3,minmax(0,1fr)); }
    .bulk-image-empty { display:grid; place-items:center; color:#64748b; font-size:10px; }
    .bulk-product-content { min-width:0; }
    .bulk-rate-heading { margin-top:8px; font-size:9px; text-transform:uppercase; color:#64748b; font-weight:800; }
    .bulk-tier-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:6px; margin-top:8px; }
    .bulk-tier-list span { display:block; border:1px solid #e2e8f0; border-radius:9px; background:#fff; padding:10px 12px; color:#0f172a; font-size:14px; font-weight:800; }
    .bulk-tier { position:relative; display:grid; grid-template-columns:1fr auto; gap:2px 10px; align-items:center; border:1px solid #e2e8f0; border-radius:9px; background:#fff; padding:9px 11px; }
    .bulk-tier.best-value { border:2px solid #f59e0b; background:#fffbeb; }
    .bulk-tier-qty { color:#475569; font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:.04em; }
    .bulk-tier-price { grid-row:span 2; grid-column:2; font-size:19px; color:#0f172a; white-space:nowrap; }
    .bulk-tier-price small { font-size:9px; font-weight:600; color:#64748b; }
    .bulk-tier-saving { color:#047857; font-size:10px; font-weight:800; }
    .bulk-best-badge { position:absolute; right:8px; top:-8px; background:#f59e0b; color:#422006; border-radius:99px; padding:2px 7px; font-size:8px; font-weight:900; }
    .bulk-intro { color:#475569; border-left:4px solid var(--quote-accent); padding:9px 12px; background:#f8fafc; }
    .bulk-document-meta { display:flex; flex-wrap:wrap; gap:8px 18px; margin:12px 0 8px; color:#475569; font-size:10px; }
    .bulk-document-meta b { color:#0f172a; margin-right:4px; }
    .bulk-document-details { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:6px 0 9px; }
    .bulk-document-details .quote-paper-box { min-height:0; padding:8px 10px; font-size:10px; line-height:1.4; overflow-wrap:anywhere; }
    .bulk-document-details .quote-paper-box-label { color:var(--quote-accent); }
    .quote-item-thumb { width:58px; height:58px; object-fit:contain; object-position:center; padding:3px; background:#f8fafc; border-radius:7px; border:1px solid #e2e8f0; float:left; margin:0 9px 4px 0; }
    .quote-price-was { display:block; color:#94a3b8; font-size:9px; text-decoration:line-through; }
    .quote-price-now { display:block; color:#047857; font-size:12px; }
    .quote-paper-header { background:#0f172a; border:0; border-radius:12px; padding:18px; color:#fff; }
    .quote-paper-header h3, .quote-paper-header p, .quote-paper-header .quote-paper-id { color:#fff; }
    .quote-paper-header .quote-paper-title { color:#fbbf24; }
    .quote-paper-parties { gap:10px; }
    .quote-paper-box { background:#f8fafc; border-radius:9px; border-color:#e2e8f0; }
    .quote-paper-table { border:1px solid #e2e8f0; border-radius:9px; overflow:hidden; }
    .quote-paper-table th { background:#1e293b; padding:10px 9px; }
    .quote-paper-table td { padding:12px 9px; }
    .quote-paper-table tbody tr:nth-child(even) { background:#f8fafc; }
    .quote-paper-item-name { font-size:12px; }
    .quote-summary-label { margin:14px 0 4px; font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:.1em; color:#64748b; }
    .quote-paper-totals { width:290px; padding:12px 15px; border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc; }
    .quote-paper-total-row.grand { margin:8px -15px -12px; padding:12px 15px; border:0; border-radius:0 0 9px 9px; background:#0f172a; color:#fff; }
    .quote-paper-total-row.grand span:first-child { display:flex; flex-direction:column; gap:3px; }
    .quote-paper-total-row.grand small { color:#cbd5e1; font-size:8px; letter-spacing:.1em; }
    .quote-paper-total-row.grand strong { color:#fff; font-size:20px; }
    .quote-total-caption { color:#fbbf24; font-size:10px; }
    .quote-paper-validity-note { border-radius:8px; }
    .quote-paper-table thead { display:table-header-group; }
    .quote-paper-table tr { break-inside:avoid; page-break-inside:avoid; }
  </style>
  <link rel="stylesheet" href="admin.css" />
</head>
<body>
  ${body}
</body>
</html>`;
  }

  function buildTextSummary(state) {
    if (state?.mode === 'bulk') {
      return [`*Creative Souls 3D — Bulk Price List*`, `Price list ID: ${state.quotationId || '-'}`, '', ...((state.items || []).flatMap(item => [
        `*${item.name || 'Item'}*`,
        ...parseBulkRates(item.bulkRates).map((t, index, tiers) => `${formatBulkRateRange(tiers, index)}: ${formatInr(t.price)} each`),
        ''
      ]))].join('\n');
    }
    const totals = computeTotals(state);
    const cust = state?.customer || {};
    const lines = [
      `*Creative Souls 3D — Quotation*`,
      `Quotation ID: ${state.quotationId || '-'}`,
      `Issued: ${formatDisplayDateTime(state.issueDate, state.issueTime)}`,
      cust.name ? `Customer: ${cust.name}${cust.company ? ` (${cust.company})` : ''}` : '',
      '',
      '*Items:*'
    ].filter(v => v !== '');

    (state.items || []).forEach((item, idx) => {
      const lineTotal = totals.lineTotals[idx] || 0;
      lines.push(`${idx + 1}. ${item.name || 'Item'} × ${item.qty || 1} — ${formatInr(lineTotal)}`);
    });

    lines.push('');
    lines.push(`*Estimated Total: ${formatInr(totals.grandTotal)}*`);
    lines.push('Note: Valid for 24 hours from the date of creation. Prices may change after that.');
    return lines.join('\n');
  }

  // ── UI CONTROLLER (BROWSER ONLY) ─────────────────────────────────
  let state = createDefaultState();
  let catalogProducts = [];
  let customerBook = [];
  let savedQuotations = [];
  let initialized = false;
  function saveDraft() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function loadDraft() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
        return Object.assign(createDefaultState(), parsed, {
          customer: Object.assign(createDefaultState().customer, parsed.customer || {})
        });
      }
    } catch (_) {
      // Ignore malformed draft
    }
    return null;
  }

  function getEl(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function syncInputsFromState() {
    const map = {
      'quote-id-input': state.quotationId,
      'quote-mode-input': state.mode || 'quotation',
      'quote-bulk-image-layout': state.bulkImageLayout || 'grid',
      'quote-bulk-image-size': state.bulkImageSize || 'large',
      'quote-bulk-product-layout': state.bulkProductLayout || 'list',
      'quote-status-input': state.status,
      'quote-date-input': state.issueDate,
      'quote-time-input': state.issueTime,
      'quote-ref-input': state.reference,
      'quote-accent-input': state.accentColor,
      'quote-prepared-by': state.preparedBy,
      'quote-cust-name': state.customer.name,
      'quote-cust-company': state.customer.company,
      'quote-cust-phone': state.customer.phone,
      'quote-cust-email': state.customer.email,
      'quote-cust-address': state.customer.address,
      'quote-cust-gstin': state.customer.gstin,
      'quote-shipping-input': state.shipping,
      'quote-discount-input': state.extraDiscount,
      'quote-tax-input': state.taxRate,
      'quote-payment-terms-input': state.paymentTerms,
      'quote-notes-input': state.notes
    };

    Object.entries(map).forEach(([id, val]) => {
      const el = getEl(id);
      if (el) el.value = val ?? '';
    });
  }

  function renderItemsList() {
    const container = getEl('quote-items-list');
    if (!container) return;

    const totals = computeTotals(state);
    container.innerHTML = state.items
      .map((item, idx) => {
        const lineTotal = totals.lineTotals[idx] || 0;
        return `
          <div class="quote-item-card" data-item-index="${idx}">
            <div class="quote-item-top">
              <span class="quote-item-index">Item #${idx + 1}</span>
              <div class="quote-item-actions">
                <button type="button" class="batch-btn-compact" data-action="duplicate" data-index="${idx}" title="Duplicate item">Copy</button>
                <button type="button" class="batch-btn-compact danger" data-action="remove" data-index="${idx}" title="Remove item">Remove</button>
              </div>
            </div>
            <div class="quote-item-grid">
              <label class="quote-field span-2">
                <span>Product / Service Name</span>
                <input type="text" data-field="name" data-index="${idx}" value="${escapeHtml(item.name)}" placeholder="e.g. Custom Lithophane Lamp" />
              </label>
              <label class="quote-field span-2">
                <span>SKU / Material / Specifications</span>
                <input type="text" data-field="specs" data-index="${idx}" value="${escapeHtml(item.specs)}" placeholder="e.g. PLA+ · White · 0.16mm" />
              </label>
              <label class="quote-field span-2">
                <span>Product Images (URLs)</span>
                <textarea data-field="imageUrls" data-index="${idx}" rows="2" placeholder="Paste image URLs, one per line; catalog images are added automatically">${escapeHtml(parseItemImages(item.imageUrls || item.imageUrl).join('\n'))}</textarea>
                <small>Add multiple views; use one image URL per line.</small>
              </label>
              <label class="quote-field span-2">
                <span>Bulk Rates (quantity: unit price)</span>
                <input type="text" data-field="bulkRates" data-index="${idx}" value="${escapeHtml(item.bulkRates || '')}" placeholder="1:499, 3:399, 100:299" />
                <small>Enter each starting quantity and its per-unit price. Each price applies until the next quantity break.</small>
              </label>
              <label class="quote-field">
                <span>Qty</span>
                <input type="number" min="1" step="1" data-field="qty" data-index="${idx}" value="${Number(item.qty) || 1}" />
              </label>
              <label class="quote-field">
                <span>Unit Price (₹)</span>
                <input type="number" min="0" step="1" data-field="unitPrice" data-index="${idx}" value="${Number(item.unitPrice) || 0}" />
              </label>
              <label class="quote-field">
                <span>Discount (%)</span>
                <input type="number" min="0" max="100" step="1" data-field="discountPct" data-index="${idx}" value="${Number(item.discountPct) || 0}" />
              </label>
              <div class="quote-field">
                <span>Line Total</span>
                <div class="quote-item-total-box" data-line-total="${idx}">${formatInr(lineTotal)}</div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderPreview() {
    const totals = computeTotals(state);
    const idBadge = getEl('quote-id-badge');
    if (idBadge) idBadge.textContent = state.quotationId || 'CS3D-QT';

    const countPill = getEl('quote-items-count-pill');
    if (countPill) {
      const n = state.items.length;
      countPill.textContent = `${n} ${n === 1 ? 'Item' : 'Items'}`;
    }

    const totalPill = getEl('quote-grand-total-pill');
    if (totalPill) totalPill.textContent = `Total: ${formatInr(totals.grandTotal)}`;

    const stage = getEl('quote-preview-stage');
    if (stage) {
      if (state.mode === 'bulk') {
        stage.replaceChildren();
        createBulkPreviewPages(state).forEach(page => {
          const wrapper = document.createElement('div');
          wrapper.className = 'bulk-preview-page-wrap';
          wrapper.appendChild(page);
          stage.appendChild(wrapper);
        });
        scaleBulkPreviewPages(stage);
      } else {
        stage.innerHTML = buildQuotationHtml(state, { standalone: false });
      }
    }
  }

  function scaleBulkPreviewPages(stage) {
    const scale = Math.min(1, Math.max(0.35, (stage.clientWidth - 28) / BULK_PAGE_WIDTH));
    stage.querySelectorAll('.bulk-preview-page-wrap').forEach(wrapper => {
      const page = wrapper.querySelector('.bulk-preview-page');
      if (!page) return;
      wrapper.style.width = `${BULK_PAGE_WIDTH * scale}px`;
      wrapper.style.height = `${BULK_PAGE_HEIGHT * scale}px`;
      page.style.transform = `scale(${scale})`;
    });
  }

  function refreshAll() {
    saveDraft();
    renderItemsList();
    renderPreview();
  }

  function exportPdf(targetState) {
    const docState = targetState || state;
    if (!docState.items || !docState.items.length) {
      window.showAdminToast?.('Add at least one product item before exporting PDF.', 'danger');
      return;
    }

    const html = docState.mode === 'bulk'
      ? buildBulkPrintableHtml(docState, createBulkPreviewPages(docState))
      : buildQuotationHtml(docState, { standalone: true });
    const iframe = document.createElement('iframe');
    // Keep a real layout viewport so percentage widths and responsive CSS match
    // the live preview before the browser switches the iframe to print media.
    iframe.style.cssText = 'position:fixed;left:-100vw;top:0;width:100vw;height:100vh;border:0;';
    document.body.append(iframe);
    const iframeDoc = iframe.contentWindow.document;
    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    window.setTimeout(async () => {
      try {
        const images = Array.from(iframeDoc.images || []);
        const stylesheets = Array.from(iframeDoc.querySelectorAll('link[rel="stylesheet"]')).map(link => {
          try {
            if (link.sheet?.cssRules?.length) return Promise.resolve();
          } catch (_) {
            if (link.sheet) return Promise.resolve();
          }
          return new Promise(resolve => {
            link.addEventListener('load', resolve, { once: true });
            link.addEventListener('error', resolve, { once: true });
          });
        });
        await Promise.race([
          Promise.all([...stylesheets, ...images.map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(resolve => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            });
          })]),
          new Promise(resolve => window.setTimeout(resolve, 4000))
        ]);
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 2000);
      }
    }, 150);
  }

  function populateCatalogDropdown() {
    const select = getEl('quote-catalog-select');
    if (!select) return;

    const existing = ['<option value="">+ Quick-add from Product Catalog…</option>'];
    catalogProducts.forEach(p => {
      const name = p.productName || p.name || 'Untitled Product';
      const price = Number(p.price) || 0;
      existing.push(
        `<option value="${escapeHtml(p.id)}">${escapeHtml(name)} (${formatInr(price)})</option>`
      );
    });
    select.innerHTML = existing.join('');
  }

  function loadCatalogProductsIfAvailable() {
    if (typeof firebase === 'undefined' || typeof firebase.firestore !== 'function') return;
    try {
      firebase
        .firestore()
        .collection('products')
        .limit(200)
        .get()
        .then(snap => {
          catalogProducts = snap.docs
            .map(doc => Object.assign({ id: doc.id }, doc.data()))
            .sort((a, b) => String(a.productName || '').localeCompare(String(b.productName || '')));
          populateCatalogDropdown();
        })
        .catch(() => {
          // Non-blocking: admin can still add custom items
        });
    } catch (_) {
      // Ignore if Firebase is not yet initialized
    }
  }

  function buildCustomerBookFromOrders(docs) {
    const records = new Map();
    const readVal = value => {
      const text = String(value || '').trim();
      return text.toLowerCase() === 'null' ? '' : text;
    };

    (docs || []).forEach(doc => {
      const order = typeof doc?.data === 'function' ? doc.data() : doc;
      if (!order || typeof order !== 'object') return;
      const name = readVal(order.name);
      const email = readVal(order.email);
      const phone = readVal(order.phone);
      if (!name && !email && !phone) return;

      const normalizedEmail = email.toLowerCase();
      const normalizedPhone = phone.replace(/\D/g, '');
      const key = normalizedEmail
        ? `email:${normalizedEmail}`
        : normalizedPhone
          ? `phone:${normalizedPhone}`
          : `name:${name.toLowerCase()}`;

      const next = {
        name,
        email,
        phone,
        address: readVal(order.address || order.pickup_location)
      };

      const existing = records.get(key);
      if (!existing) {
        records.set(key, next);
      } else {
        Object.keys(next).forEach(field => {
          if (!existing[field] && next[field]) existing[field] = next[field];
        });
      }
    });

    return [...records.values()].sort((a, b) =>
      (a.name || a.email || a.phone).localeCompare(b.name || b.email || b.phone)
    );
  }

  function populateCustomerBookSelect(search = '') {
    const select = getEl('quote-customer-book-select');
    const countEl = getEl('quote-customer-book-count');
    if (!select) return;

    const query = String(search || '').trim().toLowerCase();
    const matches = customerBook.filter(record =>
      [record.name, record.email, record.phone, record.address].some(val =>
        String(val || '').toLowerCase().includes(query)
      )
    );

    const options = [
      `<option value="">${matches.length ? 'Load from Customer Book…' : 'No matching customers found'}</option>`
    ];
    matches.forEach(record => {
      const idx = customerBook.indexOf(record);
      const label = [record.name || 'Customer', record.phone || record.email].filter(Boolean).join(' — ');
      options.push(`<option value="${idx}">${escapeHtml(label)}</option>`);
    });
    select.innerHTML = options.join('');

    if (countEl) {
      countEl.textContent = customerBook.length
        ? `${matches.length} of ${customerBook.length} customer${customerBook.length === 1 ? '' : 's'} in customer book.`
        : 'No existing customers found in orders yet.';
    }
  }

  function applyCustomerFromBook(index) {
    const record = customerBook[Number(index)];
    if (!record) return false;

    state.customer.name = record.name || '';
    state.customer.phone = record.phone || '';
    state.customer.email = record.email || '';
    state.customer.address = record.address || '';
    syncInputsFromState();
    saveDraft();
    renderPreview();
    window.showAdminToast?.(`Loaded customer: ${record.name || record.phone || record.email}`, 'success');
    return true;
  }

  function loadCustomerBookIfAvailable() {
    const countEl = getEl('quote-customer-book-count');
    if (typeof firebase === 'undefined' || typeof firebase.firestore !== 'function') {
      if (countEl) countEl.textContent = 'Connect to Firestore to load existing customers.';
      return;
    }
    try {
      firebase
        .firestore()
        .collection('orders')
        .limit(500)
        .get()
        .then(snap => {
          customerBook = buildCustomerBookFromOrders(snap.docs || []);
          populateCustomerBookSelect(getEl('quote-customer-book-search')?.value || '');
        })
        .catch(() => {
          if (countEl) countEl.textContent = 'Could not load customer book; enter customer manually.';
        });
    } catch (_) {
      if (countEl) countEl.textContent = 'Could not load customer book; enter customer manually.';
    }
  }

  function toQuotationDocId(quotationId) {
    const clean = String(quotationId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    return clean || `CS3D_QT_${Date.now()}`;
  }

  function normalizeSavedQuotationRecord(rawState, existingRecord) {
    const base = createDefaultState();
    const quotationId = String(rawState?.quotationId || '').trim() || generateQuotationId();
    const customer = Object.assign({}, base.customer, rawState?.customer || {});
    const items = Array.isArray(rawState?.items)
      ? rawState.items.map(item => Object.assign(createDefaultItem(), item))
      : [];
    const merged = Object.assign({}, base, rawState || {}, {
      quotationId,
      customer,
      items
    });
    const totals = computeTotals(merged);
    const nowIso = new Date().toISOString();

    return Object.assign({}, merged, {
      docId: existingRecord?.docId || toQuotationDocId(quotationId),
      grandTotal: totals.grandTotal,
      createdAt: existingRecord?.createdAt || rawState?.createdAt || nowIso,
      updatedAt: nowIso
    });
  }

  function filterSavedQuotations(list, search, statusFilter) {
    const query = String(search || '').trim().toLowerCase();
    const status = String(statusFilter || '').trim().toLowerCase();

    return (list || []).filter(record => {
      if (status && String(record.status || '').toLowerCase() !== status) return false;
      if (!query) return true;
      const haystack = [
        record.quotationId,
        record.reference,
        record.customer?.name,
        record.customer?.company,
        record.customer?.phone,
        record.customer?.email,
        ...(record.items || []).map(it => it.name)
      ];
      return haystack.some(v => String(v || '').toLowerCase().includes(query));
    });
  }

  function readSavedQuotationsLocal() {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(SAVED_QUOTATIONS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeSavedQuotationsLocal(list) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVED_QUOTATIONS_STORAGE_KEY, JSON.stringify(list || []));
      }
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function renderSavedQuotations() {
    const listEl = getEl('quote-saved-list');
    const countPill = getEl('quote-saved-count-pill');
    if (!listEl) return;

    const search = getEl('quote-saved-search')?.value || '';
    const statusFilter = getEl('quote-saved-status-filter')?.value || '';
    const filtered = filterSavedQuotations(savedQuotations, search, statusFilter);

    if (countPill) {
      countPill.textContent = `${savedQuotations.length} Saved`;
    }

    if (!filtered.length) {
      listEl.innerHTML = `<div class="quote-saved-empty">${
        savedQuotations.length
          ? 'No saved quotations match your search or status filter.'
          : 'No quotations saved yet. Fill in the quotation below and click "Save Quotation".'
      }</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map(record => {
        const isCurrent = record.quotationId === state.quotationId;
        const statusSlug = String(record.status || 'Draft').toLowerCase().includes('approved')
          ? 'status-approved'
          : String(record.status || '').toLowerCase().includes('revised')
            ? 'status-revised'
            : String(record.status || '').toLowerCase().includes('sent')
              ? 'status-sent'
              : '';
        const custLabel = record.customer?.name || record.customer?.phone || 'Walk-in Client';
        const itemCount = Array.isArray(record.items) ? record.items.length : 0;
        const total = record.mode === 'bulk'
          ? 'Bulk price list'
          : formatInr(Number.isFinite(record.grandTotal) ? record.grandTotal : computeTotals(record).grandTotal);

        return `
          <div class="quote-saved-row${isCurrent ? ' active' : ''}" data-doc-id="${escapeHtml(record.docId)}">
            <div class="quote-saved-info">
              <div class="quote-saved-title-line">
                <span class="quote-saved-id">${escapeHtml(record.quotationId)}</span>
                <span class="quote-saved-status ${statusSlug}">${escapeHtml(record.status || 'Draft')}</span>
              </div>
              <div class="quote-saved-meta">
                ${escapeHtml(custLabel)} · ${escapeHtml(formatDisplayDateTime(record.issueDate, record.issueTime))} · ${itemCount} ${itemCount === 1 ? 'item' : 'items'}
              </div>
            </div>
            <div class="quote-saved-actions">
              <span class="quote-saved-total">${escapeHtml(total)}</span>
              <button type="button" class="batch-btn-compact" data-saved-action="view" data-doc-id="${escapeHtml(record.docId)}" title="View in editor & preview">View</button>
              <button type="button" class="batch-btn-compact accent" data-saved-action="revise" data-doc-id="${escapeHtml(record.docId)}" title="Load & mark as Revised">Revise</button>
              <button type="button" class="batch-btn-compact" data-saved-action="pdf" data-doc-id="${escapeHtml(record.docId)}" title="Print quotation">Print</button>
              <button type="button" class="batch-btn-compact danger" data-saved-action="delete" data-doc-id="${escapeHtml(record.docId)}" title="Delete quotation">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function saveCurrentQuotation() {
    if (!state.items.length) {
      window.showAdminToast?.('Add at least one product item before saving.', 'danger');
      return;
    }

    const docId = toQuotationDocId(state.quotationId);
    const existing = savedQuotations.find(q => q.docId === docId || q.quotationId === state.quotationId);
    const record = normalizeSavedQuotationRecord(state, existing);

    savedQuotations = [
      record,
      ...savedQuotations.filter(q => q.docId !== record.docId)
    ];
    writeSavedQuotationsLocal(savedQuotations);
    renderSavedQuotations();

    if (typeof firebase !== 'undefined' && typeof firebase.firestore === 'function') {
      try {
        await firebase.firestore().collection('quotations').doc(record.docId).set(record, { merge: true });
        window.showAdminToast?.(`Saved quotation ${record.quotationId}.`, 'success');
        return;
      } catch (_) {
        window.showAdminToast?.(`Saved ${record.quotationId} locally (Firestore sync failed).`, 'success');
        return;
      }
    }

    window.showAdminToast?.(`Saved quotation ${record.quotationId} locally.`, 'success');
  }

  function loadQuotationIntoEditor(record, { revise = false } = {}) {
    if (!record) return;
    const cloned = normalizeSavedQuotationRecord(record, record);
    if (revise) cloned.status = 'Revised';
    state = cloned;
    syncInputsFromState();
    refreshAll();
    renderSavedQuotations();

    const editorEl = getEl('section-quotations')?.querySelector('.quote-workspace-grid');
    editorEl?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });

    window.showAdminToast?.(
      revise
        ? `Loaded ${state.quotationId} for revision. Edit and click Save Quotation.`
        : `Loaded quotation ${state.quotationId}.`,
      'success'
    );
  }

  async function deleteSavedQuotationById(docId) {
    const target = savedQuotations.find(q => q.docId === docId);
    if (!target) return;

    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const ok = window.confirm(`Delete saved quotation ${target.quotationId}? This cannot be undone.`);
      if (!ok) return;
    }

    savedQuotations = savedQuotations.filter(q => q.docId !== docId);
    writeSavedQuotationsLocal(savedQuotations);
    renderSavedQuotations();

    if (typeof firebase !== 'undefined' && typeof firebase.firestore === 'function') {
      try {
        await firebase.firestore().collection('quotations').doc(docId).delete();
      } catch (_) {
        // Already removed from local list
      }
    }

    window.showAdminToast?.(`Deleted quotation ${target.quotationId}.`, 'success');
  }

  function loadSavedQuotations() {
    savedQuotations = readSavedQuotationsLocal();
    renderSavedQuotations();

    if (typeof firebase === 'undefined' || typeof firebase.firestore !== 'function') return;
    try {
      firebase
        .firestore()
        .collection('quotations')
        .orderBy('updatedAt', 'desc')
        .limit(100)
        .get()
        .then(snap => {
          const remote = (snap.docs || []).map(doc =>
            normalizeSavedQuotationRecord(Object.assign({ docId: doc.id }, doc.data()), { docId: doc.id })
          );
          const mergedMap = new Map();
          savedQuotations.forEach(item => mergedMap.set(item.docId, item));
          remote.forEach(item => mergedMap.set(item.docId, item));
          savedQuotations = [...mergedMap.values()].sort((a, b) =>
            String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
          );
          writeSavedQuotationsLocal(savedQuotations);
          renderSavedQuotations();
        })
        .catch(() => {
          // Keep local saved quotations if Firestore is unavailable
        });
    } catch (_) {
      // Ignore if Firebase is not yet initialized
    }
  }

  function bindEvents() {
    const bindInput = (id, handler) => {
      const el = getEl(id);
      if (!el) return;
      el.addEventListener('input', () => {
        handler(el.value);
        saveDraft();
        renderPreview();
      });
      el.addEventListener('change', () => {
        handler(el.value);
        saveDraft();
        renderPreview();
      });
    };

    bindInput('quote-id-input', v => { state.quotationId = v; });
    bindInput('quote-mode-input', v => { state.mode = v === 'bulk' ? 'bulk' : 'quotation'; });
    bindInput('quote-bulk-image-layout', v => { state.bulkImageLayout = ['grid', 'compact', 'stacked'].includes(v) ? v : 'grid'; });
    bindInput('quote-bulk-image-size', v => { state.bulkImageSize = ['small', 'medium', 'large'].includes(v) ? v : 'large'; });
    bindInput('quote-bulk-product-layout', v => { state.bulkProductLayout = v === 'grid' ? 'grid' : 'list'; });
    bindInput('quote-status-input', v => { state.status = v; });
    bindInput('quote-date-input', v => { state.issueDate = v; });
    bindInput('quote-time-input', v => { state.issueTime = v; });
    bindInput('quote-ref-input', v => { state.reference = v; });
    bindInput('quote-accent-input', v => { state.accentColor = v; });
    bindInput('quote-prepared-by', v => { state.preparedBy = v; });
    bindInput('quote-cust-name', v => { state.customer.name = v; });
    bindInput('quote-cust-company', v => { state.customer.company = v; });
    bindInput('quote-cust-phone', v => { state.customer.phone = v; });
    bindInput('quote-cust-email', v => { state.customer.email = v; });
    bindInput('quote-cust-address', v => { state.customer.address = v; });
    bindInput('quote-cust-gstin', v => { state.customer.gstin = v; });
    bindInput('quote-shipping-input', v => { state.shipping = Math.max(0, Number(v) || 0); });
    bindInput('quote-discount-input', v => { state.extraDiscount = Math.max(0, Number(v) || 0); });
    bindInput('quote-tax-input', v => { state.taxRate = Math.max(0, Number(v) || 0); });
    bindInput('quote-payment-terms-input', v => { state.paymentTerms = v; });
    bindInput('quote-notes-input', v => { state.notes = v; });

    getEl('quote-customer-book-search')?.addEventListener('input', event => {
      populateCustomerBookSelect(event.target.value);
    });

    getEl('quote-customer-book-select')?.addEventListener('change', event => {
      if (event.target.value !== '') {
        applyCustomerFromBook(event.target.value);
      }
    });

    getEl('quote-load-customer-btn')?.addEventListener('click', () => {
      const select = getEl('quote-customer-book-select');
      if (!select || select.value === '') {
        window.showAdminToast?.('Select a customer from the customer book first.', 'danger');
        return;
      }
      applyCustomerFromBook(select.value);
    });

    getEl('quote-regen-id-btn')?.addEventListener('click', () => {
      state.quotationId = generateQuotationId();
      syncInputsFromState();
      saveDraft();
      renderPreview();
    });

    getEl('quote-new-btn')?.addEventListener('click', () => {
      state = createDefaultState();
      syncInputsFromState();
      refreshAll();
      renderSavedQuotations();
      window.showAdminToast?.(`Started new quotation ${state.quotationId}`, 'success');
    });

    getEl('quote-save-btn')?.addEventListener('click', saveCurrentQuotation);

    getEl('quote-saved-search')?.addEventListener('input', renderSavedQuotations);
    getEl('quote-saved-status-filter')?.addEventListener('change', renderSavedQuotations);
    getEl('quote-saved-refresh-btn')?.addEventListener('click', loadSavedQuotations);

    getEl('quote-saved-list')?.addEventListener('click', event => {
      const btn = event.target.closest('button[data-saved-action]');
      if (!btn) return;
      const docId = btn.dataset.docId;
      const action = btn.dataset.savedAction;
      const record = savedQuotations.find(q => q.docId === docId);
      if (!record) return;

      if (action === 'view') {
        loadQuotationIntoEditor(record, { revise: false });
      } else if (action === 'revise') {
        loadQuotationIntoEditor(record, { revise: true });
      } else if (action === 'pdf') {
        exportPdf(record);
      } else if (action === 'delete') {
        deleteSavedQuotationById(docId);
      }
    });

    getEl('quote-copy-btn')?.addEventListener('click', async () => {
      const summary = buildTextSummary(state);
      try {
        await navigator.clipboard.writeText(summary);
        window.showAdminToast?.('Quotation summary copied to clipboard.', 'success');
      } catch (_) {
        window.showAdminToast?.('Could not copy automatically. Use Print / Save PDF instead.', 'danger');
      }
    });

    getEl('quote-export-pdf-btn')?.addEventListener('click', () => exportPdf());

    getEl('quote-add-item-btn')?.addEventListener('click', () => {
      state.items.push(createDefaultItem({ name: 'Custom 3D Print Item', unitPrice: 0 }));
      refreshAll();
    });

    getEl('quote-add-catalog-btn')?.addEventListener('click', () => {
      const select = getEl('quote-catalog-select');
      const selectedId = select?.value;
      if (!selectedId) {
        window.showAdminToast?.('Select a product from the catalog dropdown first.', 'danger');
        return;
      }
      const product = catalogProducts.find(p => p.id === selectedId);
      if (!product) return;
      const specParts = [
        product.category ? `Category: ${product.category}` : '',
        product.material || product.filament || ''
      ].filter(Boolean);
      state.items.push(
        createDefaultItem({
          name: product.productName || product.name || 'Catalog Product',
          sku: product.sku || product.id,
          specs: specParts.join(' · ') || 'Standard Finish',
          qty: 1,
          unitPrice: Number(product.price) || 0,
          discountPct: 0,
          imageUrls: parseItemImages(product.imageUrl || product.image || ''),
          bulkRates: ''
        })
      );
      if (select) select.value = '';
      refreshAll();
    });

    const itemsList = getEl('quote-items-list');
    itemsList?.addEventListener('input', event => {
      const target = event.target;
      const idx = Number(target?.dataset?.index);
      const field = target?.dataset?.field;
      if (!Number.isInteger(idx) || !field || !state.items[idx]) return;

      if (field === 'qty' || field === 'unitPrice' || field === 'discountPct') {
        state.items[idx][field] = Math.max(0, Number(target.value) || 0);
        const lineBox = itemsList.querySelector(`[data-line-total="${idx}"]`);
        if (lineBox) lineBox.textContent = formatInr(computeLineTotal(state.items[idx]));
      } else {
        state.items[idx][field] = target.value;
      }
      saveDraft();
      renderPreview();
    });

    itemsList?.addEventListener('click', event => {
      const btn = event.target.closest('button[data-action]');
      if (!btn) return;
      const idx = Number(btn.dataset.index);
      const action = btn.dataset.action;
      if (!Number.isInteger(idx) || !state.items[idx]) return;

      if (action === 'duplicate') {
        const copy = Object.assign({}, state.items[idx], {
          id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
        });
        state.items.splice(idx + 1, 0, copy);
        refreshAll();
      } else if (action === 'remove') {
        state.items.splice(idx, 1);
        refreshAll();
      }
    });
  }

  function init() {
    if (initialized) return;
    if (!getEl('section-quotations')) return;
    initialized = true;

    const draft = loadDraft();
    if (draft) state = draft;

    syncInputsFromState();
    bindEvents();
    refreshAll();
    window.addEventListener('resize', () => {
      if (state.mode === 'bulk') {
        const stage = getEl('quote-preview-stage');
        if (stage) scaleBulkPreviewPages(stage);
      }
    });
    const previewStage = getEl('quote-preview-stage');
    if (previewStage && typeof ResizeObserver === 'function') {
      new ResizeObserver(() => {
        if (state.mode === 'bulk') scaleBulkPreviewPages(previewStage);
      }).observe(previewStage);
    }
    loadCatalogProductsIfAvailable();
    loadCustomerBookIfAvailable();
    loadSavedQuotations();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return {
    init,
    generateQuotationId,
    createDefaultState,
    createDefaultItem,
    computeLineTotal,
    computeTotals,
    buildCustomerBookFromOrders,
    normalizeSavedQuotationRecord,
    filterSavedQuotations,
    buildQuotationHtml,
    buildTextSummary,
    formatInr
  };
});

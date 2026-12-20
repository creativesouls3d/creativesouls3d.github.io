(function (root) {
  'use strict';

  // Code 128B bar/space module widths for values 0..106 (0..95 = ASCII 32..127, 104 = Start B, 106 = Stop)
  const CODE128_PATTERNS = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112'
  ];
  const CODE128_START_B = 104;
  const CODE128_STOP = 106;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char]));
  }

  function encodeCode128B(value) {
    const code = String(value == null ? '' : value).trim();
    if (!code) return null;
    const symbols = [CODE128_START_B];
    let checksum = CODE128_START_B;
    for (let i = 0; i < code.length; i++) {
      const symbol = code.charCodeAt(i) - 32;
      if (symbol < 0 || symbol > 94) return null;
      symbols.push(symbol);
      checksum += symbol * (i + 1);
    }
    symbols.push(checksum % 103);
    symbols.push(CODE128_STOP);
    return { code, symbols };
  }

  function barcodeSvg(value, height = 48) {
    const encoded = encodeCode128B(value);
    if (!encoded) return '';
    const moduleWidth = 2;
    const quietZone = 10 * moduleWidth;
    let x = quietZone;
    const bars = [];
    for (const symbol of encoded.symbols) {
      const pattern = CODE128_PATTERNS[symbol];
      for (let i = 0; i < pattern.length; i++) {
        const width = Number(pattern[i]) * moduleWidth;
        if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${width}" height="${height}"/>`);
        x += width;
      }
    }
    return `<svg class="coupon-barcode" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x + quietZone} ${height}" role="img" aria-label="Code 128 barcode for ${escapeHtml(encoded.code)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#111827">${bars.join('')}</g></svg>`;
  }

  function printLabels(coupons) {
    const valid = (Array.isArray(coupons) ? coupons : []).filter(item => item && item.code && encodeCode128B(item.code));
    if (!valid.length) {
      root.showAdminToast?.('Select coupons in Coupon Manager first.', 'error');
      return;
    }
    const baseHref = (root.location && root.location.href) ? root.location.href : '';
    const logoUrl = baseHref ? new URL('logo_creativesouls.jpg', baseHref).href : 'logo_creativesouls.jpg';
    const cards = valid.map(item => {
      const termsLeft = item.minimum ? `Min. order ₹${escapeHtml(item.minimum)}` : 'Redeem at checkout';
      const termsRight = item.expiry ? `Valid till ${escapeHtml(item.expiry)}` : 'Limited offer';
      return `<article class="label">
        <div class="label-top">
          <div class="brand">
            <img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Creative Souls 3D" onerror="this.style.display='none'"/>
            <div class="brand-text">
              <span class="brand-name">CREATIVE SOULS <b>3D</b></span>
              <span class="brand-tag">EXCLUSIVE VOUCHER</span>
            </div>
          </div>
          <div class="coupon-offer">${escapeHtml(item.discountText || 'Special Offer')}</div>
        </div>
        <div class="perforation" aria-hidden="true"><span></span><i></i><span></span></div>
        <div class="label-bottom">
          <div class="code-box">
            <span class="code-label">USE CODE</span>
            <strong class="coupon-code">${escapeHtml(item.code)}</strong>
          </div>
          ${barcodeSvg(item.code, 40)}
          <div class="coupon-terms">
            <span>${termsLeft}</span>
            <span>${termsRight}</span>
          </div>
        </div>
      </article>`;
    }).join('');
    const win = root.open('', '_blank');
    if (!win) { root.showAdminToast?.('Allow pop-ups to print coupon stickers.', 'error'); return; }
    win.document.open();
    win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${baseHref ? `<base href="${escapeHtml(baseHref)}">` : ''}<title>Coupon Stickers · Creative Souls 3D</title><style>
      @page{size:A4;margin:8mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{margin:0;background:#f1f5f9;color:#0f172a;font:12px/1.35 'Segoe UI',Arial,sans-serif}
      .toolbar{position:sticky;top:0;z-index:10;display:flex;justify-content:space-between;align-items:center;padding:12px 20px;background:#0f172a;color:#fff;box-shadow:0 2px 10px rgba(15,23,42,.2)}
      .toolbar button{border:0;border-radius:8px;padding:9px 18px;background:#f59e0b;color:#0f172a;font-weight:800;cursor:pointer}
      .sheet{display:grid;grid-template-columns:repeat(3,1fr);gap:4.5mm;padding:8mm}
      .label{position:relative;border:1px solid #cbd5e1;border-radius:3.5mm;background:#fff;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;break-inside:avoid;box-shadow:0 1px 3px rgba(15,23,42,.06)}
      .label-top{padding:3mm 3.5mm 2.2mm;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);color:#fff;text-align:center}
      .brand{display:flex;align-items:center;gap:6px;text-align:left}
      .brand-logo{width:24px;height:24px;border-radius:6px;object-fit:cover;border:1px solid rgba(245,158,11,.7);background:#fff;flex-shrink:0}
      .brand-text{display:flex;flex-direction:column;min-width:0}
      .brand-name{font-size:8.5px;font-weight:800;letter-spacing:.5px;color:#f8fafc;line-height:1.15}
      .brand-name b{color:#f59e0b}
      .brand-tag{font-size:6px;font-weight:700;letter-spacing:.9px;color:#94a3b8;margin-top:1px}
      .coupon-offer{margin-top:2.2mm;padding:1.2mm 2.5mm;border-radius:999px;background:rgba(245,158,11,.16);border:1px solid rgba(245,158,11,.45);color:#fbbf24;font-size:12px;font-weight:900;letter-spacing:.4px;text-transform:uppercase;display:inline-block}
      .perforation{position:relative;display:flex;align-items:center;height:8px;background:#fff;margin-top:-1px}
      .perforation span{width:5px;height:8px;background:#f1f5f9;border:1px solid #cbd5e1}
      .perforation span:first-child{border-left:0;border-radius:0 999px 999px 0}
      .perforation span:last-child{border-right:0;border-radius:999px 0 0 999px}
      .perforation i{flex:1;border-top:1.5px dashed #cbd5e1;height:0}
      .label-bottom{padding:1.5mm 3.5mm 3mm;display:flex;flex-direction:column;align-items:center;gap:1.6mm;background:#fff}
      .code-box{width:100%;display:flex;align-items:center;justify-content:center;gap:6px;padding:1.4mm 2.5mm;border:1px dashed #d97706;border-radius:2mm;background:#fffbeb}
      .code-label{font-size:6.5px;font-weight:800;letter-spacing:.7px;color:#92400e}
      .coupon-code{font-size:14.5px;font-weight:900;letter-spacing:1.1px;color:#0f172a;font-family:'Consolas','Courier New',monospace}
      .coupon-barcode{display:block;width:88%;height:10mm}
      .coupon-terms{width:100%;display:flex;justify-content:space-between;gap:4px;color:#64748b;font-size:6.8px;font-weight:600;border-top:1px solid #f1f5f9;padding-top:1.2mm}
      .coupon-terms span:last-child{text-align:right}
      @media print{body{background:#fff}.toolbar{display:none}.sheet{padding:0;gap:3.5mm}.label{box-shadow:none;border-color:#94a3b8}.perforation span{background:#fff;border-color:#94a3b8}}
      </style></head><body><div class="toolbar"><strong>Creative Souls 3D · ${valid.length} coupon sticker${valid.length === 1 ? '' : 's'}</strong><button onclick="window.print()">Print / Save as PDF</button></div><main class="sheet">${cards}</main></body></html>`);
    win.document.close();
  }

  const api = { barcodeSvg, printLabels };
  root.CouponStickerPrint = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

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
    const cards = valid.map(item => `<article class="label"><div class="brand"><span class="brand-mark">CS</span><span>CREATIVE SOULS <b>3D</b></span><small>MADE WITH CARE</small></div><div class="coupon-offer">${escapeHtml(item.discountText || '')}</div><div class="coupon-code">${escapeHtml(item.code)}</div>${barcodeSvg(item.code, 42)}<div class="coupon-terms"><span>Use at checkout</span><span>${item.expiry ? `Valid through ${escapeHtml(item.expiry)}` : 'Limited offer'}</span></div></article>`).join('');
    const win = root.open('', '_blank');
    if (!win) { root.showAdminToast?.('Allow pop-ups to print coupon stickers.', 'error'); return; }
    win.document.open();
    win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Coupon Stickers · Creative Souls 3D</title><style>
      @page{size:A4;margin:8mm}*{box-sizing:border-box}body{margin:0;background:#f1f5f9;color:#111827;font:12px/1.35 Arial,sans-serif}.toolbar{position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:#111827;color:#fff}.toolbar button{border:0;border-radius:7px;padding:9px 16px;background:#f59e0b;color:#111827;font-weight:800;cursor:pointer}.sheet{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;padding:8mm}.label{min-height:46mm;border:1px dashed #94a3b8;border-radius:4mm;padding:3.5mm;background:linear-gradient(145deg,#fff 70%,#fffbeb);display:flex;flex-direction:column;align-items:center;justify-content:center;break-inside:avoid}.brand{width:100%;display:flex;align-items:center;gap:5px;color:#334155;font-size:8px;font-weight:800;letter-spacing:.45px}.brand-mark{display:grid;place-items:center;width:20px;height:20px;border-radius:6px;background:#f59e0b;color:#111827;font-size:9px}.brand b{color:#d97706}.brand small{margin-left:auto;color:#94a3b8;font-size:6px}.coupon-offer{margin-top:2mm;color:#b45309;font-size:12px;font-weight:900;text-transform:uppercase}.coupon-code{margin-top:1mm;font-size:17px;font-weight:900;letter-spacing:1px}.coupon-barcode{display:block;width:84%;height:11mm;margin-top:1mm}.coupon-terms{width:100%;display:flex;justify-content:space-between;gap:3px;margin-top:1mm;color:#64748b;font-size:7px}.coupon-terms span:last-child{text-align:right}@media print{body{background:#fff}.toolbar{display:none}.sheet{padding:0;gap:3mm}.label{border-color:#cbd5e1;background:#fff}}
      </style></head><body><div class="toolbar"><strong>Creative Souls 3D · ${valid.length} coupon stickers</strong><button onclick="window.print()">Print / Save as PDF</button></div><main class="sheet">${cards}</main></body></html>`);
    win.document.close();
  }

  const api = { barcodeSvg, printLabels };
  root.CouponStickerPrint = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

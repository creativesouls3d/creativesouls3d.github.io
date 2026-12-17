/**
 * Creative Souls 3D - Bulk Packaging Stickers Generator
 * Generates and exports print-ready bulk packaging, handling, warning, and brand stickers
 * across A4, Letter, A5, and Thermal label rolls with SVG, 300-DPI PNG, HTML, and Print/PDF export.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(typeof root.BatchOrderPrint !== 'undefined' ? root.BatchOrderPrint : null);
  } else {
    root.PackagingStickers = factory(root.BatchOrderPrint || null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (BatchOrderPrintRef) {
  'use strict';

  // ── 1. PAPER & STICKER SIZE PRESETS ──────────────────────────────
  const PAPER_PRESETS = {
    a4: { id: 'a4', name: 'A4 Sheet (210 × 297 mm)', widthMm: 210, heightMm: 297, marginMm: 2.5 },
    letter: { id: 'letter', name: 'US Letter (215.9 × 279.4 mm)', widthMm: 215.9, heightMm: 279.4, marginMm: 2.5 },
    a5: { id: 'a5', name: 'A5 Half Sheet (148 × 210 mm)', widthMm: 148, heightMm: 210, marginMm: 2 },
    thermal4x6: { id: 'thermal4x6', name: 'Thermal 4×6 in (101.6 × 152.4 mm)', widthMm: 101.6, heightMm: 152.4, marginMm: 1.5 },
    thermal4x4: { id: 'thermal4x4', name: 'Thermal 4×4 in (101.6 × 101.6 mm)', widthMm: 101.6, heightMm: 101.6, marginMm: 1.5 },
    thermal3x2: { id: 'thermal3x2', name: 'Thermal 3×2 in (76.2 × 50.8 mm)', widthMm: 76.2, heightMm: 50.8, marginMm: 1.5 }
  };

  const STICKER_PRESETS = {
    parcel: { id: 'parcel', name: 'Classic Parcel (67 × 45 mm)', widthMm: 67, heightMm: 45 },
    square: { id: 'square', name: 'Square Seal (50 × 50 mm)', widthMm: 50, heightMm: 50 },
    large: { id: 'large', name: 'Large Warning (95 × 55 mm)', widthMm: 95, heightMm: 55 },
    compact: { id: 'compact', name: 'Compact Strip (66 × 30 mm)', widthMm: 66, heightMm: 30 },
    boxtop: { id: 'boxtop', name: 'Box Topper (100 × 70 mm)', widthMm: 100, heightMm: 70 }
  };

  // ── 2. 10 BRAND PACKAGING STICKER TEMPLATES ──────────────────────
  const STICKER_TEMPLATES = [
    {
      id: 'fragile',
      category: 'Handling',
      name: 'Fragile — Handle With Care',
      badge: 'ALERT',
      headline: 'FRAGILE',
      subline: 'HANDLE WITH CARE',
      detail: 'Delicate 3D printed parts inside · Do not drop or crush',
      accent: '#dc2626',
      bgTint: '#fef2f2',
      border: '#dc2626',
      iconType: 'fragile'
    },
    {
      id: 'this-side-up',
      category: 'Handling',
      name: 'This Side Up',
      badge: 'ORIENTATION',
      headline: 'THIS SIDE UP',
      subline: 'KEEP UPRIGHT IN TRANSIT',
      detail: 'Store & transport upright to protect fine 3D details',
      accent: '#ea580c',
      bgTint: '#fff7ed',
      border: '#ea580c',
      iconType: 'arrows-up'
    },
    {
      id: 'keep-dry-heat',
      category: 'Protection',
      name: 'Keep Dry & Cool (<50°C)',
      badge: 'CLIMATE',
      headline: 'KEEP DRY & COOL',
      subline: 'PROTECT FROM HEAT (>50°C)',
      detail: 'Avoid direct sunlight, hot dashboards & moisture',
      accent: '#0284c7',
      bgTint: '#f0f9ff',
      border: '#0284c7',
      iconType: 'sun-drop'
    },
    {
      id: 'thank-you',
      category: 'Inside the Box',
      name: 'Thank You For Your Order',
      badge: 'WITH LOVE',
      headline: 'THANK YOU!',
      subline: 'FOR SUPPORTING SMALL BUSINESS',
      detail: 'Crafted with care · Share your unboxing & tag us!',
      accent: '#7c3aed',
      bgTint: '#f5f3ff',
      border: '#7c3aed',
      iconType: 'heart'
    },
    {
      id: 'handcrafted',
      category: 'Brand',
      name: 'Custom 3D Printed With Care',
      badge: 'STUDIO',
      headline: '3D PRINTED',
      subline: 'CRAFTED LAYER BY LAYER',
      detail: 'Precision additive craft · Hand-finished in India',
      accent: '#d97706',
      bgTint: '#fffbeb',
      border: '#d97706',
      iconType: 'cube'
    },
    {
      id: 'do-not-crush',
      category: 'Handling',
      name: 'Do Not Bend or Crush',
      badge: 'CAUTION',
      headline: 'DO NOT CRUSH',
      subline: 'DO NOT BEND OR STACK HEAVY',
      detail: 'Rigid custom 3D printed item enclosed · Handle gently',
      accent: '#b91c1c',
      bgTint: '#fef2f2',
      border: '#991b1b',
      iconType: 'no-crush'
    },
    {
      id: 'qc-passed',
      category: 'Quality',
      name: 'QC Passed & Inspected',
      badge: 'VERIFIED',
      headline: 'QC PASSED',
      subline: 'INSPECTED & PACKED BY HAND',
      detail: 'Surface finish, tolerances & strength verified',
      accent: '#059669',
      bgTint: '#ecfdf5',
      border: '#059669',
      iconType: 'check-seal'
    },
    {
      id: 'custom-gift',
      category: 'Brand',
      name: 'Personalized Gift Inside',
      badge: 'BESPOKE',
      headline: 'MADE FOR YOU',
      subline: 'CUSTOM PERSONALIZED GIFT',
      detail: 'Open with excitement · One-of-a-kind 3D creation',
      accent: '#db2777',
      bgTint: '#fdf2f8',
      border: '#db2777',
      iconType: 'gift'
    },
    {
      id: 'eco-pla',
      category: 'Material',
      name: 'Eco-Friendly Bio PLA',
      badge: 'ECO CRAFT',
      headline: 'ECO-PLA PRINT',
      subline: 'PLANT-BASED BIO-POLYMER',
      detail: 'Printed using renewable corn-starch derived PLA',
      accent: '#15803d',
      bgTint: '#f0fdf4',
      border: '#16a34a',
      iconType: 'leaf'
    },
    {
      id: 'scan-care',
      category: 'Support',
      name: 'Scan To Track & Care Guide',
      badge: 'QR SUPPORT',
      headline: 'SCAN & TRACK',
      subline: 'ORDER STATUS & CARE GUIDE',
      detail: 'Scan QR for live tracking, care tips & support',
      accent: '#0f172a',
      bgTint: '#f8fafc',
      border: '#334155',
      iconType: 'qr'
    },
    {
      id: 'sustainable-packaging',
      category: 'Sustainability',
      name: 'Reused & Eco Packing',
      badge: 'REUSED PACK',
      headline: 'REUSED PACKAGING',
      subline: 'RECYCLED BOXES & NEWSPAPER',
      detail: 'We reuse clean boxes & paper cushioning to cut waste',
      accent: '#166534',
      bgTint: '#f0fdf4',
      border: '#15803d',
      iconType: 'recycle'
    },
    {
      id: 'tamper-evident',
      category: 'Security',
      name: 'Security & Tamper Seal',
      badge: 'SEALED',
      headline: 'SECURITY SEAL',
      subline: 'DO NOT ACCEPT IF BROKEN',
      detail: 'Inspected & sealed · Report tampering before signing',
      accent: '#1d4ed8',
      bgTint: '#eff6ff',
      border: '#1d4ed8',
      iconType: 'shield'
    },
    {
      id: 'unboxing-video',
      category: 'Support',
      name: 'Record Unboxing Video',
      badge: 'WARRANTY',
      headline: 'FILM UNBOXING',
      subline: 'RECORD VIDEO BEFORE OPENING',
      detail: 'Helps us resolve transit damage claims instantly',
      accent: '#9333ea',
      bgTint: '#faf5ff',
      border: '#9333ea',
      iconType: 'video'
    },
    {
      id: 'small-parts',
      category: 'Safety',
      name: 'Small Parts Warning',
      badge: 'SAFETY',
      headline: 'SMALL PARTS',
      subline: 'KEEP AWAY FROM KIDS (<3 YRS)',
      detail: 'Custom 3D miniatures & keychains · Not a toddler toy',
      accent: '#ca8a04',
      bgTint: '#fefce8',
      border: '#ca8a04',
      iconType: 'alert'
    },
    {
      id: 'open-carefully',
      category: 'Handling',
      name: 'Open Gently — No Blades',
      badge: 'CAUTION',
      headline: 'OPEN GENTLY',
      subline: 'DO NOT USE SHARP KNIFE',
      detail: 'Cut tape carefully to avoid scratching your 3D print',
      accent: '#be123c',
      bgTint: '#fff1f2',
      border: '#be123c',
      iconType: 'scissors'
    },
    {
      id: 'review-discount',
      category: 'Brand',
      name: 'Review & Earn Rewards',
      badge: 'REWARDS',
      headline: 'LOVE IT? 5★',
      subline: 'SHARE A REVIEW & TAG US',
      detail: 'Your feedback helps our small 3D studio grow!',
      accent: '#0d9488',
      bgTint: '#f0fdfa',
      border: '#0d9488',
      iconType: 'star'
    }
  ];

  // These designs are printed as small inserts or seals placed inside the parcel.
  STICKER_TEMPLATES.push(
    {
      id: 'custom-insert', category: 'Inside the Box', name: 'Custom Message Sticker',
      badge: 'MADE FOR YOU', headline: 'A LITTLE NOTE', subline: 'MADE ESPECIALLY FOR YOU',
      detail: 'Add your own message in Customize Brand & Copy', accent: '#db2777',
      bgTint: '#fdf2f8', border: '#db2777', iconType: 'heart'
    },
    {
      id: 'care-card', category: 'Inside the Box', name: 'Care Instructions',
      badge: 'A QUICK TIP', headline: 'MADE TO LAST', subline: 'HANDLE YOUR 3D PRINT WITH CARE',
      detail: 'Keep away from high heat & clean gently with a soft cloth', accent: '#0891b2',
      bgTint: '#ecfeff', border: '#0891b2', iconType: 'check-seal'
    },
    {
      id: 'share-unboxing', category: 'Inside the Box', name: 'Share Your Unboxing',
      badge: 'WE LOVE TO SEE IT', headline: 'ENJOY YOUR NEW TREASURE!', subline: 'SHARE YOUR UNBOXING WITH US',
      detail: 'Tag Creative Souls 3D and show us where your new piece lives', accent: '#7c3aed',
      bgTint: '#f5f3ff', border: '#7c3aed', iconType: 'star'
    }
  );

  // ── 3. HELPERS ───────────────────────────────────────────────────
  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function wrapText(text, maxCharsPerLine, maxLines) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const w of words) {
      const next = current ? `${current} ${w}` : w;
      if (next.length <= maxCharsPerLine) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = w.length > maxCharsPerLine ? w.slice(0, maxCharsPerLine - 1) + '…' : w;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines.slice(0, maxLines);
  }

  function calculateStickerPacking(paper, stickerW, stickerH, gapMm = 1, autoFit = true) {
    const margin = paper.marginMm ?? 2.5;
    const availW = Math.max(10, paper.widthMm - margin * 2);
    const availH = Math.max(10, paper.heightMm - margin * 2);
    const cols = Math.max(1, Math.floor((availW + gapMm) / (stickerW + gapMm)));
    const rows = Math.max(1, Math.floor((availH + gapMm) / (stickerH + gapMm)));

    const fittedW = autoFit
      ? Number(((availW - (cols - 1) * gapMm) / cols).toFixed(2))
      : stickerW;
    const fittedH = autoFit
      ? Number(((availH - (rows - 1) * gapMm) / rows).toFixed(2))
      : stickerH;

    return {
      cols,
      rows,
      perSheet: cols * rows,
      marginMm: margin,
      gapMm,
      stickerW: fittedW,
      stickerH: fittedH,
      usedWidthMm: cols * fittedW + (cols - 1) * gapMm,
      usedHeightMm: rows * fittedH + (rows - 1) * gapMm
    };
  }

  // ── 4. VECTOR ICON RENDERER (PURE SVG, SELF-CONTAINED) ───────────
  function renderIconSvg(iconType, color, cx, cy, size, qrUrl) {
    const r = size / 2;
    const stroke = color;
    const sw = Math.max(1.6, size * 0.085);

    switch (iconType) {
      case 'fragile':
        // Wine glass / delicate goblet with crack
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <path d="M${size * 0.25} ${size * 0.12} H${size * 0.75} L${size * 0.68} ${size * 0.45} C${size * 0.66} ${size * 0.58} ${size * 0.56} ${size * 0.64} ${size * 0.5} ${size * 0.64} C${size * 0.44} ${size * 0.64} ${size * 0.34} ${size * 0.58} ${size * 0.32} ${size * 0.45} Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <line x1="${size * 0.5}" y1="${size * 0.64}" x2="${size * 0.5}" y2="${size * 0.88}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <line x1="${size * 0.32}" y1="${size * 0.88}" x2="${size * 0.68}" y2="${size * 0.88}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <polyline points="${size * 0.52},${size * 0.16} ${size * 0.44},${size * 0.32} ${size * 0.55},${size * 0.39} ${size * 0.47},${size * 0.53}" fill="none" stroke="${stroke}" stroke-width="${sw * 0.85}" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`;

      case 'arrows-up':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <line x1="${size * 0.3}" y1="${size * 0.74}" x2="${size * 0.3}" y2="${size * 0.22}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <polyline points="${size * 0.16},${size * 0.38} ${size * 0.3},${size * 0.2} ${size * 0.44},${size * 0.38}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="${size * 0.7}" y1="${size * 0.74}" x2="${size * 0.7}" y2="${size * 0.22}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <polyline points="${size * 0.56},${size * 0.38} ${size * 0.7},${size * 0.2} ${size * 0.84},${size * 0.38}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="${size * 0.16}" y1="${size * 0.86}" x2="${size * 0.84}" y2="${size * 0.86}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
        </g>`;

      case 'sun-drop':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <path d="M${size * 0.5} ${size * 0.14} C${size * 0.5} ${size * 0.14} ${size * 0.78} ${size * 0.48} ${size * 0.78} ${size * 0.64} A${size * 0.28} ${size * 0.28} 0 1 1 ${size * 0.22} ${size * 0.64} C${size * 0.22} ${size * 0.48} ${size * 0.5} ${size * 0.14} ${size * 0.5} ${size * 0.14} Z" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <line x1="${size * 0.16}" y1="${size * 0.2}" x2="${size * 0.84}" y2="${size * 0.88}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
        </g>`;

      case 'heart':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <path d="M${size * 0.5} ${size * 0.84} C${size * 0.5} ${size * 0.84} ${size * 0.14} ${size * 0.6} ${size * 0.14} ${size * 0.36} A${size * 0.19} ${size * 0.19} 0 0 1 ${size * 0.5} ${size * 0.28} A${size * 0.19} ${size * 0.19} 0 0 1 ${size * 0.86} ${size * 0.36} C${size * 0.86} ${size * 0.6} ${size * 0.5} ${size * 0.84} ${size * 0.5} ${size * 0.84} Z" fill="${stroke}" fill-opacity="0.16" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        </g>`;

      case 'cube':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <polygon points="${size * 0.5},${size * 0.12} ${size * 0.84},${size * 0.31} ${size * 0.84},${size * 0.69} ${size * 0.5},${size * 0.88} ${size * 0.16},${size * 0.69} ${size * 0.16},${size * 0.31}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <polyline points="${size * 0.16},${size * 0.31} ${size * 0.5},${size * 0.5} ${size * 0.84},${size * 0.31}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <line x1="${size * 0.5}" y1="${size * 0.5}" x2="${size * 0.5}" y2="${size * 0.88}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
        </g>`;

      case 'no-crush':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <rect x="${size * 0.22}" y="${size * 0.44}" width="${size * 0.56}" height="${size * 0.36}" rx="2" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <line x1="${size * 0.5}" y1="${size * 0.12}" x2="${size * 0.5}" y2="${size * 0.35}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <polyline points="${size * 0.38},${size * 0.24} ${size * 0.5},${size * 0.36} ${size * 0.62},${size * 0.24}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="${size * 0.14}" y1="${size * 0.86}" x2="${size * 0.86}" y2="${size * 0.14}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
        </g>`;

      case 'check-seal':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <circle cx="${size * 0.5}" cy="${size * 0.5}" r="${size * 0.36}" fill="${stroke}" fill-opacity="0.14" stroke="${stroke}" stroke-width="${sw}"/>
          <polyline points="${size * 0.32},${size * 0.52} ${size * 0.45},${size * 0.65} ${size * 0.7},${size * 0.36}" fill="none" stroke="${stroke}" stroke-width="${sw * 1.1}" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`;

      case 'gift':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <rect x="${size * 0.18}" y="${size * 0.4}" width="${size * 0.64}" height="${size * 0.44}" rx="2" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <rect x="${size * 0.14}" y="${size * 0.28}" width="${size * 0.72}" height="${size * 0.13}" rx="1.5" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <line x1="${size * 0.5}" y1="${size * 0.28}" x2="${size * 0.5}" y2="${size * 0.84}" stroke="${stroke}" stroke-width="${sw}"/>
          <path d="M${size * 0.5} ${size * 0.28} C${size * 0.34} ${size * 0.28} ${size * 0.3} ${size * 0.14} ${size * 0.41} ${size * 0.14} C${size * 0.48} ${size * 0.14} ${size * 0.5} ${size * 0.28} ${size * 0.5} ${size * 0.28} Z" fill="none" stroke="${stroke}" stroke-width="${sw * 0.9}"/>
          <path d="M${size * 0.5} ${size * 0.28} C${size * 0.66} ${size * 0.28} ${size * 0.7} ${size * 0.14} ${size * 0.59} ${size * 0.14} C${size * 0.52} ${size * 0.14} ${size * 0.5} ${size * 0.28} ${size * 0.5} ${size * 0.28} Z" fill="none" stroke="${stroke}" stroke-width="${sw * 0.9}"/>
        </g>`;

      case 'leaf':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <path d="M${size * 0.82} ${size * 0.18} C${size * 0.42} ${size * 0.18} ${size * 0.2} ${size * 0.4} ${size * 0.2} ${size * 0.72} C${size * 0.2} ${size * 0.78} ${size * 0.24} ${size * 0.82} ${size * 0.3} ${size * 0.82} C${size * 0.62} ${size * 0.82} ${size * 0.82} ${size * 0.6} ${size * 0.82} ${size * 0.18} Z" fill="${stroke}" fill-opacity="0.14" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M${size * 0.18} ${size * 0.84} Q${size * 0.46} ${size * 0.56} ${size * 0.72} ${size * 0.3}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
        </g>`;

      case 'qr': {
        const qrGen = BatchOrderPrintRef && typeof BatchOrderPrintRef.generateQRCodeSVG === 'function'
          ? BatchOrderPrintRef.generateQRCodeSVG
          : (typeof root !== 'undefined' && root.BatchOrderPrint && root.BatchOrderPrint.generateQRCodeSVG) || null;
        if (qrGen) {
          const qrSvg = qrGen(qrUrl || 'https://creativesouls3d.github.io/track-order.html', Math.round(size * 3.4));
          if (qrSvg) {
            const inner = qrSvg
              .replace(/^<svg[^>]*>/i, '')
              .replace(/<\/svg>$/i, '');
            const scale = (size / Math.round(size * 3.4)).toFixed(4);
            return `<g transform="translate(${cx - r}, ${cy - r}) scale(${scale})">${inner}</g>`;
          }
        }
        // Fallback finder-pattern icon if QR engine isn't loaded
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <rect x="${size * 0.14}" y="${size * 0.14}" width="${size * 0.28}" height="${size * 0.28}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <rect x="${size * 0.58}" y="${size * 0.14}" width="${size * 0.28}" height="${size * 0.28}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <rect x="${size * 0.14}" y="${size * 0.58}" width="${size * 0.28}" height="${size * 0.28}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <rect x="${size * 0.58}" y="${size * 0.58}" width="${size * 0.12}" height="${size * 0.12}" fill="${stroke}"/>
          <rect x="${size * 0.74}" y="${size * 0.74}" width="${size * 0.12}" height="${size * 0.12}" fill="${stroke}"/>
        </g>`;
      }

      case 'recycle':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <path d="M${size * 0.14} ${size * 0.5} A${size * 0.36} ${size * 0.36} 0 0 1 ${size * 0.81} ${size * 0.32}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <polyline points="${size * 0.81},${size * 0.18} ${size * 0.81},${size * 0.32} ${size * 0.67},${size * 0.32}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M${size * 0.86} ${size * 0.5} A${size * 0.36} ${size * 0.36} 0 0 1 ${size * 0.19} ${size * 0.68}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <polyline points="${size * 0.19},${size * 0.82} ${size * 0.19},${size * 0.68} ${size * 0.33},${size * 0.68}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="${size * 0.34}" y="${size * 0.37}" width="${size * 0.32}" height="${size * 0.26}" rx="1.2" fill="${stroke}" fill-opacity="0.14" stroke="${stroke}" stroke-width="${sw * 0.85}" stroke-linejoin="round"/>
          <line x1="${size * 0.34}" y1="${size * 0.45}" x2="${size * 0.66}" y2="${size * 0.45}" stroke="${stroke}" stroke-width="${sw * 0.85}"/>
          <line x1="${size * 0.5}" y1="${size * 0.37}" x2="${size * 0.5}" y2="${size * 0.45}" stroke="${stroke}" stroke-width="${sw * 0.85}"/>
        </g>`;

      case 'shield':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <path d="M${size * 0.5} ${size * 0.12} L${size * 0.82} ${size * 0.25} V${size * 0.5} C${size * 0.82} ${size * 0.72} ${size * 0.5} ${size * 0.88} ${size * 0.5} ${size * 0.88} C${size * 0.5} ${size * 0.88} ${size * 0.18} ${size * 0.72} ${size * 0.18} ${size * 0.5} V${size * 0.25} Z" fill="${stroke}" fill-opacity="0.14" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <polyline points="${size * 0.36},${size * 0.5} ${size * 0.46},${size * 0.61} ${size * 0.66},${size * 0.39}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`;

      case 'video':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <rect x="${size * 0.14}" y="${size * 0.28}" width="${size * 0.52}" height="${size * 0.44}" rx="2" fill="${stroke}" fill-opacity="0.12" stroke="${stroke}" stroke-width="${sw}"/>
          <polygon points="${size * 0.66},${size * 0.4} ${size * 0.88},${size * 0.28} ${size * 0.88},${size * 0.72} ${size * 0.66},${size * 0.6}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        </g>`;

      case 'alert':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <polygon points="${size * 0.5},${size * 0.14} ${size * 0.86},${size * 0.82} ${size * 0.14},${size * 0.82}" fill="${stroke}" fill-opacity="0.14" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
          <line x1="${size * 0.5}" y1="${size * 0.38}" x2="${size * 0.5}" y2="${size * 0.6}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <circle cx="${size * 0.5}" cy="${size * 0.72}" r="${size * 0.04}" fill="${stroke}"/>
        </g>`;

      case 'scissors':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <circle cx="${size * 0.28}" cy="${size * 0.32}" r="${size * 0.12}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <circle cx="${size * 0.28}" cy="${size * 0.68}" r="${size * 0.12}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
          <line x1="${size * 0.38}" y1="${size * 0.38}" x2="${size * 0.82}" y2="${size * 0.72}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <line x1="${size * 0.38}" y1="${size * 0.62}" x2="${size * 0.82}" y2="${size * 0.28}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
          <line x1="${size * 0.16}" y1="${size * 0.84}" x2="${size * 0.84}" y2="${size * 0.16}" stroke="${stroke}" stroke-width="${sw * 0.9}" stroke-linecap="round"/>
        </g>`;

      case 'star':
        return `<g transform="translate(${cx - r}, ${cy - r})">
          <polygon points="${size * 0.5},${size * 0.14} ${size * 0.61},${size * 0.38} ${size * 0.87},${size * 0.42} ${size * 0.68},${size * 0.6} ${size * 0.73},${size * 0.86} ${size * 0.5},${size * 0.73} ${size * 0.27},${size * 0.86} ${size * 0.32},${size * 0.6} ${size * 0.13},${size * 0.42} ${size * 0.39},${size * 0.38}" fill="${stroke}" fill-opacity="0.16" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        </g>`;

      default:
        return '';
    }
  }

  // ── 5. INDIVIDUAL STICKER SVG RENDERER (MILLIMETER COORDINATES) ──
  function renderStickerGroup(template, opts) {
    const w = opts.widthMm;
    const h = opts.heightMm;
    const x = opts.xMm || 0;
    const y = opts.yMm || 0;
    const theme = opts.theme || 'color'; // 'color' | 'bw' | 'kraft'
    const rounded = opts.rounded !== false;
    const cutGuides = opts.cutGuides !== false;
    const brandName = (opts.brandName || 'CREATIVE SOULS 3D').toUpperCase();
    const brandUrl = opts.brandUrl || 'creativesouls3d.github.io';
    const qrUrl = opts.qrUrl || 'https://creativesouls3d.github.io/track-order.html';

    const override = (opts.overrides && opts.overrides[template.id]) || {};
    const headline = (override.headline || template.headline).toUpperCase();
    const subline = (override.subline || template.subline).toUpperCase();
    const detail = override.detail || template.detail;

    const palette = theme === 'bw'
      ? { accent: '#0f172a', bg: '#ffffff', border: '#0f172a', text: '#0f172a', muted: '#334155', pillText: '#ffffff' }
      : theme === 'kraft'
        ? { accent: '#451a03', bg: '#fef3c7', border: '#78350f', text: '#292524', muted: '#57534e', pillText: '#fffbeb' }
        : { accent: template.accent, bg: template.bgTint, border: template.border, text: '#0f172a', muted: '#475569', pillText: '#ffffff' };

    const rx = rounded ? Math.min(3.0, Math.min(w, h) * 0.07) : 0.4;
    const pad = Math.max(2.0, Math.min(w, h) * 0.055);
    const isCompact = h <= 34;
    const isSquare = Math.abs(w - h) < 8;

    // Header & footer bar heights scaled to label
    const headerH = isCompact ? 4.8 : Math.min(6.8, h * 0.145);
    const footerH = isCompact ? 3.8 : Math.min(5.2, h * 0.115);
    const bodyTop = headerH + pad * 0.45;
    const bodyH = Math.max(10, h - headerH - footerH - pad * 0.85);

    // Icon placement (left column on wide, top-center on square)
    const iconSize = isSquare
      ? Math.min(w * 0.28, bodyH * 0.36)
      : Math.min(bodyH * 0.72, w * 0.22);

    let iconCx, iconCy, textX, textMaxW, textAnchor, headlineY, sublineY, detailStartY;

    if (isSquare && h >= 44) {
      iconCx = w / 2;
      iconCy = bodyTop + iconSize * 0.5;
      textX = w / 2;
      textAnchor = 'middle';
      textMaxW = Math.max(16, w - pad * 2.2);
      headlineY = bodyTop + iconSize + Math.max(3.2, bodyH * 0.13);
      sublineY = headlineY + Math.max(2.8, bodyH * 0.105);
      detailStartY = sublineY + Math.max(2.6, bodyH * 0.095);
    } else {
      iconCx = pad + iconSize * 0.5;
      iconCy = bodyTop + bodyH * 0.5;
      textX = pad + iconSize + pad * 0.65;
      textAnchor = 'start';
      textMaxW = Math.max(16, w - textX - pad * 1.1);
      headlineY = bodyTop + bodyH * (isCompact ? 0.36 : 0.30);
      sublineY = headlineY + (isCompact ? 3.1 : Math.max(3.4, bodyH * 0.165));
      detailStartY = sublineY + (isCompact ? 2.6 : Math.max(3.0, bodyH * 0.14));
    }

    // Fit each text line strictly within textMaxW (bold uppercase ~0.68em/char, regular ~0.55em/char)
    const headFont = Math.max(2.1, Math.min(isSquare ? 4.4 : 5.2, textMaxW / Math.max(4, headline.length * 0.68)));
    const subFont = Math.max(1.65, Math.min(2.45, headFont * 0.52, textMaxW / Math.max(6, subline.length * 0.66)));
    const detailFont = Math.max(1.5, Math.min(2.15, subFont * 0.92));

    const subMaxChars = Math.max(8, Math.floor(textMaxW / (subFont * 0.65)));
    const subLines = wrapText(subline, subMaxChars, isCompact ? 1 : 2);
    const subBlockShift = (subLines.length - 1) * (subFont * 1.2);
    const effectiveDetailY = detailStartY + subBlockShift;

    const detailMaxChars = Math.max(10, Math.floor(textMaxW / (detailFont * 0.56)));
    const availDetailLines = Math.max(1, Math.floor((h - footerH - pad * 0.35 - effectiveDetailY) / (detailFont * 1.28)) + 1);
    const detailLines = wrapText(detail, detailMaxChars, Math.min(isCompact ? 1 : 2, availDetailLines));

    // Scale header & footer text so left/right labels never collide or overflow
    const headerAvailW = Math.max(16, w - pad * 2.4);
    const headerFont = Math.max(1.6, Math.min(headerH * 0.40, headerAvailW / Math.max(10, (brandName.length + template.badge.length + 2) * 0.66)));
    const badgeFont = Math.max(1.45, headerFont * 0.86);
    const footerFont = Math.max(1.45, Math.min(footerH * 0.40, headerAvailW / Math.max(10, (brandUrl.length + 15) * 0.58)));

    const clipId = `stk-clip-${escapeXml(template.id)}-${Math.round(x * 10)}-${Math.round(y * 10)}`;

    const cutGuideSvg = cutGuides
      ? `<rect x="0" y="0" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="#94a3b8" stroke-width="0.2" stroke-dasharray="1.1 1.1"/>`
      : '';

    const subSvg = subLines.map((line, idx) =>
      `<text x="${textX.toFixed(2)}" y="${(sublineY + idx * (subFont * 1.2)).toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${subFont.toFixed(2)}" font-weight="800" fill="${palette.text}" text-anchor="${textAnchor}" letter-spacing="0.08">${escapeXml(line)}</text>`
    ).join('');

    const detailSvg = detailLines.map((line, idx) =>
      `<text x="${textX.toFixed(2)}" y="${(effectiveDetailY + idx * (detailFont * 1.26)).toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${detailFont.toFixed(2)}" font-weight="500" fill="${palette.muted}" text-anchor="${textAnchor}">${escapeXml(line)}</text>`
    ).join('');

    return `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)})">
      <defs><clipPath id="${clipId}"><rect x="0.4" y="0.4" width="${(w - 0.8).toFixed(2)}" height="${(h - 0.8).toFixed(2)}" rx="${rx}"/></clipPath></defs>
      ${cutGuideSvg}
      <g clip-path="url(#${clipId})">
        <rect x="0.4" y="0.4" width="${(w - 0.8).toFixed(2)}" height="${(h - 0.8).toFixed(2)}" rx="${rx}" fill="${palette.bg}"/>
        <rect x="0.4" y="0.4" width="${(w - 0.8).toFixed(2)}" height="${headerH.toFixed(2)}" fill="${palette.accent}"/>
        <text x="${pad.toFixed(2)}" y="${(headerH * 0.68).toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${headerFont.toFixed(2)}" font-weight="800" fill="${palette.pillText}" letter-spacing="0.15">${escapeXml(brandName)}</text>
        <text x="${(w - pad).toFixed(2)}" y="${(headerH * 0.68).toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${badgeFont.toFixed(2)}" font-weight="700" fill="${palette.pillText}" fill-opacity="0.92" text-anchor="end" letter-spacing="0.18">${escapeXml(template.badge)}</text>
        ${renderIconSvg(template.iconType, palette.accent, iconCx, iconCy, iconSize, qrUrl)}
        <text x="${textX.toFixed(2)}" y="${headlineY.toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${headFont.toFixed(2)}" font-weight="900" fill="${palette.accent}" text-anchor="${textAnchor}" letter-spacing="0.1">${escapeXml(headline)}</text>
        ${subSvg}
        ${detailSvg}
        <line x1="${pad.toFixed(2)}" y1="${(h - footerH).toFixed(2)}" x2="${(w - pad).toFixed(2)}" y2="${(h - footerH).toFixed(2)}" stroke="${palette.border}" stroke-opacity="0.22" stroke-width="0.25"/>
        <text x="${pad.toFixed(2)}" y="${(h - footerH * 0.32).toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${footerFont.toFixed(2)}" font-weight="600" fill="${palette.muted}">${escapeXml(brandUrl)}</text>
        <text x="${(w - pad).toFixed(2)}" y="${(h - footerH * 0.32).toFixed(2)}" font-family="'Outfit', 'Inter', Arial, sans-serif" font-size="${(footerFont * 0.92).toFixed(2)}" font-weight="700" fill="${palette.accent}" text-anchor="end">MADE IN INDIA</text>
      </g>
      <rect x="0.4" y="0.4" width="${(w - 0.8).toFixed(2)}" height="${(h - 0.8).toFixed(2)}" rx="${rx}" fill="none" stroke="${palette.border}" stroke-width="0.55"/>
    </g>`;
  }

  function renderSingleStickerSVG(template, opts = {}) {
    const w = Number(opts.widthMm) || 70;
    const h = Number(opts.heightMm) || 45;
    const group = renderStickerGroup(template, { ...opts, widthMm: w, heightMm: h, xMm: 0, yMm: 0 });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm" role="img" aria-label="${escapeXml(template.name)}">${group}</svg>`;
  }

  // ── 6. BULK SHEET PACKER & SVG GENERATOR ─────────────────────────
  function buildStickerQueue(selectedCounts) {
    const queue = [];
    for (const tpl of STICKER_TEMPLATES) {
      const count = Math.max(0, Math.floor(Number(selectedCounts[tpl.id]) || 0));
      for (let i = 0; i < count; i++) {
        queue.push(tpl);
      }
    }
    return queue;
  }

  function generateSheetSVGs(state) {
    const paper = PAPER_PRESETS[state.paperId] || PAPER_PRESETS.a4;
    const preset = STICKER_PRESETS[state.stickerPresetId];
    const baseW = Math.max(25, Math.min(paper.widthMm - 4, Number(state.customWidthMm || (preset ? preset.widthMm : 67))));
    const baseH = Math.max(20, Math.min(paper.heightMm - 4, Number(state.customHeightMm || (preset ? preset.heightMm : 45))));
    const autoFit = state.autoFit !== false;
    const packing = calculateStickerPacking(paper, baseW, baseH, state.gapMm ?? 1, autoFit);
    const stickerW = packing.stickerW;
    const stickerH = packing.stickerH;

    const queue = buildStickerQueue(state.counts || {});
    if (queue.length === 0) {
      return { paper, packing, stickerW, stickerH, totalStickers: 0, sheets: [] };
    }

    const offsetX = Math.max(packing.marginMm, (paper.widthMm - packing.usedWidthMm) / 2);
    const offsetY = Math.max(packing.marginMm, (paper.heightMm - packing.usedHeightMm) / 2);

    const sheets = [];
    for (let i = 0; i < queue.length; i += packing.perSheet) {
      const slice = queue.slice(i, i + packing.perSheet);
      let itemsSvg = '';
      slice.forEach((tpl, idx) => {
        const col = idx % packing.cols;
        const row = Math.floor(idx / packing.cols);
        const xMm = offsetX + col * (stickerW + packing.gapMm);
        const yMm = offsetY + row * (stickerH + packing.gapMm);
        itemsSvg += renderStickerGroup(tpl, {
          ...state,
          widthMm: stickerW,
          heightMm: stickerH,
          xMm,
          yMm
        });
      });

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${paper.widthMm} ${paper.heightMm}" width="${paper.widthMm}mm" height="${paper.heightMm}mm" class="sticker-sheet-svg">
        <rect x="0" y="0" width="${paper.widthMm}" height="${paper.heightMm}" fill="#ffffff"/>
        ${itemsSvg}
      </svg>`;

      sheets.push({
        pageNumber: sheets.length + 1,
        count: slice.length,
        svg
      });
    }

    return {
      paper,
      packing,
      stickerW,
      stickerH,
      totalStickers: queue.length,
      sheets
    };
  }

  // ── 7. DOWNLOAD & PRINT EXPORTERS ────────────────────────────────
  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function svgToPngBlob(svgString, widthMm, heightMm, dpi = 300) {
    return new Promise((resolve, reject) => {
      const pxPerMm = dpi / 25.4;
      const widthPx = Math.round(widthMm * pxPerMm);
      const heightPx = Math.round(heightMm * pxPerMm);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = widthPx;
          canvas.height = heightPx;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, widthPx, heightPx);
          ctx.drawImage(img, 0, 0, widthPx, heightPx);
          URL.revokeObjectURL(url);
          canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error('PNG export failed'));
          }, 'image/png');
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('SVG image load failed'));
      };
      img.src = url;
    });
  }

  function buildPrintableHTML(result) {
    const { paper, sheets, totalStickers } = result;
    const pagesHtml = sheets.map(s => `<div class="sticker-print-page">${s.svg}</div>`).join('\n');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Packaging Stickers (${totalStickers}) — Creative Souls 3D</title>
  <style>
    @page { size: ${paper.widthMm}mm ${paper.heightMm}mm; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 20px; background: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; align-items: center; gap: 20px; }
    .no-print { display: flex; gap: 10px; align-items: center; background: #0f172a; color: #fff; padding: 10px 18px; border-radius: 10px; }
    .no-print button { background: #f59e0b; color: #0f172a; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
    .sticker-print-page { width: ${paper.widthMm}mm; height: ${paper.heightMm}mm; background: #fff; box-shadow: 0 8px 24px rgba(0,0,0,0.14); page-break-after: always; break-after: page; overflow: hidden; }
    .sticker-print-page:last-child { page-break-after: auto; break-after: auto; }
    .sticker-print-page svg { width: 100%; height: 100%; display: block; }
    @media print {
      body { margin: 0; padding: 0; background: #fff; display: block; }
      .no-print { display: none !important; }
      .sticker-print-page { box-shadow: none; margin: 0; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <span>Creative Souls 3D · ${totalStickers} stickers across ${sheets.length} sheet(s)</span>
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  ${pagesHtml}
</body>
</html>`;
  }

  // ── 8. DOM CONTROLLER FOR ADMIN SECTION ──────────────────────────
  function initStickersUI() {
    if (typeof document === 'undefined') return;
    const gridEl = document.getElementById('stickers-template-grid');
    if (!gridEl) return;

    const state = {
      paperId: 'a4',
      stickerPresetId: 'parcel',
      customWidthMm: 67,
      customHeightMm: 45,
      gapMm: 1,
      autoFit: true,
      theme: 'color',
      rounded: true,
      cutGuides: true,
      brandName: 'Creative Souls 3D',
      brandUrl: 'creativesouls3d.github.io',
      qrUrl: 'https://creativesouls3d.github.io/track-order.html',
      activeTemplateId: 'fragile',
      counts: { fragile: 18 },
      categoryFilter: 'All',
      overrides: {}
    };

    const byId = id => document.getElementById(id);

    function currentPacking() {
      const paper = PAPER_PRESETS[state.paperId] || PAPER_PRESETS.a4;
      const preset = STICKER_PRESETS[state.stickerPresetId];
      const w = Number(state.customWidthMm || (preset ? preset.widthMm : 67));
      const h = Number(state.customHeightMm || (preset ? preset.heightMm : 45));
      return calculateStickerPacking(paper, w, h, state.gapMm, state.autoFit);
    }

    function renderTemplateCards() {
      const visibleTemplates = state.categoryFilter === 'All'
        ? STICKER_TEMPLATES
        : STICKER_TEMPLATES.filter(tpl => tpl.category === state.categoryFilter);
      gridEl.innerHTML = visibleTemplates.map(tpl => {
        const qty = state.counts[tpl.id] || 0;
        const isActive = state.activeTemplateId === tpl.id;
        const previewSvg = renderSingleStickerSVG(tpl, {
          ...state,
          widthMm: 70,
          heightMm: 45,
          cutGuides: false
        });
        return `<div class="sticker-tpl-card ${qty > 0 ? 'selected' : ''} ${isActive ? 'editing' : ''}" data-tpl-id="${tpl.id}">
          <div class="sticker-tpl-preview">${previewSvg}</div>
          <div class="sticker-tpl-meta">
            <span class="sticker-tpl-cat">${escapeXml(tpl.category)}</span>
            <strong>${escapeXml(tpl.name)}</strong>
          </div>
          <div class="sticker-tpl-qty">
            <button type="button" class="sticker-qty-btn" data-action="dec" data-id="${tpl.id}" aria-label="Decrease ${escapeXml(tpl.name)}">−</button>
            <input type="number" min="0" max="500" value="${qty}" class="sticker-qty-input" data-id="${tpl.id}" aria-label="Quantity for ${escapeXml(tpl.name)}" />
            <button type="button" class="sticker-qty-btn" data-action="inc" data-id="${tpl.id}" aria-label="Increase ${escapeXml(tpl.name)}">+</button>
            <button type="button" class="sticker-fill-one-btn" data-action="fill" data-id="${tpl.id}" title="Fill 1 full sheet with this sticker">Fill Sheet</button>
          </div>
        </div>`;
      }).join('');
    }

    function renderCategoryFilters() {
      const filterEl = byId('stickers-category-filters');
      if (!filterEl) return;
      const categories = ['All', ...new Set(STICKER_TEMPLATES.map(tpl => tpl.category))];
      filterEl.innerHTML = categories.map(category => `<button type="button" class="stickers-category-chip ${state.categoryFilter === category ? 'active' : ''}" data-category="${escapeXml(category)}" aria-pressed="${state.categoryFilter === category}">${escapeXml(category)}</button>`).join('');
    }

    function syncEditorFields() {
      const tpl = STICKER_TEMPLATES.find(t => t.id === state.activeTemplateId) || STICKER_TEMPLATES[0];
      const ov = state.overrides[tpl.id] || {};
      const labelEl = byId('sticker-editing-name');
      if (labelEl) labelEl.textContent = tpl.name;
      if (byId('sticker-edit-headline')) byId('sticker-edit-headline').value = ov.headline ?? tpl.headline;
      if (byId('sticker-edit-subline')) byId('sticker-edit-subline').value = ov.subline ?? tpl.subline;
      if (byId('sticker-edit-detail')) byId('sticker-edit-detail').value = ov.detail ?? tpl.detail;
    }

    function renderPreview() {
      const result = generateSheetSVGs(state);
      const stage = byId('stickers-preview-stage');
      const statsPill = byId('stickers-stats-pill');
      const totalBadge = byId('stickers-total-count-pill');

      if (totalBadge) totalBadge.textContent = `${result.totalStickers} Sticker${result.totalStickers === 1 ? '' : 's'}`;
      if (statsPill) {
        statsPill.textContent = `${result.packing.cols}×${result.packing.rows} (${result.packing.perSheet}/sheet) · ${result.sheets.length} Sheet${result.sheets.length === 1 ? '' : 's'}`;
      }

      if (!stage) return;
      if (result.sheets.length === 0) {
        stage.innerHTML = `<div class="stickers-empty-state">
          <h3>No Stickers Selected</h3>
          <p>Increase a sticker's quantity or click <strong>Fill Sheet</strong> / <strong>Add All Variety Pack</strong> to preview and download.</p>
        </div>`;
        return;
      }

      stage.innerHTML = result.sheets.map(s => `
        <div class="sticker-sheet-frame">
          <div class="sticker-sheet-label">
            <span>Sheet ${s.pageNumber} of ${result.sheets.length} · ${s.count} sticker${s.count === 1 ? '' : 's'} (${result.paper.name})</span>
            <div class="sticker-sheet-mini-actions">
              <button type="button" class="batch-btn-compact" data-dl-svg="${s.pageNumber}">SVG</button>
              <button type="button" class="batch-btn-compact" data-dl-png="${s.pageNumber}">PNG (300 DPI)</button>
            </div>
          </div>
          <div class="sticker-sheet-canvas">${s.svg}</div>
        </div>
      `).join('');
    }

    function refreshAll() {
      renderCategoryFilters();
      renderTemplateCards();
      renderPreview();
    }

    byId('stickers-category-filters')?.addEventListener('click', e => {
      const chip = e.target.closest('[data-category]');
      if (!chip) return;
      state.categoryFilter = chip.dataset.category;
      renderCategoryFilters();
      renderTemplateCards();
    });

    // Card clicks & quantity changes
    gridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      const card = e.target.closest('.sticker-tpl-card');
      if (card && !btn && e.target.tagName !== 'INPUT') {
        state.activeTemplateId = card.dataset.tplId;
        syncEditorFields();
        renderTemplateCards();
        return;
      }
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      state.activeTemplateId = id;
      syncEditorFields();

      if (action === 'inc') {
        state.counts[id] = (state.counts[id] || 0) + 1;
      } else if (action === 'dec') {
        state.counts[id] = Math.max(0, (state.counts[id] || 0) - 1);
      } else if (action === 'fill') {
        const p = currentPacking();
        state.counts = { [id]: p.perSheet };
      }
      refreshAll();
    });

    gridEl.addEventListener('input', (e) => {
      if (!e.target.classList.contains('sticker-qty-input')) return;
      const id = e.target.dataset.id;
      state.counts[id] = Math.max(0, Math.min(500, parseInt(e.target.value, 10) || 0));
      renderPreview();
      const card = e.target.closest('.sticker-tpl-card');
      if (card) card.classList.toggle('selected', state.counts[id] > 0);
    });

    // Per-sheet SVG / PNG buttons
    byId('stickers-preview-stage')?.addEventListener('click', async (e) => {
      const svgBtn = e.target.closest('button[data-dl-svg]');
      const pngBtn = e.target.closest('button[data-dl-png]');
      if (!svgBtn && !pngBtn) return;

      const result = generateSheetSVGs(state);
      const pageNum = Number((svgBtn || pngBtn).dataset[svgBtn ? 'dlSvg' : 'dlPng']);
      const sheet = result.sheets.find(s => s.pageNumber === pageNum);
      if (!sheet) return;

      if (svgBtn) {
        triggerBlobDownload(new Blob([sheet.svg], { type: 'image/svg+xml;charset=utf-8' }), `CreativeSouls3D_Stickers_Sheet${pageNum}.svg`);
      } else {
        pngBtn.disabled = true;
        const orig = pngBtn.textContent;
        pngBtn.textContent = 'Rendering...';
        try {
          const pngBlob = await svgToPngBlob(sheet.svg, result.paper.widthMm, result.paper.heightMm, 300);
          triggerBlobDownload(pngBlob, `CreativeSouls3D_Stickers_Sheet${pageNum}_300dpi.png`);
        } finally {
          pngBtn.disabled = false;
          pngBtn.textContent = orig;
        }
      }
    });

    // Quick pack buttons
    byId('stickers-variety-btn')?.addEventListener('click', () => {
      const p = currentPacking();
      const perTpl = Math.max(1, Math.ceil(p.perSheet / STICKER_TEMPLATES.length));
      const next = {};
      STICKER_TEMPLATES.forEach(t => { next[t.id] = perTpl; });
      state.counts = next;
      refreshAll();
    });

    byId('stickers-fill-active-btn')?.addEventListener('click', () => {
      const p = currentPacking();
      state.counts = { [state.activeTemplateId]: p.perSheet };
      refreshAll();
    });

    byId('stickers-clear-btn')?.addEventListener('click', () => {
      state.counts = {};
      refreshAll();
    });

    // Paper & size controls
    byId('stickers-paper-select')?.addEventListener('change', (e) => {
      state.paperId = e.target.value;
      renderPreview();
    });

    byId('stickers-size-select')?.addEventListener('change', (e) => {
      const val = e.target.value;
      state.stickerPresetId = val;
      const customWrap = byId('stickers-custom-size-wrap');
      if (val === 'custom') {
        if (customWrap) customWrap.hidden = false;
      } else {
        if (customWrap) customWrap.hidden = true;
        const preset = STICKER_PRESETS[val];
        if (preset) {
          state.customWidthMm = preset.widthMm;
          state.customHeightMm = preset.heightMm;
          if (byId('stickers-custom-w')) byId('stickers-custom-w').value = preset.widthMm;
          if (byId('stickers-custom-h')) byId('stickers-custom-h').value = preset.heightMm;
        }
      }
      renderPreview();
    });

    byId('stickers-custom-w')?.addEventListener('input', (e) => {
      state.customWidthMm = Math.max(25, Math.min(200, Number(e.target.value) || 70));
      renderPreview();
    });

    byId('stickers-custom-h')?.addEventListener('input', (e) => {
      state.customHeightMm = Math.max(20, Math.min(200, Number(e.target.value) || 45));
      renderPreview();
    });

    byId('stickers-theme-select')?.addEventListener('change', (e) => {
      state.theme = e.target.value;
      refreshAll();
    });

    byId('stickers-rounded-toggle')?.addEventListener('change', (e) => {
      state.rounded = e.target.checked;
      refreshAll();
    });

    byId('stickers-guides-toggle')?.addEventListener('change', (e) => {
      state.cutGuides = e.target.checked;
      renderPreview();
    });

    byId('stickers-autofit-toggle')?.addEventListener('change', (e) => {
      state.autoFit = e.target.checked;
      renderPreview();
    });

    // Brand & text overrides
    byId('stickers-brand-name')?.addEventListener('input', (e) => {
      state.brandName = e.target.value || 'Creative Souls 3D';
      refreshAll();
    });

    byId('stickers-brand-url')?.addEventListener('input', (e) => {
      state.brandUrl = e.target.value || 'creativesouls3d.github.io';
      refreshAll();
    });

    const onEditField = (field) => (e) => {
      const id = state.activeTemplateId;
      state.overrides[id] = state.overrides[id] || {};
      state.overrides[id][field] = e.target.value;
      refreshAll();
    };
    byId('sticker-edit-headline')?.addEventListener('input', onEditField('headline'));
    byId('sticker-edit-subline')?.addEventListener('input', onEditField('subline'));
    byId('sticker-edit-detail')?.addEventListener('input', onEditField('detail'));

    byId('sticker-reset-text-btn')?.addEventListener('click', () => {
      delete state.overrides[state.activeTemplateId];
      syncEditorFields();
      refreshAll();
    });

    // Bulk Export Actions
    byId('stickers-download-svg-btn')?.addEventListener('click', () => {
      const result = generateSheetSVGs(state);
      if (!result.sheets.length) return alert('Select at least one sticker first.');
      result.sheets.forEach(s => {
        triggerBlobDownload(new Blob([s.svg], { type: 'image/svg+xml;charset=utf-8' }), `CreativeSouls3D_Stickers_Sheet${s.pageNumber}.svg`);
      });
    });

    byId('stickers-download-png-btn')?.addEventListener('click', async () => {
      const result = generateSheetSVGs(state);
      if (!result.sheets.length) return alert('Select at least one sticker first.');
      const btn = byId('stickers-download-png-btn');
      if (btn) btn.disabled = true;
      try {
        for (const s of result.sheets) {
          const blob = await svgToPngBlob(s.svg, result.paper.widthMm, result.paper.heightMm, 300);
          triggerBlobDownload(blob, `CreativeSouls3D_Stickers_Sheet${s.pageNumber}_300dpi.png`);
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    byId('stickers-download-html-btn')?.addEventListener('click', () => {
      const result = generateSheetSVGs(state);
      if (!result.sheets.length) return alert('Select at least one sticker first.');
      const html = buildPrintableHTML(result);
      triggerBlobDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `CreativeSouls3D_Stickers_${result.totalStickers}pcs.html`);
    });

    byId('stickers-print-btn')?.addEventListener('click', () => {
      const result = generateSheetSVGs(state);
      if (!result.sheets.length) return alert('Select at least one sticker first.');
      const win = window.open('', '_blank', 'width=1000,height=800');
      if (!win) return alert('Popup blocked. Please allow popups to print stickers.');
      win.document.open();
      win.document.write(buildPrintableHTML(result));
      win.document.close();
      setTimeout(() => { try { win.print(); } catch (_) {} }, 350);
    });

    syncEditorFields();
    refreshAll();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initStickersUI);
    } else {
      initStickersUI();
    }
  }

  return {
    PAPER_PRESETS,
    STICKER_PRESETS,
    STICKER_TEMPLATES,
    calculateStickerPacking,
    renderSingleStickerSVG,
    buildStickerQueue,
    generateSheetSVGs,
    buildPrintableHTML,
    initStickersUI
  };
});

/* ═══════════════════════════════════════════════════════════════════════════
   CREATIVE SOULS 3D — UNLIMITED COLOURS (3MF Multi-Colour >4 Slot Planner)
   Parses .3mf archives (Sliced G-code, Bambu/Orca/Anycubic/PrusaSlicer, Raw 3MF)
   and computes the optimal filament loadout & pause-swap plan for 4-slot MMUs.
   Works in both Browser (DOM + DecompressionStream) and Node.js (unit tests).
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.UnlimitedColours = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // ── 1. NAMED COLOUR PALETTE (for friendly filament labels) ──────────────
  const NAMED_COLOURS = [
    { name: "Matte Black", hex: "#111827" },
    { name: "Charcoal", hex: "#374151" },
    { name: "Slate Grey", hex: "#64748B" },
    { name: "Silver Grey", hex: "#9CA3AF" },
    { name: "Pure White", hex: "#FFFFFF" },
    { name: "Warm Cream", hex: "#FEF3C7" },
    { name: "Crimson Red", hex: "#DC2626" },
    { name: "Cherry Red", hex: "#EF4444" },
    { name: "Burgundy", hex: "#7F1D1D" },
    { name: "Hot Pink", hex: "#EC4899" },
    { name: "Blush Pink", hex: "#F9A8D4" },
    { name: "Coral", hex: "#FB7185" },
    { name: "Tangerine", hex: "#F97316" },
    { name: "Amber Gold", hex: "#F59E0B" },
    { name: "Sunburst Yellow", hex: "#EAB308" },
    { name: "Lemon Yellow", hex: "#FEF08A" },
    { name: "Lime Green", hex: "#84CC16" },
    { name: "Emerald Green", hex: "#10B981" },
    { name: "Forest Green", hex: "#166534" },
    { name: "Mint Green", hex: "#6EE7B7" },
    { name: "Teal", hex: "#0D9488" },
    { name: "Cyan", hex: "#06B6D4" },
    { name: "Sky Blue", hex: "#38BDF8" },
    { name: "Cobalt Blue", hex: "#2563EB" },
    { name: "Navy Blue", hex: "#1E3A8A" },
    { name: "Indigo", hex: "#4F46E5" },
    { name: "Royal Purple", hex: "#7C3AED" },
    { name: "Lavender", hex: "#C4B5FD" },
    { name: "Magenta", hex: "#D946EF" },
    { name: "Chocolate Brown", hex: "#78350F" },
    { name: "Wood Tan", hex: "#B45309" },
    { name: "Sand Beige", hex: "#D6C5A3" },
    { name: "Copper", hex: "#C2410C" }
  ];

  function normalizeHex(hex) {
    if (!hex || typeof hex !== "string") return "#94A3B8";
    let clean = hex.trim().replace(/^#/, "").toUpperCase();
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    } else if (clean.length === 8) {
      clean = clean.slice(0, 6);
    }
    if (!/^[0-9A-F]{6}$/.test(clean)) return "#94A3B8";
    return "#" + clean;
  }

  function hexToRgb(hex) {
    const h = normalizeHex(hex).slice(1);
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function colorDistance(hexA, hexB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return Math.sqrt(
      Math.pow(a.r - b.r, 2) +
      Math.pow(a.g - b.g, 2) +
      Math.pow(a.b - b.b, 2)
    );
  }

  function guessColorName(hex) {
    const norm = normalizeHex(hex);
    let best = NAMED_COLOURS[0];
    let bestDist = Infinity;
    for (const c of NAMED_COLOURS) {
      const d = colorDistance(norm, c.hex);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best.name;
  }

  function contrastTextColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? "#0F172A" : "#FFFFFF";
  }

  // ── 2. ZERO-DEPENDENCY ZIP READER (Browser + Node) ──────────────────────
  function readU16(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
  }

  function readU32(bytes, offset) {
    return (
      (bytes[offset]) |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)
    ) >>> 0;
  }

  async function inflateRawBytes(compressed) {
    if (typeof DecompressionStream !== "undefined") {
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(compressed);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new Uint8Array(buf);
    }
    if (typeof require === "function") {
      const zlib = require("zlib");
      return new Uint8Array(zlib.inflateRawSync(Buffer.from(compressed)));
    }
    throw new Error("No deflate-raw decompressor available in this environment.");
  }

  async function parseZipEntries(arrayBuffer) {
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const len = bytes.length;
    if (len < 22) throw new Error("File is too small to be a valid .3mf archive.");

    // Find End of Central Directory (0x06054b50)
    const minOffset = Math.max(0, len - 65557);
    let eocdOffset = -1;
    for (let i = len - 22; i >= minOffset; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error("Invalid .3mf file: ZIP End-of-Central-Directory signature not found.");
    }

    const entryCount = readU16(bytes, eocdOffset + 10);
    const cdOffset = readU32(bytes, eocdOffset + 16);
    const decoder = new TextDecoder("utf-8");

    const entries = new Map();
    let ptr = cdOffset;
    for (let idx = 0; idx < entryCount && ptr + 46 <= len; idx++) {
      const sig = readU32(bytes, ptr);
      if (sig !== 0x02014b50) break;

      const compressionMethod = readU16(bytes, ptr + 10);
      const compressedSize = readU32(bytes, ptr + 20);
      const uncompressedSize = readU32(bytes, ptr + 24);
      const fileNameLen = readU16(bytes, ptr + 28);
      const extraLen = readU16(bytes, ptr + 30);
      const commentLen = readU16(bytes, ptr + 32);
      const localHeaderOffset = readU32(bytes, ptr + 42);

      const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + fileNameLen));
      ptr += 46 + fileNameLen + extraLen + commentLen;

      if (fileName.endsWith("/")) continue;

      entries.set(fileName, {
        name: fileName,
        compressionMethod,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
        async getBytes() {
          const lh = localHeaderOffset;
          if (readU32(bytes, lh) !== 0x04034b50) {
            throw new Error(`Corrupt ZIP local header for ${fileName}`);
          }
          const lhNameLen = readU16(bytes, lh + 26);
          const lhExtraLen = readU16(bytes, lh + 28);
          const dataStart = lh + 30 + lhNameLen + lhExtraLen;
          const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
          if (compressionMethod === 0) {
            return compressed;
          }
          if (compressionMethod === 8) {
            return inflateRawBytes(compressed);
          }
          throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for ${fileName}`);
        },
        async getText() {
          const raw = await this.getBytes();
          return new TextDecoder("utf-8").decode(raw);
        }
      });
    }
    return entries;
  }

  // ── 3. XML / PAINT_COLOR / SLICER HELPERS ───────────────────────────────
  function parseAttributes(attrStr) {
    const attrs = {};
    const re = /([A-Za-z0-9_:\-]+)\s*=\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) {
      attrs[m[1]] = m[2];
    }
    return attrs;
  }

  function parseTransformMatrix(str) {
    if (!str) return null;
    const parts = str.trim().split(/\s+/).map(Number);
    if (parts.length !== 12 || parts.some(Number.isNaN)) return null;
    // 3MF 3x4 row-major affine matrix:
    // [m00 m01 m02; m10 m11 m12; m20 m21 m22; tx ty tz]
    // World Z = x*m02 + y*m12 + z*m22 + tz
    return parts;
  }

  function applyZTransform(x, y, z, matrix) {
    if (!matrix) return z;
    return x * matrix[2] + y * matrix[5] + z * matrix[8] + matrix[11];
  }

  /**
   * Decodes PrusaSlicer / Bambu Studio / OrcaSlicer / Anycubic Slicer Next
   * `paint_color` attribute on `<triangle>` into 1-based extruder indices.
   * For unsplit triangles (1-2 hex chars), decoding is exact.
   * For subdivided triangles (>2 hex chars), extracts painted leaf tool indices.
   */
  function decodePaintColorTools(paintStr) {
    if (!paintStr || typeof paintStr !== "string") return [];
    const s = paintStr.trim();
    if (!s) return [];

    // Fast exact path for unsplit triangles (length 1 or 2)
    if (s.length <= 2) {
      const last = parseInt(s[s.length - 1], 16);
      if (Number.isNaN(last)) return [];
      const split = last & 0x03;
      if (split === 0) {
        const state = (last >> 2) & 0x03;
        if (state === 0) return [];
        if (state === 1 || state === 2) return [state];
        if (state === 3) {
          const extra = s.length >= 2 ? parseInt(s.slice(0, -1), 16) : 0;
          return [3 + (Number.isNaN(extra) ? 0 : extra)];
        }
      }
    }

    // Subdivided triangle: scan nibbles from right to left for non-zero paint states
    const tools = new Set();
    let i = s.length - 1;
    while (i >= 0) {
      const nib = parseInt(s[i], 16);
      if (Number.isNaN(nib)) { i--; continue; }
      const split = nib & 0x03;
      const state = (nib >> 2) & 0x03;
      if (split === 0) {
        if (state === 1 || state === 2) {
          tools.add(state);
        } else if (state === 3 && i > 0) {
          const extra = parseInt(s[i - 1], 16);
          if (!Number.isNaN(extra)) {
            tools.add(3 + extra);
            i--;
          }
        }
      }
      i--;
    }
    return Array.from(tools);
  }

  // ── 4. 3MF PARSER (G-code 3MF + Slicer Project 3MF + Raw 3MF) ───────────
  async function parse3MF(arrayBuffer, options = {}) {
    const entries = await parseZipEntries(arrayBuffer);
    const fileNames = Array.from(entries.keys());

    // Optional embedded thumbnail
    let thumbnailDataUrl = null;
    const thumbCandidates = [
      "Metadata/plate_1.png",
      "Metadata/plate_1_small.png",
      "Thumbnails/thumbnail.png",
      "Metadata/thumbnail.png"
    ];
    for (const tc of thumbCandidates) {
      if (entries.has(tc)) {
        try {
          const bytes = await entries.get(tc).getBytes();
          if (typeof btoa === "function") {
            let bin = "";
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            thumbnailDataUrl = "data:image/png;base64," + btoa(bin);
          }
        } catch (_) { /* ignore thumbnail errors */ }
        break;
      }
    }

    // 4A. Check Slicer Metadata (Bambu Studio / OrcaSlicer / Anycubic Slicer Next / PrusaSlicer)
    let projectSettings = null;
    const projectCfgEntry = entries.get("Metadata/project_settings.config");
    if (projectCfgEntry) {
      try {
        projectSettings = JSON.parse(await projectCfgEntry.getText());
      } catch (_) { /* ignore non-JSON */ }
    }

    // Parse Metadata/slice_info.config for filament colours/types if present
    const sliceFilaments = [];
    const sliceInfoEntry = entries.get("Metadata/slice_info.config");
    if (sliceInfoEntry) {
      const xml = await sliceInfoEntry.getText();
      const filRe = /<filament\s+([^>]+?)\/?>/gi;
      let fm;
      while ((fm = filRe.exec(xml)) !== null) {
        const attrs = parseAttributes(fm[1]);
        sliceFilaments.push({
          id: parseInt(attrs.id || (sliceFilaments.length + 1), 10),
          type: attrs.type || "PLA",
          color: attrs.color ? normalizeHex(attrs.color) : null,
          usedG: attrs.used_g ? parseFloat(attrs.used_g) : null,
          usedM: attrs.used_m ? parseFloat(attrs.used_m) : null
        });
      }
    }

    // Build filament palette from slicer settings if available
    const slicerPalette = [];
    if (projectSettings && Array.isArray(projectSettings.filament_colour)) {
      const types = Array.isArray(projectSettings.filament_type) ? projectSettings.filament_type : [];
      const names = Array.isArray(projectSettings.filament_settings_id) ? projectSettings.filament_settings_id : [];
      for (let i = 0; i < projectSettings.filament_colour.length; i++) {
        const hex = normalizeHex(projectSettings.filament_colour[i]);
        slicerPalette.push({
          extruder: i + 1,
          hex,
          material: types[i] || "PLA",
          slicerName: names[i] || "",
          usedG: sliceFilaments[i]?.usedG ?? null
        });
      }
    } else if (sliceFilaments.length > 0) {
      for (const sf of sliceFilaments) {
        slicerPalette.push({
          extruder: sf.id,
          hex: sf.color || "#94A3B8",
          material: sf.type || "PLA",
          slicerName: "",
          usedG: sf.usedG
        });
      }
    }

    const detectedLayerHeight =
      parseFloat(projectSettings?.layer_height) ||
      parseFloat(options.layerHeight) ||
      0.2;
    const detectedFirstLayerHeight =
      parseFloat(projectSettings?.initial_layer_print_height) ||
      parseFloat(options.firstLayerHeight) ||
      detectedLayerHeight;

    // 4B. Check for Sliced G-code inside 3MF (.gcode.3mf)
    const gcodeFiles = fileNames.filter(n => /\.gcode$/i.test(n));
    if (gcodeFiles.length > 0) {
      const gcodeText = await entries.get(gcodeFiles[0]).getText();
      const parsedGcode = parseGcodeIntoLayers(gcodeText, slicerPalette, {
        layerHeight: detectedLayerHeight,
        firstLayerHeight: detectedFirstLayerHeight
      });
      if (parsedGcode.layers.length > 0 && parsedGcode.colors.length > 0) {
        return {
          sourceType: "gcode-3mf",
          sourceLabel: "Sliced G-code inside 3MF (Exact Toolpath)",
          layerHeight: detectedLayerHeight,
          firstLayerHeight: detectedFirstLayerHeight,
          thumbnailDataUrl,
          colors: parsedGcode.colors,
          layers: parsedGcode.layers,
          warnings: parsedGcode.warnings
        };
      }
    }

    // 4C. Parse Metadata/model_settings.config (object/part extruder assignments)
    const objectExtruderMap = new Map();
    const partExtruderMap = new Map();
    const modelSettingsEntry = entries.get("Metadata/model_settings.config");
    if (modelSettingsEntry) {
      const msXml = await modelSettingsEntry.getText();
      const objBlockRe = /<object\s+([^>]+)>([\s\S]*?)<\/object>/gi;
      let om;
      while ((om = objBlockRe.exec(msXml)) !== null) {
        const objAttrs = parseAttributes(om[1]);
        const objId = objAttrs.id;
        const body = om[2];
        // Object-level extruder
        const objExtMatch = body.match(/<metadata\s+key="extruder"\s+value="(\d+)"/i);
        if (objId && objExtMatch) {
          objectExtruderMap.set(objId, parseInt(objExtMatch[1], 10));
        }
        // Part-level extruder
        const partRe = /<part\s+([^>]+)>([\s\S]*?)<\/part>/gi;
        let pm;
        while ((pm = partRe.exec(body)) !== null) {
          const partAttrs = parseAttributes(pm[1]);
          const partExt = pm[2].match(/<metadata\s+key="extruder"\s+value="(\d+)"/i);
          if (partAttrs.id && partExt) {
            partExtruderMap.set(`${objId}:${partAttrs.id}`, parseInt(partExt[1], 10));
          }
        }
      }
    }

    // 4D. Parse all .model XML files (3D/3dmodel.model + 3D/Objects/*.model)
    const modelFiles = fileNames.filter(n => /\.model$/i.test(n));
    if (modelFiles.length === 0) {
      throw new Error("No 3D .model XML found inside this .3mf file.");
    }

    // Sort so 3D/3dmodel.model is processed alongside referenced object models
    modelFiles.sort((a, b) => (a === "3D/3dmodel.model" ? 1 : b === "3D/3dmodel.model" ? -1 : a.localeCompare(b)));

    const resources = {
      baseMaterials: new Map(), // id -> [{ name, hex }]
      colorGroups: new Map()    // id -> [hex]
    };
    const objectsByKey = new Map(); // key ("path#id" or "id") -> object data
    const buildItems = [];          // { objectKey, matrix }

    for (const mf of modelFiles) {
      const xml = await entries.get(mf).getText();

      // Extract <basematerials id="...">
      const bmRe = /<basematerials\s+([^>]+)>([\s\S]*?)<\/basematerials>/gi;
      let bm;
      while ((bm = bmRe.exec(xml)) !== null) {
        const attrs = parseAttributes(bm[1]);
        const list = [];
        const baseRe = /<base\s+([^>]+?)\/?>/gi;
        let b;
        while ((b = baseRe.exec(bm[2])) !== null) {
          const ba = parseAttributes(b[1]);
          list.push({
            name: ba.name || "",
            hex: normalizeHex(ba.displaycolor || ba.color || "#94A3B8")
          });
        }
        if (attrs.id) resources.baseMaterials.set(`${mf}#${attrs.id}`, list);
        if (attrs.id && !resources.baseMaterials.has(attrs.id)) resources.baseMaterials.set(attrs.id, list);
      }

      // Extract <m:colorgroup id="..."> or <colorgroup id="...">
      const cgRe = /<(?:[a-z0-9_]+:)?colorgroup\s+([^>]+)>([\s\S]*?)<\/(?:[a-z0-9_]+:)?colorgroup>/gi;
      let cg;
      while ((cg = cgRe.exec(xml)) !== null) {
        const attrs = parseAttributes(cg[1]);
        const list = [];
        const cRe = /<(?:[a-z0-9_]+:)?color\s+([^>]+?)\/?>/gi;
        let c;
        while ((c = cRe.exec(cg[2])) !== null) {
          const ca = parseAttributes(c[1]);
          list.push(normalizeHex(ca.color || "#94A3B8"));
        }
        if (attrs.id) resources.colorGroups.set(`${mf}#${attrs.id}`, list);
        if (attrs.id && !resources.colorGroups.has(attrs.id)) resources.colorGroups.set(attrs.id, list);
      }

      // Extract <object id="...">...</object>
      const objRe = /<object\s+([^>]+)>([\s\S]*?)<\/object>/gi;
      let om;
      while ((om = objRe.exec(xml)) !== null) {
        const oAttrs = parseAttributes(om[1]);
        const objBody = om[2];
        const objId = oAttrs.id;
        const defaultPid = oAttrs.pid || null;
        const defaultPindex = oAttrs.pindex !== undefined ? parseInt(oAttrs.pindex, 10) : 0;

        // Parse <components><component objectid="..." p:path="..." transform="..."/></components>
        const components = [];
        const compRe = /<component\s+([^>]+?)\/?>/gi;
        let cm;
        while ((cm = compRe.exec(objBody)) !== null) {
          const ca = parseAttributes(cm[1]);
          const compPath = (ca["p:path"] || ca.path || mf).replace(/^\//, "");
          components.push({
            objectKey: `${compPath}#${ca.objectid}`,
            fallbackKey: ca.objectid,
            partId: ca.objectid,
            matrix: parseTransformMatrix(ca.transform)
          });
        }

        // Parse <mesh><vertices>...</vertices><triangles>...</triangles></mesh>
        const vertices = [];
        const vBlock = objBody.match(/<vertices>([\s\S]*?)<\/vertices>/i);
        if (vBlock) {
          const vRe = /<vertex\s+([^>]+?)\/?>/gi;
          let vm;
          while ((vm = vRe.exec(vBlock[1])) !== null) {
            const va = parseAttributes(vm[1]);
            vertices.push([
              parseFloat(va.x) || 0,
              parseFloat(va.y) || 0,
              parseFloat(va.z) || 0
            ]);
          }
        }

        const triangles = [];
        const tBlock = objBody.match(/<triangles>([\s\S]*?)<\/triangles>/i);
        if (tBlock) {
          const tRe = /<triangle\s+([^>]+?)\/?>/gi;
          let tm;
          while ((tm = tRe.exec(tBlock[1])) !== null) {
            const ta = parseAttributes(tm[1]);
            triangles.push({
              v1: parseInt(ta.v1, 10),
              v2: parseInt(ta.v2, 10),
              v3: parseInt(ta.v3, 10),
              pid: ta.pid || defaultPid,
              pindex: ta.p1 !== undefined ? parseInt(ta.p1, 10) : defaultPindex,
              paintColor: ta.paint_color || ta.mmu_segmentation || null
            });
          }
        }

        const objData = {
          id: objId,
          modelFile: mf,
          defaultPid,
          defaultPindex,
          vertices,
          triangles,
          components
        };
        objectsByKey.set(`${mf}#${objId}`, objData);
        if (!objectsByKey.has(objId)) objectsByKey.set(objId, objData);
      }

      // Extract <build><item .../></build>
      const buildMatch = xml.match(/<build>([\s\S]*?)<\/build>/i);
      if (buildMatch) {
        const itemRe = /<item\s+([^>]+?)\/?>/gi;
        let im;
        while ((im = itemRe.exec(buildMatch[1])) !== null) {
          const ia = parseAttributes(im[1]);
          buildItems.push({
            objectKey: `${mf}#${ia.objectid}`,
            fallbackKey: ia.objectid,
            rootObjId: ia.objectid,
            matrix: parseTransformMatrix(ia.transform)
          });
        }
      }
    }

    // Resolve colour for a triangle/object
    const colorRegistry = new Map(); // colorId -> { id, hex, name, material, extruder, usedG }
    function registerColor({ extruder, hex, name, material, usedG }) {
      const normHex = normalizeHex(hex);
      const key = extruder ? `E${extruder}` : `H_${normHex}`;
      if (!colorRegistry.has(key)) {
        colorRegistry.set(key, {
          id: key,
          extruder: extruder || null,
          hex: normHex,
          name: name || guessColorName(normHex),
          material: material || "PLA",
          usedG: usedG ?? null
        });
      }
      return key;
    }

    function resolveResourceColor(modelFile, pid, pindex) {
      if (!pid) return null;
      const bm = resources.baseMaterials.get(`${modelFile}#${pid}`) || resources.baseMaterials.get(pid);
      if (bm && bm[pindex]) {
        return registerColor({ hex: bm[pindex].hex, name: bm[pindex].name || undefined });
      }
      const cg = resources.colorGroups.get(`${modelFile}#${pid}`) || resources.colorGroups.get(pid);
      if (cg && cg[pindex]) {
        return registerColor({ hex: cg[pindex] });
      }
      return null;
    }

    function resolveExtruderColor(extruderNum) {
      const pal = slicerPalette.find(p => p.extruder === extruderNum);
      if (pal) {
        return registerColor({
          extruder: extruderNum,
          hex: pal.hex,
          name: pal.slicerName ? `${guessColorName(pal.hex)} (${pal.slicerName})` : guessColorName(pal.hex),
          material: pal.material,
          usedG: pal.usedG
        });
      }
      const fallbackPalette = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#F97316"];
      const hex = fallbackPalette[(extruderNum - 1) % fallbackPalette.length];
      return registerColor({
        extruder: extruderNum,
        hex,
        name: `Filament ${extruderNum} (${guessColorName(hex)})`,
        material: "PLA"
      });
    }

    // Collect Z-spans per colour across all build items
    const triangleSpans = []; // { minZ, maxZ, colorIds: string[] }
    let globalMinZ = Infinity;
    let globalMaxZ = -Infinity;

    function traverseObject(objKey, fallbackKey, parentMatrix, rootObjId, partId) {
      const obj = objectsByKey.get(objKey) || objectsByKey.get(fallbackKey);
      if (!obj) return;

      // Combine matrices (simplified: if parentMatrix & childMatrix both exist, compose; usually one is null)
      const activeMatrix = obj.components.length === 0 ? parentMatrix : parentMatrix;

      if (obj.components.length > 0) {
        for (const comp of obj.components) {
          const composed = composeMatrices(parentMatrix, comp.matrix);
          traverseObject(comp.objectKey, comp.fallbackKey, composed, rootObjId, comp.partId);
        }
      }

      if (obj.triangles.length > 0 && obj.vertices.length > 0) {
        const partExtruder =
          partExtruderMap.get(`${rootObjId}:${partId || obj.id}`) ||
          objectExtruderMap.get(rootObjId) ||
          objectExtruderMap.get(obj.id) ||
          null;

        const transformedZ = new Float64Array(obj.vertices.length);
        for (let i = 0; i < obj.vertices.length; i++) {
          const [vx, vy, vz] = obj.vertices[i];
          const wz = applyZTransform(vx, vy, vz, activeMatrix);
          transformedZ[i] = wz;
          if (wz < globalMinZ) globalMinZ = wz;
          if (wz > globalMaxZ) globalMaxZ = wz;
        }

        for (let t = 0; t < obj.triangles.length; t++) {
          const tri = obj.triangles[t];
          const z1 = transformedZ[tri.v1] ?? 0;
          const z2 = transformedZ[tri.v2] ?? 0;
          const z3 = transformedZ[tri.v3] ?? 0;
          const minZ = Math.min(z1, z2, z3);
          const maxZ = Math.max(z1, z2, z3);

          let cIds = [];
          if (tri.paintColor) {
            const tools = decodePaintColorTools(tri.paintColor);
            if (tools.length > 0) {
              cIds = tools.map(ext => resolveExtruderColor(ext));
            }
          }
          if (cIds.length === 0 && partExtruder) {
            cIds = [resolveExtruderColor(partExtruder)];
          }
          if (cIds.length === 0) {
            const resColor = resolveResourceColor(obj.modelFile, tri.pid, tri.pindex);
            if (resColor) cIds = [resColor];
          }
          if (cIds.length === 0 && slicerPalette.length > 0) {
            cIds = [resolveExtruderColor(1)];
          }
          if (cIds.length === 0) {
            cIds = [registerColor({ hex: "#94A3B8", name: "Default Filament" })];
          }

          triangleSpans.push({ minZ, maxZ, colorIds: cIds });
        }
      }
    }

    if (buildItems.length > 0) {
      for (const item of buildItems) {
        traverseObject(item.objectKey, item.fallbackKey, item.matrix, item.rootObjId, null);
      }
    } else {
      for (const [k, obj] of objectsByKey.entries()) {
        if (k.includes("#")) traverseObject(k, obj.id, null, obj.id, null);
      }
    }

    if (triangleSpans.length === 0 || !Number.isFinite(globalMinZ)) {
      throw new Error("Could not find mesh geometry in this .3mf file.");
    }

    // Normalize Z so bed = 0
    const zShift = globalMinZ < 0 || globalMinZ > 0.001 ? -globalMinZ : 0;
    const totalHeight = Math.max(detectedLayerHeight, (globalMaxZ + zShift));
    const layerCount = Math.max(1, Math.ceil((totalHeight - detectedFirstLayerHeight) / detectedLayerHeight) + 1);

    const layers = [];
    for (let l = 0; l < layerCount; l++) {
      const zBottom = l === 0 ? 0 : detectedFirstLayerHeight + (l - 1) * detectedLayerHeight;
      const zTop = l === 0 ? detectedFirstLayerHeight : zBottom + detectedLayerHeight;
      const zMid = (zBottom + zTop) / 2;
      layers.push({
        layerIndex: l + 1,
        zMm: Number(zTop.toFixed(2)),
        zMid: zMid + (-zShift),
        colorSet: new Set()
      });
    }

    // Bin each triangle into the layers it intersects
    for (const span of triangleSpans) {
      const minZ = span.minZ + zShift;
      const maxZ = span.maxZ + zShift;
      const startIdx = minZ <= detectedFirstLayerHeight
        ? 0
        : Math.max(0, Math.floor((minZ - detectedFirstLayerHeight) / detectedLayerHeight) + 1);
      const endIdx = maxZ <= detectedFirstLayerHeight
        ? 0
        : Math.min(layerCount - 1, Math.floor((maxZ - detectedFirstLayerHeight) / detectedLayerHeight) + 1);

      for (let idx = startIdx; idx <= endIdx; idx++) {
        for (const cid of span.colorIds) {
          layers[idx].colorSet.add(cid);
        }
      }
    }

    // Build clean layers array (if any layer is empty due to mesh gap, inherit or skip empty)
    const cleanLayers = layers
      .map(l => ({
        layerIndex: l.layerIndex,
        zMm: l.zMm,
        colorIds: Array.from(l.colorSet)
      }))
      .filter(l => l.colorIds.length > 0);

    // Filter out unused colours from registry
    const usedColorIds = new Set();
    cleanLayers.forEach(l => l.colorIds.forEach(c => usedColorIds.add(c)));
    const colors = Array.from(colorRegistry.values()).filter(c => usedColorIds.has(c.id));

    return {
      sourceType: slicerPalette.length > 0 ? "slicer-3mf" : "standard-3mf",
      sourceLabel: slicerPalette.length > 0
        ? "Slicer Project 3MF (Bambu/Orca/Anycubic/Prusa)"
        : "Standard 3MF Mesh Colours",
      layerHeight: detectedLayerHeight,
      firstLayerHeight: detectedFirstLayerHeight,
      thumbnailDataUrl,
      colors,
      layers: cleanLayers,
      warnings: []
    };
  }

  function composeMatrices(a, b) {
    if (!a) return b;
    if (!b) return a;
    // Both are 3MF 4x3 row-major: [m00 m01 m02 m10 m11 m12 m20 m21 m22 tx ty tz]
    // Result = B * A (point * b * a)
    return [
      b[0] * a[0] + b[1] * a[3] + b[2] * a[6],
      b[0] * a[1] + b[1] * a[4] + b[2] * a[7],
      b[0] * a[2] + b[1] * a[5] + b[2] * a[8],
      b[3] * a[0] + b[4] * a[3] + b[5] * a[6],
      b[3] * a[1] + b[4] * a[4] + b[5] * a[7],
      b[3] * a[2] + b[4] * a[5] + b[5] * a[8],
      b[6] * a[0] + b[7] * a[3] + b[8] * a[6],
      b[6] * a[1] + b[7] * a[4] + b[8] * a[7],
      b[6] * a[2] + b[7] * a[5] + b[8] * a[8],
      b[9] * a[0] + b[10] * a[3] + b[11] * a[6] + a[9],
      b[9] * a[1] + b[10] * a[4] + b[11] * a[7] + a[10],
      b[9] * a[2] + b[10] * a[5] + b[11] * a[8] + a[11]
    ];
  }

  function parseGcodeIntoLayers(gcodeText, slicerPalette, { layerHeight, firstLayerHeight }) {
    const lines = gcodeText.split(/\r?\n/);
    const layers = [];
    let currentLayer = { layerIndex: 1, zMm: firstLayerHeight, colorSet: new Set() };
    let currentTool = 0; // 0-based T0
    const usedTools = new Set();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith("; CHANGE_LAYER") || line.startsWith(";LAYER_CHANGE") || line.startsWith("; layer num")) {
        if (currentLayer.colorSet.size > 0) {
          layers.push({
            layerIndex: currentLayer.layerIndex,
            zMm: Number(currentLayer.zMm.toFixed(2)),
            colorIds: Array.from(currentLayer.colorSet)
          });
        }
        currentLayer = {
          layerIndex: layers.length + 1,
          zMm: Number(((layers.length) * layerHeight + firstLayerHeight).toFixed(2)),
          colorSet: new Set([`E${currentTool + 1}`])
        };
        continue;
      }

      const zMatch = line.match(/^;\s*Z_HEIGHT:\s*([0-9.]+)/i) || line.match(/^;Z:([0-9.]+)/i);
      if (zMatch) {
        currentLayer.zMm = parseFloat(zMatch[1]);
        continue;
      }

      const toolMatch = line.match(/^T(\d+)\b/);
      if (toolMatch) {
        const t = parseInt(toolMatch[1], 10);
        if (t < 32) {
          currentTool = t;
          usedTools.add(t + 1);
          currentLayer.colorSet.add(`E${t + 1}`);
        }
      }
    }

    if (currentLayer.colorSet.size > 0) {
      layers.push({
        layerIndex: currentLayer.layerIndex,
        zMm: Number(currentLayer.zMm.toFixed(2)),
        colorIds: Array.from(currentLayer.colorSet)
      });
    }

    const fallbackPalette = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#F97316"];
    const colors = Array.from(usedTools).sort((a, b) => a - b).map(ext => {
      const pal = slicerPalette.find(p => p.extruder === ext);
      const hex = pal ? pal.hex : fallbackPalette[(ext - 1) % fallbackPalette.length];
      return {
        id: `E${ext}`,
        extruder: ext,
        hex,
        name: pal?.slicerName ? `${guessColorName(hex)} (${pal.slicerName})` : guessColorName(hex),
        material: pal?.material || "PLA",
        usedG: pal?.usedG ?? null
      };
    });

    return { colors, layers, warnings: [] };
  }

  // ── 5. OPTIMAL 4-SLOT FILAMENT SWAP PLANNER (Belady + Smart Grouping) ───
  /**
   * Plans optimal filament slot assignments and pause/swap instructions.
   * @param {Array<{layerIndex:number, zMm:number, colorIds:string[]}>} layers
   * @param {Object} options
   * @param {number} [options.slotCount=4]
   * @param {'min_pauses'|'min_swaps'} [options.strategy='min_pauses']
   * @param {Object<number,string>} [options.pinnedSlots={}] - 0-based slotIndex -> colorId
   * @param {string[]} [options.initialSlots] - optional explicit initial slot loadout
   */
  function planFilamentSwaps(layers, options = {}) {
    const slotCount = Math.max(2, Math.min(8, parseInt(options.slotCount, 10) || 4));
    const strategy = options.strategy === "min_swaps" ? "min_swaps" : "min_pauses";
    const pinnedSlots = options.pinnedSlots || {};

    if (!Array.isArray(layers) || layers.length === 0) {
      return {
        slotCount,
        strategy,
        initialSlots: new Array(slotCount).fill(null),
        pauses: [],
        overLimitLayers: [],
        totalPauses: 0,
        totalSwaps: 0,
        colorStats: {},
        slicerMapping: []
      };
    }

    // Helper: find next layer index >= startIdx where colorId is used
    function nextUseIndex(colorId, startIdx) {
      for (let j = startIdx; j < layers.length; j++) {
        if (layers[j].colorIds.includes(colorId)) return j;
      }
      return Infinity;
    }

    // Collect distinct colours in order of first appearance
    const appearanceOrder = [];
    const colorStats = {};
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      for (const cid of layer.colorIds) {
        if (!colorStats[cid]) {
          appearanceOrder.push(cid);
          colorStats[cid] = {
            colorId: cid,
            firstLayer: layer.layerIndex,
            lastLayer: layer.layerIndex,
            firstZ: layer.zMm,
            lastZ: layer.zMm,
            layerCount: 0,
            slotsUsed: new Set()
          };
        }
        colorStats[cid].lastLayer = layer.layerIndex;
        colorStats[cid].lastZ = layer.zMm;
        colorStats[cid].layerCount += 1;
      }
    }

    // Initialize slots
    const slots = new Array(slotCount).fill(null);
    if (Array.isArray(options.initialSlots)) {
      for (let s = 0; s < slotCount; s++) {
        if (options.initialSlots[s]) slots[s] = options.initialSlots[s];
      }
    }
    // Apply pinned slots first
    for (const [sIdxStr, cid] of Object.entries(pinnedSlots)) {
      const sIdx = parseInt(sIdxStr, 10);
      if (sIdx >= 0 && sIdx < slotCount && cid) {
        slots[sIdx] = cid;
      }
    }
    // Fill remaining empty initial slots in appearance order
    for (const cid of appearanceOrder) {
      if (slots.includes(cid)) continue;
      const emptyIdx = slots.indexOf(null);
      if (emptyIdx === -1) break;
      slots[emptyIdx] = cid;
    }

    const initialSlots = [...slots];
    initialSlots.forEach((cid, sIdx) => {
      if (cid && colorStats[cid]) colorStats[cid].slotsUsed.add(sIdx + 1);
    });

    const pauses = [];
    const overLimitLayers = [];

    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      const needed = Array.from(new Set(layer.colorIds));

      if (needed.length > slotCount) {
        overLimitLayers.push({
          layerIndex: layer.layerIndex,
          zMm: layer.zMm,
          colorCount: needed.length,
          colorIds: needed
        });
      }

      // Process in chunks of <= slotCount (normal layers have 1 chunk; >slotCount layers have mid-layer swap)
      const chunks = [];
      for (let k = 0; k < needed.length; k += slotCount) {
        chunks.push(needed.slice(k, k + slotCount));
      }

      for (let chunkIdx = 0; chunkIdx < chunks.length; chunkIdx++) {
        const chunkNeeded = chunks[chunkIdx];
        const missing = chunkNeeded.filter(cid => !slots.includes(cid));
        if (missing.length === 0) continue;

        const slotsBefore = [...slots];
        const swaps = [];

        // Slots that MUST NOT be evicted for this chunk
        const lockedSlots = new Set();
        for (let s = 0; s < slotCount; s++) {
          if (chunkNeeded.includes(slots[s])) lockedSlots.add(s);
          if (pinnedSlots[s] && pinnedSlots[s] === slots[s]) lockedSlots.add(s);
        }

        // Candidate slots to evict, sorted by Belady's farthest-in-future
        const getEvictableSorted = () => {
          const candidates = [];
          for (let s = 0; s < slotCount; s++) {
            if (lockedSlots.has(s)) continue;
            const currentCid = slots[s];
            const nextIdx = currentCid ? nextUseIndex(currentCid, i + 1) : Infinity;
            candidates.push({ slotIndex: s, currentCid, nextIdx });
          }
          // Prefer empty slots first, then never-used-again (Infinity), then farthest-in-future
          candidates.sort((a, b) => {
            if (a.currentCid === null && b.currentCid !== null) return -1;
            if (b.currentCid === null && a.currentCid !== null) return 1;
            return b.nextIdx - a.nextIdx;
          });
          return candidates;
        };

        // Fallback: if all non-chunkNeeded slots were pinned, allow unpinned override
        let evictable = getEvictableSorted();
        if (evictable.length < missing.length) {
          for (let s = 0; s < slotCount; s++) {
            if (!chunkNeeded.includes(slots[s])) lockedSlots.delete(s);
          }
          evictable = getEvictableSorted();
        }

        // Assign missing colours to best evictable slots
        for (let m = 0; m < missing.length; m++) {
          const inColorId = missing[m];
          const target = evictable[m];
          if (!target) break;

          const outColorId = slots[target.slotIndex];
          slots[target.slotIndex] = inColorId;
          lockedSlots.add(target.slotIndex);
          if (colorStats[inColorId]) colorStats[inColorId].slotsUsed.add(target.slotIndex + 1);

          const outNextLayer = Number.isFinite(target.nextIdx) ? layers[target.nextIdx].layerIndex : null;
          swaps.push({
            slotIndex: target.slotIndex,
            slotNumber: target.slotIndex + 1,
            outColorId,
            inColorId,
            reason: outNextLayer === null
              ? "Done (never needed again)"
              : `Next needed at Layer ${outNextLayer}`
          });
        }

        // Smart Pause Grouping: while already paused, pre-swap any remaining finished/distant slot
        // with an upcoming colour that is needed strictly sooner than the evicted colour.
        if (strategy === "min_pauses" && chunkIdx === 0) {
          const remainingEvictable = getEvictableSorted();
          if (remainingEvictable.length > 0) {
            // Find upcoming colours not currently in slots, ordered by next appearance
            const upcomingColors = [];
            const seenUpcoming = new Set(slots.filter(Boolean));
            for (let j = i + 1; j < layers.length; j++) {
              for (const cid of layers[j].colorIds) {
                if (!seenUpcoming.has(cid)) {
                  seenUpcoming.add(cid);
                  upcomingColors.push({ colorId: cid, nextIdx: j });
                }
              }
            }

            let uPtr = 0;
            for (const cand of remainingEvictable) {
              if (uPtr >= upcomingColors.length) break;
              const upcoming = upcomingColors[uPtr];
              // Only pre-swap if the slot's current colour is never needed again OR needed strictly later
              if (cand.nextIdx > upcoming.nextIdx) {
                const outColorId = slots[cand.slotIndex];
                slots[cand.slotIndex] = upcoming.colorId;
                if (colorStats[upcoming.colorId]) colorStats[upcoming.colorId].slotsUsed.add(cand.slotIndex + 1);
                const outNextLayer = Number.isFinite(cand.nextIdx) ? layers[cand.nextIdx].layerIndex : null;
                swaps.push({
                  slotIndex: cand.slotIndex,
                  slotNumber: cand.slotIndex + 1,
                  outColorId,
                  inColorId: upcoming.colorId,
                  isPreSwap: true,
                  reason: outNextLayer === null
                    ? `Pre-swap: done, needed at Layer ${layers[upcoming.nextIdx].layerIndex}`
                    : `Pre-swap: next at L${outNextLayer}, loading L${layers[upcoming.nextIdx].layerIndex}`
                });
                uPtr++;
              }
            }
          }
        }

        swaps.sort((a, b) => a.slotNumber - b.slotNumber);
        pauses.push({
          pauseNumber: pauses.length + 1,
          layerIndex: layer.layerIndex,
          zMm: layer.zMm,
          isMidLayer: chunkIdx > 0,
          swaps,
          slotsBefore,
          slotsAfter: [...slots]
        });
      }
    }

    const totalSwaps = pauses.reduce((sum, p) => sum + p.swaps.length, 0);
    const slicerMapping = appearanceOrder.map((cid, idx) => ({
      colorId: cid,
      slicerFilamentIndex: idx + 1,
      physicalSlots: Array.from(colorStats[cid].slotsUsed).sort((a, b) => a - b)
    }));

    return {
      slotCount,
      strategy,
      initialSlots,
      pauses,
      overLimitLayers,
      totalPauses: pauses.length,
      totalSwaps,
      colorStats,
      slicerMapping
    };
  }

  // ── 6. COLOUR MERGING & DEMO MODELS ─────────────────────────────────────
  function mergeColorsInModel(modelData, mergeMap) {
    // mergeMap: { sourceColorId: targetColorId }
    const resolveId = (cid) => {
      let cur = cid;
      const seen = new Set();
      while (mergeMap[cur] && !seen.has(cur)) {
        seen.add(cur);
        cur = mergeMap[cur];
      }
      return cur;
    };

    const newLayers = modelData.layers.map(l => ({
      layerIndex: l.layerIndex,
      zMm: l.zMm,
      colorIds: Array.from(new Set(l.colorIds.map(resolveId))).filter(id => id !== "__IGNORE__")
    })).filter(l => l.colorIds.length > 0);

    const usedIds = new Set();
    newLayers.forEach(l => l.colorIds.forEach(c => usedIds.add(c)));

    const newColors = modelData.colors.filter(c => usedIds.has(c.id));
    return {
      ...modelData,
      colors: newColors,
      layers: newLayers
    };
  }

  function createDemoModel(preset = "dragon7") {
    if (preset === "badge6") {
      const colors = [
        { id: "C1", extruder: 1, hex: "#111827", name: "Matte Black", material: "PLA" },
        { id: "C2", extruder: 2, hex: "#FFFFFF", name: "Pure White", material: "PLA" },
        { id: "C3", extruder: 3, hex: "#DC2626", name: "Crimson Red", material: "PLA" },
        { id: "C4", extruder: 4, hex: "#F59E0B", name: "Amber Gold", material: "PLA" },
        { id: "C5", extruder: 5, hex: "#2563EB", name: "Cobalt Blue", material: "PLA" },
        { id: "C6", extruder: 6, hex: "#10B981", name: "Emerald Green", material: "PLA" }
      ];
      const layers = [];
      for (let l = 1; l <= 45; l++) {
        const zMm = Number((l * 0.2).toFixed(2));
        const c = ["C1"];
        if (l <= 15) c.push("C2");
        if (l >= 10 && l <= 25) c.push("C3");
        if (l >= 18 && l <= 35) c.push("C4");
        if (l >= 28 && l <= 40) c.push("C5");
        if (l >= 36) c.push("C6");
        layers.push({ layerIndex: l, zMm, colorIds: c });
      }
      return {
        fileName: "Demo_Logo_Badge_6_Colours.3mf",
        sourceType: "demo",
        sourceLabel: "Built-in 6-Colour Demo Model",
        layerHeight: 0.2,
        firstLayerHeight: 0.2,
        thumbnailDataUrl: null,
        colors,
        layers,
        warnings: []
      };
    }

    // Default: 8-colour Dragon/Figurine demo
    const colors = [
      { id: "C1", extruder: 1, hex: "#111827", name: "Matte Black", material: "PLA" },
      { id: "C2", extruder: 2, hex: "#DC2626", name: "Crimson Red", material: "PLA" },
      { id: "C3", extruder: 3, hex: "#F59E0B", name: "Amber Gold", material: "PLA" },
      { id: "C4", extruder: 4, hex: "#FFFFFF", name: "Pure White", material: "PLA" },
      { id: "C5", extruder: 5, hex: "#0D9488", name: "Teal", material: "PLA" },
      { id: "C6", extruder: 6, hex: "#7C3AED", name: "Royal Purple", material: "PLA" },
      { id: "C7", extruder: 7, hex: "#EC4899", name: "Hot Pink", material: "PLA" },
      { id: "C8", extruder: 8, hex: "#38BDF8", name: "Sky Blue", material: "PLA" }
    ];
    const layers = [];
    for (let l = 1; l <= 120; l++) {
      const zMm = Number((l * 0.2).toFixed(2));
      const c = ["C1"];
      if (l <= 35) c.push("C2");
      if (l >= 12 && l <= 50) c.push("C3");
      if (l >= 25 && l <= 70) c.push("C4");
      if (l >= 40 && l <= 85) c.push("C5");
      if (l >= 55 && l <= 95) c.push("C6");
      if (l >= 72 && l <= 110) c.push("C7");
      if (l >= 90 && l <= 120) c.push("C8");
      if (l >= 105) c.push("C3"); // Gold returns at crown!
      layers.push({ layerIndex: l, zMm, colorIds: c });
    }
    return {
      fileName: "Demo_Dragon_Figurine_8_Colours.3mf",
      sourceType: "demo",
      sourceLabel: "Built-in 8-Colour Demo Model",
      layerHeight: 0.2,
      firstLayerHeight: 0.2,
      thumbnailDataUrl: null,
      colors,
      layers,
      warnings: []
    };
  }

  // ── 7. TEXT / G-CODE / PRINT EXPORTS ────────────────────────────────────
  function formatSwapPlanText(modelData, plan, colorMap) {
    const getLabel = (cid) => {
      const c = colorMap.get(cid);
      return c ? `${c.name} (${c.hex})` : cid;
    };
    const lines = [];
    lines.push("═══════════════════════════════════════════════");
    lines.push("CREATIVE SOULS 3D — UNLIMITED COLOURS SWAP PLAN");
    lines.push("═══════════════════════════════════════════════");
    lines.push(`File: ${modelData.fileName || "3MF Model"}`);
    lines.push(`Colours: ${modelData.colors.length} | Layers: ${modelData.layers.length} | Slots: ${plan.slotCount}`);
    lines.push(`Total Pauses: ${plan.totalPauses} | Total Spool Swaps: ${plan.totalSwaps}`);
    lines.push("");
    lines.push("INITIAL SPOOL LOAD (Before Starting Print):");
    plan.initialSlots.forEach((cid, idx) => {
      lines.push(`  Slot ${idx + 1}: ${cid ? getLabel(cid) : "Empty"}`);
    });
    lines.push("");
    if (plan.pauses.length === 0) {
      lines.push("No pauses needed! All colours fit in your printer slots.");
    } else {
      lines.push("PAUSE & SWAP SCHEDULE:");
      for (const p of plan.pauses) {
        const tag = p.isMidLayer ? " [MID-LAYER]" : "";
        lines.push(`-----------------------------------------------`);
        lines.push(`PAUSE #${p.pauseNumber} — Layer ${p.layerIndex} (Z = ${p.zMm.toFixed(2)} mm)${tag}`);
        for (const sw of p.swaps) {
          const outLbl = sw.outColorId ? getLabel(sw.outColorId) : "Empty";
          const inLbl = getLabel(sw.inColorId);
          lines.push(`  [Slot ${sw.slotNumber}] REMOVE: ${outLbl}  -->  LOAD: ${inLbl}`);
          lines.push(`            (${sw.reason})`);
        }
      }
    }
    if (plan.overLimitLayers.length > 0) {
      lines.push("");
      lines.push(`WARNING: ${plan.overLimitLayers.length} layer(s) have >${plan.slotCount} colours on a single layer.`);
    }
    return lines.join("\n");
  }

  function formatPauseGcodeList(plan, colorMap) {
    if (!plan.pauses.length) return "; No pauses required";
    const lines = ["; Pause Layers & M600 Reference List"];
    for (const p of plan.pauses) {
      const desc = p.swaps.map(s => {
        const inC = colorMap.get(s.inColorId);
        return `Slot ${s.slotNumber}->${inC ? inC.name : s.inColorId}`;
      }).join(", ");
      lines.push(`; Layer ${p.layerIndex} (Z=${p.zMm.toFixed(2)}mm) | ${desc}`);
    }
    return lines.join("\n");
  }

  // ── 8. BROWSER UI CONTROLLER ────────────────────────────────────────────
  const state = {
    initialized: false,
    rawModel: null,
    activeModel: null,
    plan: null,
    slotCount: 4,
    strategy: "min_pauses",
    mergeMap: {},
    pinnedSlots: {},
    completedPauses: new Set(),
    toastTimer: null
  };

  function byId(id) {
    return typeof document !== "undefined" ? document.getElementById(id) : null;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const el = byId("uc-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove("visible"), 2600);
  }

  function recomputePlan() {
    if (!state.rawModel) return;
    state.activeModel = mergeColorsInModel(state.rawModel, state.mergeMap);
    state.plan = planFilamentSwaps(state.activeModel.layers, {
      slotCount: state.slotCount,
      strategy: state.strategy,
      pinnedSlots: state.pinnedSlots
    });
    state.completedPauses.clear();
    renderAll();
  }

  function renderAll() {
    const workspace = byId("uc-workspace");
    const emptyState = byId("uc-empty-state");
    if (!state.activeModel || !state.plan) {
      if (workspace) workspace.hidden = true;
      if (emptyState) emptyState.hidden = false;
      return;
    }
    if (workspace) workspace.hidden = false;
    if (emptyState) emptyState.hidden = true;

    const model = state.activeModel;
    const plan = state.plan;
    const colorMap = new Map(model.colors.map(c => [c.id, c]));

    // Summary stats
    const maxZ = model.layers.length ? model.layers[model.layers.length - 1].zMm : 0;
    if (byId("uc-stat-colours")) byId("uc-stat-colours").textContent = String(model.colors.length);
    if (byId("uc-stat-layers")) byId("uc-stat-layers").textContent = `${model.layers.length} (${maxZ.toFixed(1)}mm)`;
    if (byId("uc-stat-pauses")) byId("uc-stat-pauses").textContent = String(plan.totalPauses);
    if (byId("uc-stat-swaps")) byId("uc-stat-swaps").textContent = String(plan.totalSwaps);
    if (byId("uc-file-name-badge")) byId("uc-file-name-badge").textContent = model.fileName || "3MF Loaded";
    if (byId("uc-source-badge")) byId("uc-source-badge").textContent = model.sourceLabel || "3MF";

    // Thumbnail
    const thumbWrap = byId("uc-thumb-wrap");
    const thumbImg = byId("uc-thumb-img");
    if (thumbWrap && thumbImg) {
      if (model.thumbnailDataUrl) {
        thumbImg.src = model.thumbnailDataUrl;
        thumbWrap.hidden = false;
      } else {
        thumbWrap.hidden = true;
      }
    }

    // Over-limit warning banner
    const warnBanner = byId("uc-overlimit-warning");
    if (warnBanner) {
      if (plan.overLimitLayers.length > 0) {
        const sample = plan.overLimitLayers.slice(0, 6).map(x => `L${x.layerIndex} (${x.colorCount} colours)`).join(", ");
        warnBanner.hidden = false;
        warnBanner.innerHTML = `
          <strong>Single-Layer Limit Exceeded (${plan.overLimitLayers.length} layers):</strong>
          Your printer has ${plan.slotCount} slots, but some individual layers use more than ${plan.slotCount} colours on the exact same Z-height (${esc(sample)}${plan.overLimitLayers.length > 6 ? "…" : ""}).
          Consider <strong>merging similar colours</strong> below or use the <strong>Mid-Layer Pause</strong> steps marked in the schedule.
        `;
      } else {
        warnBanner.hidden = true;
      }
    }

    renderDetectedColours(model, plan);
    renderTimelineCanvas(model, plan, colorMap);
    renderInitialSlots(plan, colorMap);
    renderPauseCards(plan, colorMap);
    renderSlicerMapping(plan, colorMap);
  }

  function renderDetectedColours(model, plan) {
    const tbody = byId("uc-colours-tbody");
    if (!tbody) return;
    const rawColors = state.rawModel.colors;

    tbody.innerHTML = rawColors.map(c => {
      const mergedInto = state.mergeMap[c.id] || "";
      const isIgnored = mergedInto === "__IGNORE__";
      const stats = plan.colorStats[c.id];
      const layerRange = stats
        ? `L${stats.firstLayer}–L${stats.lastLayer} (${stats.firstZ.toFixed(1)}–${stats.lastZ.toFixed(1)}mm)`
        : (isIgnored ? "Ignored" : "Merged");

      const mergeOptions = [
        `<option value="">Keep separate</option>`,
        ...rawColors
          .filter(other => other.id !== c.id)
          .map(other => `<option value="${esc(other.id)}" ${mergedInto === other.id ? "selected" : ""}>Merge → ${esc(other.name)} (${esc(other.hex)})</option>`),
        `<option value="__IGNORE__" ${isIgnored ? "selected" : ""}>Ignore / Exclude</option>`
      ].join("");

      return `
        <tr class="${mergedInto ? "uc-row-muted" : ""}">
          <td>
            <div class="uc-swatch-cell">
              <span class="uc-swatch" style="background:${esc(c.hex)}"></span>
              <div>
                <input type="text" class="uc-colour-name-input" data-color-id="${esc(c.id)}" value="${esc(c.name)}" aria-label="Filament name" />
                <span class="uc-hex-code">${esc(c.hex)} · ${esc(c.material || "PLA")}</span>
              </div>
            </div>
          </td>
          <td class="uc-mono-cell">${esc(layerRange)}</td>
          <td class="uc-mono-cell">${stats ? stats.layerCount : "—"}</td>
          <td>
            <select class="uc-merge-select" data-source-id="${esc(c.id)}" aria-label="Merge or ignore colour">
              ${mergeOptions}
            </select>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll(".uc-colour-name-input").forEach(inp => {
      inp.addEventListener("change", (e) => {
        const cid = e.target.dataset.colorId;
        const target = state.rawModel.colors.find(x => x.id === cid);
        if (target) {
          target.name = e.target.value.trim() || guessColorName(target.hex);
          recomputePlan();
        }
      });
    });

    tbody.querySelectorAll(".uc-merge-select").forEach(sel => {
      sel.addEventListener("change", (e) => {
        const src = e.target.dataset.sourceId;
        const val = e.target.value;
        if (!val) delete state.mergeMap[src];
        else state.mergeMap[src] = val;
        recomputePlan();
      });
    });
  }

  function renderTimelineCanvas(model, plan, colorMap) {
    const canvas = byId("uc-timeline-canvas");
    if (!canvas || typeof canvas.getContext !== "function") return;

    const colors = model.colors;
    const layers = model.layers;
    const rowH = 24;
    const labelW = 140;
    const padRight = 16;
    const headerH = 26;
    const width = Math.max(640, canvas.parentElement?.clientWidth || 760);
    const height = headerH + colors.length * rowH + 14;

    const dpr = typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const chartW = width - labelW - padRight;
    const colW = chartW / Math.max(1, layers.length);

    // Header axis
    ctx.fillStyle = "#64748B";
    ctx.font = "600 11px Inter, sans-serif";
    ctx.fillText("FILAMENT", 10, 17);
    ctx.fillText(`Layer 1`, labelW, 17);
    if (layers.length > 1) {
      const midL = layers[Math.floor(layers.length / 2)];
      ctx.fillText(`L${midL.layerIndex} (${midL.zMm}mm)`, labelW + chartW * 0.46, 17);
      const lastL = layers[layers.length - 1];
      const endTxt = `L${lastL.layerIndex} (${lastL.zMm}mm)`;
      ctx.fillText(endTxt, width - padRight - ctx.measureText(endTxt).width, 17);
    }

    // Colour rows
    colors.forEach((c, rIdx) => {
      const y = headerH + rIdx * rowH;
      ctx.fillStyle = rIdx % 2 === 0 ? "#F8FAFC" : "#FFFFFF";
      ctx.fillRect(0, y, width, rowH);

      // Swatch + Name
      ctx.fillStyle = c.hex;
      ctx.fillRect(10, y + 5, 14, 14);
      ctx.strokeStyle = "#CBD5E1";
      ctx.strokeRect(10, y + 5, 14, 14);

      ctx.fillStyle = "#0F172A";
      ctx.font = "500 11px Inter, sans-serif";
      const label = c.name.length > 15 ? c.name.slice(0, 14) + "…" : c.name;
      ctx.fillText(label, 30, y + 16);

      // Active layer bars
      ctx.fillStyle = c.hex;
      for (let i = 0; i < layers.length; i++) {
        if (layers[i].colorIds.includes(c.id)) {
          ctx.fillRect(labelW + i * colW, y + 4, Math.max(1.5, colW + 0.3), rowH - 8);
        }
      }
    });

    // Pause markers
    const layerIdxMap = new Map(layers.map((l, idx) => [l.layerIndex, idx]));
    plan.pauses.forEach(p => {
      const idx = layerIdxMap.get(p.layerIndex);
      if (idx === undefined) return;
      const x = labelW + idx * colW;
      ctx.strokeStyle = "#DC2626";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, headerH - 4);
      ctx.lineTo(x, height - 4);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#DC2626";
      ctx.beginPath();
      ctx.arc(x, headerH - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function renderSlotPill(cid, slotNum, colorMap) {
    const c = cid ? colorMap.get(cid) : null;
    if (!c) {
      return `
        <div class="uc-slot-pill empty">
          <span class="uc-slot-num">Slot ${slotNum}</span>
          <span class="uc-slot-name">Empty</span>
        </div>
      `;
    }
    return `
      <div class="uc-slot-pill">
        <span class="uc-slot-num">Slot ${slotNum}</span>
        <span class="uc-swatch-sm" style="background:${esc(c.hex)}"></span>
        <span class="uc-slot-name">${esc(c.name)}</span>
      </div>
    `;
  }

  function renderInitialSlots(plan, colorMap) {
    const container = byId("uc-initial-slots");
    if (!container) return;
    container.innerHTML = plan.initialSlots.map((cid, idx) => {
      const c = cid ? colorMap.get(cid) : null;
      return `
        <div class="uc-init-slot-card">
          <div class="uc-init-slot-top">
            <span class="uc-slot-badge">SLOT ${idx + 1}</span>
            <span class="uc-init-status">Load before print</span>
          </div>
          ${c ? `
            <div class="uc-init-colour">
              <span class="uc-swatch-lg" style="background:${esc(c.hex)}"></span>
              <div>
                <strong>${esc(c.name)}</strong>
                <div class="uc-hex-code">${esc(c.hex)} · ${esc(c.material || "PLA")}</div>
              </div>
            </div>
          ` : `<div class="uc-init-empty">Leave Empty</div>`}
        </div>
      `;
    }).join("");
  }

  function renderPauseCards(plan, colorMap) {
    const container = byId("uc-pauses-list");
    if (!container) return;

    if (plan.pauses.length === 0) {
      container.innerHTML = `
        <div class="uc-no-pauses">
          <strong>Zero Pauses Required!</strong>
          <p>All ${state.activeModel.colors.length} active colours fit inside your ${plan.slotCount} printer slots simultaneously.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = plan.pauses.map(p => {
      const isDone = state.completedPauses.has(p.pauseNumber);
      const swapsHtml = p.swaps.map(sw => {
        const outC = sw.outColorId ? colorMap.get(sw.outColorId) : null;
        const inC = colorMap.get(sw.inColorId);
        return `
          <div class="uc-swap-row">
            <span class="uc-slot-badge">SLOT ${sw.slotNumber}</span>
            <div class="uc-swap-action">
              <span class="uc-swap-out">
                <span class="uc-swatch-xs" style="background:${esc(outC ? outC.hex : "#E2E8F0")}"></span>
                Remove <strong>${esc(outC ? outC.name : "Empty")}</strong>
              </span>
              <span class="uc-swap-arrow">→</span>
              <span class="uc-swap-in">
                <span class="uc-swatch-xs" style="background:${esc(inC ? inC.hex : "#94A3B8")}"></span>
                Load <strong>${esc(inC ? inC.name : sw.inColorId)}</strong>
              </span>
            </div>
            <span class="uc-swap-reason ${sw.isPreSwap ? "preswap" : ""}">${esc(sw.reason)}</span>
          </div>
        `;
      }).join("");

      const afterBarHtml = p.slotsAfter.map((cid, idx) => renderSlotPill(cid, idx + 1, colorMap)).join("");

      return `
        <article class="uc-pause-card ${isDone ? "completed" : ""}" data-pause="${p.pauseNumber}">
          <div class="uc-pause-hdr">
            <label class="uc-pause-check-wrap">
              <input type="checkbox" class="uc-pause-checkbox" data-pause="${p.pauseNumber}" ${isDone ? "checked" : ""} />
              <span class="uc-pause-badge">PAUSE #${p.pauseNumber}</span>
            </label>
            <div class="uc-pause-trigger">
              <strong>Pause at Layer ${p.layerIndex}</strong>
              <span class="uc-z-pill">Z = ${p.zMm.toFixed(2)} mm</span>
              ${p.isMidLayer ? `<span class="uc-midlayer-pill">Mid-Layer Swap</span>` : ""}
            </div>
            <span class="uc-pause-hint">Add Pause (M600) at Layer ${p.layerIndex} in Slicer</span>
          </div>
          <div class="uc-swaps-list">
            ${swapsHtml}
          </div>
          <div class="uc-after-slots">
            <span class="uc-after-label">Slots after swap:</span>
            <div class="uc-after-grid">${afterBarHtml}</div>
          </div>
        </article>
      `;
    }).join("");

    container.querySelectorAll(".uc-pause-checkbox").forEach(cb => {
      cb.addEventListener("change", (e) => {
        const num = parseInt(e.target.dataset.pause, 10);
        if (e.target.checked) state.completedPauses.add(num);
        else state.completedPauses.delete(num);
        e.target.closest(".uc-pause-card")?.classList.toggle("completed", e.target.checked);
      });
    });
  }

  function renderSlicerMapping(plan, colorMap) {
    const container = byId("uc-slicer-mapping");
    if (!container) return;
    container.innerHTML = plan.slicerMapping.map(m => {
      const c = colorMap.get(m.colorId);
      if (!c) return "";
      const slotList = m.physicalSlots.map(s => `Slot ${s}`).join(", ");
      return `
        <div class="uc-map-chip">
          <span class="uc-swatch-sm" style="background:${esc(c.hex)}"></span>
          <span><strong>${esc(c.name)}</strong> → ${esc(slotList)}</span>
        </div>
      `;
    }).join("");
  }

  async function handleFileSelect(file) {
    if (!file) return;
    const statusEl = byId("uc-upload-status");
    if (statusEl) statusEl.textContent = `Parsing ${file.name}…`;
    try {
      const buffer = await file.arrayBuffer();
      const layerHeightInput = parseFloat(byId("uc-layer-height")?.value) || 0.2;
      const parsed = await parse3MF(buffer, { layerHeight: layerHeightInput });
      parsed.fileName = file.name;
      state.rawModel = parsed;
      state.mergeMap = {};
      state.pinnedSlots = {};
      if (byId("uc-layer-height")) byId("uc-layer-height").value = parsed.layerHeight;
      if (statusEl) statusEl.textContent = "";
      recomputePlan();
      showToast(`Loaded ${file.name}: ${parsed.colors.length} colours across ${parsed.layers.length} layers`);
    } catch (err) {
      if (statusEl) statusEl.textContent = `Error: ${err.message}`;
      showToast("Failed to parse 3MF file");
    }
  }

  function loadDemo(preset) {
    state.rawModel = createDemoModel(preset);
    state.mergeMap = {};
    state.pinnedSlots = {};
    if (byId("uc-layer-height")) byId("uc-layer-height").value = state.rawModel.layerHeight;
    recomputePlan();
    showToast(`Loaded ${state.rawModel.fileName}`);
  }

  function init() {
    if (state.initialized) return;
    const section = byId("section-unlimitedcolours");
    if (!section) return;
    state.initialized = true;

    const fileInput = byId("uc-file-input");
    const dropzone = byId("uc-dropzone");

    fileInput?.addEventListener("change", (e) => {
      if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
    });

    if (dropzone) {
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("drag-over");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        if (e.dataTransfer?.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
      });
    }

    byId("uc-demo-badge-btn")?.addEventListener("click", () => loadDemo("badge6"));
    byId("uc-demo-dragon-btn")?.addEventListener("click", () => loadDemo("dragon7"));

    byId("uc-slot-count")?.addEventListener("change", (e) => {
      state.slotCount = parseInt(e.target.value, 10) || 4;
      recomputePlan();
    });

    byId("uc-strategy")?.addEventListener("change", (e) => {
      state.strategy = e.target.value;
      recomputePlan();
    });

    byId("uc-copy-plan-btn")?.addEventListener("click", async () => {
      if (!state.activeModel || !state.plan) return;
      const colorMap = new Map(state.activeModel.colors.map(c => [c.id, c]));
      const text = formatSwapPlanText(state.activeModel, state.plan, colorMap);
      try {
        await navigator.clipboard.writeText(text);
        showToast("Swap plan copied to clipboard!");
      } catch (_) {
        showToast("Copy failed — use Print Sheet instead.");
      }
    });

    byId("uc-copy-gcode-btn")?.addEventListener("click", async () => {
      if (!state.activeModel || !state.plan) return;
      const colorMap = new Map(state.activeModel.colors.map(c => [c.id, c]));
      const text = formatPauseGcodeList(state.plan, colorMap);
      try {
        await navigator.clipboard.writeText(text);
        showToast("Pause layer list copied!");
      } catch (_) {
        showToast("Copy failed.");
      }
    });

    byId("uc-print-sheet-btn")?.addEventListener("click", () => {
      if (!state.activeModel || !state.plan) return;
      window.print();
    });

    byId("uc-reset-btn")?.addEventListener("click", () => {
      state.rawModel = null;
      state.activeModel = null;
      state.plan = null;
      state.mergeMap = {};
      state.pinnedSlots = {};
      if (fileInput) fileInput.value = "";
      renderAll();
    });
  }

  return {
    NAMED_COLOURS,
    normalizeHex,
    guessColorName,
    contrastTextColor,
    decodePaintColorTools,
    parseZipEntries,
    parse3MF,
    planFilamentSwaps,
    mergeColorsInModel,
    createDemoModel,
    formatSwapPlanText,
    formatPauseGcodeList,
    init
  };
});

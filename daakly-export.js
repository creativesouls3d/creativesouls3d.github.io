(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DaaklyExport = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function () {
  "use strict";

  const DAAKLY_COLUMNS = [
    "service",
    "receiver_name",
    "receiver_phone",
    "receiver_line1",
    "receiver_city",
    "receiver_state",
    "receiver_pincode",
    "weight_g",
    "length_cm",
    "breadth_cm",
    "height_cm",
    "contents",
    "receiver_company",
    "receiver_line2",
    "receiver_email",
    "declared_value_rupees",
    "insurance_value_rupees",
    "cod_value_rupees",
    "client_reference",
    "ack_required",
    "otp_required",
    "registered",
    "priority",
    "delivery_instruction",
    "instruction_rts"
  ];

  const INDIAN_STATES = [
    "Andaman and Nicobar Islands",
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chandigarh",
    "Chhattisgarh",
    "Dadra and Nagar Haveli and Daman and Diu",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jammu and Kashmir",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Ladakh",
    "Lakshadweep",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Puducherry",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal"
  ];

  const STATE_ALIASES = {
    "new delhi": "Delhi",
    "nct of delhi": "Delhi",
    "orissa": "Odisha",
    "uttaranchal": "Uttarakhand",
    "pondicherry": "Puducherry",
    "j&k": "Jammu and Kashmir",
    "j & k": "Jammu and Kashmir",
    "mp": "Madhya Pradesh",
    "up": "Uttar Pradesh",
    "mh": "Maharashtra",
    "tn": "Tamil Nadu",
    "wb": "West Bengal",
    "ap": "Andhra Pradesh",
    "ts": "Telangana",
    "ka": "Karnataka",
    "kl": "Kerala",
    "gj": "Gujarat",
    "rj": "Rajasthan",
    "hr": "Haryana",
    "pb": "Punjab"
  };

  function cleanText(value) {
    if (value === null || value === undefined) return "";
    const str = String(value).replace(/\r?\n/g, ", ").replace(/\s+/g, " ").trim();
    if (/^(null|undefined)$/i.test(str)) return "";
    return str;
  }

  function cleanPhoneNumber(value) {
    const text = cleanText(value);
    if (!text) return "";
    const digits = text.replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
    return digits;
  }

  function matchState(text) {
    if (!text) return "";
    const lower = text.toLowerCase();
    for (const state of INDIAN_STATES) {
      const escaped = state.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(?:^|[,\\-\\s])${escaped}(?:$|[,\\-\\s])`, "i").test(lower)) {
        return state;
      }
    }
    const trimmed = lower.replace(/[^a-z&\s]/g, "").trim();
    if (STATE_ALIASES[trimmed]) return STATE_ALIASES[trimmed];
    return "";
  }

  function parseIndianAddress(rawAddress) {
    const normalized = cleanText(rawAddress);
    if (!normalized) {
      return { line1: "", line2: "", city: "", state: "", pincode: "" };
    }

    let pincode = "";
    const pinMatch = normalized.match(/\b([1-9]\d{5})\b/);
    let working = normalized;
    if (pinMatch) {
      pincode = pinMatch[1];
      working = working
        .replace(new RegExp(`(?:pin(?:\\s*code)?\\s*[:\\-]?\\s*)?[-,]?\\s*\\b${pincode}\\b`, "i"), "")
        .replace(/[\s,\-]+$/g, "")
        .trim();
    }

    let state = "";
    let city = "";

    const rawParts = working
      .split(",")
      .map(part => part.replace(/^[\s\-]+|[\s\-]+$/g, "").trim())
      .filter(Boolean);

    const remaining = [...rawParts];

    if (remaining.length > 0) {
      const lastPart = remaining[remaining.length - 1];
      const matchedLastState = matchState(lastPart);
      if (matchedLastState) {
        state = matchedLastState;
        const withoutState = lastPart
          .replace(new RegExp(matchedLastState.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "")
          .replace(/^[\s,\-]+|[\s,\-]+$/g, "")
          .trim();
        if (withoutState && !/^(new\s*delhi|orissa|uttaranchal|pondicherry|j&k|j\s*&\s*k|mp|up|mh|tn|wb|ap|ts|ka|kl|gj|rj|hr|pb)$/i.test(withoutState)) {
          remaining[remaining.length - 1] = withoutState;
        } else {
          remaining.pop();
        }
      }
    }

    if (remaining.length >= 2) {
      city = remaining.pop();
    } else if (!state && remaining.length === 1) {
      const single = remaining[0];
      const dashParts = single.split(/\s*-\s*/).map(p => p.trim()).filter(Boolean);
      if (dashParts.length >= 2) {
        city = dashParts.pop();
        remaining[0] = dashParts.join(", ");
      }
    }

    let line1 = "";
    let line2 = "";
    if (remaining.length === 1) {
      line1 = remaining[0];
    } else if (remaining.length === 2) {
      line1 = remaining[0];
      line2 = remaining[1];
    } else if (remaining.length > 2) {
      line1 = remaining[0];
      line2 = remaining.slice(1).join(", ");
    }

    return { line1, line2, city, state, pincode };
  }

  function isCodOrder(order) {
    if (!order || typeof order !== "object") return false;
    const mop = cleanText(order.mop).toLowerCase();
    const ref = cleanText(order.payment_ref || order.payment_method).toLowerCase();
    const payStatus = cleanText(order.payment_status).toLowerCase();
    if (payStatus.includes("paid")) return false;
    if (mop === "wallet" || mop === "upi" || ref.includes("upi") || ref.includes("razorpay") || ref.includes("wallet")) {
      return false;
    }
    return mop === "cash" || mop === "cod" || ref.includes("cash-on-delivery") || ref.includes("cash on delivery") || ref === "cod";
  }

  function formatContents(order) {
    const items = Array.isArray(order.items) ? order.items : [];
    if (items.length > 0) {
      return items
        .map(item => {
          const name = cleanText(item.productName || item.name || item.title || item.id || "Item");
          const qty = Number(item.quantity || 1);
          return qty > 1 ? `${name} x ${qty}` : name;
        })
        .filter(Boolean)
        .join(", ");
    }
    if (order.contents) return cleanText(order.contents);
    if (order.order_type === "bulk_order") return "Bulk Order Items";
    if (order.order_type) return "3D Printed Item";
    return "";
  }

  function toOptionalNumber(value) {
    if (value === null || value === undefined || value === "") return "";
    const num = Number(value);
    return Number.isFinite(num) ? num : cleanText(value);
  }

  function toNumberOrDefault(value, fallback) {
    const parsed = toOptionalNumber(value);
    return parsed === "" ? fallback : parsed;
  }

  function cleanOrderReference(value) {
    const raw = cleanText(value);
    if (!raw) return "";
    const digits = raw.replace(/\D/g, "");
    return digits || raw.replace(/#/g, "").trim();
  }

  function mapOrderToDaaklyRow(orderDoc, fallbackDocId) {
    const isSnapshot = orderDoc && typeof orderDoc.data === "function";
    const order = isSnapshot ? (orderDoc.data() || {}) : (orderDoc || {});
    const docId = (isSnapshot ? orderDoc.id : (order.id || fallbackDocId)) || "";

    const rawAddress = order.address || order.shipping_address || "";
    const parsed = parseIndianAddress(rawAddress);
    const total = Number(order.total ?? order.item_total ?? 0);
    const declaredValue = order.declared_value_rupees !== undefined && order.declared_value_rupees !== ""
      ? toOptionalNumber(order.declared_value_rupees)
      : (Number.isFinite(total) ? total : 0);

    const codValue = order.cod_value_rupees !== undefined && order.cod_value_rupees !== ""
      ? toOptionalNumber(order.cod_value_rupees)
      : (isCodOrder(order) && Number.isFinite(total) ? total : 0);

    return {
      service: "business_parcel",
      receiver_name: cleanText(order.receiver_name || order.name || order.customer_name),
      receiver_phone: cleanPhoneNumber(order.receiver_phone || order.phone || order.phone_number),
      receiver_line1: cleanText(order.receiver_line1) || parsed.line1,
      receiver_city: cleanText(order.receiver_city || order.city) || parsed.city,
      receiver_state: cleanText(order.receiver_state || order.state) || parsed.state,
      receiver_pincode: cleanText(order.receiver_pincode || order.pincode) || parsed.pincode,
      weight_g: toNumberOrDefault(order.weight_g, 200),
      length_cm: toNumberOrDefault(order.length_cm, 18),
      breadth_cm: toNumberOrDefault(order.breadth_cm, 12),
      height_cm: toNumberOrDefault(order.height_cm, 4),
      contents: formatContents(order),
      receiver_company: cleanText(order.receiver_company || order.company),
      receiver_line2: cleanText(order.receiver_line2) || parsed.line2,
      receiver_email: cleanText(order.receiver_email || order.email),
      declared_value_rupees: declaredValue,
      insurance_value_rupees: toOptionalNumber(order.insurance_value_rupees),
      cod_value_rupees: codValue,
      client_reference: cleanOrderReference(order.client_reference || order.order_id || docId),
      ack_required: "no",
      otp_required: "no",
      registered: "no",
      priority: "no",
      delivery_instruction: "",
      instruction_rts: ""
    };
  }

  function buildDaaklyRows(orderDocs) {
    return (Array.isArray(orderDocs) ? orderDocs : []).map(doc => mapOrderToDaaklyRow(doc));
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function columnIndexToLetters(index) {
    let n = index + 1;
    let out = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  function buildWorksheetXml(headers, rows) {
    const rowXmlParts = [];

    const headerCells = headers.map((header, colIdx) => {
      const ref = `${columnIndexToLetters(colIdx)}1`;
      return `<c r="${ref}" t="inlineStr" s="1"><is><t>${escapeXml(header)}</t></is></c>`;
    }).join("");
    rowXmlParts.push(`<row r="1">${headerCells}</row>`);

    rows.forEach((rowObj, rowIdx) => {
      const excelRow = rowIdx + 2;
      const cells = headers.map((header, colIdx) => {
        const ref = `${columnIndexToLetters(colIdx)}${excelRow}`;
        const raw = Array.isArray(rowObj) ? rowObj[colIdx] : rowObj[header];
        if (raw === null || raw === undefined || raw === "") {
          return `<c r="${ref}" t="inlineStr"><is><t></t></is></c>`;
        }
        if (typeof raw === "number" && Number.isFinite(raw)) {
          return `<c r="${ref}" t="n"><v>${raw}</v></c>`;
        }
        const str = String(raw);
        const preserve = /^\s|\s$/.test(str) ? ' xml:space="preserve"' : "";
        return `<c r="${ref}" t="inlineStr"><is><t${preserve}>${escapeXml(str)}</t></is></c>`;
      }).join("");
      rowXmlParts.push(`<row r="${excelRow}">${cells}</row>`);
    });

    const lastCol = columnIndexToLetters(Math.max(0, headers.length - 1));
    const lastRow = rows.length + 1;
    const colsXml = headers.map((header, idx) => {
      const width = Math.max(14, Math.min(34, header.length + 4));
      return `<col min="${idx + 1}" max="${idx + 1}" width="${width}" customWidth="1"/>`;
    }).join("");

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + `<dimension ref="A1:${lastCol}${lastRow}"/>`
      + `<cols>${colsXml}</cols>`
      + `<sheetData>${rowXmlParts.join("")}</sheetData>`
      + `</worksheet>`;
  }

  function stringToUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    const bytes = [];
    for (let i = 0; i < str.length; i += 1) {
      let code = str.charCodeAt(i);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code < 0xd800 || code >= 0xe000) {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      } else {
        i += 1;
        code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return new Uint8Array(bytes);
  }

  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let j = 0; j < 8; j += 1) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function writeU16(arr, offset, value) {
    arr[offset] = value & 0xff;
    arr[offset + 1] = (value >>> 8) & 0xff;
  }

  function writeU32(arr, offset, value) {
    arr[offset] = value & 0xff;
    arr[offset + 1] = (value >>> 8) & 0xff;
    arr[offset + 2] = (value >>> 16) & 0xff;
    arr[offset + 3] = (value >>> 24) & 0xff;
  }

  function createZipBytes(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = stringToUtf8Bytes(file.name);
      const dataBytes = file.data;
      const checksum = crc32(dataBytes);

      const localHeader = new Uint8Array(30 + nameBytes.length);
      writeU32(localHeader, 0, 0x04034b50);
      writeU16(localHeader, 4, 20);
      writeU16(localHeader, 6, 0x0800);
      writeU16(localHeader, 8, 0);
      writeU16(localHeader, 10, 0);
      writeU16(localHeader, 12, 0);
      writeU32(localHeader, 14, checksum);
      writeU32(localHeader, 18, dataBytes.length);
      writeU32(localHeader, 22, dataBytes.length);
      writeU16(localHeader, 26, nameBytes.length);
      writeU16(localHeader, 28, 0);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      writeU32(centralHeader, 0, 0x02014b50);
      writeU16(centralHeader, 4, 20);
      writeU16(centralHeader, 6, 20);
      writeU16(centralHeader, 8, 0x0800);
      writeU16(centralHeader, 10, 0);
      writeU16(centralHeader, 12, 0);
      writeU16(centralHeader, 14, 0);
      writeU32(centralHeader, 16, checksum);
      writeU32(centralHeader, 20, dataBytes.length);
      writeU32(centralHeader, 24, dataBytes.length);
      writeU16(centralHeader, 28, nameBytes.length);
      writeU16(centralHeader, 30, 0);
      writeU16(centralHeader, 32, 0);
      writeU16(centralHeader, 34, 0);
      writeU16(centralHeader, 36, 0);
      writeU32(centralHeader, 38, 0);
      writeU32(centralHeader, 42, offset);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const endRecord = new Uint8Array(22);
    writeU32(endRecord, 0, 0x06054b50);
    writeU16(endRecord, 4, 0);
    writeU16(endRecord, 6, 0);
    writeU16(endRecord, 8, files.length);
    writeU16(endRecord, 10, files.length);
    writeU32(endRecord, 12, centralSize);
    writeU32(endRecord, 16, offset);
    writeU16(endRecord, 20, 0);

    const totalSize = offset + centralSize + endRecord.length;
    const output = new Uint8Array(totalSize);
    let cursor = 0;
    for (const part of localParts) {
      output.set(part, cursor);
      cursor += part.length;
    }
    for (const part of centralParts) {
      output.set(part, cursor);
      cursor += part.length;
    }
    output.set(endRecord, cursor);
    return output;
  }

  function createXlsxBytes(headers = DAAKLY_COLUMNS, rows = [], sheetName = "Daakly Orders") {
    const safeSheetName = escapeXml(String(sheetName || "Sheet1").slice(0, 31));
    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
      + `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
      + `<Default Extension="xml" ContentType="application/xml"/>`
      + `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`
      + `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      + `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`
      + `</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
      + `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>`
      + `</Relationships>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
      + `<sheets><sheet name="${safeSheetName}" sheetId="1" r:id="rId1"/></sheets>`
      + `</workbook>`;

    const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
      + `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>`
      + `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
      + `</Relationships>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + `<fonts count="2">`
      + `<font><sz val="11"/><name val="Calibri"/></font>`
      + `<font><b/><sz val="11"/><name val="Calibri"/></font>`
      + `</fonts>`
      + `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>`
      + `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="2">`
      + `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`
      + `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>`
      + `</cellXfs>`
      + `</styleSheet>`;

    const sheetXml = buildWorksheetXml(headers, rows);

    return createZipBytes([
      { name: "[Content_Types].xml", data: stringToUtf8Bytes(contentTypesXml) },
      { name: "_rels/.rels", data: stringToUtf8Bytes(rootRelsXml) },
      { name: "xl/workbook.xml", data: stringToUtf8Bytes(workbookXml) },
      { name: "xl/_rels/workbook.xml.rels", data: stringToUtf8Bytes(workbookRelsXml) },
      { name: "xl/styles.xml", data: stringToUtf8Bytes(stylesXml) },
      { name: "xl/worksheets/sheet1.xml", data: stringToUtf8Bytes(sheetXml) }
    ]);
  }

  function csvQuote(value) {
    const str = String(value ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  }

  function createCsvContent(headers = DAAKLY_COLUMNS, rows = []) {
    const headerLine = headers.map(csvQuote).join(",");
    const dataLines = rows.map(rowObj =>
      headers.map((header, idx) => csvQuote(Array.isArray(rowObj) ? rowObj[idx] : rowObj[header])).join(",")
    );
    return [headerLine, ...dataLines].join("\r\n");
  }

  function extractDocIdAndOrder(orderDoc, fallbackIndex) {
    const isSnapshot = orderDoc && typeof orderDoc.data === "function";
    const order = isSnapshot ? (orderDoc.data() || {}) : (orderDoc || {});
    const docId = String((isSnapshot ? orderDoc.id : (order.id || order.order_id)) || `row-${fallbackIndex}`);
    return { docId, order };
  }

  async function formatAddressesWithGemini(orderDocs, options = {}) {
    const workerUrl = String(options.workerUrl || (typeof window !== "undefined" ? window.PRODUCT_MARKETING_WORKER_URL : "") || "").replace(/\/+$/, "");
    const idToken = String(options.idToken || "").trim();
    const fetchImpl = options.fetchImpl || (typeof fetch === "function" ? fetch : null);
    const batchSize = Number(options.batchSize) > 0 ? Number(options.batchSize) : 40;

    if (!workerUrl) {
      return { formattedMap: new Map(), error: "Worker URL is not configured." };
    }
    if (!idToken) {
      return { formattedMap: new Map(), error: "Sign in with Google Admin to use Gemini address formatting." };
    }
    if (!fetchImpl) {
      return { formattedMap: new Map(), error: "Fetch API is unavailable." };
    }

    const payloadItems = (Array.isArray(orderDocs) ? orderDocs : []).map((doc, idx) => {
      const { docId, order } = extractDocIdAndOrder(doc, idx);
      const rawAddress = cleanText(order.address || order.shipping_address || "");
      const pinMatch = rawAddress.match(/\b([1-9]\d{5})\b/);
      const pincodeHint = cleanText(order.receiver_pincode || order.pincode) || (pinMatch ? pinMatch[1] : "");
      return { id: docId, rawAddress, pincodeHint };
    }).filter(item => item.rawAddress);

    const formattedMap = new Map();
    if (!payloadItems.length) {
      return { formattedMap, error: null };
    }

    for (let offset = 0; offset < payloadItems.length; offset += batchSize) {
      const chunk = payloadItems.slice(offset, offset + batchSize);
      const response = await fetchImpl(`${workerUrl}/format-daakly-addresses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({ addresses: chunk })
      });
      if (!response.ok) {
        let message = `AI address formatter returned HTTP ${response.status}.`;
        try {
          const errJson = await response.json();
          if (errJson?.error) message = errJson.error;
        } catch {}
        return { formattedMap, error: message };
      }
      const data = await response.json();
      const list = Array.isArray(data?.addresses) ? data.addresses : [];
      list.forEach(entry => {
        if (entry && entry.id) {
          formattedMap.set(String(entry.id), {
            line1: cleanText(entry.line1),
            line2: cleanText(entry.line2),
            city: cleanText(entry.city),
            state: cleanText(entry.state),
            pincode: String(entry.pincode || "").replace(/\D/g, "").slice(0, 6)
          });
        }
      });
    }

    return { formattedMap, error: null };
  }

  function applyFormattedAddresses(rows, orderDocs, formattedMap) {
    if (!formattedMap || typeof formattedMap.get !== "function" || formattedMap.size === 0) {
      return rows;
    }
    return rows.map((row, idx) => {
      const { docId } = extractDocIdAndOrder(orderDocs[idx], idx);
      const formatted = formattedMap.get(docId);
      if (!formatted) return row;
      return {
        ...row,
        receiver_line1: formatted.line1 || row.receiver_line1,
        receiver_line2: formatted.line2 !== undefined ? formatted.line2 : row.receiver_line2,
        receiver_city: formatted.city || row.receiver_city,
        receiver_state: formatted.state || row.receiver_state,
        receiver_pincode: formatted.pincode || row.receiver_pincode
      };
    });
  }

  function exportOrdersToDaaklyCsv(orderDocs, filename, overrideRows) {
    const rows = Array.isArray(overrideRows) ? overrideRows : buildDaaklyRows(orderDocs);
    const csv = createCsvContent(DAAKLY_COLUMNS, rows);
    const outName = filename || `daakly-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = outName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { count: rows.length, filename: outName, rows, csv };
  }

  async function exportOrdersToDaaklyCsvWithAI(orderDocs, options = {}) {
    let rows = buildDaaklyRows(orderDocs);
    let aiFormatted = false;
    let aiWarning = "";

    try {
      const { formattedMap, error } = await formatAddressesWithGemini(orderDocs, options);
      if (formattedMap && formattedMap.size > 0) {
        rows = applyFormattedAddresses(rows, orderDocs, formattedMap);
        aiFormatted = true;
      }
      if (error) {
        aiWarning = error;
      }
    } catch (error) {
      aiWarning = error?.message || "Could not reach Gemini address formatter.";
    }

    const exported = exportOrdersToDaaklyCsv(orderDocs, options.filename, rows);
    return { ...exported, aiFormatted, aiWarning };
  }

  function exportOrdersToDaaklyXlsx(orderDocs, filename) {
    const rows = buildDaaklyRows(orderDocs);
    const bytes = createXlsxBytes(DAAKLY_COLUMNS, rows, "Daakly Orders");
    const outName = filename || `daakly-orders-${new Date().toISOString().slice(0, 10)}.xlsx`;
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = outName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { count: rows.length, filename: outName, rows };
  }

  return {
    DAAKLY_COLUMNS,
    INDIAN_STATES,
    cleanPhoneNumber,
    parseIndianAddress,
    isCodOrder,
    mapOrderToDaaklyRow,
    buildDaaklyRows,
    buildWorksheetXml,
    createCsvContent,
    createXlsxBytes,
    formatAddressesWithGemini,
    applyFormattedAddresses,
    exportOrdersToDaaklyCsv,
    exportOrdersToDaaklyCsvWithAI,
    exportOrdersToDaaklyXlsx
  };
});

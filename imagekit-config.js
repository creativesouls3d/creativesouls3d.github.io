const IMAGEKIT_PUBLIC_KEY = "public_QWPInA+QOboSQx0bQtEdRLP9w1M=";
const IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";
const IMAGEKIT_FOLDER = "/order-tickets";
const IMAGEKIT_MAX_FILE_BYTES = Infinity;
// ImageKit's API rejects image uploads over 20 MB (20,971,520 bytes).
const IMAGEKIT_SERVER_IMAGE_LIMIT = 20971520;
const IMAGEKIT_SAFE_IMAGE_TARGET = IMAGEKIT_SERVER_IMAGE_LIMIT - 256 * 1024;

async function optimizeImageForImageKit(file) {
  if (!file || file.size <= IMAGEKIT_SERVER_IMAGE_LIMIT) return file;
  const type = String(file.type || "").toLowerCase();
  const isGif = type === "image/gif" || /\.gif$/i.test(String(file.name || ""));
  const isVideo = type.startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv|ogv|3gp|wmv)$/i.test(String(file.name || ""));
  const isImage = type.startsWith("image/") || /\.(jpe?g|png|webp|avif|bmp|heic)$/i.test(String(file.name || ""));
  if (!isImage || isGif || isVideo || typeof document === "undefined" || typeof URL === "undefined" || typeof Image === "undefined") {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  let img;
  try {
    img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image for compression."));
      el.src = objectUrl;
    });
  } finally {
    try { URL.revokeObjectURL(objectUrl); } catch (_) {}
  }

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) return file;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;

  const toBlob = (mime, quality) => new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob || null), mime, quality);
  });

  const baseName = String(file.name || "image").replace(/\.[^.]+$/, "");
  const mimeCandidates = [
    { mime: "image/webp", ext: ".webp" },
    { mime: "image/jpeg", ext: ".jpg" }
  ];
  const qualities = [0.92, 0.85, 0.78, 0.7, 0.6];

  for (let pass = 0; pass < 6; pass++) {
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const candidate of mimeCandidates) {
      for (const quality of qualities) {
        const blob = await toBlob(candidate.mime, quality);
        if (blob && blob.size <= IMAGEKIT_SAFE_IMAGE_TARGET) {
          return typeof File !== "undefined"
            ? new File([blob], `${baseName}${candidate.ext}`, { type: candidate.mime })
            : Object.assign(blob, { name: `${baseName}${candidate.ext}`, type: candidate.mime });
        }
      }
    }

    width *= 0.8;
    height *= 0.8;
  }

  return file;
}

async function imageKitAuthParams(folder, orderDocId = "") {
  const user = (typeof auth !== "undefined" && auth?.currentUser) || firebase.auth().currentUser;
  const workerUrl = window.PRODUCT_MARKETING_WORKER_URL;
  if (!user || !workerUrl) throw new Error("Sign in before uploading files.");
  const idToken = await user.getIdToken();
  const response = await fetch(`${workerUrl}/imagekit-auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ folder, orderDocId }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Could not authorize the upload.");
  return result;
}

async function uploadFileToImageKit(file, folder = IMAGEKIT_FOLDER, orderDocId = "", onProgress = null) {
  if (!file) throw new Error("No file selected.");
  file = await optimizeImageForImageKit(file);

  const { token, expire, signature } = await imageKitAuthParams(folder, orderDocId);
  const form = new FormData();
  form.append("file", file);
  form.append("fileName", file.name || `ticket-${Date.now()}`);
  form.append("publicKey", IMAGEKIT_PUBLIC_KEY);
  form.append("signature", signature);
  form.append("expire", String(expire));
  form.append("token", token);
  form.append("folder", folder);
  form.append("useUniqueFileName", "true");

  let payload;
  if (typeof onProgress === "function") {
    payload = await new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("POST", IMAGEKIT_UPLOAD_URL);
      request.timeout = 120000;
      request.upload.onloadstart = () => onProgress(null);
      request.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
      request.onload = () => {
        let responseBody = {};
        try { responseBody = JSON.parse(request.responseText || "{}"); } catch { /* Use the standard error below. */ }
        if (request.status >= 200 && request.status < 300) resolve(responseBody);
        else reject(new Error(responseBody.message || responseBody.error || `ImageKit upload failed (${request.status}).`));
      };
      request.onerror = () => reject(new Error("Network error while uploading to ImageKit."));
      request.onabort = () => reject(new Error("ImageKit upload was cancelled."));
      request.ontimeout = () => reject(new Error("ImageKit upload timed out. Check your connection and retry."));
      request.send(form);
    });
  } else {
    const response = await fetch(IMAGEKIT_UPLOAD_URL, { method: "POST", body: form });
    payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || payload.error || "ImageKit upload failed.");
  }

  return {
    url: payload.url || "",
    thumbnailUrl: payload.thumbnailUrl || payload.url || "",
    fileId: payload.fileId || "",
    name: payload.name || file.name,
    fileType: payload.fileType || file.type || "",
    size: Number(payload.size || file.size || 0)
  };
}

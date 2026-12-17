const IMAGEKIT_PUBLIC_KEY = "public_QWPInA+QOboSQx0bQtEdRLP9w1M=";
const IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";
const IMAGEKIT_FOLDER = "/order-tickets";
const IMAGEKIT_MAX_FILE_BYTES = 25 * 1024 * 1024;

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
  const isTicketFolder = String(folder || "") === IMAGEKIT_FOLDER || String(folder || "").startsWith(`${IMAGEKIT_FOLDER}/`);
  const isProductFolder = String(folder || "").toLowerCase() === "/product" || String(folder || "").toLowerCase().startsWith("/product/");
  const isVideo = String(file.type || "").toLowerCase().startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv|ogv|3gp|wmv)$/i.test(String(file.name || ""));
  if (!isTicketFolder && !(isProductFolder && isVideo) && file.size > IMAGEKIT_MAX_FILE_BYTES) {
    throw new Error(`${file.name} is larger than 25 MB. Please upload a smaller image.`);
  }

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

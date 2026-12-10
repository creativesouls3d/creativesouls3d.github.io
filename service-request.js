const requestForm = document.getElementById("service-request-form");
const loginPrompt = document.getElementById("service-login-prompt");
const requestMessage = document.getElementById("service-request-message");
const bulkFields = document.getElementById("bulk-request-fields");
const printingFields = document.getElementById("printing-request-fields");
const image3dFields = document.getElementById("image-to-3d-fields");
const printingStepsStrip = document.getElementById("printing-steps-strip");
const img3dStepsStrip = document.getElementById("img3d-steps-strip");
const img3dFileInput = document.getElementById("img3d-file");
const img3dDropzone = document.getElementById("img3d-dropzone");
const img3dPreview = document.getElementById("img3d-preview");
const img3dPreviewBar = document.getElementById("img3d-preview-bar");
const img3dPreviewSummary = document.getElementById("img3d-preview-summary");
const img3dClearAllBtn = document.getElementById("img3d-clear-all");
const img3dCountBadge = document.getElementById("img3d-count-badge");
const img3dUploadProgress = document.getElementById("img3d-upload-progress");
const img3dUploadProgressFill = document.getElementById("img3d-upload-progress-fill");
const img3dUploadProgressText = document.getElementById("img3d-upload-progress-text");
const requestAddress = document.getElementById("request-address");
const requestAddressWrap = document.getElementById("request-address-wrap");
const pickupAddress = "Creative Souls 3D, Andheri West, Mumbai, Maharashtra, Pin-400053";

let signedInUser = null;
let stagedReferenceImages = [];
let pendingCreatedOrder = null;

const pageServiceType = document.body?.dataset?.servicePage || "";
const urlParams = new URLSearchParams(location.search);
const urlModeParam = urlParams.get("mode") || urlParams.get("type") || "";

let requestType = pageServiceType === "bulk_order"
  ? "bulk_order"
  : (urlModeParam === "image-to-3d" || urlModeParam === "image_to_3d")
    ? "image_to_3d"
    : pageServiceType === "printing_service"
      ? "printing_service"
      : urlModeParam === "printing"
        ? "printing_service"
        : "bulk_order";

function setStatusMessage(text, tone = "") {
  if (!requestMessage) return;
  requestMessage.className = "service-request-message";
  if (tone === "error") requestMessage.classList.add("is-error");
  else if (tone === "success") requestMessage.classList.add("is-success");
  requestMessage.textContent = text;
}

function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

function selectRequestType(type, updateUrl = false) {
  requestType = type;
  const isBulk = type === "bulk_order";
  const isPrinting = type === "printing_service";
  const isImage3d = type === "image_to_3d";

  if (bulkFields) {
    bulkFields.hidden = !isBulk;
    bulkFields.disabled = !isBulk;
  }
  if (printingFields) {
    printingFields.hidden = !isPrinting;
    printingFields.disabled = !isPrinting;
  }
  if (image3dFields) {
    image3dFields.hidden = !isImage3d;
    image3dFields.disabled = !isImage3d;
  }
  if (printingStepsStrip) printingStepsStrip.hidden = !isPrinting;
  if (img3dStepsStrip) img3dStepsStrip.hidden = !isImage3d;

  document.querySelectorAll("[data-service-type]").forEach(button => {
    const active = button.dataset.serviceType === type;
    button.setAttribute("aria-pressed", active ? "true" : "false");
    if (button.hasAttribute("aria-selected")) {
      button.setAttribute("aria-selected", active ? "true" : "false");
    }
  });

  if (updateUrl && pageServiceType === "printing_service" && window.history?.replaceState) {
    const nextUrl = new URL(window.location.href);
    if (isImage3d) nextUrl.searchParams.set("mode", "image-to-3d");
    else nextUrl.searchParams.delete("mode");
    nextUrl.searchParams.delete("type");
    window.history.replaceState({}, "", nextUrl.pathname + nextUrl.search);
  }

  if (requestMessage && requestMessage.classList.contains("is-error")) {
    setStatusMessage("");
  }
}

function renderReferenceImagePreviews() {
  if (img3dCountBadge) {
    img3dCountBadge.textContent = `${stagedReferenceImages.length} / 5 image${stagedReferenceImages.length === 1 ? "" : "s"}`;
    img3dCountBadge.classList.toggle("has-files", stagedReferenceImages.length > 0);
  }

  if (img3dPreviewBar && img3dPreviewSummary) {
    img3dPreviewBar.hidden = stagedReferenceImages.length === 0;
    const totalSize = stagedReferenceImages.reduce((sum, f) => sum + Number(f.size || 0), 0);
    img3dPreviewSummary.textContent = `${stagedReferenceImages.length} file${stagedReferenceImages.length === 1 ? "" : "s"} ready (${formatFileSize(totalSize)})`;
  }

  if (!img3dPreview) return;
  img3dPreview.replaceChildren();
  img3dPreview.hidden = stagedReferenceImages.length === 0;

  stagedReferenceImages.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "service-image-preview-item";

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "service-image-thumb-wrap";

    const img = document.createElement("img");
    img.alt = file.name || `Reference image ${index + 1}`;
    const objectUrl = URL.createObjectURL(file);
    img.src = objectUrl;
    img.onload = () => URL.revokeObjectURL(objectUrl);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "service-image-remove";
    removeBtn.textContent = "×";
    removeBtn.setAttribute("aria-label", `Remove ${file.name || "image"}`);
    removeBtn.addEventListener("click", () => {
      stagedReferenceImages.splice(index, 1);
      renderReferenceImagePreviews();
    });

    const meta = document.createElement("div");
    meta.className = "service-image-meta";
    const nameEl = document.createElement("span");
    nameEl.className = "service-image-name";
    nameEl.textContent = file.name || `Image ${index + 1}`;
    nameEl.title = file.name || `Image ${index + 1}`;
    const sizeEl = document.createElement("small");
    sizeEl.textContent = formatFileSize(file.size);
    meta.append(nameEl, sizeEl);

    thumbWrap.append(img, removeBtn);
    item.append(thumbWrap, meta);
    img3dPreview.append(item);
  });
}

function stageReferenceFiles(rawFiles) {
  const incoming = [...(rawFiles || [])];
  if (!incoming.length) return;

  const validImages = incoming.filter(f =>
    String(f.type || "").startsWith("image/") ||
    /\.(jpe?g|png|gif|webp|avif|heic|bmp)$/i.test(f.name || "")
  );

  if (!validImages.length) {
    setStatusMessage("Please choose image files (JPG, PNG, WEBP, HEIC).", "error");
    return;
  }

  const maxBytes = typeof IMAGEKIT_MAX_FILE_BYTES === "number" ? IMAGEKIT_MAX_FILE_BYTES : 25 * 1024 * 1024;
  let errorNote = "";

  for (const file of validImages) {
    if (file.size > maxBytes) {
      errorNote = `${file.name} is larger than 25 MB. Please upload a smaller image.`;
      continue;
    }
    const isDuplicate = stagedReferenceImages.some(existing =>
      existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified
    );
    if (isDuplicate) continue;
    if (stagedReferenceImages.length >= 5) {
      errorNote = "You can attach up to 5 reference images.";
      break;
    }
    stagedReferenceImages.push(file);
  }

  if (errorNote) setStatusMessage(errorNote, "error");
  else if (requestMessage?.classList.contains("is-error")) setStatusMessage("");

  renderReferenceImagePreviews();
}

if (img3dFileInput) {
  img3dFileInput.addEventListener("change", () => {
    stageReferenceFiles(img3dFileInput.files);
    img3dFileInput.value = "";
  });
}

if (img3dDropzone) {
  ["dragenter", "dragover"].forEach(evtName => {
    img3dDropzone.addEventListener(evtName, event => {
      event.preventDefault();
      event.stopPropagation();
      img3dDropzone.classList.add("is-dragover");
    });
  });

  ["dragleave", "drop"].forEach(evtName => {
    img3dDropzone.addEventListener(evtName, event => {
      event.preventDefault();
      event.stopPropagation();
      if (evtName === "dragleave" && img3dDropzone.contains(event.relatedTarget)) return;
      img3dDropzone.classList.remove("is-dragover");
    });
  });

  img3dDropzone.addEventListener("drop", event => {
    const files = event.dataTransfer?.files;
    if (files?.length) stageReferenceFiles(files);
  });

  img3dDropzone.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      img3dFileInput?.click();
    }
  });
}

document.addEventListener("paste", event => {
  if (requestType !== "image_to_3d" || !image3dFields || image3dFields.hidden) return;
  const items = [...(event.clipboardData?.items || [])];
  const imageFiles = items
    .filter(item => item.kind === "file" && item.type.startsWith("image/"))
    .map(item => item.getAsFile())
    .filter(Boolean);
  if (imageFiles.length) {
    event.preventDefault();
    stageReferenceFiles(imageFiles);
  }
});

if (img3dClearAllBtn) {
  img3dClearAllBtn.addEventListener("click", () => {
    stagedReferenceImages = [];
    renderReferenceImagePreviews();
    if (requestMessage?.classList.contains("is-error")) setStatusMessage("");
  });
}

document.querySelectorAll(".service-preset-chip").forEach(chip => {
  chip.addEventListener("click", () => {
    const targetId = chip.dataset.fillTarget;
    const fillValue = chip.dataset.fillValue || "";
    const target = targetId ? document.getElementById(targetId) : null;
    if (!target) return;

    const current = target.value.trim();
    if (!current || current === fillValue.trim() || chip.parentElement?.querySelector(".service-preset-chip.is-selected")) {
      const prevSelected = chip.parentElement?.querySelector(".service-preset-chip.is-selected");
      const prevValue = prevSelected?.dataset.fillValue || "";
      if (prevSelected && (!current || current.startsWith(prevValue.trim()))) {
        const remainder = current.slice(prevValue.trim().length).replace(/^[\s—-]+/, "");
        target.value = remainder ? `${fillValue}${remainder}` : fillValue;
      } else if (!current) {
        target.value = fillValue;
      }
    } else {
      target.value = `${fillValue}${current}`;
    }

    chip.parentElement?.querySelectorAll(".service-preset-chip").forEach(btn => btn.classList.remove("is-selected"));
    chip.classList.add("is-selected");
    target.focus();
  });
});

document.querySelectorAll("[data-service-type]").forEach(button => {
  button.addEventListener("click", () => selectRequestType(button.dataset.serviceType, true));
});
selectRequestType(requestType, false);
renderReferenceImagePreviews();

const fulfillmentSelect = document.getElementById("request-fulfillment");
if (fulfillmentSelect) {
  fulfillmentSelect.addEventListener("change", event => {
    const isPickup = event.target.value === "pickup";
    if (requestAddressWrap) requestAddressWrap.hidden = isPickup;
    if (requestAddress) {
      requestAddress.required = !isPickup;
      requestAddress.disabled = isPickup;
    }
  });
}

const loginBtn = document.getElementById("service-login-button");
if (loginBtn) {
  loginBtn.addEventListener("click", () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider).catch(error => {
      setStatusMessage(`Sign in failed: ${error.message}`, "error");
    });
  });
}

firebase.auth().onAuthStateChanged(async user => {
  signedInUser = user;
  if (loginPrompt) loginPrompt.style.display = user ? "none" : "flex";
  if (requestForm) requestForm.hidden = !user;
  if (!user) return;

  const nameInput = document.getElementById("request-name");
  const emailInput = document.getElementById("request-email");
  const phoneInput = document.getElementById("request-phone");
  if (nameInput) nameInput.value = user.displayName || "";
  if (emailInput) emailInput.value = user.email || "";

  try {
    const profile = await db.collection("users").doc(user.email).get();
    if (profile.exists) {
      const data = profile.data();
      if (nameInput) nameInput.value = data.name || user.displayName || "";
      if (phoneInput) phoneInput.value = data.phone || "";
      if (requestAddress) requestAddress.value = data.address || "";
    }
  } catch (error) {
    console.warn("Could not load saved contact details:", error);
  }
});

function generateRandom6Digit() {
  if (window.crypto && window.crypto.getRandomValues) {
    const buffer = new Uint32Array(1);
    window.crypto.getRandomValues(buffer);
    return String(100000 + (buffer[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function generateUniqueOrderId() {
  const maxAttempts = 20;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const digits = generateRandom6Digit();
    const candidateId = `#${digits}`;

    try {
      const [docWithHash, docWithoutHash] = await Promise.all([
        db.collection("orders").doc(candidateId).get(),
        db.collection("orders").doc(digits).get()
      ]);

      if (!docWithHash.exists && !docWithoutHash.exists) {
        return candidateId;
      }
    } catch (err) {
      console.warn("Error checking order ID existence:", err);
      return candidateId;
    }
  }

  return `#${Math.floor(100000 + Math.random() * 900000)}`;
}

function setUploadProgress(visible, percent = 0, label = "") {
  if (!img3dUploadProgress) return;
  img3dUploadProgress.hidden = !visible;
  if (img3dUploadProgressFill) img3dUploadProgressFill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  if (img3dUploadProgressText) img3dUploadProgressText.textContent = label;
}

if (requestForm) {
  requestForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!signedInUser) return;

    const fulfillmentType = document.getElementById("request-fulfillment").value;
    const isPickup = fulfillmentType === "pickup";
    const quantityId = requestType === "bulk_order"
      ? "bulk-quantity"
      : requestType === "image_to_3d"
        ? "img3d-quantity"
        : "print-quantity";
    const quantity = Number(document.getElementById(quantityId).value);
    let details;
    let itemName;

    if (requestType === "bulk_order") {
      itemName = "Bulk order quote request";
      details = {
        description: document.getElementById("bulk-description").value.trim(),
        quantity,
        reference_url: document.getElementById("bulk-reference").value.trim(),
        needed_by: document.getElementById("bulk-needed-by").value,
        notes: document.getElementById("bulk-notes").value.trim()
      };
    } else if (requestType === "image_to_3d") {
      itemName = "Image to 3D model quote request";
      const refUrl = document.getElementById("img3d-reference-url").value.trim();
      if (!stagedReferenceImages.length && !refUrl) {
        setStatusMessage("Please upload at least one reference image or paste an image link.", "error");
        img3dDropzone?.focus();
        return;
      }
      if (refUrl) {
        try {
          const parsedUrl = new URL(refUrl);
          if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Use an http or https image link.");
        } catch {
          setStatusMessage("Enter a valid http/https reference image link.", "error");
          return;
        }
      }
      details = {
        description: document.getElementById("img3d-description").value.trim(),
        quantity,
        dimensions: document.getElementById("img3d-dimensions").value.trim(),
        material: document.getElementById("img3d-material").value.trim(),
        colour: document.getElementById("img3d-colour").value.trim(),
        notes: document.getElementById("img3d-notes").value.trim(),
        ...(refUrl ? { reference_image_url: refUrl } : {})
      };
    } else {
      itemName = "3D printing service quote request";
      const fileUrl = document.getElementById("print-file-url").value.trim();
      try {
        const parsedUrl = new URL(fileUrl);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Use an http or https file link.");
      } catch {
        setStatusMessage("Enter a valid shareable link to your 3D file.", "error");
        return;
      }
      details = {
        file_url: fileUrl,
        quantity,
        dimensions: document.getElementById("print-dimensions").value.trim(),
        material: document.getElementById("print-material").value.trim(),
        colour: document.getElementById("print-colour").value.trim(),
        notes: document.getElementById("print-notes").value.trim()
      };
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setStatusMessage("Enter a quantity of at least one.", "error");
      return;
    }

    const button = requestForm.querySelector('button[type="submit"]');
    const defaultBtnText = button.dataset.defaultLabel || button.textContent;
    button.dataset.defaultLabel = defaultBtnText;
    button.disabled = true;
    button.textContent = "Sending request…";
    setStatusMessage("");

    try {
      let orderId = pendingCreatedOrder?.orderId;
      let cleanId = pendingCreatedOrder?.cleanId;

      if (!orderId) {
        orderId = await generateUniqueOrderId();
        cleanId = orderId.replace("#", "");
        const name = document.getElementById("request-name").value.trim();
        const phone = document.getElementById("request-phone").value.trim();
        const address = isPickup ? pickupAddress : requestAddress.value.trim();
        const now = firebase.firestore.Timestamp.now();
        const order = {
          order_id: orderId,
          email: signedInUser.email,
          name,
          phone,
          address,
          fulfillment_type: fulfillmentType,
          pickup_location: isPickup ? pickupAddress : "",
          order_type: requestType,
          service_request: details,
          items: [{ id: `request-${orderId}`, productName: itemName, quantity, price: 0 }],
          item_total: 0,
          delivery_charge: 0,
          discount: 0,
          total: 0,
          status: "Request Received",
          payment_ref: "Quote pending",
          mop: "quote",
          expected_delivery: "We’ll confirm timing after reviewing your request.",
          timestamp: now,
          approved: false
        };

        await db.collection("orders").doc(orderId).set(order);
        pendingCreatedOrder = { orderId, cleanId };
      }

      if (requestType === "image_to_3d" && stagedReferenceImages.length && typeof uploadFileToImageKit === "function") {
        const uploadedImages = [];
        for (let i = 0; i < stagedReferenceImages.length; i++) {
          const totalCount = stagedReferenceImages.length;
          button.textContent = `Uploading image ${i + 1} of ${totalCount}…`;
          setUploadProgress(true, Math.round((i / totalCount) * 100), `Uploading image ${i + 1} of ${totalCount}…`);

          const uploaded = await uploadFileToImageKit(
            stagedReferenceImages[i],
            `/order-tickets/${cleanId}`,
            orderId,
            pct => {
              const overall = pct == null
                ? Math.round((i / totalCount) * 100)
                : Math.round(((i + pct / 100) / totalCount) * 100);
              setUploadProgress(
                true,
                overall,
                pct == null ? `Uploading image ${i + 1} of ${totalCount}…` : `Uploading image ${i + 1} of ${totalCount} (${pct}%)`
              );
            }
          );

          if (uploaded && uploaded.url) {
            uploadedImages.push({
              url: uploaded.url,
              thumbnailUrl: uploaded.thumbnailUrl || uploaded.url,
              name: uploaded.name || stagedReferenceImages[i].name || `Reference ${i + 1}`,
              fileType: uploaded.fileType || stagedReferenceImages[i].type || "image/*"
            });
          }
        }

        if (uploadedImages.length) {
          const updatedDetails = {
            ...details,
            reference_images: uploadedImages,
            reference_image_url: details.reference_image_url || uploadedImages[0].url
          };
          await db.collection("orders").doc(orderId).update({
            service_request: updatedDetails,
            items: [{ id: `request-${orderId}`, productName: itemName, quantity, price: 0, imageUrl: uploadedImages[0].url }]
          });
        }
        setUploadProgress(false);
      }

      pendingCreatedOrder = null;
      requestMessage.className = "service-request-message is-success";
      requestMessage.innerHTML = `
        <div class="service-success-banner">
          <div>
            <strong>Request submitted! Reference ${orderId}</strong>
            <p>We’ve received your details and will send a quote soon.</p>
          </div>
          <div class="service-success-actions">
            <a class="service-success-link" href="order-details.html?id=${encodeURIComponent(cleanId)}">View Request →</a>
            <button type="button" class="service-reset-btn" id="service-new-request-btn">New Request</button>
          </div>
        </div>`;
      button.textContent = "Request Sent ✓";

      document.getElementById("service-new-request-btn")?.addEventListener("click", () => {
        stagedReferenceImages = [];
        renderReferenceImagePreviews();
        requestForm.reset();
        if (signedInUser) {
          const emailInput = document.getElementById("request-email");
          if (emailInput) emailInput.value = signedInUser.email || "";
        }
        document.querySelectorAll(".service-preset-chip.is-selected").forEach(c => c.classList.remove("is-selected"));
        button.disabled = false;
        button.textContent = defaultBtnText;
        setStatusMessage("");
      });
    } catch (error) {
      console.error("Could not submit service request:", error);
      setUploadProgress(false);
      if (pendingCreatedOrder?.orderId) {
        setStatusMessage(`Request ${pendingCreatedOrder.orderId} was saved, but an image upload failed (${error.message || "network error"}). Click submit again to retry uploading images.`, "error");
        button.textContent = "Retry Image Upload";
      } else {
        setStatusMessage("Could not send the request. Please try again.", "error");
        button.textContent = defaultBtnText;
      }
      button.disabled = false;
    }
  });
}

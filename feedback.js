/* ============================================================
   feedback.js – Order-linked feedback flow for Creative Souls 3D
   ============================================================ */

const $ = id => document.getElementById(id);

// ── DOM refs ──────────────────────────────────────────────────
const loginPrompt     = $("feedback-login-prompt");
const loginBtn        = $("feedback-login-btn");
const mainContent     = $("feedback-main-content");
const orderIdInput    = $("order-id-input");
const lookupBtn       = $("lookup-btn");
const lookupError     = $("lookup-error");
const orderPreview    = $("order-preview");
const previewOrderId  = $("preview-order-id");
const previewMeta     = $("preview-order-meta");
const feedbackForm    = $("feedback-form");
const feedbackSuccess = $("feedback-success");
const feedbackMessage = $("feedback-message");
const submitBtn       = $("feedback-submit-btn");
const ratingHint      = $("rating-hint");

// Auto-fill fields
const fbName  = $("fb-name");
const fbEmail = $("fb-email");
const fbPhone = $("fb-phone");
const fbDate  = $("fb-date");

const params = new URLSearchParams(window.location.search);
const token = params.get("token") || "";

// State
let currentUser  = null;
let currentOrder = null;
let orderDocId   = "";

const ratingLabels = {
  1: "😞 Terrible",
  2: "😕 Poor",
  3: "😐 Average",
  4: "😊 Good",
  5: "🤩 Excellent!"
};

async function getFeedbackOrder(input) {
  const workerUrl = String(window.PRODUCT_MARKETING_WORKER_URL || "").trim().replace(/\/+$/, "");
  if (workerUrl) {
    const headers = { "Content-Type": "application/json" };
    const activeUser = currentUser || (typeof auth !== "undefined" ? auth.currentUser : (typeof firebase !== "undefined" && firebase.auth ? firebase.auth().currentUser : null));
    if (activeUser?.getIdToken) {
      try {
        const idToken = await activeUser.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch { /* proceed with token-based access */ }
    }
    const response = await fetch(`${workerUrl}/feedback/get-order`, {
      method: "POST",
      headers,
      body: JSON.stringify(input)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(payload.error || `Could not look up this order (${response.status}).`);
      err.code = response.status === 403 ? "permission-denied" : (response.status === 404 ? "not-found" : "internal");
      throw err;
    }
    return { data: payload };
  }
  return firebase.app().functions("us-central1").httpsCallable("getFeedbackOrder")(input);
}

// ── Helpers ──────────────────────────────────────────────────

function escapeHTML(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "—";
  if (typeof value.toDate === "function") {
    return value.toDate().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function maskEmail(email = "") {
  const [user, domain] = String(email).split("@");
  if (!domain) return email;
  if (user.length <= 2) return `${user[0]}*@${domain}`;
  return `${user[0]}***${user[user.length - 1]}@${domain}`;
}

function setLookupError(text = "") {
  if (lookupError) lookupError.textContent = text;
}

function showMessage(text, isError = false) {
  if (!feedbackMessage) return;
  feedbackMessage.textContent = text;
  feedbackMessage.style.color = isError ? "var(--danger)" : "var(--accent-emerald-text)";
}

// ── Auth Handling ─────────────────────────────────────────────

loginBtn?.addEventListener("click", async () => {
  try {
    const authInst = (typeof auth !== "undefined" && auth) || (typeof firebase !== "undefined" && firebase.auth ? firebase.auth() : null);
    if (!authInst) throw new Error("Authentication service is not available.");
    const provider = new firebase.auth.GoogleAuthProvider();
    await authInst.signInWithPopup(provider);
  } catch (error) {
    setLookupError(error.message || "Sign-in failed. Please try again.");
  }
});

// Public feedback: no sign-in required
if (loginPrompt) loginPrompt.style.display = "none";
if (mainContent) mainContent.style.display = "block";

const feedbackAuth = (typeof auth !== "undefined" && auth) || (typeof firebase !== "undefined" && firebase.auth && firebase.apps?.length ? firebase.auth() : null);
if (feedbackAuth) {
  feedbackAuth.onAuthStateChanged(user => {
    currentUser = user;
  });
}

// Auto-load order details immediately if ?id= or ?order= is in URL
const initialPrefill = params.get("id") || params.get("order");
if (initialPrefill && orderIdInput) {
  orderIdInput.value = initialPrefill.startsWith("#") ? initialPrefill : `#${initialPrefill}`;
  lookupOrder();
}

// ── Order Lookup ──────────────────────────────────────────────

lookupBtn.addEventListener("click", lookupOrder);
orderIdInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    lookupOrder();
  }
});

async function lookupOrder() {
  const raw = orderIdInput.value.trim();
  if (!raw) {
    setLookupError("Please enter an Order ID.");
    return;
  }

  lookupBtn.disabled = true;
  lookupBtn.textContent = "Looking up…";
  setLookupError("");
  orderPreview.classList.remove("visible");
  feedbackForm.hidden = true;
  feedbackSuccess.classList.remove("visible");
  currentOrder = null;
  orderDocId = "";

  try {
    const response = await getFeedbackOrder({ orderId: raw, token });
    const { order, feedbackSubmitted, feedback } = response.data;
    if (feedbackSubmitted) throw new Error(`Feedback has already been submitted${feedback?.reference_id ? ` (reference ${feedback.reference_id})` : ""}. Thank you!`);
    currentOrder = order;
    orderDocId = order.id || raw;
    fillForm(order, raw);

  } catch (error) {
    console.error("Feedback order lookup failed:", error);
    setLookupError(error.message || "Could not look up the order. Please try again.");
  } finally {
    lookupBtn.disabled = false;
    lookupBtn.textContent = "Look up Order";
  }
}

function fillForm(data, fallbackId) {
  const displayId = data.order_id || fallbackId;
  const items = Array.isArray(data.items) ? data.items : [];
  const placedOn = formatDate(data.timestamp);
  const total = data.total != null ? formatPrice(data.total) : "—";

  previewOrderId.textContent = `Order ${displayId}`;
  previewMeta.textContent = `${items.length} item${items.length !== 1 ? "s" : ""} · ${total} · Placed ${placedOn}`;

  fbName.value  = data.name  || currentUser?.displayName || "";
  fbEmail.value = data.email || currentUser?.email        || "";
  fbPhone.value = data.phone || "";
  fbDate.value  = placedOn;

  orderPreview.classList.add("visible");
  feedbackForm.hidden = false;
  feedbackForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ── Star rating hint ──────────────────────────────────────────

document.querySelectorAll('.star-rating input[type="radio"]').forEach(radio => {
  radio.addEventListener("change", () => {
    ratingHint.textContent = ratingLabels[radio.value] || "";
  });
});

[["damage-reported", "damage-details-wrap"], ["quality-reported", "quality-details-wrap"], ["delivery-delayed", "delay-details-wrap"]].forEach(([toggleId, panelId]) => {
  const toggle = $(toggleId), panel = $(panelId);
  toggle.addEventListener("change", () => { panel.hidden = !toggle.checked; });
});
$("fb-review").addEventListener("input", event => { $("review-count").textContent = `${event.target.value.length.toLocaleString()} / 2,000`; });

// ── Form Submission ───────────────────────────────────────────

feedbackForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentOrder || !orderDocId) return;

  const ratingInput = feedbackForm.querySelector('input[name="rating"]:checked');
  if (!ratingInput) {
    showMessage("Please select a star rating.", true);
    return;
  }

  const rating = Number(ratingInput.value);
  const reviewText = $("fb-review").value.trim();
  if (reviewText.length < 8) {
    showMessage("Please write a short review (at least 8 characters).", true);
    return;
  }

  const categories = [...feedbackForm.querySelectorAll('input[name="category"]:checked')]
    .map(cb => cb.value);
  const additionalRatings = Object.fromEntries([...feedbackForm.querySelectorAll("[data-rating-key]")].map(input => [input.dataset.ratingKey, Number(input.value)]));
  if (Object.values(additionalRatings).some(value => !Number.isInteger(value) || value < 1 || value > 5)) return showMessage("Please complete each product and service rating.", true);
  const nps = feedbackForm.querySelector('input[name="recommendation_nps"]:checked');
  if (!nps) return showMessage("Please choose how likely you are to recommend us.", true);

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting…";
  showMessage("");

  try {
    const feedback = {
      ...additionalRatings,
      overall_satisfaction: rating,
      rating: rating,
      recommendation_nps: Number(nps.value),
      comments: reviewText,
      review: reviewText,
      categories,
      product_liked: categories.join(", "),
      damage_reported: Boolean($("damage-reported")?.checked),
      damage_details: String($("damage-details")?.value || "").trim(),
      poor_quality_reported: Boolean($("quality-reported")?.checked),
      quality_details: String($("quality-details")?.value || "").trim(),
      delivery_delayed: Boolean($("delivery-delayed")?.checked),
      delay_details: String($("delay-details")?.value || "").trim(),
      attachments: []
    };
    const workerUrl = String(window.PRODUCT_MARKETING_WORKER_URL || "").trim().replace(/\/+$/, "");
    let referenceId = "";
    if (workerUrl) {
      const response = await fetch(`${workerUrl}/feedback/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: currentOrder.order_id || orderDocId,
          orderDocId,
          name: String(fbName?.value || "").trim(),
          email: String(fbEmail?.value || "").trim(),
          feedback
        })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err = new Error(payload.error || `Could not submit feedback (HTTP ${response.status}).`);
        err.code = response.status === 409 ? "already-exists" : "internal";
        throw err;
      }
      referenceId = payload.referenceId;
    } else {
      const result = await firebase.app().functions("us-central1").httpsCallable("submitOrderFeedback")({
        orderDocId,
        token,
        feedback
      });
      referenceId = result.data.referenceId;
    }

    feedbackForm.hidden = true;
    orderPreview.classList.remove("visible");

    const p = feedbackSuccess.querySelector("p");
    if (p) p.textContent = `We really appreciate you taking the time to share your experience. Your reference is ${referenceId}.`;

    feedbackSuccess.classList.add("visible");
    feedbackSuccess.scrollIntoView({ behavior: "smooth", block: "nearest" });

  } catch (error) {
    console.error("Feedback submission error:", error);
    showMessage((error.code || "").includes("already-exists") ? "Feedback has already been submitted for this order. Thank you!" : error.message || "Could not submit feedback. Please try again.", true);
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Feedback";
  }
});

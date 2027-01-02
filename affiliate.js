(function () {
  const AFFILIATE_COLLECTION = "affiliate_applications";
  const el = id => document.getElementById(id);

  let currentUser = null;
  let existingDocId = "";
  let existingData = null;

  function esc(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatINR(amount) {
    return `₹${Math.round(Number(amount || 0)).toLocaleString("en-IN")}`;
  }

  function cleanCode(value) {
    return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  }

  function calcOrderCommission(order, affiliate) {
    const type = String(affiliate?.commissionType || "fixed").toLowerCase();
    const rate = Math.max(0, Number(affiliate?.commissionValue || 0));
    if (!rate) return 0;
    if (type === "percent") {
      const base = Math.max(0, Number(order?.item_total ?? order?.total ?? 0) - Number(order?.discount || 0));
      return Math.round((base * Math.min(100, rate)) / 100);
    }
    return Math.round(rate);
  }

  function isCancelledOrder(order) {
    const status = String(order?.status || "").toLowerCase();
    return status.includes("cancel") || status.includes("refund") || status.includes("reject");
  }

  function isDeliveredOrder(order) {
    const status = String(order?.status || "").toLowerCase();
    return status.includes("deliver") || status.includes("picked") || status.includes("collected");
  }

  function buildShareLink(code) {
    return `https://creativesouls3d.github.io/?ref=${encodeURIComponent(code)}`;
  }

  function copyText(text, btn, defaultLabel) {
    if (!text) return;
    const markCopied = () => {
      if (btn) {
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = defaultLabel; }, 1600);
      }
      window.showToast?.("Copied to clipboard.", "success");
    };
    const fallbackCopy = () => {
      try {
        const temp = document.createElement("textarea");
        temp.value = text;
        temp.setAttribute("readonly", "");
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        const ok = document.execCommand("copy");
        temp.remove();
        if (ok) {
          markCopied();
          return;
        }
      } catch {}
      window.prompt("Copy this:", text);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  // Earnings estimator slider
  const calcSlider = el("aff-calc-slider");
  const calcOrders = el("aff-calc-orders");
  const calcEarn = el("aff-calc-earn");
  if (calcSlider && calcOrders && calcEarn) {
    const syncCalc = () => {
      const orders = Number(calcSlider.value || 20);
      calcOrders.textContent = String(orders);
      calcEarn.textContent = formatINR(orders * 40);
    };
    calcSlider.addEventListener("input", syncCalc);
    syncCalc();
  }

  function prefillForm(data) {
    if (el("aff-name")) el("aff-name").value = data?.name || currentUser?.displayName || "";
    if (el("aff-email")) el("aff-email").value = currentUser?.email || data?.email || "";
    if (el("aff-phone")) el("aff-phone").value = data?.phone || "";
    if (el("aff-platform")) el("aff-platform").value = data?.platform || "Instagram";
    if (el("aff-handle")) el("aff-handle").value = data?.handle || "";
    if (el("aff-profile-url")) el("aff-profile-url").value = data?.profileUrl || "";
    if (el("aff-followers")) el("aff-followers").value = data?.followers || "1K – 5K";
    if (el("aff-requested-code")) el("aff-requested-code").value = data?.requestedCode || "";
    if (el("aff-upi")) el("aff-upi").value = data?.upiId || "";
    if (el("aff-pitch")) el("aff-pitch").value = data?.pitch || "";
    if (el("aff-terms")) el("aff-terms").checked = Boolean(data);
    if (el("aff-form-status")) el("aff-form-status").textContent = "";
  }

  async function loadAffiliateStats(affiliate) {
    const code = cleanCode(affiliate?.couponCode);
    const statsNote = el("aff-stats-note");
    if (!code) return;
    if (statsNote) {
      statsNote.hidden = true;
      statsNote.classList.remove("is-error");
      statsNote.textContent = "";
    }
    try {
      const snap = await db.collection("orders").where("coupon_code", "==", code).get();
      let totalOrders = 0;
      let earned = 0;
      let pending = 0;
      const affiliateEmail = String(affiliate?.email || "").trim().toLowerCase();

      snap.forEach(doc => {
        const order = doc.data() || {};
        if (isCancelledOrder(order)) return;
        const orderEmail = String(order.email || "").trim().toLowerCase();
        if (affiliateEmail && orderEmail && orderEmail === affiliateEmail) return; // exclude self-orders
        totalOrders++;
        const commission = calcOrderCommission(order, affiliate);
        if (isDeliveredOrder(order)) earned += commission;
        else pending += commission;
      });

      const paid = Math.max(0, Number(affiliate?.paidCommission || 0));
      const balance = Math.max(0, earned - paid);
      if (el("aff-stat-orders")) el("aff-stat-orders").textContent = String(totalOrders);
      if (el("aff-stat-earned")) el("aff-stat-earned").textContent = formatINR(earned);
      if (el("aff-stat-pending")) el("aff-stat-pending").textContent = formatINR(pending);
      if (el("aff-stat-paid")) el("aff-stat-paid").textContent = formatINR(paid);
      if (el("aff-stat-balance")) el("aff-stat-balance").textContent = `Balance due: ${formatINR(balance)}`;
    } catch (err) {
      console.warn("Could not load affiliate order stats:", err?.message || err);
      const paid = Math.max(0, Number(affiliate?.paidCommission || 0));
      if (el("aff-stat-orders")) el("aff-stat-orders").textContent = "—";
      if (el("aff-stat-earned")) el("aff-stat-earned").textContent = "—";
      if (el("aff-stat-pending")) el("aff-stat-pending").textContent = "—";
      if (el("aff-stat-paid")) el("aff-stat-paid").textContent = formatINR(paid);
      if (el("aff-stat-balance")) el("aff-stat-balance").textContent = "Balance syncs with admin";
      if (statsNote) {
        statsNote.textContent = "Live order stats could not be loaded right now. Please tap Refresh later or contact us for your latest payout summary.";
        statsNote.classList.add("is-error");
        statsNote.hidden = false;
      }
    }
  }

  function renderDashboard(data) {
    const dash = el("affiliate-dashboard");
    const formSec = el("affiliate-form-section");
    const approvedPanel = el("aff-approved-panel");
    const editBtn = el("aff-edit-app-btn");
    if (!dash || !formSec) return;

    dash.hidden = false;
    formSec.hidden = true;

    const status = String(data?.status || "pending").toLowerCase();
    const badge = el("aff-dash-status-badge");
    const heading = el("aff-dash-heading");
    const subtitle = el("aff-dash-subtitle");

    if (badge) {
      badge.className = `aff-status-badge ${status}`;
      badge.textContent = status === "approved" ? "Active Partner" : status === "paused" ? "Paused" : status === "rejected" ? "Not Approved" : "Pending Review";
    }

    if (status === "approved" && data?.couponCode) {
      heading.textContent = `Welcome, ${data.name || "Creator"}!`;
      subtitle.textContent = "Share your code or auto-apply link with your audience to start earning.";
      approvedPanel.hidden = false;
      if (editBtn) editBtn.hidden = false;

      const code = cleanCode(data.couponCode);
      const link = buildShareLink(code);
      if (el("aff-dash-code")) el("aff-dash-code").textContent = code;
      if (el("aff-dash-link")) el("aff-dash-link").value = link;

      const dType = data.discountType === "percent" ? "%" : "₹";
      const dVal = Number(data.discountValue || 0);
      const dText = dType === "%" ? `${dVal}% off` : `₹${dVal} off`;
      const minText = data.minOrder ? ` on orders ₹${Number(data.minOrder).toLocaleString("en-IN")}+` : "";
      const maxText = data.discountMax ? ` (max ₹${Number(data.discountMax).toLocaleString("en-IN")})` : "";
      if (el("aff-dash-discount-info")) el("aff-dash-discount-info").textContent = `Customers get ${dText}${minText}${maxText}`;

      const cType = data.commissionType === "percent" ? "percent" : "fixed";
      const cVal = Number(data.commissionValue || 0);
      if (el("aff-dash-commission-info")) {
        el("aff-dash-commission-info").textContent = cType === "percent"
          ? `You earn ${cVal}% per delivered order`
          : `You earn ₹${cVal} per delivered order`;
      }

      const history = Array.isArray(data.payoutHistory) ? data.payoutHistory : [];
      const historyCard = el("aff-payout-history-card");
      const historyList = el("aff-payout-history-list");
      if (historyCard && historyList && history.length) {
        historyCard.hidden = false;
        historyList.innerHTML = history.slice().reverse().map(entry => `
          <div class="aff-payout-row">
            <div><strong>${formatINR(entry.amount)}</strong><span>${esc(entry.note || "UPI Payout")}</span></div>
            <div class="aff-payout-meta"><span>${esc(entry.reference || "")}</span><small>${entry.paidAt ? new Date(entry.paidAt).toLocaleDateString("en-IN") : ""}</small></div>
          </div>
        `).join("");
      } else if (historyCard) {
        historyCard.hidden = true;
      }

      loadAffiliateStats(data);
    } else if (status === "paused") {
      heading.textContent = "Your affiliate code is currently paused";
      subtitle.textContent = "Reach out to hello.creative.souls3d@gmail.com or DM us on Instagram if you have questions.";
      approvedPanel.hidden = true;
      if (editBtn) editBtn.hidden = false;
    } else if (status === "rejected") {
      heading.textContent = "Application not approved right now";
      subtitle.textContent = data?.adminNote || "Feel free to update your details and re-apply as your audience grows.";
      approvedPanel.hidden = true;
      if (editBtn) editBtn.hidden = false;
    } else {
      heading.textContent = "Your application is under review";
      subtitle.textContent = "We typically review creator applications within 24–48 hours and will activate your code right here.";
      approvedPanel.hidden = true;
      if (editBtn) editBtn.hidden = false;
    }

    const summary = el("aff-app-details-summary");
    if (summary) {
      summary.innerHTML = `
        <h3>Your Submitted Details</h3>
        <div class="aff-summary-grid">
          <div><span>Platform</span><strong>${esc(data.platform || "—")}</strong></div>
          <div><span>Handle</span><strong>${esc(data.handle || "—")}</strong></div>
          <div><span>Audience</span><strong>${esc(data.followers || "—")}</strong></div>
          <div><span>Preferred Code</span><strong>${esc(data.requestedCode || "Auto-assigned")}</strong></div>
          <div><span>UPI ID</span><strong>${esc(data.upiId || "—")}</strong></div>
          <div><span>WhatsApp</span><strong>${esc(data.phone || "—")}</strong></div>
        </div>
      `;
    }
  }

  async function loadUserApplication(user) {
    const loginCard = el("affiliate-login-card");
    const errorCard = el("affiliate-error-card");
    const errorMsg = el("affiliate-error-message");
    const dash = el("affiliate-dashboard");
    const formSec = el("affiliate-form-section");

    if (errorCard) errorCard.hidden = true;

    if (!user) {
      existingData = null;
      existingDocId = "";
      if (loginCard) loginCard.hidden = false;
      if (dash) dash.hidden = true;
      if (formSec) formSec.hidden = true;
      return;
    }

    if (loginCard) loginCard.hidden = true;
    const docId = String(user.email || user.uid).trim().toLowerCase();
    existingDocId = docId;

    try {
      const snap = await db.collection(AFFILIATE_COLLECTION).doc(docId).get();
      if (snap.exists) {
        existingData = snap.data();
        renderDashboard(existingData);
      } else {
        existingData = null;
        prefillForm(null);
        if (el("aff-form-title")) el("aff-form-title").textContent = "Apply to Join";
        if (el("aff-submit-btn")) el("aff-submit-btn").textContent = "Submit Application";
        if (dash) dash.hidden = true;
        if (formSec) formSec.hidden = false;
        if (el("aff-cancel-edit-btn")) el("aff-cancel-edit-btn").hidden = true;
      }
    } catch (err) {
      console.error("Affiliate load error:", err);
      if (dash) dash.hidden = true;
      if (formSec) formSec.hidden = true;
      if (errorMsg) errorMsg.textContent = err?.message || "Please check your connection and try again.";
      if (errorCard) errorCard.hidden = false;
    }
  }

  el("affiliate-login-btn")?.addEventListener("click", () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider).catch(err => {
      alert("Sign-in failed: " + err.message);
    });
  });

  el("affiliate-retry-btn")?.addEventListener("click", () => {
    if (currentUser) loadUserApplication(currentUser);
  });

  el("aff-refresh-btn")?.addEventListener("click", () => {
    if (currentUser) loadUserApplication(currentUser);
  });

  el("aff-copy-code-btn")?.addEventListener("click", function () {
    copyText(el("aff-dash-code")?.textContent?.trim(), this, "Copy Code");
  });

  el("aff-copy-link-btn")?.addEventListener("click", function () {
    copyText(el("aff-dash-link")?.value?.trim(), this, "Copy Link");
  });

  el("aff-edit-app-btn")?.addEventListener("click", () => {
    prefillForm(existingData);
    if (el("aff-form-title")) el("aff-form-title").textContent = "Update Affiliate Details";
    if (el("aff-submit-btn")) el("aff-submit-btn").textContent = "Save Changes";
    if (el("aff-cancel-edit-btn")) el("aff-cancel-edit-btn").hidden = false;
    el("affiliate-dashboard").hidden = true;
    el("affiliate-form-section").hidden = false;
  });

  el("aff-cancel-edit-btn")?.addEventListener("click", () => {
    if (existingData) renderDashboard(existingData);
  });

  el("aff-requested-code")?.addEventListener("input", function () {
    this.value = cleanCode(this.value);
  });

  el("affiliate-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return;
    const statusEl = el("aff-form-status");
    const submitBtn = el("aff-submit-btn");

    const name = el("aff-name").value.trim();
    const email = String(currentUser.email || "").trim().toLowerCase();
    const phone = el("aff-phone").value.trim();
    const platform = el("aff-platform").value;
    const handle = el("aff-handle").value.trim();
    const profileUrl = el("aff-profile-url").value.trim();
    const followers = el("aff-followers").value;
    const requestedCode = cleanCode(el("aff-requested-code").value);
    const upiId = el("aff-upi").value.trim();
    const pitch = el("aff-pitch").value.trim();

    if (!name || !phone || !handle || !profileUrl || !upiId || !pitch) {
      statusEl.textContent = "Please fill in all required fields.";
      statusEl.style.color = "var(--danger)";
      return;
    }

    submitBtn.disabled = true;
    statusEl.textContent = "Submitting your application…";
    statusEl.style.color = "var(--text-secondary)";

    try {
      const now = new Date().toISOString();
      const baseUpdate = {
        name,
        email,
        phone,
        platform,
        handle,
        profileUrl,
        followers,
        requestedCode,
        upiId,
        pitch,
        userUid: currentUser.uid,
        updatedAt: now,
      };
      if (!existingData) {
        Object.assign(baseUpdate, {
          status: "pending",
          couponCode: "",
          discountType: "percent",
          discountValue: 10,
          discountMax: null,
          minOrder: null,
          expiryDate: "",
          commissionType: "fixed",
          commissionValue: 0,
          paidCommission: 0,
          payoutHistory: [],
          createdAt: now,
        });
      }

      await db.collection(AFFILIATE_COLLECTION).doc(existingDocId).set(baseUpdate, { merge: true });
      existingData = { ...(existingData || {}), ...baseUpdate };
      statusEl.textContent = "✓ Saved!";
      statusEl.style.color = "var(--accent-emerald)";
      renderDashboard(existingData);
    } catch (err) {
      console.error("Error submitting affiliate application:", err);
      statusEl.textContent = err?.message || "Could not submit application. Please try again.";
      statusEl.style.color = "var(--danger)";
    } finally {
      submitBtn.disabled = false;
    }
  });

  if (typeof firebase !== "undefined" && firebase.auth) {
    firebase.auth().onAuthStateChanged(user => {
      currentUser = user;
      loadUserApplication(user);
    });
  }
})();

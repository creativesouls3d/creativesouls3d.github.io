(function () {
  const COLLECTION = "affiliate_applications";
  const byId = id => document.getElementById(id);

  let initialized = false;
  let affiliates = [];
  let ordersCache = [];
  let activeEditId = "";
  let activePayoutId = "";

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
    return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
  }

  function buildShareLink(code) {
    return `https://creativesouls3d.github.io/?ref=${encodeURIComponent(cleanCode(code))}`;
  }

  function copyText(text, btn, defaultLabel) {
    if (!text) return;
    const markCopied = () => {
      if (btn) {
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = defaultLabel; }, 1600);
      }
      window.showAdminToast?.("Referral link copied.", "success");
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
      window.prompt("Copy this link:", text);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  function toInputDate(ddmmyyyy) {
    const match = String(ddmmyyyy || "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : "";
  }

  function toStorageDate(yyyymmdd) {
    const match = String(yyyymmdd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : "";
  }

  function defaultExpiryInput() {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    return d.toISOString().slice(0, 10);
  }

  function isCancelledOrder(order) {
    const s = String(order?.status || "").toLowerCase();
    return s.includes("cancel") || s.includes("refund") || s.includes("reject");
  }

  function isDeliveredOrder(order) {
    const s = String(order?.status || "").toLowerCase();
    return s.includes("deliver") || s.includes("picked") || s.includes("collected");
  }

  function calcCommission(order, affiliate) {
    const type = String(affiliate?.commissionType || "fixed").toLowerCase();
    const rate = Math.max(0, Number(affiliate?.commissionValue || 0));
    if (!rate) return 0;
    if (type === "percent") {
      const base = Math.max(0, Number(order?.item_total ?? order?.total ?? 0) - Number(order?.discount || 0));
      return Math.round((base * Math.min(100, rate)) / 100);
    }
    return Math.round(rate);
  }

  function computeStatsForAffiliate(affiliate) {
    const code = cleanCode(affiliate?.couponCode);
    if (!code) return { orders: 0, deliveredOrders: 0, revenue: 0, earned: 0, pending: 0, paid: 0, balance: 0 };
    const affEmail = String(affiliate?.email || "").trim().toLowerCase();
    let orders = 0;
    let deliveredOrders = 0;
    let revenue = 0;
    let earned = 0;
    let pending = 0;

    for (const order of ordersCache) {
      if (cleanCode(order?.coupon_code) !== code) continue;
      if (isCancelledOrder(order)) continue;
      const orderEmail = String(order?.email || "").trim().toLowerCase();
      if (affEmail && orderEmail && orderEmail === affEmail) continue; // exclude self-orders
      orders++;
      revenue += Math.max(0, Number(order?.total || 0));
      const comm = calcCommission(order, affiliate);
      if (isDeliveredOrder(order)) {
        deliveredOrders++;
        earned += comm;
      } else {
        pending += comm;
      }
    }

    const paid = Math.max(0, Number(affiliate?.paidCommission || 0));
    return {
      orders,
      deliveredOrders,
      revenue,
      earned,
      pending,
      paid,
      balance: Math.max(0, earned - paid),
    };
  }

  function syncCouponDoc(code, affiliate) {
    const couponRef = db.collection("shopping app").doc("coupon_code");
    const status = String(affiliate?.status || "pending").toLowerCase();
    if (status === "approved" && code) {
      const dType = affiliate.discountType === "percent" ? "%" : "rs";
      const dVal = Number(affiliate.discountValue || 0);
      const expiry = affiliate.expiryDate || toStorageDate(defaultExpiryInput());
      const min = affiliate.minOrder ? String(affiliate.minOrder) : "";
      const max = affiliate.discountMax ? String(affiliate.discountMax) : "";
      const raw = `${dVal}${dType} off, ${expiry}, ${min}, ${max}, `;
      return couponRef.set({ [code]: raw }, { merge: true });
    }
    if (code) {
      return couponRef.set({ [code]: firebase.firestore.FieldValue.delete() }, { merge: true });
    }
    return Promise.resolve();
  }

  function updateSummaryKpis() {
    let pendingApps = 0;
    let activeCount = 0;
    let totalRevenue = 0;
    let totalBalanceDue = 0;

    for (const aff of affiliates) {
      if (aff.status === "pending") pendingApps++;
      if (aff.status === "approved") activeCount++;
      const stats = computeStatsForAffiliate(aff);
      totalRevenue += stats.revenue;
      totalBalanceDue += stats.balance;
    }

    if (byId("aff-kpi-total")) byId("aff-kpi-total").textContent = String(affiliates.length);
    if (byId("aff-kpi-pending")) byId("aff-kpi-pending").textContent = String(pendingApps);
    if (byId("aff-kpi-active")) byId("aff-kpi-active").textContent = String(activeCount);
    if (byId("aff-kpi-revenue")) byId("aff-kpi-revenue").textContent = formatINR(totalRevenue);
    if (byId("aff-kpi-due")) byId("aff-kpi-due").textContent = formatINR(totalBalanceDue);

    const badge = byId("nav-affiliates-badge");
    if (badge) {
      badge.textContent = String(pendingApps);
      badge.hidden = pendingApps <= 0;
    }
  }

  function renderList() {
    const listEl = byId("affiliates-admin-list");
    if (!listEl) return;
    const query = String(byId("affiliates-search")?.value || "").trim().toLowerCase();
    const filterStatus = String(byId("affiliates-status-filter")?.value || "all");

    const rows = affiliates.filter(aff => {
      if (filterStatus !== "all" && String(aff.status || "pending") !== filterStatus) return false;
      if (!query) return true;
      return `${aff.name || ""} ${aff.email || ""} ${aff.handle || ""} ${aff.platform || ""} ${aff.couponCode || ""} ${aff.requestedCode || ""}`
        .toLowerCase()
        .includes(query);
    });

    if (!rows.length) {
      listEl.innerHTML = `<p class="admin-helper">${affiliates.length ? "No affiliates match your filters." : "No affiliate applications yet. Share affiliate.html with creators to get started!"}</p>`;
      return;
    }

    listEl.innerHTML = rows.map(aff => {
      const stats = computeStatsForAffiliate(aff);
      const status = String(aff.status || "pending").toLowerCase();
      const discountLabel = aff.couponCode
        ? `${aff.discountValue || 0}${aff.discountType === "percent" ? "%" : "₹"} off`
        : "Not set";
      const commLabel = aff.commissionValue
        ? (aff.commissionType === "percent" ? `${aff.commissionValue}% / order` : `₹${aff.commissionValue} / order`)
        : "Not set";
      const profileHref = /^https?:\/\//i.test(String(aff.profileUrl || "")) ? aff.profileUrl : "";

      return `
        <article class="coupon-admin-row aff-admin-row">
          <div class="coupon-admin-code">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong>${esc(aff.name || aff.email || "Creator")}</strong>
              <span class="aff-status-badge ${esc(status)}">${esc(status)}</span>
            </div>
            <span>${esc(aff.platform || "Social")} · ${esc(aff.handle || "—")} · ${esc(aff.followers || "—")}</span>
            ${profileHref ? `<a href="${esc(profileHref)}" target="_blank" rel="noopener noreferrer" style="font-size:0.78rem;color:#2563eb;text-decoration:underline;">Open profile ↗</a>` : ""}
          </div>
          <div class="coupon-admin-meta">
            <span><strong>Code:</strong> ${esc(aff.couponCode || aff.requestedCode || "Pending")}${aff.couponCode ? ` (${esc(discountLabel)})` : ""}</span>
            <span><strong>Commission:</strong> ${esc(commLabel)}</span>
            <span><strong>Orders:</strong> ${stats.orders} (${stats.deliveredOrders} delivered) · Rev ${formatINR(stats.revenue)}</span>
            <span><strong>Earned:</strong> ${formatINR(stats.earned)} · <strong>Paid:</strong> ${formatINR(stats.paid)} · <strong>Due:</strong> ${formatINR(stats.balance)}</span>
            <span style="color:var(--text-muted);font-size:0.78rem;">UPI: ${esc(aff.upiId || "—")} · ${esc(aff.email || "")}</span>
          </div>
          <div class="coupon-row-actions">
            <button type="button" class="btn-primary" data-aff-edit="${esc(aff.id)}">${status === "pending" ? "Review &amp; Approve" : "Manage"}</button>
            ${aff.couponCode && status === "approved" ? `<button type="button" class="btn-secondary" data-aff-copy="${esc(aff.couponCode)}">Copy Link</button>` : ""}
            ${aff.couponCode ? `<button type="button" class="btn-secondary" data-aff-payout="${esc(aff.id)}">Record Payout</button>` : ""}
          </div>
        </article>
      `;
    }).join("");
  }

  function openEditModal(id = "") {
    activeEditId = id;
    const aff = id ? affiliates.find(a => a.id === id) : null;
    const dlg = byId("affiliate-edit-dialog");
    if (!dlg) return;

    byId("aff-edit-title").textContent = aff ? `Manage Affiliate — ${aff.name || aff.email}` : "Add Affiliate Manually";
    byId("aff-edit-name").value = aff?.name || "";
    byId("aff-edit-email").value = aff?.email || "";
    byId("aff-edit-email").readOnly = Boolean(aff);
    byId("aff-edit-platform").value = aff?.platform || "Instagram";
    byId("aff-edit-handle").value = aff?.handle || "";
    byId("aff-edit-upi").value = aff?.upiId || "";
    byId("aff-edit-status").value = aff?.status === "pending" ? "approved" : (aff?.status || "approved");
    byId("aff-edit-code").value = cleanCode(aff?.couponCode || aff?.requestedCode || "");
    byId("aff-edit-discount-type").value = aff?.discountType || "percent";
    byId("aff-edit-discount-value").value = String(aff?.discountValue ?? 10);
    byId("aff-edit-min-order").value = aff?.minOrder ? String(aff.minOrder) : "";
    byId("aff-edit-max-discount").value = aff?.discountMax ? String(aff.discountMax) : "";
    byId("aff-edit-expiry").value = toInputDate(aff?.expiryDate) || defaultExpiryInput();
    byId("aff-edit-comm-type").value = aff?.commissionType || "fixed";
    byId("aff-edit-comm-value").value = String(aff?.commissionValue ?? 30);
    byId("aff-edit-note").value = aff?.adminNote || "";
    byId("aff-edit-pitch-view").textContent = aff?.pitch ? `Pitch: "${aff.pitch}"` : "";
    byId("aff-edit-status-msg").textContent = "";
    const deleteBtn = byId("aff-edit-delete-btn");
    if (deleteBtn) deleteBtn.hidden = !aff;

    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  }

  function openPayoutModal(id) {
    const aff = affiliates.find(a => a.id === id);
    const dlg = byId("affiliate-payout-dialog");
    if (!aff || !dlg) return;
    activePayoutId = id;
    const stats = computeStatsForAffiliate(aff);
    byId("aff-payout-info").textContent = `${aff.name || aff.email} • UPI: ${aff.upiId || "Not set"} • Balance due: ${formatINR(stats.balance)} (Earned ${formatINR(stats.earned)} − Paid ${formatINR(stats.paid)})`;
    byId("aff-payout-amount").value = stats.balance > 0 ? String(stats.balance) : "";
    byId("aff-payout-ref").value = "";
    byId("aff-payout-note").value = "";
    byId("aff-payout-status-msg").textContent = "";

    const history = Array.isArray(aff.payoutHistory) ? aff.payoutHistory : [];
    const historyWrap = byId("aff-payout-history-wrap");
    const historyEl = byId("aff-payout-history-admin");
    if (historyWrap && historyEl) {
      if (history.length) {
        historyWrap.hidden = false;
        historyEl.innerHTML = history.slice().reverse().map(entry => `
          <div class="aff-payout-history-item">
            <div><strong>${formatINR(entry.amount)}</strong><span>${esc(entry.note || "UPI Payout")}</span></div>
            <div style="text-align:right;"><span>${esc(entry.reference || "—")}</span><span>${entry.paidAt ? new Date(entry.paidAt).toLocaleDateString("en-IN") : ""}</span></div>
          </div>
        `).join("");
      } else {
        historyWrap.hidden = true;
        historyEl.innerHTML = "";
      }
    }

    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  }

  async function loadAffiliates() {
    const listEl = byId("affiliates-admin-list");
    if (listEl) listEl.textContent = "Loading affiliates…";
    try {
      const [affSnap, ordersSnap] = await Promise.all([
        db.collection(COLLECTION).get(),
        db.collection("orders").get(),
      ]);
      const items = [];
      affSnap.forEach(doc => items.push({ ...doc.data(), id: doc.id }));
      items.sort((a, b) => {
        const rank = s => (s === "pending" ? 0 : s === "approved" ? 1 : 2);
        const r = rank(a.status) - rank(b.status);
        if (r !== 0) return r;
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      });
      affiliates = items;

      const orders = [];
      ordersSnap.forEach(doc => orders.push({ ...doc.data(), id: doc.id }));
      ordersCache = orders;

      updateSummaryKpis();
      renderList();
    } catch (err) {
      if (listEl) listEl.textContent = "Could not load affiliates. Check permissions and try again.";
      console.error("loadAffiliates error:", err);
    }
  }

  function bindEvents() {
    byId("affiliates-refresh-btn")?.addEventListener("click", loadAffiliates);
    byId("affiliates-search")?.addEventListener("input", renderList);
    byId("affiliates-status-filter")?.addEventListener("change", renderList);
    byId("affiliates-create-btn")?.addEventListener("click", () => openEditModal(""));

    byId("affiliates-admin-list")?.addEventListener("click", event => {
      const editBtn = event.target.closest("[data-aff-edit]");
      if (editBtn) { openEditModal(editBtn.dataset.affEdit); return; }
      const copyBtn = event.target.closest("[data-aff-copy]");
      if (copyBtn) { copyText(buildShareLink(copyBtn.dataset.affCopy), copyBtn, "Copy Link"); return; }
      const payBtn = event.target.closest("[data-aff-payout]");
      if (payBtn) { openPayoutModal(payBtn.dataset.affPayout); return; }
    });

    byId("aff-edit-code")?.addEventListener("input", function () {
      this.value = cleanCode(this.value);
    });

    byId("aff-edit-delete-btn")?.addEventListener("click", async () => {
      if (!activeEditId) return;
      const aff = affiliates.find(a => a.id === activeEditId);
      const label = aff?.name || aff?.email || activeEditId;
      if (!window.confirm(`Delete affiliate "${label}"? This will also deactivate their synced coupon code.`)) return;
      const msg = byId("aff-edit-status-msg");
      const deleteBtn = byId("aff-edit-delete-btn");
      if (deleteBtn) deleteBtn.disabled = true;
      if (msg) msg.textContent = "Deleting affiliate…";
      try {
        const oldCode = cleanCode(aff?.couponCode);
        await db.collection(COLLECTION).doc(activeEditId).delete();
        if (oldCode) {
          await db.collection("shopping app").doc("coupon_code").set({ [oldCode]: firebase.firestore.FieldValue.delete() }, { merge: true });
        }
        byId("affiliate-edit-dialog")?.close();
        window.showAdminToast?.("Affiliate deleted.", "success");
        await loadAffiliates();
      } catch (err) {
        if (msg) msg.textContent = err?.message || "Could not delete affiliate.";
        console.error(err);
      } finally {
        if (deleteBtn) deleteBtn.disabled = false;
      }
    });

    byId("aff-edit-close")?.addEventListener("click", () => byId("affiliate-edit-dialog")?.close());
    byId("aff-payout-close")?.addEventListener("click", () => byId("affiliate-payout-dialog")?.close());

    byId("affiliate-edit-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      const msg = byId("aff-edit-status-msg");
      const saveBtn = byId("aff-edit-save-btn");
      const email = String(byId("aff-edit-email").value || "").trim().toLowerCase();
      const docId = activeEditId || email;
      if (!docId) { msg.textContent = "A valid email is required."; return; }

      const status = byId("aff-edit-status").value;
      const code = cleanCode(byId("aff-edit-code").value);
      const discountType = byId("aff-edit-discount-type").value;
      const discountValue = Number(byId("aff-edit-discount-value").value);
      const minOrder = byId("aff-edit-min-order").value.trim() ? Number(byId("aff-edit-min-order").value) : null;
      const discountMax = byId("aff-edit-max-discount").value.trim() ? Number(byId("aff-edit-max-discount").value) : null;
      const expiryDate = toStorageDate(byId("aff-edit-expiry").value);
      const commissionType = byId("aff-edit-comm-type").value;
      const commissionValue = Math.max(0, Number(byId("aff-edit-comm-value").value || 0));

      if (commissionType === "percent" && commissionValue > 100) {
        msg.textContent = "Commission percentage cannot exceed 100%.";
        return;
      }

      if (status === "approved") {
        if (!/^[A-Z0-9-]{3,24}$/.test(code)) { msg.textContent = "Enter a valid coupon code (3–24 letters, numbers, or hyphens)."; return; }
        if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === "percent" && discountValue > 100)) {
          msg.textContent = "Enter a valid customer discount.";
          return;
        }
        if (!expiryDate) { msg.textContent = "Choose a valid coupon expiry date."; return; }
      }

      if (code) {
        const duplicateAffiliate = affiliates.find(a => a.id !== docId && cleanCode(a.couponCode) === code);
        if (duplicateAffiliate) {
          msg.textContent = `Code "${code}" is already assigned to ${duplicateAffiliate.name || duplicateAffiliate.email}. Choose a unique code.`;
          return;
        }
      }

      saveBtn.disabled = true;
      msg.textContent = "Saving affiliate & syncing coupon…";

      try {
        const existing = affiliates.find(a => a.id === docId) || {};
        const oldCode = cleanCode(existing.couponCode);
        const now = new Date().toISOString();
        const update = {
          name: byId("aff-edit-name").value.trim(),
          email,
          platform: byId("aff-edit-platform").value.trim(),
          handle: byId("aff-edit-handle").value.trim(),
          upiId: byId("aff-edit-upi").value.trim(),
          status,
          couponCode: code,
          discountType,
          discountValue,
          minOrder,
          discountMax,
          expiryDate,
          commissionType,
          commissionValue,
          adminNote: byId("aff-edit-note").value.trim(),
          updatedAt: now,
        };
        if (!existing.createdAt) update.createdAt = now;
        if (existing.paidCommission === undefined) update.paidCommission = 0;
        if (!Array.isArray(existing.payoutHistory)) update.payoutHistory = [];
        if (status === "approved" && !existing.approvedAt) update.approvedAt = now;

        await db.collection(COLLECTION).doc(docId).set(update, { merge: true });
        if (oldCode && oldCode !== code) {
          await db.collection("shopping app").doc("coupon_code").set({ [oldCode]: firebase.firestore.FieldValue.delete() }, { merge: true });
        }
        await syncCouponDoc(code, update);

        byId("affiliate-edit-dialog")?.close();
        window.showAdminToast?.("Affiliate saved and coupon synced.", "success");
        await loadAffiliates();
      } catch (err) {
        msg.textContent = err?.message || "Could not save affiliate.";
        console.error(err);
      } finally {
        saveBtn.disabled = false;
      }
    });

    byId("affiliate-payout-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      const msg = byId("aff-payout-status-msg");
      const saveBtn = byId("aff-payout-save-btn");
      const aff = affiliates.find(a => a.id === activePayoutId);
      if (!aff) return;

      const amount = Number(byId("aff-payout-amount").value);
      const reference = byId("aff-payout-ref").value.trim();
      const note = byId("aff-payout-note").value.trim() || "UPI Payout";
      if (!Number.isFinite(amount) || amount <= 0) {
        msg.textContent = "Enter a valid payout amount greater than 0.";
        return;
      }

      saveBtn.disabled = true;
      msg.textContent = "Recording payout…";
      try {
        const entry = { amount: Math.round(amount), reference, note, paidAt: new Date().toISOString() };
        const nextPaid = Math.round(Number(aff.paidCommission || 0) + amount);
        const nextHistory = [...(Array.isArray(aff.payoutHistory) ? aff.payoutHistory : []), entry];
        await db.collection(COLLECTION).doc(aff.id).set({
          paidCommission: nextPaid,
          payoutHistory: nextHistory,
          updatedAt: entry.paidAt,
        }, { merge: true });

        byId("affiliate-payout-dialog")?.close();
        window.showAdminToast?.(`Recorded payout of ${formatINR(amount)}.`, "success");
        await loadAffiliates();
      } catch (err) {
        msg.textContent = err?.message || "Could not record payout.";
        console.error(err);
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  window.AffiliateAdmin = {
    init() {
      if (!initialized) {
        initialized = true;
        bindEvents();
      }
      loadAffiliates();
    },
    refresh: loadAffiliates,
  };
})();

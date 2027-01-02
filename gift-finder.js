(function () {
  const MAX_RESULTS = 4;

  function gfEscapeHTML(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function gfSafeImageUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "logo_creativesouls.jpg";
    try {
      const parsed = new URL(raw, window.location.href);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "logo_creativesouls.jpg";
    } catch {
      return "logo_creativesouls.jpg";
    }
  }

  function getProductId(product) {
    return String(product?.id || product?.productId || "").trim();
  }

  function getProductName(product) {
    return String(product?.productName || product?.name || product?.title || "3D Printed Gift").trim();
  }

  function getProductPrice(product) {
    const offer = Number(product?.offerPrice ?? product?.salePrice ?? NaN);
    const regular = Number(product?.price ?? product?.mrp ?? 0);
    if (Number.isFinite(offer) && offer > 0 && offer < regular) return offer;
    return Number.isFinite(regular) ? regular : 0;
  }

  function getProductImage(product) {
    if (Array.isArray(product?.images) && product.images.length) {
      const first = product.images[0];
      return gfSafeImageUrl(typeof first === "string" ? first : first?.url);
    }
    return gfSafeImageUrl(product?.image || product?.imageUrl || product?.photo || product?.thumbnail);
  }

  function isProductInStock(product) {
    if (product?.inStock === false || product?.available === false) return false;
    if (String(product?.stockStatus || product?.status || "").toLowerCase().includes("out of stock")) return false;
    if (typeof product?.stock === "number" && product.stock <= 0) return false;
    return true;
  }

  function getProductBestFor(product) {
    const val = product?.bestFor || product?.best_for || "";
    return Array.isArray(val) ? val.join(", ") : String(val);
  }

  function getProductTagsText(product) {
    const tags = product?.tags || product?.seoTags || [];
    if (Array.isArray(tags)) return tags.join(", ");
    return String(tags || "");
  }

  function isProductCustomizable(product) {
    return Boolean(
      product?.customizable === true ||
      product?.isCustomizable === true ||
      product?.allowCustomization === true ||
      (Array.isArray(product?.customFields) && product.customFields.length)
    );
  }

  function getBudgetBounds(budgetKey) {
    switch (budgetKey) {
      case "under100": return { min: 0, max: 100, label: "Under ₹100" };
      case "100-250": return { min: 100, max: 250, label: "₹100–₹250" };
      case "250-500": return { min: 250, max: 500, label: "₹250–₹500" };
      case "500plus": return { min: 500, max: Infinity, label: "₹500+" };
      default: return { min: 0, max: Infinity, label: "Any budget" };
    }
  }

  async function loadCatalogProducts() {
    try {
      const cached = JSON.parse(localStorage.getItem("products") || "[]");
      if (Array.isArray(cached) && cached.length) return cached;
    } catch { /* fall through to Firestore */ }

    if (typeof db !== "undefined" && db && typeof db.collection === "function") {
      const snap = await db.collection("products").get();
      const items = [];
      snap.forEach(doc => items.push({ ...doc.data(), id: doc.id }));
      return items;
    }
    return [];
  }

  function buildCompactCatalog(products) {
    return products
      .filter(p => getProductId(p) && getProductName(p))
      .sort((a, b) => Number(isProductInStock(b)) - Number(isProductInStock(a)))
      .slice(0, 80)
      .map(p => ({
        id: getProductId(p),
        name: getProductName(p).slice(0, 120),
        category: String(p?.category || "").slice(0, 60),
        price: getProductPrice(p),
        bestFor: getProductBestFor(p).slice(0, 100),
        customizable: isProductCustomizable(p),
        tags: getProductTagsText(p).slice(0, 120),
        inStock: isProductInStock(p),
      }));
  }

  function buildLocalFallbackRecommendations(products, { recipient, occasion, budget, notes }) {
    const bounds = getBudgetBounds(budget);
    const queryText = [recipient, occasion, notes].join(" ").toLowerCase();
    const keywords = queryText
      .split(/[^a-z0-9]+/i)
      .map(w => w.trim())
      .filter(w => w.length >= 3);

    const scored = products
      .filter(p => getProductId(p) && getProductName(p))
      .map(product => {
        const price = getProductPrice(product);
        const inStock = isProductInStock(product);
        const customizable = isProductCustomizable(product);
        const bestFor = getProductBestFor(product).toLowerCase();
        const category = String(product?.category || "").toLowerCase();
        const haystack = [
          getProductName(product),
          category,
          bestFor,
          getProductTagsText(product),
          String(product?.description || "").slice(0, 200),
        ].join(" ").toLowerCase();

        let score = inStock ? 25 : -40;
        const reasons = [];

        if (budget && budget !== "any") {
          if (price >= bounds.min && price <= bounds.max) {
            score += 30;
            reasons.push(`fits your ${bounds.label} budget`);
          } else if (price > 0 && price <= bounds.max * 1.25) {
            score += 8;
          } else {
            score -= 12;
          }
        }

        if (occasion && occasion !== "Any") {
          const occ = occasion.toLowerCase();
          if (bestFor.includes(occ) || haystack.includes(occ)) {
            score += 22;
            reasons.push(`great for ${occasion.toLowerCase()}`);
          } else if (occ.includes("return") && (price <= 150 || bestFor.includes("return"))) {
            score += 18;
            reasons.push("popular for return gifts");
          } else if (occ.includes("festival") && (bestFor.includes("pooja") || category.includes("idol"))) {
            score += 20;
            reasons.push("great for festivals & pooja");
          }
        }

        if (recipient && recipient !== "Anyone") {
          const rec = recipient.toLowerCase();
          if (rec === "colleague" && (category.includes("desk") || bestFor.includes("desk") || category.includes("keychain"))) {
            score += 18;
            reasons.push("suits desk & everyday use");
          } else if ((rec === "partner" || rec === "friend" || rec === "family") && (customizable || category.includes("gift"))) {
            score += 16;
            reasons.push(customizable ? "can be personalized" : "a thoughtful gift pick");
          } else if (rec === "event" && (price <= 150 || bestFor.includes("return"))) {
            score += 20;
            reasons.push("ideal for group gifting");
          }
        }

        let keywordHits = 0;
        for (const word of keywords) {
          if (haystack.includes(word)) {
            score += 9;
            keywordHits++;
          }
        }
        if (keywordHits > 0 && !reasons.length) reasons.push("matches what you described");
        if (customizable) score += 6;
        if (Number(product?.rating || 0) >= 4) score += 5;

        const reason = reasons.length
          ? `${reasons[0].charAt(0).toUpperCase()}${reasons[0].slice(1)}${reasons[1] ? ` and ${reasons[1]}` : ""}.`
          : (customizable ? "Customizable 3D printed favorite." : "Popular handcrafted pick from our catalog.");

        return { product, score, reason };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RESULTS);

    const isBulk = recipient === "Event" || occasion === "Return Gifts";
    const customIdea = isBulk
      ? {
          title: "Need matching return gifts in bulk?",
          description: "Request discounted batch pricing with custom names, colors, or packaging for your event.",
          suggestedPage: "bulk-order.html",
        }
      : {
          title: "Want something 100% one-of-a-kind?",
          description: "Upload a photo or reference and we’ll design and 3D print a custom keepsake just for them.",
          suggestedPage: "printing-service.html?mode=image-to-3d",
        };

    const parts = [];
    if (occasion && occasion !== "Any") parts.push(occasion.toLowerCase());
    if (recipient && recipient !== "Anyone") parts.push(`for your ${recipient.toLowerCase()}`);
    if (budget && budget !== "any") parts.push(`(${bounds.label})`);

    return {
      mode: "smart",
      summary: parts.length
        ? `Top picks for ${parts.join(" ")} based on our live catalog.`
        : "Here are some standout picks from our catalog for you.",
      recommendations: scored.map(entry => ({
        productId: getProductId(entry.product),
        reason: entry.reason,
      })),
      customIdea,
    };
  }

  function renderGiftFinderResults(container, data, productsById) {
    if (!container) return;
    const recs = Array.isArray(data?.recommendations) ? data.recommendations : [];
    const cardsHtml = recs
      .map(rec => {
        const product = productsById.get(String(rec.productId || ""));
        if (!product) return "";
        const id = getProductId(product);
        const name = getProductName(product);
        const price = getProductPrice(product);
        const img = getProductImage(product);
        const customizable = isProductCustomizable(product);
        return `
          <a class="gift-finder-card" href="product.html?id=${encodeURIComponent(id)}">
            <div class="gift-finder-card-img">
              <img src="${gfEscapeHTML(img)}" alt="${gfEscapeHTML(name)}" loading="lazy" />
              ${customizable ? `<span class="gift-finder-pill">Customizable</span>` : ""}
            </div>
            <div class="gift-finder-card-body">
              <strong>${gfEscapeHTML(name)}</strong>
              <span class="gift-finder-price">₹${price.toLocaleString("en-IN")}</span>
              <p>${gfEscapeHTML(rec.reason || "")}</p>
            </div>
          </a>
        `;
      })
      .filter(Boolean)
      .join("");

    const idea = data?.customIdea;
    const ctaLabel = idea?.suggestedPage === "bulk-order.html" ? "Request Bulk Quote →" : "Start Custom Print →";
    const ideaHtml = idea && idea.title
      ? `
        <div class="gift-finder-idea">
          <div>
            <span class="gift-finder-idea-kicker">Custom 3D Idea</span>
            <strong>${gfEscapeHTML(idea.title)}</strong>
            <p>${gfEscapeHTML(idea.description || "")}</p>
          </div>
          <a class="gift-finder-idea-btn" href="${gfEscapeHTML(idea.suggestedPage || "printing-service.html?mode=image-to-3d")}">${ctaLabel}</a>
        </div>
      `
      : "";

    const badgeText = data?.mode === "ai" ? "AI Powered" : "Smart Match";
    container.innerHTML = `
      <div class="gift-finder-summary">
        <span class="gift-finder-mode-badge">${badgeText}</span>
        <p>${gfEscapeHTML(data?.summary || "Here are our top gift recommendations.")}</p>
      </div>
      ${cardsHtml ? `<div class="gift-finder-grid">${cardsHtml}</div>` : `<p class="gift-finder-empty">No matching products found yet — try broadening your budget or describing a custom idea below.</p>`}
      ${ideaHtml}
    `;
    container.hidden = false;
  }

  function initGiftFinder() {
    const form = document.getElementById("gift-finder-form");
    const submitBtn = document.getElementById("gift-finder-submit");
    const statusEl = document.getElementById("gift-finder-status");
    const resultsEl = document.getElementById("gift-finder-results");
    if (!form || !submitBtn || !resultsEl) return;

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const recipient = document.getElementById("gf-recipient")?.value || "Anyone";
      const occasion = document.getElementById("gf-occasion")?.value || "Any";
      const budget = document.getElementById("gf-budget")?.value || "any";
      const notes = String(document.getElementById("gf-notes")?.value || "").trim();

      submitBtn.disabled = true;
      const originalLabel = submitBtn.textContent;
      submitBtn.textContent = "Finding gifts…";
      if (statusEl) {
        statusEl.textContent = "Looking through our 3D printed collection…";
        statusEl.hidden = false;
      }

      try {
        const products = await loadCatalogProducts();
        if (!products.length) {
          throw new Error("Catalog is still loading. Please try again in a second.");
        }
        const productsById = new Map(products.map(p => [getProductId(p), p]));
        const workerUrl = window.PRODUCT_MARKETING_WORKER_URL;
        let payload = null;

        if (workerUrl) {
          try {
            const response = await fetch(`${workerUrl}/gift-finder`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                recipient,
                occasion,
                budget: getBudgetBounds(budget).label,
                notes,
                catalog: buildCompactCatalog(products),
              }),
            });
            if (response.ok) {
              const aiData = await response.json().catch(() => null);
              if (aiData && Array.isArray(aiData.recommendations) && aiData.recommendations.length) {
                payload = aiData;
              }
            }
          } catch {
            // Fall through to local smart match if Worker is unreachable or not redeployed yet.
          }
        }

        if (!payload) {
          payload = buildLocalFallbackRecommendations(products, { recipient, occasion, budget, notes });
        }

        renderGiftFinderResults(resultsEl, payload, productsById);
        if (statusEl) statusEl.hidden = true;
      } catch (err) {
        if (statusEl) {
          statusEl.textContent = err?.message || "Could not find gifts right now. Please try again.";
          statusEl.hidden = false;
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGiftFinder);
  } else {
    initGiftFinder();
  }
})();

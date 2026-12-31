(function () {
  const STORAGE_KEY = "cs3d_viewed_products";
  const SEARCH_STORAGE_KEY = "cs3d_search_history";
  const VIEW_LIMIT = 40;
  const SEARCH_LIMIT = 30;
  const HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000; // 14-day recency decay
  const STOP_WORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "gift",
    "gifts", "in", "is", "it", "of", "on", "or", "our", "the", "this", "to",
    "with", "your", "3d", "printed", "print", "custom", "personalized", "personalised",
    "handmade", "buy", "best", "new"
  ]);

  function normalize(value) {
    return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function tokenize(text) {
    return [...new Set(
      normalize(text)
        .replace(/[^a-z0-9\s]+/g, " ")
        .split(/\s+/)
        .filter(word => word.length >= 2 && !STOP_WORDS.has(word))
    )];
  }

  function readJsonArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function writeJsonArray(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Storage may be unavailable. */
    }
  }

  function readHistory() {
    return readJsonArray(STORAGE_KEY).filter(item => item && item.id);
  }

  function readSearchHistory() {
    return readJsonArray(SEARCH_STORAGE_KEY).filter(item => item && item.query);
  }

  function getDecay(timestamp) {
    const age = Math.max(0, Date.now() - (Number(timestamp) || 0));
    return Math.max(0.15, Math.pow(0.5, age / HALF_LIFE_MS));
  }

  function normalizeTags(tags) {
    if (Array.isArray(tags)) return tags.map(normalize).filter(Boolean);
    if (typeof tags === "string") return tags.split(",").map(normalize).filter(Boolean);
    return [];
  }

  function record(product, weight = 1) {
    const id = String(product?.productId || product?.id || "").trim();
    if (!id) return;
    const existingList = readHistory();
    const existing = existingList.find(item => String(item.id) === id);
    const snapshot = {
      id,
      productName: product.productName || existing?.productName || "Untitled product",
      category: product.category || existing?.category || "",
      tags: normalizeTags(product.tags).length ? normalizeTags(product.tags) : (existing?.tags || []),
      imageUrl: product.imageUrl || existing?.imageUrl || "",
      price: Number(product.price) || existing?.price || 0,
      viewedAt: Date.now(),
      viewCount: (Number(existing?.viewCount) || 0) + 1,
      weight: Math.max(Number(existing?.weight) || 1, Number(weight) || 1)
    };
    const history = existingList.filter(item => String(item.id) !== id);
    history.unshift(snapshot);
    writeJsonArray(STORAGE_KEY, history.slice(0, VIEW_LIMIT));
  }

  function recordSearch(rawQuery) {
    const query = normalize(rawQuery);
    if (query.length < 2) return;
    const tokens = tokenize(query);
    const existingList = readSearchHistory();
    const existing = existingList.find(item => normalize(item.query) === query);
    const entry = {
      query,
      tokens: tokens.length ? tokens : [query],
      searchedAt: Date.now(),
      count: (Number(existing?.count) || 0) + 1
    };
    const history = existingList.filter(item => normalize(item.query) !== query);
    history.unshift(entry);
    writeJsonArray(SEARCH_STORAGE_KEY, history.slice(0, SEARCH_LIMIT));
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function terms(product) {
    const tags = normalizeTags(product?.tags);
    const category = normalize(product?.category);
    const nameTokens = tokenize(product?.productName || "");
    return [...new Set([category, ...tags, ...nameTokens].filter(Boolean))];
  }

  function addWeight(map, key, amount) {
    if (!key || !amount) return;
    map.set(key, (map.get(key) || 0) + amount);
  }

  function buildInterestProfile() {
    const history = readHistory();
    const searches = readSearchHistory();
    const categories = new Map();
    const tags = new Map();
    const keywords = new Map();
    const queries = new Map();
    const viewedIds = new Set();

    history.forEach((item, index) => {
      viewedIds.add(String(item.id));
      const decay = getDecay(item.viewedAt);
      const positionBoost = 1 + Math.max(0, 1 - index * 0.05);
      const repeatBoost = 1 + Math.min(2, ((Number(item.viewCount) || 1) - 1) * 0.4);
      const base = decay * positionBoost * repeatBoost * Math.max(1, Number(item.weight) || 1);

      const category = normalize(item.category);
      if (category) addWeight(categories, category, base * 3.0);

      normalizeTags(item.tags).forEach(tag => addWeight(tags, tag, base * 2.2));
      tokenize(item.productName || "").forEach(word => addWeight(keywords, word, base * 1.2));
    });

    searches.forEach((item, index) => {
      const decay = getDecay(item.searchedAt);
      const positionBoost = 1 + Math.max(0, 1 - index * 0.06);
      const repeatBoost = 1 + Math.min(2, ((Number(item.count) || 1) - 1) * 0.5);
      const base = decay * positionBoost * repeatBoost;

      const q = normalize(item.query);
      if (q) addWeight(queries, q, base * 4.5);

      const tokens = Array.isArray(item.tokens) && item.tokens.length ? item.tokens : tokenize(q);
      tokens.forEach(word => addWeight(keywords, word, base * 2.8));
      if (q) {
        addWeight(categories, q, base * 2.0);
        addWeight(tags, q, base * 2.0);
      }
    });

    return {
      categories,
      tags,
      keywords,
      queries,
      viewedIds,
      hasSignals: history.length > 0 || searches.length > 0
    };
  }

  function scoreProduct(product, profile = buildInterestProfile()) {
    if (!product || !profile || !profile.hasSignals) return 0;
    let score = 0;

    const category = normalize(product.category);
    if (category && profile.categories.has(category)) {
      score += profile.categories.get(category);
    }

    const productTags = normalizeTags(product.tags);
    productTags.forEach(tag => {
      if (profile.tags.has(tag)) score += profile.tags.get(tag);
    });

    const nameText = normalize(product.productName);
    const searchable = normalize([product.productName, product.description, product.category, ...productTags].join(" "));
    const nameTokens = tokenize(product.productName || "");
    const allTokens = new Set([...nameTokens, ...tokenize(product.category || ""), ...productTags.flatMap(tokenize)]);

    allTokens.forEach(word => {
      if (profile.keywords.has(word)) {
        const multiplier = nameTokens.includes(word) ? 1.35 : 0.9;
        score += profile.keywords.get(word) * multiplier;
      }
    });

    profile.queries.forEach((weight, query) => {
      if (!query) return;
      if (nameText.includes(query)) score += weight * 1.4;
      else if (searchable.includes(query)) score += weight * 0.8;
    });

    return score;
  }

  function productTimestamp(product) {
    const raw = product?.createdAt ?? product?.created_at ?? product?.updatedAt ?? product?.timestamp;
    if (!raw) return 0;
    if (typeof raw === "number") return raw;
    if (typeof raw.toMillis === "function") return raw.toMillis();
    if (typeof raw.seconds === "number") return raw.seconds * 1000;
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function popularityScore(product) {
    const reviews = Math.max(0, Number(product?.reviewCount ?? product?.review_count ?? product?.numReviews ?? 0) || 0);
    const rating = Math.max(0, Math.min(5, Number(product?.rating ?? product?.avgRating ?? product?.averageRating ?? 0) || 0));
    const engagement = Math.max(0, Number(product?.popularity ?? product?.popularityScore ?? product?.salesCount ?? product?.orderCount ?? product?.viewCount ?? 0) || 0);
    const isFeatured = /^(true|yes|1)$/i.test(String(product?.featured ?? product?.isFeatured ?? "")) ? 1 : 0;
    return reviews * 2.2 + (reviews > 0 ? rating * 0.8 : 0) + Math.min(10, engagement * 0.25) + isFeatured * 1.5;
  }

  function freshnessScore(product) {
    const ts = productTimestamp(product);
    if (!ts) return 0;
    const daysOld = Math.max(0, (Date.now() - ts) / (24 * 60 * 60 * 1000));
    return Math.max(0, 3.0 * Math.pow(0.5, daysOld / 30));
  }

  /**
   * Instagram-style feed ranker for the main catalog ("Handcrafted Collection"):
   * 1. Scores every product with multi-signal affinity (searches, views, clicks, cart, wishlist)
   *    plus popularity/trendy and freshness signals.
   * 2. Slightly cools down exact products already viewed so *similar unseen* products lead.
   * 3. Interleaves results with category diversity + periodic discovery slots (every 4th-5th item)
   *    so the feed stays varied and keeps learning new interests.
   */
  function rankFeed(products, options = {}) {
    const list = Array.isArray(products) ? [...products] : [];
    if (list.length <= 1) return list;

    const profile = options.profile || buildInterestProfile();
    const cookieInterests = options.cookieInterests || {};
    const cookieTerms = Object.keys(cookieInterests);
    const hasSignals = Boolean(profile.hasSignals || cookieTerms.length > 0);
    const viewedOrder = new Map();
    readHistory().forEach((item, index) => viewedOrder.set(String(item.id), index));

    const scored = list.map((product) => {
      const id = String(product?.productId || product?.id || "");
      const recAffinity = scoreProduct(product, profile);
      const cookieAffinity = cookieTerms.length
        ? terms(product).reduce((sum, term) => sum + (Number(cookieInterests[term]) || 0), 0)
        : 0;
      const affinity = recAffinity + cookieAffinity;
      const pop = popularityScore(product);
      const fresh = freshnessScore(product);
      const viewIndex = viewedOrder.has(id) ? viewedOrder.get(id) : -1;
      // Softly nudge recently viewed exact items below similar unseen items
      const seenCooldown = viewIndex === -1 ? 1.0 : Math.max(0.58, 0.72 + viewIndex * 0.02);
      const baseScore = hasSignals
        ? (affinity * 3.0 + pop * 0.7 + fresh * 0.6) * seenCooldown
        : (pop * 1.4 + fresh * 1.2);
      const discoveryScore = (pop * 1.3 + fresh * 1.4) * (viewIndex === -1 ? 1.2 : 0.65);

      return {
        product,
        id,
        category: normalize(product?.category) || "_other",
        affinity,
        baseScore,
        discoveryScore,
        isUnseen: viewIndex === -1
      };
    });

    // If no personalization signals yet, rank by popularity + freshness with category interleaving
    if (!hasSignals) {
      const remaining = scored.sort((a, b) => b.baseScore - a.baseScore);
      const result = [];
      let lastCat = "";
      while (remaining.length) {
        let pickIdx = remaining.findIndex(item => item.category !== lastCat);
        if (pickIdx === -1) pickIdx = 0;
        const [picked] = remaining.splice(pickIdx, 1);
        result.push(picked.product);
        lastCat = picked.category;
      }
      return result;
    }

    const relevancePool = [...scored].sort((a, b) => b.baseScore - a.baseScore || b.affinity - a.affinity);
    const discoveryPool = [...scored].sort((a, b) => b.discoveryScore - a.discoveryScore || Number(b.isUnseen) - Number(a.isUnseen));

    const pickedIds = new Set();
    const recentCategories = [];
    const output = [];

    const takeFromPool = (pool, allowRepeatCat) => {
      for (let i = 0; i < pool.length; i += 1) {
        const item = pool[i];
        if (pickedIds.has(item.id)) continue;
        const lastTwoCount = recentCategories.slice(-2).filter(c => c === item.category).length;
        if (!allowRepeatCat && lastTwoCount >= 2) continue;
        pickedIds.add(item.id);
        recentCategories.push(item.category);
        return item.product;
      }
      return null;
    };

    const total = scored.length;
    while (output.length < total) {
      // Every 5th slot (positions 4, 9, 14, ...) surface a discovery/trendy item
      const isDiscoverySlot = (output.length + 1) % 5 === 0;
      const chosen = isDiscoverySlot
        ? (takeFromPool(discoveryPool, false) || takeFromPool(relevancePool, false) || takeFromPool(relevancePool, true))
        : (takeFromPool(relevancePool, false) || takeFromPool(relevancePool, true));
      if (!chosen) break;
      output.push(chosen);
    }

    return output;
  }

  function hasSignals() {
    return readHistory().length > 0 || readSearchHistory().length > 0;
  }

  function render(container, products, options = {}) {
    if (!container) return;
    const profile = buildInterestProfile();
    const currentId = String(options.currentId || "");
    const candidates = (products || []).filter(product => {
      const id = String(product.productId || product.id || "");
      return id !== currentId && (!options.excludeViewed || !profile.viewedIds.has(id));
    });
    const anchorTerms = new Set(terms(options.anchorProduct || {}));
    const ranked = candidates.map(product => {
      const interestScore = scoreProduct(product, profile);
      const anchorScore = options.anchorProduct
        ? terms(product).reduce((sum, term) => sum + (anchorTerms.has(term) ? 100 : 0), 0)
        : 0;
      return { product, score: anchorScore + interestScore };
    }).filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || String(a.product.productName || "").localeCompare(String(b.product.productName || "")))
      .slice(0, options.limit || 4);

    if (!ranked.length) { container.parentElement.hidden = true; return; }
    container.parentElement.hidden = false;
    container.parentElement.querySelector(".section-heading")?.classList.add("revealed");
    container.innerHTML = ranked.map(({ product }) => {
      const id = encodeURIComponent(product.productId || product.id || "");
      const name = esc(product.productName || "Untitled product");
      const category = esc(product.category || "Custom Print");
      const image = esc(String(product.imageUrl || "").split(",").map(value => value.trim()).find(Boolean) || "logo_creativesouls.jpg");
      const price = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(product.price) || 0);
      const reviewCount = Math.max(0, Number(product.reviewCount ?? product.review_count ?? product.numReviews ?? 0) || 0);
      const trendyHTML = reviewCount > 0
        ? `<div class="rating-row card-rating card-trendy"><span class="trendy-badge"><svg class="trendy-fire-icon" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.7 2.4 2.8 4.4 4.4 6.5 1.7 2.2 2.6 4.1 2.6 6.5a7 7 0 1 1-14 0c0-2.1.8-3.8 2.1-5.4-.1 1.4.4 2.4 1.2 2.9-.2-2.4.8-5.1 2.1-7.2.4-.7.9-1.9 1.6-3.3z"/></svg>Trendy</span></div>`
        : "";
      const originalPrice = Number(product.originalPrice ?? product.original_price ?? product.compareAtPrice ?? product.mrp ?? 0);
      const original = originalPrice > Number(product.price || 0)
        ? `<del class="price-original">${new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(originalPrice)}</del>`
        : "";
      return `<article class="product-card"><a class="product-card-link" href="product.html?id=${id}"><div class="img-wrapper"><img src="${image}" alt="${name}" loading="lazy"></div><div class="product-card-body"><span class="category">${category}</span><h3>${name}</h3>${trendyHTML}<div class="product-meta"><span class="price-current">${price}</span>${original}</div></div></a></article>`;
    }).join("");
  }

  window.ProductRecommendations = {
    readHistory,
    readSearchHistory,
    record,
    recordSearch,
    buildInterestProfile,
    scoreProduct,
    rankFeed,
    hasSignals,
    render
  };
})();

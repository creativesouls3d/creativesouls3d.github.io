function goBackOrHome(fallback = "index.html") {
  if (window.history.length > 1) {
    window.history.back();
    return;
  }

  window.location.href = fallback;
}

// Capture affiliate referral codes from ?ref=CODE across all storefront pages.
try {
  const refParam = new URLSearchParams(window.location.search).get("ref");
  if (refParam) {
    const cleanedRef = String(refParam).trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
    if (cleanedRef.length >= 3) {
      localStorage.setItem("csAffiliateRefCode", cleanedRef);
    }
  }
} catch {}

// Keep the primary navigation consistent across the storefront.
const primaryNav = document.querySelector("header .cart-link");
if (primaryNav) {
  primaryNav.innerHTML = `
    <div class="account-nav-wrap">
      <button type="button" class="nav-pill account-nav-link" aria-haspopup="true" aria-label="Account menu">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        <span class="account-nav-label">Account</span><span class="account-nav-caret" aria-hidden="true"></span>
      </button>
    </div>
    <a href="cart.html" class="nav-pill cart-nav-link">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
      Cart <span class="cart-badge" id="cart-badge">0</span>
    </a>
    <button type="button" class="nav-pill nav-login-btn" style="display:none">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M21.35 11.1h-9.17v2.73h5.51c-.33 1.94-1.87 3.32-3.84 3.32-2.31 0-4.18-1.87-4.18-4.18s1.87-4.18 4.18-4.18c1.07 0 2.05.41 2.8 1.09l2.06-2.06C17.39 6.55 15.42 5.8 13.18 5.8 9.21 5.8 6 9.01 6 12.98s3.21 7.18 7.18 7.18c4.15 0 6.91-2.92 6.91-7.03 0-.71-.07-1.39-.2-2.03z"/></svg>
      Login
    </button>`;

  const loginButton = primaryNav.querySelector(".nav-login-btn");
  // The home page also has a #login-btn inside .user-info, which is hidden on
  // tablets/phones. Keep this nav login button too; CSS hides it on desktop so
  // only one login button is ever visible.
  loginButton.addEventListener("click", () => {
    if (!window.firebase?.auth) return;
    firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider())
      .catch(error => window.showToast?.(`Login failed: ${error.message}`, "danger"));
  });

  if (window.firebase?.auth) {
    firebase.auth().onAuthStateChanged(user => {
      const accountLink = primaryNav.querySelector(".account-nav-link");
      const accountWrap = primaryNav.querySelector(".account-nav-wrap");
      accountLink.querySelector(".account-nav-label").textContent = user ? "Account" : "Login";
      accountLink.setAttribute("aria-label", user ? "Account and orders" : "Login");
      loginButton.style.display = user ? "none" : "inline-flex";
      accountWrap.style.display = user ? "block" : "none";
    });
    loginButton.style.display = "none";
  } else {
    primaryNav.querySelector(".account-nav-wrap").style.display = "none";
    loginButton.style.display = "inline-flex";
  }
}

const header = document.querySelector("body > header");
let accountPopup = document.getElementById("dropdown-menu");
if (header && !accountPopup) {
  accountPopup = document.createElement("div");
  accountPopup.id = "dropdown-menu";
  accountPopup.className = "dropdown-menu";
  (primaryNav?.querySelector(".account-nav-wrap") || header).appendChild(accountPopup);
} else if (accountPopup && primaryNav?.querySelector(".account-nav-wrap")) {
  primaryNav.querySelector(".account-nav-wrap").appendChild(accountPopup);
}
const accountPopupHome = accountPopup?.parentElement || null;

if (accountPopup) {
  accountPopup.innerHTML = `
    <div class="account-popup-profile">
      <img class="account-popup-avatar" src="https://www.svgrepo.com/show/384674/account-avatar-profile-user-11.svg" alt="" />
      <div><strong class="account-popup-name">Welcome</strong><span class="account-popup-email">Sign in to your account</span></div>
    </div>
    <div class="account-popup-links">
      <a href="account.html"><span class="account-popup-icon" aria-hidden="true">◎</span><span>Your Account</span><span class="account-popup-arrow" aria-hidden="true">›</span></a>
      <a href="orders.html"><span class="account-popup-icon" aria-hidden="true">▤</span><span>My Orders</span><span class="account-popup-arrow" aria-hidden="true">›</span></a>
      <a href="admin.html" class="admin-dashboard-link" hidden><span class="account-popup-icon" aria-hidden="true">⚙</span><span>Admin Dashboard</span><span class="account-popup-arrow" aria-hidden="true">›</span></a>
      <a href="cart.html"><span class="account-popup-icon" aria-hidden="true">▣</span><span>Your Cart</span><span class="account-popup-arrow" aria-hidden="true">›</span></a>
      <a href="track-order.html"><span class="account-popup-icon" aria-hidden="true">◉</span><span>Track Order</span><span class="account-popup-arrow" aria-hidden="true">›</span></a>
    </div>
    <button type="button" class="popup-logout-btn"><span aria-hidden="true">↪</span> Log out</button>`;
  const popupLogoutButton = accountPopup.querySelector(".popup-logout-btn");
  popupLogoutButton.addEventListener("click", () => {
    if (window.firebase?.auth) firebase.auth().signOut()
      .catch(error => window.showToast?.(`Could not log out: ${error.message}`, "danger"));
  });
  if (window.firebase?.auth) {
    firebase.auth().onAuthStateChanged(user => {
      const adminLink = accountPopup.querySelector(".admin-dashboard-link");
      if (adminLink) { const allowedAdmins = ["luvs2006@gmail.com", "hello.creative.souls3d@gmail.com"]; adminLink.hidden = !allowedAdmins.includes(String(user?.email || "").trim().toLowerCase()); }
      popupLogoutButton.style.display = user ? "block" : "none";
      accountPopup.querySelector(".account-popup-name").textContent = user?.displayName || (user ? "Your account" : "Welcome");
      accountPopup.querySelector(".account-popup-email").textContent = user?.email || "Sign in to your account";
      accountPopup.querySelector(".account-popup-avatar").src = user?.photoURL || "https://www.svgrepo.com/show/384674/account-avatar-profile-user-11.svg";
    });
  } else {
    popupLogoutButton.style.display = "none";
  }
}

function toggleAccountPopup(forceOpen) {
  if (!accountPopup) return;
  const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : accountPopup.style.display !== "flex";
  const phonePopup = window.matchMedia("(max-width: 640px)").matches;
  if (phonePopup && shouldOpen) {
    if (accountPopup.parentElement !== document.documentElement) document.documentElement.appendChild(accountPopup);
  } else if (accountPopupHome && accountPopup.parentElement !== accountPopupHome) {
    // Closing, or the viewport grew past phone size (e.g. rotation): return to the header.
    accountPopupHome.appendChild(accountPopup);
  }
  accountPopup.style.display = shouldOpen ? "flex" : "none";
  document.documentElement.classList.toggle("account-popup-open", phonePopup && shouldOpen);
}
window.toggleAccountPopup = toggleAccountPopup;

const accountNavWrap = primaryNav?.querySelector(".account-nav-wrap");
primaryNav?.querySelector(".account-nav-link")?.addEventListener("click", event => {
  event.preventDefault();
  toggleAccountPopup();
});
// Only close on keyboard focus leaving the menu. Touch taps can report a null
// relatedTarget (iOS) or move focus to the popup, which lives outside
// accountNavWrap on phones; closing there hides the popup before the tap's
// click reaches the link, which made every menu option unclickable.
accountNavWrap?.addEventListener("focusout", event => {
  const next = event.relatedTarget;
  if (!next) return;
  if (accountNavWrap.contains(next) || accountPopup?.contains(next)) return;
  toggleAccountPopup(false);
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && accountPopup?.style.display === "flex") toggleAccountPopup(false);
});

// Touch browsers can synthesize hover and focus before click. Keep hover
// behavior for mouse/trackpad users without letting those events cancel a tap.
if (accountNavWrap && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  accountNavWrap.addEventListener("mouseenter", () => toggleAccountPopup(true));
  accountNavWrap.addEventListener("mouseleave", () => toggleAccountPopup(false));
}

document.addEventListener("click", event => {
  if (!accountPopup || accountPopup.style.display !== "flex") return;
  const accountTrigger = event.target.closest(".account-nav-link");
  const profileTrigger = event.target.closest("#user-photo");
  if (!accountPopup.contains(event.target) && !accountTrigger && !profileTrigger) toggleAccountPopup(false);
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-back]");
  if (!button) return;

  goBackOrHome(button.dataset.fallback || "index.html");
});

const serviceMenuBar = document.getElementById("service-menu-bar");
if (serviceMenuBar) {
  let scrollUpdateQueued = false;
  const updateServiceMenuVisibility = () => {
    const hide = window.scrollY > 12;
    serviceMenuBar.classList.toggle("is-hidden", hide);
    serviceMenuBar.setAttribute("aria-hidden", hide ? "true" : "false");
    serviceMenuBar.inert = hide;
    scrollUpdateQueued = false;
  };

  updateServiceMenuVisibility();
  window.addEventListener("scroll", () => {
    if (scrollUpdateQueued) return;
    scrollUpdateQueued = true;
    window.requestAnimationFrame(updateServiceMenuVisibility);
  }, { passive: true });
}

// Cart Count Synchronizer
function getCartItemCount() {
  try {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    return cart.reduce((total, item) => total + Number(item.quantity || 0), 0);
  } catch {
    return 0;
  }
}

function updateHeaderCartCount() {
  const count = getCartItemCount();
  const badges = document.querySelectorAll(".cart-badge, #cart-badge");
  
  badges.forEach(badge => {
    badge.textContent = count;
    if (count > 0) {
      badge.style.display = "inline-flex";
      badge.classList.add("bump");
      setTimeout(() => badge.classList.remove("bump"), 300);
    } else {
      badge.style.display = "none";
    }
  });
}

// Global Toast System
function showToast(message, type = "success", actionText = "", actionUrl = "") {
  let toastContainer = document.getElementById("toast-container");
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.id = "toast-container";
    toastContainer.className = "toast-container";
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement("div");
  toast.className = `toast-item toast-${type}`;
  
  const iconSvg = type === "success" 
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>`
    : type === "danger"
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

  let actionHtml = "";
  if (actionText && actionUrl) {
    actionHtml = `<a href="${actionUrl}" class="toast-action">${actionText}</a>`;
  }

  toast.innerHTML = `
    <div class="toast-content">
      <span class="toast-icon">${iconSvg}</span>
      <span class="toast-message">${message}</span>
    </div>
    ${actionHtml}
    <button class="toast-close" aria-label="Close notification">&times;</button>
  `;

  toast.querySelector(".toast-close").addEventListener("click", () => {
    toast.classList.add("toast-hiding");
    setTimeout(() => toast.remove(), 250);
  });

  toastContainer.appendChild(toast);

  // Auto remove after 3.8s
  setTimeout(() => {
    if (toast.parentElement) {
      toast.classList.add("toast-hiding");
      setTimeout(() => toast.remove(), 250);
    }
  }, 3800);
}

window.updateHeaderCartCount = updateHeaderCartCount;
window.showToast = showToast;
window.getCartItemCount = getCartItemCount;

window.addEventListener("DOMContentLoaded", () => {
  updateHeaderCartCount();
});

window.addEventListener("storage", (e) => {
  if (e.key === "cart") {
    updateHeaderCartCount();
  }
});

// Detect inbuilt/in-app browsers (Instagram, Facebook, WhatsApp, etc.) and offer opening in an external browser
(function initInAppBrowserBanner() {
  const DISMISS_KEY = "cs_inapp_banner_dismissed";

  function detectInAppBrowser() {
    const ua = String(navigator.userAgent || "");
    const lower = ua.toLowerCase();
    const isAndroid = /android/i.test(ua);
    const isIOS = /iphone|ipad|ipod/i.test(ua);

    const patterns = [
      { regex: /instagram/i, name: "Instagram" },
      { regex: /fban|fbav|fb_iab/i, name: "Facebook" },
      { regex: /messenger/i, name: "Messenger" },
      { regex: /whatsapp/i, name: "WhatsApp" },
      { regex: /snapchat/i, name: "Snapchat" },
      { regex: /twitter/i, name: "X / Twitter" },
      { regex: /linkedinapp/i, name: "LinkedIn" },
      { regex: /bytedancewebview|tiktok|musical_ly/i, name: "TikTok" },
      { regex: /pinterest/i, name: "Pinterest" },
      { regex: /telegram/i, name: "Telegram" },
      { regex: /line\//i, name: "Line" },
    ];

    for (const p of patterns) {
      if (p.regex.test(ua)) return { isInApp: true, appName: p.name, isAndroid, isIOS };
    }

    // Generic Android WebView
    if (isAndroid && (/;\s*wv\b/i.test(ua) || (lower.includes("version/") && lower.includes("chrome/")))) {
      return { isInApp: true, appName: "this app's", isAndroid, isIOS };
    }

    // Generic iOS WebView (AppleWebKit without Safari token)
    if (isIOS && /applewebkit/i.test(ua) && !/safari\//i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua)) {
      return { isInApp: true, appName: "this app's", isAndroid, isIOS };
    }

    return { isInApp: false, appName: "", isAndroid, isIOS };
  }

  function showInAppBrowserBanner() {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {}

    const info = detectInAppBrowser();
    if (!info.isInApp) return;
    if (document.getElementById("cs-inapp-browser-banner")) return;

    if (!document.getElementById("cs-inapp-browser-styles")) {
      const style = document.createElement("style");
      style.id = "cs-inapp-browser-styles";
      style.textContent = `
        .cs-inapp-banner {
          position: sticky;
          top: 0;
          z-index: 9999;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          color: #f8fafc;
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.25);
        }
        .cs-inapp-banner-text {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
          flex: 1 1 200px;
          font-size: 0.8rem;
          line-height: 1.35;
        }
        .cs-inapp-banner-text strong {
          font-size: 0.84rem;
          color: #ffffff;
        }
        .cs-inapp-banner-text span {
          color: #cbd5e1;
          font-size: 0.76rem;
        }
        .cs-inapp-banner-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .cs-inapp-btn {
          appearance: none;
          border: 0;
          border-radius: 999px;
          padding: 7px 14px;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .cs-inapp-btn-primary {
          background: #10b981;
          color: #ffffff;
        }
        .cs-inapp-btn-secondary {
          background: rgba(255, 255, 255, 0.14);
          color: #f8fafc;
        }
        .cs-inapp-btn-close {
          background: transparent;
          color: #94a3b8;
          border: 0;
          font-size: 1.2rem;
          line-height: 1;
          padding: 4px 6px;
          cursor: pointer;
        }
      `;
      document.head.appendChild(style);
    }

    const currentUrl = window.location.href;
    const urlNoScheme = currentUrl.replace(/^https?:\/\//i, "");
    const intentUrl = `intent://${urlNoScheme}#Intent;scheme=${window.location.protocol.replace(":", "") || "https"};action=android.intent.action.VIEW;end`;

    const banner = document.createElement("div");
    banner.id = "cs-inapp-browser-banner";
    banner.className = "cs-inapp-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Open in external browser");

    const titleText = info.appName === "this app's"
      ? "Viewing in an in-app browser"
      : `Viewing in ${info.appName}'s browser`;
    const subText = info.isIOS
      ? "Tap ⋯ or Share → Open in Safari for full login, checkout & tracking features."
      : "Open in Chrome or your main browser for login, checkout & best performance.";

    const openBtnHtml = info.isAndroid
      ? `<a href="${intentUrl}" class="cs-inapp-btn cs-inapp-btn-primary" id="cs-inapp-open-btn">Open in Browser ↗</a>`
      : "";

    banner.innerHTML = `
      <div class="cs-inapp-banner-text">
        <strong>${titleText}</strong>
        <span>${subText}</span>
      </div>
      <div class="cs-inapp-banner-actions">
        ${openBtnHtml}
        <button type="button" class="cs-inapp-btn ${info.isAndroid ? "cs-inapp-btn-secondary" : "cs-inapp-btn-primary"}" id="cs-inapp-copy-btn">Copy Link</button>
        <button type="button" class="cs-inapp-btn-close" id="cs-inapp-close-btn" aria-label="Dismiss banner">&times;</button>
      </div>
    `;

    document.body.prepend(banner);

    const copyBtn = banner.querySelector("#cs-inapp-copy-btn");
    copyBtn?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(currentUrl);
      } catch {
        const temp = document.createElement("textarea");
        temp.value = currentUrl;
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        try { document.execCommand("copy"); } catch {}
        temp.remove();
      }
      const prev = copyBtn.textContent;
      copyBtn.textContent = "Copied!";
      window.showToast?.("Link copied — paste it in Chrome or Safari.", "success");
      setTimeout(() => { copyBtn.textContent = prev; }, 2200);
    });

    banner.querySelector("#cs-inapp-close-btn")?.addEventListener("click", () => {
      try { sessionStorage.setItem(DISMISS_KEY, "1"); } catch {}
      banner.remove();
    });
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", showInAppBrowserBanner);
  } else {
    showInAppBrowserBanner();
  }
})();

// ── Client UI Theme Switcher (Standard / Neo-Brutalism) ─────────────────
(function () {
  const isAdminPage = () => Boolean(
    document.getElementById("admin-tools") ||
    /(?:^|\/)admin\.html$/i.test(window.location.pathname || "")
  );
  if (isAdminPage()) return;

  const CLIENT_THEME_KEY = "csClientTheme";
  const CLIENT_THEME_MANDATORY_KEY = "csClientThemeMandatory";
  const CLIENT_THEME_ADMIN_DEFAULT_KEY = "csClientThemeAdminDefault";
  const CLIENT_ACCENT_KEY = "csClientAccentColor";
  const DEFAULT_ACCENT_HEX = "#f59e0b";
  let themeMandatory = false;
  try { themeMandatory = localStorage.getItem(CLIENT_THEME_MANDATORY_KEY) === "true"; } catch {}

  function normalizeHex(value) {
    const raw = String(value || "").trim();
    return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : "";
  }

  function hexToRgb(hex) {
    const clean = normalizeHex(hex);
    if (!clean) return null;
    return [
      parseInt(clean.slice(1, 3), 16),
      parseInt(clean.slice(3, 5), 16),
      parseInt(clean.slice(5, 7), 16)
    ];
  }

  function mixHex(hex, targetRgb, ratio) {
    const rgb = hexToRgb(hex);
    if (!rgb) return DEFAULT_ACCENT_HEX;
    const mixed = rgb.map((c, i) => Math.max(0, Math.min(255, Math.round(c + (targetRgb[i] - c) * ratio))));
    return `#${mixed.map(c => c.toString(16).padStart(2, "0")).join("")}`;
  }

  function applyClientAccentColor(hex) {
    const accent = normalizeHex(hex) || DEFAULT_ACCENT_HEX;
    const root = document.documentElement.style;
    const rgb = hexToRgb(accent);
    const hover = mixHex(accent, [0, 0, 0], 0.14);
    const dark = mixHex(accent, [0, 0, 0], 0.28);
    const light = mixHex(accent, [255, 255, 255], 0.88);
    const border = mixHex(accent, [255, 255, 255], 0.45);
    const highlight = mixHex(accent, [255, 255, 255], 0.18);
    root.setProperty("--brand", accent);
    root.setProperty("--border-focus", accent);
    root.setProperty("--brand-hover", hover);
    root.setProperty("--brand-dark", dark);
    root.setProperty("--brand-light", light);
    root.setProperty("--brand-border", border);
    root.setProperty("--brand-gradient", `linear-gradient(135deg, ${accent} 0%, ${hover} 100%)`);
    root.setProperty("--brand-gradient-hover", `linear-gradient(135deg, ${highlight} 0%, ${dark} 100%)`);
    if (rgb) root.setProperty("--shadow-glow", `0 0 22px rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.28)`);
    root.setProperty("--nb-yellow", accent);
    root.setProperty("--nb-yellow-soft", light);
    return accent;
  }

  window.getClientAccentColor = function () {
    try { return normalizeHex(localStorage.getItem(CLIENT_ACCENT_KEY)) || DEFAULT_ACCENT_HEX; } catch { return DEFAULT_ACCENT_HEX; }
  };

  window.setClientAccentColor = function (hex) {
    const accent = applyClientAccentColor(hex);
    try { localStorage.setItem(CLIENT_ACCENT_KEY, accent); } catch {}
    return accent;
  };

  function applyClientTheme(theme) {
    const isBrutal = theme === "neobrutal";
    if (isBrutal) {
      document.documentElement.setAttribute("data-ui-theme", "neobrutal");
    } else {
      document.documentElement.removeAttribute("data-ui-theme");
    }
    window.dispatchEvent(new CustomEvent("cs-theme-change", {
      detail: { theme: isBrutal ? "neobrutal" : "default", mandatory: themeMandatory }
    }));
  }

  window.getClientUiTheme = function () {
    return document.documentElement.getAttribute("data-ui-theme") === "neobrutal" ? "neobrutal" : "default";
  };

  window.isClientUiThemeMandatory = function () {
    return themeMandatory;
  };

  window.setClientUiTheme = function (theme) {
    if (themeMandatory) {
      window.showToast?.("This UI theme is set by the store admin.", "info");
      return window.getClientUiTheme();
    }
    const next = theme === "neobrutal" ? "neobrutal" : "default";
    try { localStorage.setItem(CLIENT_THEME_KEY, next); } catch {}
    applyClientTheme(next);
    window.showToast?.(
      next === "neobrutal" ? "Switched to Neo-Brutalism UI" : "Switched to Standard UI",
      "info"
    );
    return next;
  };

  window.toggleClientUiTheme = function () {
    return window.setClientUiTheme(window.getClientUiTheme() === "neobrutal" ? "default" : "neobrutal");
  };

  // Apply cached state immediately to avoid flash before Firestore responds
  let initial = "default";
  try {
    const adminDefault = localStorage.getItem(CLIENT_THEME_ADMIN_DEFAULT_KEY);
    const saved = localStorage.getItem(CLIENT_THEME_KEY);
    if (themeMandatory && adminDefault) initial = adminDefault;
    else if (saved) initial = saved;
    else if (adminDefault) initial = adminDefault;
  } catch {}
  applyClientTheme(initial);
  try { applyClientAccentColor(localStorage.getItem(CLIENT_ACCENT_KEY) || DEFAULT_ACCENT_HEX); } catch {}

  // Sync live admin preference from Firestore settings/storefront
  function syncAdminUiTheme(attemptsLeft = 10) {
    const firestore = (typeof db !== "undefined" && db && typeof db.collection === "function")
      ? db
      : (window.db && typeof window.db.collection === "function" ? window.db : (window.firebase?.firestore ? window.firebase.firestore() : null));
    if (!firestore) {
      if (attemptsLeft > 0) setTimeout(() => syncAdminUiTheme(attemptsLeft - 1), 300);
      return;
    }
    firestore.collection("settings").doc("storefront").get().then(snapshot => {
      if (!snapshot.exists) return;
      const data = snapshot.data() || {};
      const adminTheme = data.clientUiTheme === "neobrutal" ? "neobrutal" : "default";
      const isMandatory = data.clientUiThemeMandatory === true;
      const adminAccent = normalizeHex(data.clientAccentColor) || DEFAULT_ACCENT_HEX;
      themeMandatory = isMandatory;
      try {
        localStorage.setItem(CLIENT_THEME_ADMIN_DEFAULT_KEY, adminTheme);
        localStorage.setItem(CLIENT_THEME_MANDATORY_KEY, String(isMandatory));
        localStorage.setItem(CLIENT_ACCENT_KEY, adminAccent);
        if (isMandatory) localStorage.setItem(CLIENT_THEME_KEY, adminTheme);
      } catch {}
      applyClientAccentColor(adminAccent);
      let userChoice = null;
      try { userChoice = localStorage.getItem(CLIENT_THEME_KEY); } catch {}
      const effective = isMandatory ? adminTheme : (userChoice || adminTheme);
      if (effective !== window.getClientUiTheme()) {
        applyClientTheme(effective);
      } else {
        window.dispatchEvent(new CustomEvent("cs-theme-change", {
          detail: { theme: effective, mandatory: themeMandatory, accent: adminAccent }
        }));
      }
    }).catch(() => {});
  }
  syncAdminUiTheme();
})();

// ── Shared Customer Wishlist Helper (localStorage + Firestore users/{email}) ──
(function () {
  if (window.CSWishlist) return;
  const WISHLIST_KEY = "cs_wishlist";
  let items = [];
  let activeUser = null;

  function loadLocal() {
    try {
      const parsed = JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter(item => item && item.id) : [];
    } catch {
      return [];
    }
  }

  function saveLocal(list) {
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(list)); } catch {}
  }

  function normalizeItem(product) {
    if (!product) return null;
    const id = String(product.productId || product.id || "").trim();
    if (!id) return null;
    const rawImg = String(product.imageUrl || product.image_url || product.image || "");
    const firstImg = rawImg
      .split(",")
      .map(u => u.trim())
      .find(u => u && !/\.(mp4|webm|mov|m4v|avi|mkv|ogv|3gp|wmv)(?:[?#]|$)/i.test(u)) || "logo_creativesouls.jpg";
    return {
      id,
      productId: id,
      productName: String(product.productName || product.name || "Untitled product").trim(),
      price: Number(product.price || 0),
      category: String(product.category || "").trim(),
      imageUrl: firstImg,
      addedAt: product.addedAt || new Date().toISOString()
    };
  }

  function emitChange() {
    window.dispatchEvent(new CustomEvent("cs-wishlist-change", { detail: { items: items.slice() } }));
  }

  function getFirestoreDb() {
    if (typeof db !== "undefined" && db && typeof db.collection === "function") return db;
    if (window.db && typeof window.db.collection === "function") return window.db;
    if (window.firebase?.firestore) return window.firebase.firestore();
    return null;
  }

  async function persistToFirestore() {
    const user = activeUser || window.firebase?.auth?.()?.currentUser || null;
    const email = String(user?.email || "").trim();
    const firestore = getFirestoreDb();
    if (!email || !firestore) return;
    try {
      await firestore.collection("users").doc(email).set({
        email,
        displayName: user.displayName || "",
        wishlist: items,
        wishlistUpdatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.warn("Could not sync wishlist to Firestore:", err);
    }
  }

  items = loadLocal();

  const api = {
    getItems() {
      return items.slice();
    },
    has(productId) {
      const target = String(productId || "").trim();
      if (!target) return false;
      return items.some(item => item.id === target || item.productId === target);
    },
    async toggle(product) {
      const normalized = normalizeItem(product);
      if (!normalized) return false;
      const existingIdx = items.findIndex(item => item.id === normalized.id);
      let added = false;
      if (existingIdx >= 0) {
        items.splice(existingIdx, 1);
        added = false;
      } else {
        items.unshift(normalized);
        added = true;
      }
      saveLocal(items);
      emitChange();
      window.showToast?.(
        added ? `Added "${normalized.productName}" to wishlist` : `Removed "${normalized.productName}" from wishlist`,
        added ? "success" : "info"
      );
      await persistToFirestore();
      return added;
    },
    async remove(productId) {
      const target = String(productId || "").trim();
      if (!target) return false;
      const next = items.filter(item => item.id !== target && item.productId !== target);
      if (next.length === items.length) return false;
      items = next;
      saveLocal(items);
      emitChange();
      await persistToFirestore();
      return true;
    },
    async syncFromFirestore(user) {
      activeUser = user || null;
      const email = String(user?.email || "").trim();
      const firestore = getFirestoreDb();
      if (!email || !firestore) {
        emitChange();
        return items.slice();
      }
      try {
        const doc = await firestore.collection("users").doc(email).get();
        const remote = doc.exists && Array.isArray(doc.data()?.wishlist)
          ? doc.data().wishlist.map(normalizeItem).filter(Boolean)
          : [];
        const local = loadLocal();
        const mergedMap = new Map();
        remote.forEach(item => mergedMap.set(item.id, item));
        local.forEach(item => {
          if (!mergedMap.has(item.id)) mergedMap.set(item.id, item);
        });
        items = Array.from(mergedMap.values());
        saveLocal(items);
        if (local.length > 0 && items.length > remote.length) {
          await persistToFirestore();
        }
        emitChange();
      } catch (err) {
        console.warn("Could not load wishlist from Firestore:", err);
      }
      return items.slice();
    }
  };

  window.CSWishlist = api;

  if (window.firebase?.auth) {
    firebase.auth().onAuthStateChanged(user => {
      activeUser = user || null;
      if (user) api.syncFromFirestore(user);
      else emitChange();
    });
  }
})();

// ── Storefront Visitor & Page-View Tracker (signed-in & unsigned users) ──
(function initStorefrontVisitorTracker() {
  if (window.__csVisitLogged) return;
  const pathname = String(window.location.pathname || "/");
  if (/(?:^|\/)admin\.html$/i.test(pathname) || document.getElementById("admin-tools")) return;
  window.__csVisitLogged = true;

  const VISITOR_KEY = "cs_visitor_id";
  const SESSION_KEY = "cs_session_id";

  function makeId(prefix) {
    try {
      if (window.crypto?.randomUUID) return `${prefix}_${window.crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    } catch {}
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function getOrCreateStorageId(storage, key, prefix) {
    try {
      const existing = storage.getItem(key);
      if (existing && existing.length >= 6) return existing;
      const created = makeId(prefix);
      storage.setItem(key, created);
      return created;
    } catch {
      return makeId(prefix);
    }
  }

  function detectClientDetails() {
    const ua = String(navigator.userAgent || "");
    const lower = ua.toLowerCase();

    let deviceType = "Desktop";
    if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) deviceType = "Tablet";
    else if (/mobi|iphone|ipod|android/i.test(ua)) deviceType = "Mobile";

    let browser = "Other";
    if (/instagram/i.test(ua)) browser = "Instagram In-App";
    else if (/whatsapp/i.test(ua)) browser = "WhatsApp In-App";
    else if (/fban|fbav|fb_iab/i.test(ua)) browser = "Facebook In-App";
    else if (/messenger/i.test(ua)) browser = "Messenger In-App";
    else if (/snapchat/i.test(ua)) browser = "Snapchat In-App";
    else if (/bytedancewebview|tiktok|musical_ly/i.test(ua)) browser = "TikTok In-App";
    else if (/telegram/i.test(ua)) browser = "Telegram In-App";
    else if (/edg\//i.test(ua) || /edgios|edga/i.test(ua)) browser = "Edge";
    else if (/opr\/|opera/i.test(ua)) browser = "Opera";
    else if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) browser = "Chrome";
    else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
    else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) browser = "Safari";

    let os = "Other";
    if (/windows/i.test(ua)) os = "Windows";
    else if (/android/i.test(ua)) os = "Android";
    else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
    else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
    else if (/cros/i.test(ua)) os = "ChromeOS";
    else if (/linux/i.test(lower)) os = "Linux";

    return { deviceType, browser, os, userAgent: ua.slice(0, 400) };
  }

  function getFirestoreDb() {
    if (typeof db !== "undefined" && db && typeof db.collection === "function") return db;
    if (window.db && typeof window.db.collection === "function") return window.db;
    if (window.firebase?.firestore) return window.firebase.firestore();
    return null;
  }

  function buildPayload(user, visitId) {
    const search = String(window.location.search || "");
    const hash = String(window.location.hash || "");
    const params = new URLSearchParams(search);
    const details = detectClientDetails();
    let timezone = "";
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
    const screen = (window.screen && window.screen.width && window.screen.height)
      ? `${window.screen.width}x${window.screen.height}`
      : "";
    const isSignedIn = Boolean(user && (user.email || user.uid));
    return {
      visitId,
      visitorId: getOrCreateStorageId(window.localStorage, VISITOR_KEY, "anon"),
      sessionId: getOrCreateStorageId(window.sessionStorage, SESSION_KEY, "sess"),
      isSignedIn,
      userEmail: isSignedIn ? String(user.email || "").trim().toLowerCase() : "",
      userName: isSignedIn ? String(user.displayName || "").trim() : "",
      userUid: isSignedIn ? String(user.uid || "").trim() : "",
      pagePath: pathname.slice(0, 300),
      pageUrl: `${pathname}${search}${hash}`.slice(0, 600),
      pageQuery: search.slice(0, 400),
      pageTitle: String(document.title || "").trim().slice(0, 200),
      productId: String(params.get("id") || "").trim().slice(0, 120),
      referrer: String(document.referrer || "").trim().slice(0, 600),
      deviceType: details.deviceType,
      browser: details.browser,
      os: details.os,
      screen,
      language: String(navigator.language || "").slice(0, 40),
      timezone: String(timezone).slice(0, 80),
      userAgent: details.userAgent,
      visitedAt: new Date().toISOString()
    };
  }

  async function sendVisit(payload) {
    const workerUrl = String(
      window.PRODUCT_MARKETING_WORKER_URL || "https://creative-souls-product-marketing.creative-souls-3d.workers.dev"
    ).trim().replace(/\/+$/, "");
    if (workerUrl && typeof fetch === "function") {
      try {
        const response = await fetch(`${workerUrl}/track-visit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true
        });
        if (response.ok) return true;
      } catch {}
    }

    const firestore = getFirestoreDb();
    if (firestore) {
      try {
        const { visitId, ...data } = payload;
        await firestore.collection("site_visits").doc(visitId).set(data);
        return true;
      } catch {}
    }
    return false;
  }

  function scheduleRecord() {
    const visitId = makeId("visit");
    let sent = false;
    const flush = (user) => {
      if (sent) return;
      sent = true;
      sendVisit(buildPayload(user || null, visitId));
    };

    if (window.firebase?.auth) {
      let unsubscribe = null;
      const timer = setTimeout(() => {
        try { if (typeof unsubscribe === "function") unsubscribe(); } catch {}
        flush(window.firebase.auth().currentUser || null);
      }, 1200);
      try {
        unsubscribe = window.firebase.auth().onAuthStateChanged(user => {
          clearTimeout(timer);
          try { if (typeof unsubscribe === "function") unsubscribe(); } catch {}
          flush(user || null);
        });
        return;
      } catch {
        clearTimeout(timer);
      }
    }
    flush(null);
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", scheduleRecord, { once: true });
  } else {
    scheduleRecord();
  }
})();

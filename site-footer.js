(() => {
  // Ensure client UI theme applies on pages that don't load navigation.js (e.g. policies).
  // Defaults to the simple standard UI if the user has not chosen a theme.
  const isAdminPage = Boolean(
    document.getElementById("admin-tools") ||
    /(?:^|\/)admin\.html$/i.test(window.location.pathname || "")
  );
  if (!isAdminPage) {
    try {
      const savedTheme = localStorage.getItem("csClientTheme");
      if (savedTheme === "neobrutal") {
        document.documentElement.setAttribute("data-ui-theme", "neobrutal");
      } else {
        document.documentElement.removeAttribute("data-ui-theme");
      }
    } catch {
      document.documentElement.removeAttribute("data-ui-theme");
    }
  }

  const footer = document.querySelector("footer");
  if (!footer) return;

  footer.className = "site-footer";
  footer.innerHTML = `
    <div class="site-footer-inner">
      <section class="site-footer-contact" aria-label="Store contact details">
        <a class="site-footer-brand" href="index.html">Creative Souls <strong>3D</strong></a>
        <address>Andheri West, Mumbai,<br>Maharashtra, Pin-400053</address>
        <a href="mailto:hello.creative.souls3d@gmail.com">hello.creative.souls3d@gmail.com</a>
        <p class="site-footer-instagram-prompt">Questions or custom ideas? DM us on Instagram.</p>
        <a href="https://www.instagram.com/creative.souls3d/" target="_blank" rel="noopener noreferrer" aria-label="DM Creative Souls 3D on Instagram">Instagram: @creative.souls3d</a>
      </section>
      <nav class="site-footer-policies" aria-label="Our Store Policies">
        <h2>Links &amp; Policies</h2>
        <a href="affiliate.html">Join Affiliate Program</a>
        <a href="shipping-policy.html">Shipping Policy</a>
        <a href="return-refund-policy.html">Return Refund Policy</a>
        <a href="privacy-policy.html">Privacy Policy</a>
        <a href="terms-of-service.html">Terms of service</a>
      </nav>
    </div>
    <p class="site-footer-copyright">Creative Souls 3D &copy; ${new Date().getFullYear()} &bull; Personalized 3D Printed Art, Gifts & Keepsakes</p>
  `;
})();

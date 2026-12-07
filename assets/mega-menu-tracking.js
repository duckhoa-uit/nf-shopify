/**
 * Mega menu Phase 2 tracking: for every click on a menu entry carrying
 * data-menu-* attributes (desktop mega menu and mobile drawer), pushes a
 * `menu_click` event to the GTM dataLayer and publishes `nf:menu_click` to
 * Shopify Customer Events (for Custom Pixels), like nf-market-data-layer.
 * GTM/GA4 configuration is outside the theme.
 *
 * dataLayer event:
 *   { event: 'menu_click', menu_level: '1'|'2'|'3', menu_path: 'men/highlights/bestsellers',
 *     menu_position: '2'|'all', menu_text, menu_url, menu_device: 'desktop'|'mobile' }
 */
(function () {
  if (window.__megaMenuTracking) return;
  window.__megaMenuTracking = true;

  function visibleText(el) {
    const clone = el.cloneNode(true);
    for (const decoration of clone.querySelectorAll('[aria-hidden="true"], svg, img')) {
      decoration.remove();
    }
    return (clone.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100);
  }

  document.addEventListener(
    "click",
    function (event) {
      const el = event.target.closest?.("a[data-menu-path], summary[data-menu-path]");
      if (!el || !el.closest("header, header-drawer, .header-wrapper")) return;

      const data = {
        menu_level: el.getAttribute("data-menu-level") || "",
        menu_path: el.getAttribute("data-menu-path") || "",
        menu_position: el.getAttribute("data-menu-position") || "",
        menu_text: visibleText(el),
        menu_url: el.getAttribute("href") || "",
        menu_device: el.closest("header-drawer, .menu-drawer") ? "mobile" : "desktop",
      };

      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: "menu_click", ...data });

      // Same bridge as nf-market-data-layer: Custom Pixels run in a sandbox and
      // only see events published through Shopify.analytics.
      if (window.Shopify?.analytics && typeof window.Shopify.analytics.publish === "function") {
        window.Shopify.analytics.publish("nf:menu_click", data);
      }
    },
    true,
  );
})();

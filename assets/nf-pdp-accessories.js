(function () {
  if (customElements.get('nf-pdp-accessories')) return;

  const KEY = 'nf_ab_acc_1';
  const state = window.nfAcc || { mode: 'preview', group: '', preview: null };

  function track(event, data) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: event, nf_ab_acc: state.group || state.preview || '' }, data));
    if (!state.preview && typeof window.clarity === 'function') window.clarity('event', `${event}_pdp_accessories`);
  }

  // Draws the group once analytics is allowed. It applies from the next page, so nothing moves on this one.
  function drawGroup() {
    if (state.mode !== 'split' || state.preview || state.group) return;
    const privacy = window.Shopify && window.Shopify.customerPrivacy;
    if (!privacy || !privacy.analyticsProcessingAllowed || !privacy.analyticsProcessingAllowed()) return;
    try {
      if (!localStorage.getItem(KEY)) {
        localStorage.setItem(KEY, crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? 'b' : 'a');
      }
    } catch (e) {}
  }

  class NfPdpAccessories extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      this.ready = true;
      this.pageColors = JSON.parse(this.querySelector('[data-acc-page-colors]').textContent);
      this.savedGroup = this.dataset.cartGroup;
      this.showForColor();

      this.addEventListener('change', (event) => {
        event.stopPropagation();
        const row = event.target.closest('[data-acc-slot]');
        if (row) row.querySelector('[data-acc-size-error]').hidden = true;
      });
      this.addEventListener('click', (event) => {
        const button = event.target.closest('[data-acc-add]');
        if (button && !button.disabled) this.add(button);
      });

      this.unsubscribers = [];
      if (typeof subscribe === 'function') {
        this.unsubscribers.push(
          subscribe(PUB_SUB_EVENTS.variantChange, () => setTimeout(() => this.showForColor())),
          subscribe(PUB_SUB_EVENTS.cartUpdate, () => this.saveGroupInCart())
        );
      }
      if (Number(this.dataset.cartCount) > 0) this.saveGroupInCart();

      document.addEventListener('visitorConsentCollected', drawGroup);
      let tries = 0;
      (function wait() {
        drawGroup();
        if (state.mode === 'split' && tries++ < 10) setTimeout(wait, 500);
      })();

      if ('IntersectionObserver' in window) {
        this.observer = new IntersectionObserver(
          (entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            this.observer.disconnect();
            track('nf_aov_view', { nf_block: 'pdp_accessories' });
          },
          { threshold: 0.5 }
        );
        this.observer.observe(this);
      }
    }

    // Shows the first suggestion of each slot that fits the colour chosen on the page
    showForColor() {
      const form = document.getElementById(this.dataset.mainForm);
      const input = form && form.querySelector('[name="id"]');
      const color = input && this.pageColors[input.value];
      if (!color) return;
      const done = new Set();
      this.querySelectorAll('[data-acc-slot]').forEach((row) => {
        const colors = row.dataset.accColors;
        const fits = !done.has(row.dataset.accSlot) && (colors === '*' || colors.split(',').includes(color));
        row.hidden = !fits;
        if (fits) done.add(row.dataset.accSlot);
      });
    }

    // Saves the group with the order. Both groups are saved, also when the block is hidden.
    saveGroupInCart() {
      if (!state.group || this.savedGroup === state.group) return;
      this.savedGroup = state.group;
      fetch(`${window.routes.cart_update_url}.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ attributes: { _nf_ab_acc: state.group } }),
        keepalive: true,
      }).catch(() => {
        this.savedGroup = '';
      });
    }

    async add(button) {
      const row = button.closest('[data-acc-slot]');
      const select = row.querySelector('[data-acc-size]');
      const error = row.querySelector('[data-acc-error]');
      const id = Number(select ? select.value : button.dataset.variantId);
      error.hidden = true;
      if (!id) {
        row.querySelector('[data-acc-size-error]').hidden = false;
        select.focus();
        return;
      }
      const cart = document.querySelector('cart-notification');
      const body = { items: [{ id: id, quantity: 1 }] };
      if (cart) {
        body.sections = cart.getSectionsToRender().map((section) => section.id);
        body.sections_url = window.location.pathname;
      }
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      try {
        const response = await fetch(`${window.routes.cart_add_url}.js`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.description || data.message || 'cart add failed');
        track('nf_aov_add', { nf_block: 'pdp_accessories', nf_product_id: button.dataset.productId });
        if (!cart) {
          window.location = window.routes.cart_url;
          return;
        }
        if (typeof publish === 'function') {
          publish(PUB_SUB_EVENTS.cartUpdate, { source: 'nf-pdp-accessories', cartData: data });
        }
        cart.renderContents({ key: data.items[0].key, sections: data.sections });
      } catch (e) {
        error.hidden = false;
      } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    }

    disconnectedCallback() {
      (this.unsubscribers || []).forEach((unsubscribe) => unsubscribe());
      if (this.observer) this.observer.disconnect();
      this.ready = false;
    }
  }

  customElements.define('nf-pdp-accessories', NfPdpAccessories);
})();

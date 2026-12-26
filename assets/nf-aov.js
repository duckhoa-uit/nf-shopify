(function () {
  if (window.nfAovLoaded) return;
  window.nfAovLoaded = true;

  const ab = window.nfAb || {};
  const group = ab.groups ? `cart:${ab.groups.cart},set:${ab.groups.set}` : '';

  function track(event, data) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: event, nf_ab: group || ab.preview || '' }, data));
    trackClarity(event, data);
  }

  // Labels the Microsoft Clarity session with the groups and marks views and adds of the new blocks
  function trackClarity(event, data) {
    if (!group || typeof window.clarity !== 'function') return;
    if (event === 'nf_ab_exposure') window.clarity('set', `nf_ab_${data.nf_test}`, data.nf_group);
    else window.clarity('event', `${event}_${data.nf_block}`);
  }

  // Counts both groups on pages where a tested block exists, also when it is hidden for group a
  function trackExposure() {
    if (!group) return;
    const tests = new Set([...document.querySelectorAll('[data-nf-split]')].map((block) => block.dataset.nfSplit));
    tests.forEach((test) => track('nf_ab_exposure', { nf_test: test, nf_group: ab.groups[test] }));
  }

  // Saves the group with the order, next to the attributes the shop already sends
  function saveGroupInCart() {
    const holder = document.querySelector('[data-nf-cart-group]');
    if (!group || !holder || holder.dataset.nfCartCount === '0' || holder.dataset.nfCartGroup === group) return;
    fetch(`${window.routes.cart_update_url}.js`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ attributes: { _nf_ab: group } }),
      keepalive: true,
    }).catch(() => {});
  }

  function trackViews() {
    const blocks = document.querySelectorAll('[data-nf-aov-view]');
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          track('nf_aov_view', {
            nf_block: entry.target.dataset.nfAovView,
            nf_state: entry.target.dataset.nfAovState || '',
          });
        });
      },
      { threshold: 0.5 }
    );
    blocks.forEach((block) => observer.observe(block));
  }

  async function addItems(body) {
    const response = await fetch(`${window.routes.cart_add_url}.js`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.description || data.message || 'cart add failed');
    return data;
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-nf-addon]');
    if (!button || button.disabled) return;
    const error = button.closest('.nf-addons').querySelector('[data-nf-error]');
    error.hidden = true;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      await addItems({ items: [{ id: Number(button.dataset.variantId), quantity: 1 }] });
      track('nf_aov_add', { nf_block: 'cart_addons', nf_product_id: button.dataset.productId });
      window.location.reload();
    } catch (e) {
      error.hidden = false;
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });

  const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'];

  // Some translated size names use Cyrillic letters that look like Latin ones
  const CYRILLIC = { "\u041C": "M", "\u0425": "X", "\u0421": "C" };
  const plain = (size) => size.replace(/[\u041C\u0425\u0421]/g, (letter) => CYRILLIC[letter]).trim();

  function compareSizes(a, b) {
    const ia = SIZE_ORDER.indexOf(plain(a));
    const ib = SIZE_ORDER.indexOf(plain(b));
    if (ia > -1 && ib > -1) return ia - ib;
    return a.localeCompare(b, undefined, { numeric: true });
  }

  class NfCompleteSet extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      this.ready = true;
      this.variants = JSON.parse(this.querySelector('[data-set-variants]').textContent);
      this.ownVariants = JSON.parse(this.querySelector('[data-set-own-variants]').textContent);
      this.color = this.dataset.color;
      this.size = null;
      this.renderSizes();
      this.updateOwn();

      this.addEventListener('change', (event) => {
        event.stopPropagation();
        const input = event.target;
        if (input.name.startsWith('nf-set-color')) {
          this.color = input.value;
          this.querySelector('[data-set-color-name]').textContent = input.value;
          if (input.dataset.image) this.querySelector('[data-set-image]').src = input.dataset.image;
          this.renderSizes();
        } else {
          this.size = input.value;
          this.querySelector('[data-set-size-error]').hidden = true;
        }
      });
      this.querySelectorAll('[data-set-add]').forEach((button) => {
        button.addEventListener('click', () => this.add(button));
      });
      if (typeof subscribe === 'function') {
        this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, () => setTimeout(() => this.updateOwn()));
      }
    }

    get ownInput() {
      const form = document.getElementById(this.dataset.mainForm);
      return form && form.querySelector('[name="id"]');
    }

    updateOwn() {
      const input = this.ownInput;
      this.querySelector('[data-set-own]').textContent = (input && this.ownVariants[input.value]) || '';
      this.querySelector('[data-set-add="both"]').disabled = !input || !input.value || input.disabled;
    }

    renderSizes() {
      const holder = this.querySelector('[data-set-sizes]');
      const options = this.variants
        .filter((variant) => variant.color === this.color)
        .sort((a, b) => compareSizes(a.size, b.size));
      if (!options.some((variant) => variant.size === this.size && variant.available)) this.size = null;
      if (options.length === 1 && options[0].available) this.size = options[0].size;
      holder.replaceChildren(
        ...options.map((variant) => {
          const label = document.createElement('label');
          label.className = 'nf-set__size';
          const input = document.createElement('input');
          input.type = 'radio';
          input.className = 'visually-hidden';
          input.name = `nf-set-size-${this.dataset.partnerId}`;
          input.value = variant.size;
          input.disabled = !variant.available;
          input.checked = variant.size === this.size;
          const text = document.createElement('span');
          text.textContent = variant.size;
          label.append(input, text);
          return label;
        })
      );
    }

    async add(button) {
      const sizeError = this.querySelector('[data-set-size-error]');
      const error = this.querySelector('[data-nf-error]');
      error.hidden = true;
      const partner = this.variants.find(
        (variant) => variant.color === this.color && variant.size === this.size && variant.available
      );
      if (!partner) {
        sizeError.hidden = false;
        const first = this.querySelector('[data-set-sizes] input:not(:disabled)');
        if (first) first.focus();
        return;
      }
      const both = button.dataset.setAdd === 'both';
      const items = [{ id: partner.id, quantity: 1 }];
      if (both) items.push({ id: Number(this.ownInput.value), quantity: 1 });

      const cart = document.querySelector('cart-notification');
      const body = { items };
      if (cart) {
        body.sections = cart.getSectionsToRender().map((section) => section.id);
        body.sections_url = window.location.pathname;
      }
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      try {
        const data = await addItems(body);
        track('nf_aov_add', {
          nf_block: 'complete_set',
          nf_mode: both ? 'both' : 'partner',
          nf_product_id: this.dataset.partnerId,
        });
        if (!cart) {
          window.location = window.routes.cart_url;
          return;
        }
        const added = data.items.find((item) => item.variant_id === partner.id) || data.items[0];
        if (typeof publish === 'function') {
          publish(PUB_SUB_EVENTS.cartUpdate, { source: 'nf-complete-set', cartData: data });
        }
        cart.renderContents({ key: added.key, sections: data.sections });
      } catch (e) {
        error.hidden = false;
      } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    }

    disconnectedCallback() {
      if (this.unsubscribe) this.unsubscribe();
      this.ready = false;
    }
  }

  function start() {
    trackExposure();
    trackViews();
    saveGroupInCart();
  }

  if (!customElements.get('nf-complete-set')) customElements.define('nf-complete-set', NfCompleteSet);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

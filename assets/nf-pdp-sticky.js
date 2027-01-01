/* nf-pdp-sticky.js - mobile sticky add-to-cart bar on the product page */
(function () {
  if (window.__nfStickyAtc) return;
  window.__nfStickyAtc = true;

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var info = document.querySelector('.product-info-container') ||
               document.querySelector('.product__info-container');
    if (!info) return;
    var real = info.querySelector('.product-form__submit');
    if (!real) return;

    var mq = window.matchMedia('(max-width: 749px)');

    var bar = document.createElement('div');
    bar.className = 'nf-sticky-atc';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML =
      '<span class="nf-sticky-atc__price">' +
      '<span class="nf-sticky-atc__now"></span>' +
      '<span class="nf-sticky-atc__was"></span></span>' +
      '<button type="button" class="nf-sticky-atc__btn"></button>';
    document.body.appendChild(bar);

    var now = bar.querySelector('.nf-sticky-atc__now');
    var was = bar.querySelector('.nf-sticky-atc__was');
    var btn = bar.querySelector('.nf-sticky-atc__btn');

    /* hidden helper labels must not leak into the bar */
    function clean(node) {
      if (!node) return '';
      var c = node.cloneNode(true);
      var junk = c.querySelectorAll(
        '.visually-hidden,.visually-hidden--inline,.sr-only,[hidden],[aria-hidden="true"]'
      );
      for (var i = 0; i < junk.length; i++) junk[i].remove();
      return (c.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function sync() {
      var box = info.querySelector('.product-price-container');
      var n = clean(box && box.querySelector('.current-price'));
      var w = clean(box && box.querySelector('.original-price'));
      now.textContent = n;
      was.textContent = w && w !== n ? w : '';
      var label = clean(real);
      if (label) btn.textContent = label;
      btn.disabled = !!real.disabled;
    }

    function toggle(on) {
      if (on === bar.classList.contains('is-on')) return;
      bar.classList.toggle('is-on', on);
      document.documentElement.classList.toggle('nf-sticky-on', on);
      bar.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (on) {
        document.documentElement.style.setProperty('--nf-sticky-h', bar.offsetHeight + 'px');
        sync();
      }
    }

    btn.addEventListener('click', function () {
      if (real.disabled) return;
      real.click();
    });

    var io = new IntersectionObserver(function (entries) {
      var e = entries[0];
      var scrolledPast = !e.isIntersecting && e.boundingClientRect.top < 0;
      toggle(mq.matches && scrolledPast);
    }, { threshold: 0 });
    io.observe(real);

    /* the buybox re-renders on variant change: keep the target and the text current */
    var mo = new MutationObserver(function () {
      var fresh = info.querySelector('.product-form__submit');
      if (fresh && fresh !== real) {
        io.unobserve(real);
        real = fresh;
        io.observe(real);
      }
      if (bar.classList.contains('is-on')) sync();
    });
    mo.observe(info, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['disabled', 'class']
    });

    var onMq = function () { if (!mq.matches) toggle(false); };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    else if (mq.addListener) mq.addListener(onMq);

    sync();
  });
})();

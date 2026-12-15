// Smooth scrolling with Locomotive Scroll v5 (Lenis underneath).
// The page keeps its native scrollbar, sticky header and scroll-padding-top, so everything
// below is progressive enhancement: without this file, the library or JavaScript the browser
// scrolls natively, and CSS `scroll-behavior: smooth` still animates in-page links.
(() => {
  if (typeof LocomotiveScroll !== 'function') return;

  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  let scroller = null;

  // Longer jumps take a little longer, within a comfortable range (seconds).
  const durationFor = distance => Math.min(1.9, Math.max(0.9, 0.8 + Math.abs(distance) / innerHeight * 0.12));
  const easeOut = t => 1 - Math.pow(1 - t, 4);

  // Native fragment navigation also moves the keyboard starting point; Lenis does not,
  // so do it by hand. The target is not interactive, so it gets no visible focus ring.
  function focusTarget(el) {
    if (!el.hasAttribute('tabindex') && !el.matches('a[href],button,input,select,textarea,[contenteditable]')) {
      el.setAttribute('tabindex', '-1');
      el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
    }
    el.focus({ preventScroll: true });
  }

  function onClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest?.('a[href]');
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (!url.hash || url.href.split('#')[0] !== location.href.split('#')[0]) return;   // other page: let the browser navigate
    let id;
    try { id = decodeURIComponent(url.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;

    e.preventDefault();
    const distance = target.getBoundingClientRect().top;
    scroller.scrollTo(target, { duration: durationFor(distance), easing: easeOut });
    if (url.hash !== location.hash) {
      try { history.pushState(null, '', url.hash); } catch { /* some file:// origins refuse; the scroll still works */ }
    }
    focusTarget(target);
  }

  function enable() {
    if (scroller) return;
    scroller = new LocomotiveScroll({
      lenisOptions: {
        lerp: 0.1,                 // wheel smoothing
        smoothWheel: true,
        allowNestedScroll: true,   // the open mobile menu, textareas and the like keep their own scrolling
        anchors: false             // handled by onClick above, which also manages focus and the URL
      }
    });
    document.addEventListener('click', onClick);
  }

  function disable() {
    if (!scroller) return;
    document.removeEventListener('click', onClick);
    scroller.destroy();
    scroller = null;
  }

  // Touch keeps its native momentum scrolling (Lenis does not take over touch input by default),
  // and anyone who asks for reduced motion gets no smoothing at all.
  const sync = () => reducedQuery.matches ? disable() : enable();
  reducedQuery.addEventListener('change', sync);
  sync();
})();

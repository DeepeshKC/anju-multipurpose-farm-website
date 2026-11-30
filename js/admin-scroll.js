// Admin dashboard should open at the beginning, not a restored lower section.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // Reset after initial layout; do not reset when saving or navigating inside the CMS.
    let initialScrollReset = false;
    function resetInitialScroll() {
      if (initialScrollReset || location.hash) return;
      initialScrollReset = true;
      window.scrollTo(0, 0);
      requestAnimationFrame(() => window.scrollTo(0, 0));
    }
    window.addEventListener('load', resetInitialScroll, { once: true });
    window.addEventListener('pageshow', resetInitialScroll, { once: true });
  

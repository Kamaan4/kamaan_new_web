type WindowWithST = Window & { ScrollTrigger?: { getAll?: () => Array<{ kill: () => void }>; clearScrollMemory?: (mode?: string) => void } };

/**
 * Clears GSAP / Lenis / body chrome that can survive a route change and leave the next screen
 * unreadable (pinned scroll, fullscreen body class, extra padding, etc.).
 *
 * Accesses ScrollTrigger via window so GSAP is not pulled into the main bundle —
 * it only loads with the kamaanMainPage dynamic chunk.
 */
export function purgeSpaScrollSurface(): void {
  document.body.classList.remove('is-gsap-fullscreen-active');
  document.documentElement.classList.remove('lenis', 'lenis-scrolling');

  try {
    const ST = (window as WindowWithST).ScrollTrigger;
    if (ST) {
      ST.getAll?.().forEach((st) => st.kill());
      ST.clearScrollMemory?.('manual');
    }
  } catch {
    /* ignore — ScrollTrigger not yet loaded on this session */
  }

  document.body.style.paddingBottom = '';
  document.body.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('overflow');

  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

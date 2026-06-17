type ScrollTriggerLike = {
  getAll?: () => Array<{ kill: () => void }>;
  clearScrollMemory?: (mode?: string) => void;
  scrollerProxy?: (target: Element, vars: Record<string, unknown>) => void;
};

type WindowWithST = Window & { ScrollTrigger?: ScrollTriggerLike };

/** Restore native window scroll after Lenis scrollerProxy (SPA route changes). */
export function resetNativeScrollProxy(): void {
  const ST = (window as WindowWithST).ScrollTrigger;
  if (!ST?.scrollerProxy) return;

  ST.scrollerProxy(document.documentElement, {
    scrollTop(value?: number) {
      if (arguments.length) {
        window.scrollTo(0, value!);
      }
      return window.scrollY ?? document.documentElement.scrollTop ?? 0;
    },
    getBoundingClientRect() {
      return {
        top: 0,
        left: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      };
    },
  });
}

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
      resetNativeScrollProxy();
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

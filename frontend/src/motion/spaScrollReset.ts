import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Clears GSAP / Lenis / body chrome that can survive a route change and leave the next screen
 * unreadable (pinned scroll, fullscreen body class, extra padding, etc.).
 */
export function purgeSpaScrollSurface(): void {
  document.body.classList.remove('is-gsap-fullscreen-active');
  document.documentElement.classList.remove('lenis', 'lenis-scrolling');

  try {
    ScrollTrigger.getAll().forEach((st) => st.kill());
  } catch {
    /* ignore */
  }
  try {
    const ST = ScrollTrigger as unknown as { clearScrollMemory?: (mode?: string) => void };
    if (typeof ST.clearScrollMemory === 'function') {
      ST.clearScrollMemory('manual');
    }
  } catch {
    /* ignore */
  }

  document.body.style.paddingBottom = '';
  document.body.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('overflow');

  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

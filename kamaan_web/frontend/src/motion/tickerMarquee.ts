/**
 * Hero brand-strip marquee, driven by GSAP rather than a CSS keyframe.
 *
 * The page already runs a continuous GSAP/Lenis rAF loop; piggy-backing on it keeps
 * the strip scrolling on iOS, where a pure-CSS `animation` stalls under heavy main-thread
 * load or in Low Power Mode (the "frozen on one name" report).
 *
 * The track holds several identical `.ticker-set` copies. Animating x from 0 to one
 * set-width and repeating wraps seamlessly because every set is identical.
 */
import { gsap } from '@/motion/gsapSetup';

const PX_PER_SEC = 60;

export function initTickerMarquee(track: HTMLElement): () => void {
  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return () => {};

  let tween: gsap.core.Tween | null = null;
  let cancelled = false;

  const build = () => {
    if (cancelled) return;
    tween?.kill();
    tween = null;
    gsap.set(track, { x: 0 });
    const firstSet = track.querySelector<HTMLElement>('.ticker-set');
    const setWidth = firstSet ? firstSet.getBoundingClientRect().width : 0;
    if (!(setWidth > 0)) return;
    tween = gsap.to(track, {
      x: -setWidth,
      duration: setWidth / PX_PER_SEC,
      ease: 'none',
      repeat: -1,
    });
  };

  build();

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(build, 200);
  };
  window.addEventListener('resize', onResize);

  // Web fonts change glyph widths after first paint — rebuild so the loop stays seamless.
  if (typeof document !== 'undefined' && 'fonts' in document) {
    document.fonts.ready
      .then(() => {
        if (!cancelled) build();
      })
      .catch(() => {});
  }

  return () => {
    cancelled = true;
    window.clearTimeout(resizeTimer);
    window.removeEventListener('resize', onResize);
    tween?.kill();
    tween = null;
    gsap.set(track, { clearProps: 'transform' });
  };
}

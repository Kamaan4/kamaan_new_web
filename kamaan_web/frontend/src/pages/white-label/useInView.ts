import { useEffect, useRef, useState } from 'react';

/**
 * Small IntersectionObserver hook for scroll-triggered motion.
 * `once` (default true) keeps the element "in view" after the first trigger.
 *
 * Fast-scroll safety net: an IntersectionObserver can miss an element that is
 * flung past between samples (especially with a high `threshold`), leaving its
 * reveal animation stuck in the pre-animation state. For `once` elements we also
 * watch scroll/resize and reveal as soon as the element has crossed the trigger
 * line — so a quick scroll can never leave content hidden. The fallback only ever
 * reveals (never hides) and removes itself once the element is shown.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(opts?: {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const once = opts?.once ?? true;
    const threshold = opts?.threshold ?? 0.3;
    let revealed = false;
    let scrollRaf = 0;
    let onScroll: (() => void) | null = null;

    const cleanupFallback = () => {
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
      if (onScroll) {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        onScroll = null;
      }
    };

    /** Element is on screen, or already scrolled past the point where it should have shown. */
    const isPastTriggerLine = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 0;
      return r.bottom > 0 && r.top < vh * (1 - Math.min(Math.max(threshold, 0), 0.95));
    };

    const reveal = () => {
      revealed = true;
      setInView(true);
      cleanupFallback();
      obs.unobserve(el);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setInView(true);
            if (once) reveal();
          } else if (!once) {
            setInView(false);
          }
        }
      },
      { threshold, rootMargin: opts?.rootMargin },
    );
    obs.observe(el);

    if (once) {
      const check = () => {
        scrollRaf = 0;
        if (!revealed && isPastTriggerLine()) reveal();
      };
      onScroll = () => {
        if (scrollRaf) return;
        scrollRaf = requestAnimationFrame(check);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      // Catch elements already in/past view at mount.
      if (isPastTriggerLine()) reveal();
    }

    return () => {
      obs.disconnect();
      cleanupFallback();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ref, inView };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

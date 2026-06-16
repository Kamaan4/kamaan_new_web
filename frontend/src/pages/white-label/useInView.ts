import { useEffect, useRef, useState } from 'react';

/**
 * Small IntersectionObserver hook for scroll-triggered motion.
 * `once` (default true) keeps the element "in view" after the first trigger.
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
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setInView(true);
            if (once) obs.unobserve(el);
          } else if (!once) {
            setInView(false);
          }
        }
      },
      { threshold: opts?.threshold ?? 0.3, rootMargin: opts?.rootMargin },
    );
    obs.observe(el);
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ref, inView };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

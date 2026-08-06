import { useEffect, useRef } from 'react';

/** Same client roster as the homepage hero ticker — keep both lists in sync. */
function TickerItems() {
  return (
    <>
      <span>Helvetic Padel Series</span>
      <span className="dot">·</span>
      <span>Digital Aura</span>
      <span className="dot">·</span>
      <span>Maraya Rituals</span>
      <span className="dot">·</span>
      <span>Amena</span>
      <span className="dot">·</span>
      <span>Interior Moderna</span>
      <span className="dot">·</span>
      <span>Wasssl</span>
      <span className="dot">·</span>
      <span>Shaal</span>
      <span className="dot">·</span>
      <span>EbbnFlow</span>
      <span className="dot">·</span>
    </>
  );
}

/**
 * Self-contained brand-name ticker (no `.reveal` class — that fade-in only
 * activates on routes rendered inside RootLayout's GSAP/IntersectionObserver
 * setup, so pages outside it, like standalone landing pages, must skip it).
 */
export function BrandTicker() {
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let dispose: (() => void) | null = null;
    let cancelled = false;
    void import('@/motion/tickerMarquee').then((m) => {
      if (cancelled) return;
      dispose = m.initTickerMarquee(track);
    });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return (
    <div className="ticker-wrap">
      <div className="ticker-track" ref={trackRef}>
        <div className="ticker-set">
          <TickerItems />
        </div>
        <div className="ticker-set" aria-hidden="true">
          <TickerItems />
        </div>
        <div className="ticker-set" aria-hidden="true">
          <TickerItems />
        </div>
        <div className="ticker-set" aria-hidden="true">
          <TickerItems />
        </div>
      </div>
    </div>
  );
}

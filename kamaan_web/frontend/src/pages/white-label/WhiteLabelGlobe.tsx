import { useEffect, useRef } from 'react';
import type { GlobeColors, GlobeHandle } from './globe/createGlobe';

/**
 * Hero globe. The heavy three.js code is loaded on demand (dynamic import), so it
 * only ships on this page and never weighs down the rest of the site.
 */
export function WhiteLabelGlobe({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let handle: GlobeHandle | null = null;
    let cancelled = false;

    // Off-brand "silver Earth" palette to match the reference (greyscale, metallic).
    const colors: GlobeColors = {
      land: '#ececf0',
      ocean: '#e0e0e6',
      bg: '#ececee',
      sparkle: '#ff4d1c', // brand Signal Orange
    };

    import('./globe/createGlobe')
      .then(async ({ createGlobe }) => {
        if (cancelled || !canvasRef.current) return;
        const made = await createGlobe(canvasRef.current, colors);
        if (cancelled) {
          made.dispose();
          return;
        }
        handle = made;
        // createGlobe paints its first frame before resolving, so it is safe to
        // fade the canvas in now — the globe is already on the canvas.
        canvasRef.current?.classList.add('is-ready');
      })
      .catch((err) => {
        // A failed globe must never blank the hero — the copy still stands on its own.
        console.error('[white-label] globe failed to load', err);
      });

    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

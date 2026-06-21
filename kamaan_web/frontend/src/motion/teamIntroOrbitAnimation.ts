/**
 * 3D orbit RAF for `.team-intro-card` figures inside `#team-intro-orbit`.
 * Shared by static HTML (kamaanMainPage) and React HomePage so we never imperatively
 * replace children React owns.
 */
const MAX_CARD_SCALE = 1.12;
const MAX_CARD_SCALE_NARROW = 0.9;
const ORBIT_EDGE_BUFFER = 14;
const MOBILE_MAX_CARD_Z = 4;

function getMaxCardHalfExtent(cards: HTMLElement[], isNarrow: boolean): number {
  const scaleCap = isNarrow ? MAX_CARD_SCALE_NARROW : MAX_CARD_SCALE;
  let maxHalf = 0;
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    const w = rect.width || card.offsetWidth;
    const h = rect.height || card.offsetHeight;
    if (!w && !h) continue;
    maxHalf = Math.max(maxHalf, (Math.max(w, h) * scaleCap) / 2);
  }
  return maxHalf || (isNarrow ? 40 : 72);
}

export function startTeamIntroOrbitAnimation(orbitEl: HTMLElement): () => void {
  const orbitCards = Array.from(orbitEl.querySelectorAll<HTMLElement>('.team-intro-card'));
  if (!orbitCards.length) return () => {};

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return () => {};

  // Stage gives us spare vertical room so the ring can sit *outside* the two title
  // lines instead of being squeezed inside the short headline box (esp. on mobile).
  const stageEl =
    (orbitEl.closest('.team-intro-stage') as HTMLElement | null) ||
    (orbitEl.closest('.team-intro-section') as HTMLElement | null);

  let rafId = 0;
  let cancelled = false;

  const update3DOrbit = (timeMs: number) => {
    if (cancelled) return;
    const t = timeMs * 0.001;
    const width = orbitEl.clientWidth || 1;
    const height = orbitEl.clientHeight || 1;
    const isNarrow = width <= 820;
    const cardHalf = getMaxCardHalfExtent(orbitCards, isNarrow);

    // On-screen ellipse (X–Y plane) that encircles "OVER VOLUME".
    // Horizontal: inset within the headline width (the binding constraint on narrow
    // screens) so cards never run off the sides.
    // Vertical: ring sits just outside the two title lines, using the stage's spare
    // height, but clamped so cards stay inside the section on every viewport.
    const rxMin = isNarrow ? 36 : 64;
    const ryMin = isNarrow ? 36 : 64;
    const stageH = stageEl ? stageEl.clientHeight || height : height;

    const rx = Math.max(rxMin, width / 2 - cardHalf - ORBIT_EDGE_BUFFER);

    const vMargin = isNarrow ? 8 : 16;
    const ryDesired = height / 2 + cardHalf * 0.9 + vMargin;
    const rySafe = Math.max(ryMin, stageH / 2 - cardHalf - ORBIT_EDGE_BUFFER);
    // Keep the ring from collapsing into a flat band, but never overflow the stage.
    const ryFloor = Math.min(rx * (isNarrow ? 0.78 : 0.55), rySafe);
    const ry = Math.max(ryFloor, Math.min(ryDesired, rySafe));

    // Subtle depth so cards passing the bottom read closer (in front) than the top.
    const rzDepth = isNarrow ? Math.min(width * 0.12, 60) : Math.min(width * 0.18, 200);
    const scaleMin = isNarrow ? 0.62 : 0.78;
    const scaleRange = isNarrow ? 0.28 : 0.34;

    orbitCards.forEach((card) => {
      const base = Number(card.getAttribute('data-base-angle') || 0);
      const speed = Number(card.getAttribute('data-speed') || 0.18);
      const a = ((base + t * speed * 80) * Math.PI) / 180;

      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;

      // depth: 0 at the top of the ring, 1 at the bottom → bottom cards lean toward viewer.
      const depth = (Math.sin(a) + 1) / 2;
      const z = (depth - 0.5) * 2 * rzDepth;
      const scale = scaleMin + depth * scaleRange;
      const alpha = isNarrow ? 0.5 + depth * 0.45 : 0.62 + depth * 0.38;
      const zIndex = isNarrow
        ? Math.min(MOBILE_MAX_CARD_Z, 2 + Math.round(depth * 2))
        : 6 + Math.round(depth * 44);
      const tilt = Number((card.style.getPropertyValue('--tilt') || '0deg').replace('deg', '')) || 0;
      const localRotate = tilt + (0.5 - depth) * 8;

      card.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateZ(${localRotate.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = String(Math.min(1, alpha));
      card.style.zIndex = String(zIndex);
    });

    rafId = requestAnimationFrame(update3DOrbit);
  };

  rafId = requestAnimationFrame(update3DOrbit);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

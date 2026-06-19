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

  let rafId = 0;
  let cancelled = false;

  const update3DOrbit = (timeMs: number) => {
    if (cancelled) return;
    const t = timeMs * 0.001;
    const width = orbitEl.clientWidth || 1;
    const height = orbitEl.clientHeight || 1;
    const countBoost = Math.max(0, orbitCards.length - 6);
    const isNarrow = width <= 820;
    const rxMin = isNarrow ? 56 : 200;
    const rxCap = isNarrow ? Math.min(width * 0.34, 130) : 920;
    const rxDesired = Math.max(
      rxMin,
      Math.min(width * ((isNarrow ? 0.46 : 0.62) + countBoost * 0.028), rxCap)
    );
    const cardHalf = getMaxCardHalfExtent(orbitCards, isNarrow);
    const rxSafe = Math.max(rxMin, width / 2 - cardHalf - ORBIT_EDGE_BUFFER);
    const rx = Math.min(rxDesired, rxSafe);
    const rzCap = isNarrow ? Math.min(width * 0.18, 90) : 320;
    const rz = Math.max(isNarrow ? 44 : 120, Math.min(width * ((isNarrow ? 0.22 : 0.28) + countBoost * 0.013), rzCap));
    const ySwing = Math.min(isNarrow ? 12 : 18, Math.max(6, height * (isNarrow ? 0.03 : 0.04)));
    const ySafe = Math.max(0, height / 2 - cardHalf - ORBIT_EDGE_BUFFER);
    const yAmp = Math.min(ySwing, ySafe);
    const orbitYOffset = isNarrow ? Math.min(56, height * 0.1) : 0;
    const scaleMin = isNarrow ? 0.58 : 0.74;
    const scaleRange = isNarrow ? 0.3 : 0.38;

    orbitCards.forEach((card) => {
      const base = Number(card.getAttribute('data-base-angle') || 0);
      const speed = Number(card.getAttribute('data-speed') || 0.18);
      const a = ((base + t * speed * 80) * Math.PI) / 180;

      const x = Math.cos(a) * rx;
      const z = Math.sin(a) * rz;
      const y = Math.sin(a * 1.45) * yAmp + orbitYOffset;

      const depth = (z + rz) / (2 * rz);
      const scale = scaleMin + depth * scaleRange;
      const alpha = isNarrow ? 0.42 + depth * 0.48 : 0.5 + depth * 0.6;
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

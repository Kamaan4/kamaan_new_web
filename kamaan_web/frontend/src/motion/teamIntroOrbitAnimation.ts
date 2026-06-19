/**
 * 3D orbit RAF for `.team-intro-card` figures inside `#team-intro-orbit`.
 * Shared by static HTML (kamaanMainPage) and React HomePage so we never imperatively
 * replace children React owns.
 */
const MAX_CARD_SCALE = 1.12;
const ORBIT_EDGE_BUFFER = 14;

function getMaxCardHalfExtent(cards: HTMLElement[]): number {
  let maxHalf = 0;
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    const w = rect.width || card.offsetWidth;
    const h = rect.height || card.offsetHeight;
    if (!w && !h) continue;
    maxHalf = Math.max(maxHalf, (Math.max(w, h) * MAX_CARD_SCALE) / 2);
  }
  return maxHalf || 72;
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
    const isNarrow = width <= 720;
    const rxMin = isNarrow ? 80 : 200;
    const rxCap = isNarrow ? Math.min(width * 0.42, 180) : 920;
    const rxDesired = Math.max(rxMin, Math.min(width * (0.62 + countBoost * 0.028), rxCap));
    const cardHalf = getMaxCardHalfExtent(orbitCards);
    const rxSafe = Math.max(rxMin, width / 2 - cardHalf - ORBIT_EDGE_BUFFER);
    const rx = Math.min(rxDesired, rxSafe);
    const rzCap = isNarrow ? Math.min(width * 0.22, 120) : 320;
    const rz = Math.max(isNarrow ? 60 : 120, Math.min(width * (0.28 + countBoost * 0.013), rzCap));
    const ySwing = Math.min(18, Math.max(8, height * 0.04));
    const ySafe = Math.max(0, height / 2 - cardHalf - ORBIT_EDGE_BUFFER);
    const yAmp = Math.min(ySwing, ySafe);

    orbitCards.forEach((card) => {
      const base = Number(card.getAttribute('data-base-angle') || 0);
      const speed = Number(card.getAttribute('data-speed') || 0.18);
      const a = ((base + t * speed * 80) * Math.PI) / 180;

      const x = Math.cos(a) * rx;
      const z = Math.sin(a) * rz;
      const y = Math.sin(a * 1.45) * yAmp;

      const depth = (z + rz) / (2 * rz);
      const scale = 0.74 + depth * 0.38;
      const alpha = 0.5 + depth * 0.6;
      const zIndex = 6 + Math.round(depth * 44);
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

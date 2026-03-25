/**
 * Griflan-style wireframe hemispheres: top dome + bottom bowl framing center copy.
 * World Y is up (positive = toward top of screen in project()).
 */
(function () {
  'use strict';

  const section = document.querySelector('.wire-sphere-section');
  const sticky = section && section.querySelector('.wire-sphere-sticky');
  const canvas = document.getElementById('wire-sphere-canvas');
  if (!section || !sticky || !canvas) return;

  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let dpr = 1;

  let scrollProgress = 0;
  let time = 0;
  /** Smoothed scroll (0–1) for rotation — avoids jerk from scrub jumps / scrollDelta spikes */
  let smoothedScrollRot = 0;
  /** Smoothed merge so wire count does not flicker every frame */
  let smoothedMerge = 0.5;
  let lastFrameTs = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = sticky.getBoundingClientRect();
    w = Math.max(1, Math.floor(rect.width));
    h = Math.max(1, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(x, y, z) {
    const camZ = 980;
    const fl = 700;
    const denom = z + camZ;
    if (denom < 40) return null;
    const s = fl / denom;
    return { x: w * 0.5 + x * s, y: h * 0.5 - y * s, s };
  }

  function rotateY(x, z, a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { x: x * c + z * s, z: -x * s + z * c };
  }

  /**
   * Oblate cap: larger horizontal diameter (R), lower profile (verticalScale on y).
   * Reads more “longitudinal” — meridians sweep wide, shallow vertical depth.
   */
  function sphericalPoint(phi, theta, R, verticalScale) {
    const vs = verticalScale == null ? 1 : verticalScale;
    return {
      x: R * Math.sin(phi) * Math.cos(theta),
      y: vs * R * Math.cos(phi),
      z: R * Math.sin(phi) * Math.sin(theta)
    };
  }

  /**
   * Top: southern cap of sphere centered ABOVE midline (opens downward). phi in [pi/2, pi].
   * Bottom: northern cap of sphere centered BELOW midline (opens upward). phi in [0, pi/2].
   */
  function drawCap(yCenter, R, isTop, rotY, merge, hueOffset, meridians, parallels, verticalScale) {
    const mergeClamped = Math.max(0, Math.min(1, merge));
    /* Full cap to pole so meridians always meet (merge only affects parallels / density) */
    const phiMin = isTop ? Math.PI / 2 : 0;
    const phiMax = isTop ? Math.PI : Math.PI / 2;
    const stepsLat = Math.max(14, Math.floor(18 + (1 - mergeClamped) * 14));

    const drawMeridian = (theta) => {
      ctx.beginPath();
      let first = true;
      for (let i = 0; i <= stepsLat; i++) {
        const t = i / stepsLat;
        const phi = phiMin + t * (phiMax - phiMin);
        const p0 = sphericalPoint(phi, theta, R, verticalScale);
        const rz = rotateY(p0.x, p0.z, rotY);
        const p = project(rz.x, yCenter + p0.y, rz.z);
        if (!p) continue;
        if (first) {
          ctx.moveTo(p.x, p.y);
          first = false;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      if (!first) ctx.stroke();
    };

    const drawParallel = (phi) => {
      ctx.beginPath();
      let first = true;
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const theta = (i / segs) * Math.PI * 2 + rotY * 0.28;
        const p0 = sphericalPoint(phi, theta, R, verticalScale);
        const rz = rotateY(p0.x, p0.z, rotY);
        const p = project(rz.x, yCenter + p0.y, rz.z);
        if (!p) continue;
        if (first) {
          ctx.moveTo(p.x, p.y);
          first = false;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      if (!first) {
        ctx.closePath();
        ctx.stroke();
      }
    };

    for (let m = 0; m < meridians; m++) {
      const theta = (m / meridians) * Math.PI * 2;
      const hue = 275 + ((hueOffset + m * 5 + time * 32) % 65);
      ctx.strokeStyle = `hsla(${hue}, 90%, 62%, 0.88)`;
      ctx.lineWidth = 1.1;
      drawMeridian(theta);
    }

    /* Parallels: full latitude range; merge only changes spacing feel */
    const innerLo = phiMin + 0.03;
    const innerHi = phiMax - 0.04;
    const pStep = Math.max((innerHi - innerLo) / Math.max(1, parallels - 1), 0.035);
    for (let k = 0; k < parallels; k++) {
      const phi = innerLo + k * pStep;
      if (phi >= innerHi) break;
      const hue = 285 + ((k * 14 + time * 26) % 55);
      ctx.strokeStyle = `hsla(${hue}, 85%, 56%, 0.52)`;
      ctx.lineWidth = 0.85;
      drawParallel(phi);
    }

    /* Closed rim at equator: top cap opens at φ=π/2 (phiMin), bottom cap at φ=π/2 (phiMax) */
    const rimPhi = isTop ? phiMin + 0.002 : phiMax - 0.002;
    ctx.strokeStyle = 'hsla(288, 88%, 58%, 0.65)';
    ctx.lineWidth = 1;
    drawParallel(rimPhi);
  }

  function frame(ts) {
    const now = ts != null ? ts : performance.now();
    const dt = lastFrameTs ? Math.min(0.05, (now - lastFrameTs) / 1000) : 1 / 60;
    lastFrameTs = now;
    time += dt;

    /* Wider diameter (horizontal), shallow height (oblate y) */
    const R = Math.min(w, h) * 0.62;
    const verticalScale = 0.38;

    const mergeTarget =
      0.32 +
      0.38 * Math.sin(scrollProgress * Math.PI * 5) +
      0.25 * Math.abs(Math.sin(scrollProgress * Math.PI * 2.5));
    const mergeClamped = Math.max(0.06, Math.min(0.96, mergeTarget));
    /* Ease toward target — higher = snappier but still smooth */
    const mergeLerp = 1 - Math.exp(-dt * 10);
    smoothedMerge += (mergeClamped - smoothedMerge) * mergeLerp;
    const merge = Math.max(0.06, Math.min(0.96, smoothedMerge));

    const scrollLerp = 1 - Math.exp(-dt * 5);
    smoothedScrollRot += (scrollProgress - smoothedScrollRot) * scrollLerp;

    /* Steady idle spin + smooth scroll coupling (no scrollDelta — that caused hitches) */
    const rotBase = smoothedScrollRot * Math.PI * 2.8 + time * 0.28;

    /* Fixed counts from smoothed merge only — stable mesh, no per-frame meridian flicker */
    const meridians = Math.round(15 + 7 * (1 - merge));
    const parallels = Math.max(4, Math.round(6 + 5 * (1 - merge * 0.85)));

    ctx.fillStyle = '#030303';
    ctx.fillRect(0, 0, w, h);

    /* Nudge centers so flatter caps still frame the middle copy */
    const yTopCenter = h * 0.6;
    const yBotCenter = -h * 0.6;

    drawCap(yTopCenter, R, true, rotBase, merge, 0, meridians, parallels, verticalScale);
    drawCap(yBotCenter, R, false, -rotBase * 0.92, merge, 20, meridians, parallels, verticalScale);

    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', () => {
    resize();
    if (typeof ScrollTrigger !== 'undefined' && typeof gsap !== 'undefined') {
      ScrollTrigger.refresh();
    }
  });

  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      /* Instant progress; rotation is smoothed in frame() so the sphere doesn’t feel “behind” the scroll */
      scrub: true,
      onUpdate: (self) => {
        scrollProgress = self.progress;
      }
    });
  } else {
    window.addEventListener(
      'scroll',
      () => {
        const r = section.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const total = r.height + vh;
        const p = 1 - ((r.bottom + r.top) * 0.5) / total;
        scrollProgress = Math.max(0, Math.min(1, 0.5 + p * 0.5));
      },
      { passive: true }
    );
  }

  requestAnimationFrame(frame);
})();

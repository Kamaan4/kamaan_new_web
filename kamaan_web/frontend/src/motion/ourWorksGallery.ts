/**
 * Homepage #our-works — pinned scroll gallery (title intro → cards from right → 5-stop rail).
 */
import { gsap, ScrollTrigger, ensureGsapPlugins } from '@/motion/gsapSetup';

ensureGsapPlugins();

const SLOT_COUNT = 5;
const MOBILE_MQ = '(max-width: 767.98px)';

/** Scroll progress within the pinned section (0–1). */
const PHASE_DESKTOP = {
  charEnd: 0.22,
  holdEnd: 0.36,
  handoffEnd: 0.58,
  galleryEnd: 1,
};

const phaseForViewport = () => PHASE_DESKTOP;

const isMobile = () =>
  typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_MQ).matches;

function siteNavScrollInset(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--site-nav-height').trim();
  const n = parseFloat(raw);
  return Number.isFinite(n) ? Math.round(n) + 6 : 6;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function easeInOutCubic(t: number) {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, '').trim();
}

let activeGalleryDispose: (() => void) | null = null;

export function initOurWorksGallery(): () => void {
  activeGalleryDispose?.();
  activeGalleryDispose = null;

  const section = document.getElementById('our-works');
  if (!section || !gsap || !ScrollTrigger) return () => {};

  const inner = section.querySelector('.our-works__inner');
  const titleWrap = section.querySelector('.our-works__title-wrap');
  const titleMotion = section.querySelector('.our-works__title-motion');
  const charInners = gsap.utils.toArray<HTMLElement>(
    section.querySelectorAll('.our-works__char-inner')
  );
  const stage = section.querySelector('.our-works__stage');
  const railWrap = section.querySelector('.our-works__rail-wrap');
  const rail = section.querySelector('.our-works__rail');
  const cards = () =>
    Array.from(section.querySelectorAll<HTMLElement>('.our-works__card'));

  if (!inner || !titleWrap || !titleMotion || !stage || !railWrap || !rail) {
    return () => {};
  }

  const captionReserve = () => {
    if (isMobile()) return 100;
    // Match CSS clamp(92px, 13vh, 132px) so JS reserve stays in sync with rendered height.
    return Math.round(Math.min(132, Math.max(92, window.innerHeight * 0.13)));
  };

  const cardStackHeight = (width: number) => width * (16 / 9) + captionReserve();

  const cardGap = () => {
    const w = railWrap.clientWidth;
    return isMobile()
      ? Math.round(Math.min(18, Math.max(12, w * 0.034)))
      : Math.round(Math.min(52, Math.max(28, w * 0.038)));
  };

  const cardWidth = () => {
    const w = railWrap.clientWidth;
    const h = railWrap.clientHeight;
    if (isMobile()) {
      const cap = captionReserve();
      const maxWFromHeight = h > cap + 120 ? (h - cap) * (9 / 16) : w * 0.62;
      return Math.round(Math.min(Math.max(220, w * 0.68), maxWFromHeight, 280));
    }
    // Cap by available height so captions are never clipped by railWrap overflow:hidden.
    // On laptop screens (~860px vh) the rail is only ~705px tall — a full-width 380px card
    // produces a 675px 9:16 video leaving no room for the caption. Scale down to fit.
    const cap = captionReserve();
    const lift = liftMax();
    const safeVideoH = Math.max(160, h - cap - lift);
    const maxWFromHeight = safeVideoH * (9 / 16);
    return Math.round(Math.min(Math.max(260, w * 0.3), maxWFromHeight, 380));
  };

  const liftMax = () =>
    isMobile()
      ? Math.min(40, Math.max(24, window.innerHeight * 0.035))
      : Math.min(132, Math.max(88, window.innerHeight * 0.1));

  let layoutKey = '';

  const centerXForIndex = (index: number, width: number, gap: number, wrapW: number) => {
    let offset = 0;
    for (let i = 0; i < index; i += 1) offset += width + gap;
    offset += width * 0.5;
    return wrapW * 0.5 - offset;
  };

  const readScrollEndpoints = (width: number, gap: number, wrapW: number) => {
    const n = cards().length || SLOT_COUNT;
    return {
      startX: centerXForIndex(0, width, gap, wrapW),
      endX: centerXForIndex(Math.max(0, n - 1), width, gap, wrapW),
      wrapW,
      width,
      gap,
    };
  };

  const layoutRail = (force = false) => {
    const wrapW = railWrap.clientWidth || window.innerWidth;
    const gap = cardGap();
    const width = cardWidth();
    const key = `${wrapW}x${railWrap.clientHeight}x${width}x${gap}`;

    const wrapH =
      railWrap.clientHeight ||
      (isMobile() ? Math.round(window.innerHeight * 0.58) : Math.round(window.innerHeight * 0.72));
    const stackH = cardStackHeight(width);
    // Center card lifts up on focus — reserve top space so overflow:hidden does not clip it.
    const liftHeadroom = isMobile() ? 0 : liftMax();
    const topPx = Math.round(
      liftHeadroom + Math.max(0, (wrapH - stackH - liftHeadroom) * 0.5),
    );
    (rail as HTMLElement).style.top = `${topPx}px`;

    if (force || key !== layoutKey) {
      layoutKey = key;
      (rail as HTMLElement).style.gap = `${gap}px`;
      cards().forEach((card) => {
        card.style.width = `${width}px`;
        card.style.flexBasis = `${width}px`;
        card.style.setProperty('--card-w', `${width}px`);
      });
    }

    return readScrollEndpoints(width, gap, wrapW);
  };

  const setRailX = (x: number) => {
    (rail as HTMLElement).style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  };

  const peekFromRightX = (startX: number, wrapW: number) =>
    startX + Math.max(wrapW * 0.62, 160);

  const syncRailX = (galleryProgress: number, peekProgress: number) => {
    const { startX, endX, wrapW } = layoutRail();

    if (peekProgress < 1) {
      const peek = peekFromRightX(startX, wrapW);
      const x = gsap.utils.interpolate(peek, startX, easeInOutCubic(peekProgress));
      setRailX(x);
      return;
    }

    const x = gsap.utils.interpolate(startX, endX, clamp01(galleryProgress));
    setRailX(x);
  };

  const syncCardFocus = () => {
    const wrapRect = railWrap.getBoundingClientRect();
    if (wrapRect.width < 8) return;

    const centerX = wrapRect.left + wrapRect.width * 0.5;
    const focusHalf = wrapRect.width * (isMobile() ? 0.42 : 0.2);
    const maxLift = liftMax();
    const lowerMax = isMobile() ? maxLift * 0.22 : maxLift * 0.62;
    let bestIdx = 0;
    let bestDist = Infinity;

    cards().forEach((card, i) => {
      const r = card.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const d = Math.abs(cx - centerX);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });

    cards().forEach((card, i) => {
      const r = card.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const dist = Math.abs(cx - centerX);
      const t = Math.min(1, dist / Math.max(focusHalf, 1));
      const ease = t * t * t;
      const focus = 1 - ease;
      const smooth = focus * focus * (3 - 2 * focus);
      const scale = isMobile() ? 0.9 + 0.1 * smooth : 0.82 + 0.18 * smooth;
      const lift = -maxLift * smooth;
      const lower = lowerMax * (1 - smooth);
      const mediaOpacity = i === bestIdx ? 1 : Math.max(0.14, 1 - ease * 0.86);

      const media = card.querySelector('.our-works__card-media');
      const caption = card.querySelector('.our-works__card-caption');

      card.style.transform = `translate3d(0, ${(lift + lower).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;

      if (media instanceof HTMLElement) {
        media.style.opacity = String(mediaOpacity);
      }
      if (caption instanceof HTMLElement) {
        const capOpacity = smooth > 0.08 ? smooth : 0;
        const capY = (1 - smooth) * 12;
        caption.style.opacity = String(capOpacity);
        caption.style.transform = `translate3d(0, ${capY.toFixed(2)}px, 0)`;
      }

      card.classList.toggle('is-active', i === bestIdx);
    });

    const activeCard = cards()[bestIdx];
    const activeSmooth =
      activeCard instanceof HTMLElement
        ? (() => {
            const r = activeCard.getBoundingClientRect();
            const cx = r.left + r.width * 0.5;
            const dist = Math.abs(cx - centerX);
            const t = Math.min(1, dist / Math.max(focusHalf, 1));
            const ease = t * t * t;
            const focus = 1 - ease;
            return focus * focus * (3 - 2 * focus);
          })()
        : 0;

    syncVideoPlayback(bestIdx, activeSmooth > 0.42);
  };

  const syncVideoPlayback = (activeIdx: number, isCentered: boolean) => {
    cards().forEach((card, i) => {
      const video = card.querySelector('video');
      if (!(video instanceof HTMLVideoElement)) return;
      if (i === activeIdx && isCentered) {
        void video.play().catch(() => {});
      } else {
        video.pause();
        try {
          video.currentTime = 0;
        } catch {
          /* ignore */
        }
      }
    });
  };

  const setBgBlend = (blend: number) => {
    const v = clamp01(blend);
    section.style.setProperty('--our-works-bg-blend', String(v));
    section.dataset.bgBlend = String(v);
  };

  const positionTitleWrap = () => {
    gsap.set(titleWrap, {
      left: '50%',
      top: isMobile() ? '46%' : '50%',
      xPercent: -50,
      yPercent: -50,
    });
  };

  /** Hidden until the pin engages — avoids full title flashing before char reveal. */
  const hideTitleBeforePin = () => {
    positionTitleWrap();
    gsap.set(titleWrap, { opacity: 0, visibility: 'hidden' });
    gsap.set(titleMotion, { y: 0, opacity: 0 });
    gsap.set(stage, { opacity: 0 });
    gsap.set(railWrap, { opacity: 0, clipPath: 'none' });
    charInners.forEach((el) => gsap.set(el, { yPercent: 110, opacity: 0 }));
    setBgBlend(0);
  };

  /** Start of pinned intro — chars hidden for stagger reveal on scroll. */
  const resetTitleForPin = () => {
    positionTitleWrap();
    gsap.set(titleWrap, { opacity: 1, visibility: 'visible' });
    gsap.set(titleMotion, { y: 0, opacity: 1 });
    gsap.set(stage, { opacity: 0 });
    gsap.set(railWrap, { opacity: 0, clipPath: 'none' });
    charInners.forEach((el) => gsap.set(el, { yPercent: 110, opacity: 0 }));
  };

  let sceneActive = false;
  let st: ScrollTrigger | undefined;

  const syncScene = (self: ScrollTrigger, progress?: number) => {
    const p = typeof progress === 'number' ? progress : self.progress;
    if (self.isActive) {
      if (!sceneActive) resetTitleForPin();
      sceneActive = true;
      layoutRail();
      applyScene(p);
      return;
    }
    sceneActive = false;
    if (p <= 0.001) hideTitleBeforePin();
  };

  const applyScene = (progress: number) => {
    const p = clamp01(progress);
    const PHASE = phaseForViewport();

    // --- Phase 1: character reveal ---
    const charT = clamp01(p / PHASE.charEnd);
    // 0.045 per letter was tuned for "Our works" (9 letters). Longer titles
    // ("Unsere Projekte") squeeze the gap so the last letter starts no later
    // than it does in English and the word still lands fully.
    const step = Math.min(0.045, 0.36 / Math.max(1, charInners.length - 1));
    charInners.forEach((el, i) => {
      const stagger = i * step;
      const local = clamp01((charT - stagger) / (1 - stagger * 0.5));
      const eased = easeInOutCubic(local);
      gsap.set(el, { yPercent: (1 - eased) * 110, opacity: eased });
    });

    // --- Phase 2–3: handoff (title fades while cards peek in) ---
    const handoffT =
      p <= PHASE.holdEnd
        ? 0
        : clamp01((p - PHASE.holdEnd) / (PHASE.handoffEnd - PHASE.holdEnd));
    const handoffEase = easeInOutCubic(handoffT);

    const titleOpacity = p < PHASE.holdEnd ? 1 : 1 - handoffEase;
    const titleLift = -handoffEase * (isMobile() ? 40 : 56);
    gsap.set(titleMotion, { y: titleLift, opacity: titleOpacity });
    gsap.set(titleWrap, {
      opacity: titleOpacity,
      visibility: titleOpacity < 0.04 ? 'hidden' : 'visible',
    });

    // Cards fade/slide in from the right in sync with title fade (under the title layer).
    const cardReveal = clamp01((handoffT - 0.08) / 0.92);
    const cardRevealEase = easeInOutCubic(cardReveal);
    gsap.set(stage, { opacity: cardRevealEase });
    gsap.set(railWrap, { opacity: cardRevealEase });

    // Keep cards in the right half during peek so they don't cover the title (title stays on top via z-index).
    if (handoffT > 0 && handoffT < 1) {
      const clipLeft = 34 * (1 - handoffEase);
      (railWrap as HTMLElement).style.clipPath = `inset(0 0 0 ${clipLeft.toFixed(2)}%)`;
    } else {
      (railWrap as HTMLElement).style.clipPath = 'none';
    }

    setBgBlend(p <= PHASE.holdEnd ? 0 : handoffEase);

    // --- Phase 4: gallery horizontal scroll (title fully gone) ---
    const galleryT =
      p <= PHASE.handoffEnd
        ? 0
        : clamp01((p - PHASE.handoffEnd) / (PHASE.galleryEnd - PHASE.handoffEnd));

    syncRailX(galleryT, handoffT < 1 ? handoffEase : 1);
    if (handoffT >= 1 || cardRevealEase > 0.2) {
      syncCardFocus();
    }
  };

  hideTitleBeforePin();

  st = ScrollTrigger.create({
    id: 'ourWorksScene',
    trigger: section,
    start: () => `top top+=${siteNavScrollInset()}`,
    /** End when this section finishes — do NOT extend pin until see-more enters (that caused orbit overlap). */
    end: 'bottom bottom',
    pin: inner instanceof HTMLElement ? inner : section,
    pinSpacing: true,
    scrub: 0.65,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onEnter: (self) => syncScene(self),
    onEnterBack: (self) => syncScene(self),
    onLeaveBack: () => {
      sceneActive = false;
      hideTitleBeforePin();
    },
    onUpdate: (self) => syncScene(self),
    onToggle: (self) => {
      inner.classList.toggle('is-our-works-pinned', self.isActive);
      section.classList.toggle('is-our-works-pinned', self.isActive);
      if (self.isActive) syncScene(self);
      else if (self.progress <= 0.001) hideTitleBeforePin();
    },
    onRefresh: (self) => {
      layoutKey = '';
      syncScene(self);
    },
  });

  layoutRail(true);
  section.classList.add('is-our-works-motion-ready');

  const onResize = () => {
    if (!st) return;
    layoutKey = '';
    syncScene(st);
    ScrollTrigger.refresh();
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('kamaan:our-works-rendered', onResize);

  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
    if (st) syncScene(st);
  });

  const dispose = () => {
    window.removeEventListener('resize', onResize);
    window.removeEventListener('kamaan:our-works-rendered', onResize);
    inner.classList.remove('is-our-works-pinned');
    section.classList.remove('is-our-works-pinned', 'is-our-works-motion-ready');
    (rail as HTMLElement).style.removeProperty('transform');
    st?.kill();
    st = undefined;
    if (activeGalleryDispose === dispose) activeGalleryDispose = null;
  };

  activeGalleryDispose = dispose;
  return dispose;
}

export { SLOT_COUNT as OUR_WORKS_SLOT_COUNT, stripHtml };

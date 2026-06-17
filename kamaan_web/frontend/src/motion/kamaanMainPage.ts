// @ts-nocheck
/**
 * Kamaan — Main JavaScript (ported from js/main.js for React SPA)
 */
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { startTeamIntroOrbitAnimation } from '@/motion/teamIntroOrbitAnimation';
import { registerLenisControl, unregisterLenisControl } from '@/motion/lenisControl';
import { WEARABLE_GALLERY_IMAGES } from '@/motion/wearableGalleryImages';

if (typeof window !== 'undefined') {
  window.gsap = gsap;
  window.ScrollTrigger = ScrollTrigger;
}
gsap.registerPlugin(ScrollTrigger);
/** Keep pinned nodes under their React parent so route changes don’t break React’s DOM teardown (removeChild errors). */
ScrollTrigger.defaults({ pinReparent: false });

/** ScrollTrigger / layout helpers must only call getBoundingClientRect on real DOM elements. */
const isDomTarget = (el) =>
  Boolean(
    el &&
      (el instanceof Element || el instanceof HTMLElement) &&
      typeof el.getBoundingClientRect === 'function'
  );

const domRect = (el) => (isDomTarget(el) ? el.getBoundingClientRect() : null);

const LANDING_PAGE_COLORS = {
  cream: '#f5f0e8',
  dark: '#0d0c0b'
};

function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function lerpRgb(a, b, t) {
  const u = Math.max(0, Math.min(1, t));
  return a.map((v, i) => Math.round(v + (b[i] - v) * u));
}

function setLandingPageBackground(rgb) {
  document.documentElement.style.setProperty(
    '--landing-page-bg',
    `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
  );
  const lum = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
  document.documentElement.toggleAttribute('data-landing-bg-dark', lum < 128);
}

/**
 * Homepage: one background on html/body via --landing-page-bg (sections stay transparent).
 * Cream (#f5f0e8) for hero, showreel, We solve, team intro; dark (#0d0c0b) for Our Work, See more, and CTA band;
 * smooth lerp between bands while scrolling (see landingBgTick).
 */
function setupLandingPageBackground() {
  const hero = document.querySelector('.hero');
  if (!hero) return () => {};

  const CREAM = hexToRgb(LANDING_PAGE_COLORS.cream);
  const DARK = hexToRgb(LANDING_PAGE_COLORS.dark);

  const visibleHeightInViewport = (node, vh) => {
    const r = domRect(node);
    if (!r) return 0;
    return Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
  };

  const viewportCover = (r, vh) => visibleHeightInViewport(r, vh) / Math.max(vh, 1);

  /** 0 = cream, 1 = dark — as Our Work enters (from showreel below or See more above). */
  const getWearableDarkBlend = (vh) => {
    const wearable =
      document.querySelector('#wearable') || document.querySelector('.wearable-scroll-section');
    if (!wearable) return 0;
    const r = domRect(wearable);
    if (!r) return 0;
    if (r.bottom <= 0 || r.top >= vh) return 0;

    // Scroll up from See more: Our Work enters from the top — stay black immediately.
    if (r.top < vh * 0.35) return 1;

    const blendStart = vh * 0.92;
    const blendEnd = vh * 0.22;
    if (r.top >= blendStart) return 0;
    if (r.top <= blendEnd) return 1;
    return 1 - (r.top - blendEnd) / (blendStart - blendEnd);
  };

  /** Team intro band — cream page bg (scroll up from CTA). */
  const isTeamIntroPageBgDominant = (vh) => {
    const team = document.querySelector('.team-intro-section');
    if (!team) return false;
    const tr = team.getBoundingClientRect();
    if (tr.bottom <= 0 || tr.top >= vh) return false;

    const teamVis = visibleHeightInViewport(team, vh) / vh;
    const cta = getCtaContentRect();
    let ctaVis = 0;
    if (cta && cta.bottom > 0 && cta.top < vh) {
      ctaVis =
        Math.max(0, Math.min(cta.bottom, vh) - Math.max(cta.top, 0)) / vh;
    }

    const eyebrow =
      document.querySelector('#team-intro-eyebrow') ||
      document.querySelector('.team-intro-eyebrow');
    if (eyebrow) {
      const er = eyebrow.getBoundingClientRect();
      if (er.bottom > 0 && er.top < vh * 0.48) return true;
    }

    if (tr.top < vh * 0.58 && teamVis >= ctaVis + 0.06) return true;
    return teamVis >= 0.32 && tr.top < vh * 0.7;
  };

  /** Scrolling up from CTA — team intro above should go cream, not a dark/cream mix. */
  const isLeavingCtaTowardTeamIntro = (vh) => {
    const team = document.querySelector('.team-intro-section');
    const cta = getCtaContentRect();
    if (!team || !cta) return false;
    const tr = team.getBoundingClientRect();
    if (tr.bottom <= 0 || tr.top >= vh) return false;
    if (cta.bottom <= 0) return false;

    if (tr.top < vh * 0.55 && cta.top > vh * 0.42) return true;
    if (cta.top > vh * 0.58 && tr.bottom > vh * 0.15) return true;

    return false;
  };

  /** CTA band ("Interfaces people love…") — page bg should be black when this block is in view. */
  const isCtaPageBgDominant = (vh) => {
    if (isTeamIntroPageBgDominant(vh) || isLeavingCtaTowardTeamIntro(vh)) return false;

    const r = getCtaContentRect();
    if (!r) return false;
    if (r.bottom <= 0 || r.top >= vh) return false;

    const visible = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const midY = (r.top + r.bottom) * 0.5;
    const visibleRatio = visible / Math.max(r.bottom - r.top, 1);

    if (midY > vh * 0.2 && midY < vh * 0.88 && visibleRatio >= 0.38) return true;
    if (visible >= vh * 0.22 && r.top < vh * 0.72) return true;

    return getCtaFooterPageBlend(vh) >= 0.45;
  };

  const getWeSolveSectionMetrics = (vh) => {
    const section = document.querySelector('.we-solve-section');
    if (!section) return { cover: 0, top: Infinity, inView: false };
    const r = section.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= vh) return { cover: 0, top: r.top, inView: false };
    return {
      cover: visibleHeightInViewport(section, vh) / vh,
      top: r.top,
      inView: true
    };
  };

  /** We solve + Trust band should use cream page bg (wins over See more / Our Work black corridor). */
  const isWeSolvePageBgDominant = (vh) => {
    if (isCtaPageBgDominant(vh)) return false;

    const cta = getCtaContentRect();
    if (cta && cta.top < vh * 0.9 && cta.bottom > vh * 0.08) return false;

    const { cover, top, inView } = getWeSolveSectionMetrics(vh);
    if (inView && cover >= 0.24 && top < vh * 0.78) return true;

    const title = document.querySelector('#we-solve-title');
    const band =
      document.querySelector('.we-solve-trusted-band') || document.querySelector('.we-solve-section');
    if (!band) return false;
    const br = band.getBoundingClientRect();
    if (br.bottom <= 0 || br.top >= vh) return false;

    if (title) {
      const tr = title.getBoundingClientRect();
      if (tr.bottom > 0 && tr.top < vh * 0.52) return true;
    }

    return getWeSolveCreamBlend(vh) >= 0.42;
  };

  /** See more and Our Work share one black band — no cream flash between them. */
  const isInSeeMoreWearableCorridor = (vh) => {
    if (isWeSolvePageBgDominant(vh)) return false;

    const spacer = document.querySelector('.work-see-more-spacer');
    if (spacer) {
      const r = spacer.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) return true;
    }

    const seeMore = document.querySelector('.see-more-section');
    const wearable =
      document.querySelector('.wearable-scroll-section') || document.querySelector('#wearable');
    if (!seeMore || !wearable) return false;

    const sr = seeMore.getBoundingClientRect();
    const wr = wearable.getBoundingClientRect();
    const seeIn = sr.bottom > 0 && sr.top < vh;
    const wearIn = wr.bottom > 0 && wr.top < vh;

    if (seeIn && wearIn) return true;

    // Scroll up: See more leaving bottom, Our Work entering from top.
    if (seeIn && !wearIn && sr.top > vh * 0.35) return true;
    if (wearIn && !seeIn && wr.top < vh * 0.55) return true;

    if (sr.bottom > 0 && sr.bottom < vh * 0.4 && wr.top < vh * 0.5 && wr.bottom > 0) return true;

    return false;
  };

  const isWeSolveBandInView = (vh) => {
    const weSolve =
      document.querySelector('.we-solve-section') || document.querySelector('.we-solve-trusted-band');
    if (!weSolve) return false;
    const r = weSolve.getBoundingClientRect();
    return r.bottom > vh * 0.12 && r.top < vh * 0.92;
  };

  const isInUnifiedWorkBand = (vh) => {
    if (isWeSolvePageBgDominant(vh)) return false;

    const scrollVideoSt = ScrollTrigger.getById('homeScrollVideo');
    if (scrollVideoSt?.isActive) return false;

    const wearableSt = ScrollTrigger.getById('wearableScene');
    if (wearableSt?.isActive) return true;

    const spacer = document.querySelector('.work-see-more-spacer');
    if (spacer) {
      const r = spacer.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh && viewportCover(r, vh) > 0.02) return true;
    }

    const seeMore = document.querySelector('.see-more-section');
    if (seeMore) {
      const r = seeMore.getBoundingClientRect();
      const cover = viewportCover(r, vh);
      if (cover >= 0.14 && r.top < vh * 0.82) {
        const title = document.querySelector('#we-solve-title');
        if (title) {
          const tr = title.getBoundingClientRect();
          if (tr.bottom > 0 && tr.top < vh * 0.34) return false;
        }
        return true;
      }
    }

    return false;
  };

  /**
   * 0 = cream, 1 = dark — only when See more fills the viewport more than We solve.
   * (Avoids black bg while "We solve" title is still at the top.)
   */
  const getSeeMoreDominanceBlend = (vh) => {
    const seeMore = document.querySelector('.see-more-section');
    if (!seeMore) return 0;
    const sm = seeMore.getBoundingClientRect();
    if (sm.bottom <= 0 || sm.top >= vh) return 0;

    const seeVis = visibleHeightInViewport(seeMore, vh);
    const seeCover = seeVis / vh;

    const weBand =
      document.querySelector('.we-solve-trusted-band') ||
      document.querySelector('.we-solve-section');
    let weVis = 0;
    if (weBand) {
      const wm = weBand.getBoundingClientRect();
      if (wm.bottom > 0 && wm.top < vh) weVis = visibleHeightInViewport(weBand, vh);
    }
    const weCover = weVis / vh;

    if (seeCover < 0.1) return 0;

    const title = document.querySelector('#we-solve-title');
    if (title) {
      const tr = title.getBoundingClientRect();
      if (tr.bottom > 0 && tr.top < vh * 0.32 && seeCover < weCover + 0.08) return 0;
    }

    if (seeCover >= 0.4 && seeCover >= weCover + 0.05) return 1;
    if (seeVis >= weVis + vh * 0.14 && seeCover >= 0.3) return 1;

    if (seeCover <= weCover - 0.03) return 0;

    const t = (seeCover - Math.max(0, weCover - 0.04)) / 0.34;
    return Math.min(1, Math.max(0, t));
  };

  /** Scroll down from We solve into See more — black (not while entering We solve from below). */
  const isLeavingWeSolveTowardSeeMore = (vh) => {
    const we = getWeSolveSectionMetrics(vh);
    if (we.inView && we.cover >= 0.2 && we.top < vh * 0.58) return false;

    const seeMore = document.querySelector('.see-more-section');
    const weBand = document.querySelector('.we-solve-trusted-band');
    if (!seeMore || !weBand) return false;
    const sm = seeMore.getBoundingClientRect();
    const wm = weBand.getBoundingClientRect();
    if (sm.bottom <= 0 || sm.top >= vh) return false;

    const seeVis = visibleHeightInViewport(seeMore, vh) / vh;
    if (seeVis < 0.12) return false;

    if (sm.top > vh * 0.32 && wm.top > vh * 0.22 && seeVis >= 0.14) return true;

    const seeMid = (sm.top + sm.bottom) * 0.5;
    const weMid = (wm.top + wm.bottom) * 0.5;
    if (seeMid > weMid + vh * 0.06 && seeVis >= 0.2) return true;

    return false;
  };

  /** See more orbit band — full black page bg (no taupe lerp while scrolling up into it). */
  const isSeeMorePageBgDominant = (vh) => {
    if (isWeSolvePageBgDominant(vh)) return false;

    const seeMore = document.querySelector('.see-more-section');
    if (!seeMore) return false;
    const sm = seeMore.getBoundingClientRect();
    if (sm.bottom <= 0 || sm.top >= vh) return false;

    const seeVis = visibleHeightInViewport(seeMore, vh) / vh;
    const midY = (sm.top + sm.bottom) * 0.5;

    const stage = document.querySelector('.see-more-stage');
    if (stage) {
      const st = stage.getBoundingClientRect();
      const stageMid = (st.top + st.bottom) * 0.5;
      if (stageMid > vh * 0.14 && stageMid < vh * 0.86 && seeVis >= 0.26) return true;
    }

    if (midY > vh * 0.12 && midY < vh * 0.88 && seeVis >= 0.32) return true;

    return getSeeMoreDominanceBlend(vh) >= 0.48;
  };

  /** We solve headline still anchored at top — page stays cream until See more takes over. */
  const isWeSolveHoldingCream = (vh) => {
    if (isSeeMorePageBgDominant(vh) || isLeavingWeSolveTowardSeeMore(vh)) return false;

    const title = document.querySelector('#we-solve-title');
    if (!title) return false;
    const tr = title.getBoundingClientRect();
    if (tr.bottom <= 0 || tr.top >= vh) return false;
    if (tr.top >= vh * 0.4) return false;
    return getSeeMoreDominanceBlend(vh) < 0.28;
  };

  /** 0 = dark (work band), 1 = cream — when We solve title crosses mid-viewport. */
  const getWeSolveCreamBlend = (vh) => {
    const title = document.querySelector('#we-solve-title');
    const weSolve = title || document.querySelector('.we-solve-section');
    if (!weSolve) return 0;
    const r = weSolve.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= vh) return 0;
    const mid = vh * 0.5;
    const blendStart = vh * 0.88;
    if (r.top <= mid) return 1;
    if (r.top >= blendStart) return 0;
    return 1 - (r.top - mid) / (blendStart - mid);
  };

  /** Bounds of CTA copy (headline + sub + button), not the full padded section box. */
  const getCtaContentRect = () => {
    const inner =
      document.getElementById('site-cta-content') ||
      document.querySelector('.cta-footer__inner');
    if (inner) return domRect(inner);

    const cta = document.querySelector('.cta-footer');
    if (!cta) return null;
    const parts = [
      cta.querySelector('#site-cta-heading'),
      cta.querySelector('p'),
      cta.querySelector('.footer-cta-btn')
    ].filter(Boolean);
    if (!parts.length) return domRect(cta);

    let top = Infinity;
    let bottom = -Infinity;
    parts.forEach((el) => {
      if (!isDomTarget(el)) return;
      const r = domRect(el);
      if (!r) return;
      top = Math.min(top, r.top);
      bottom = Math.max(bottom, r.bottom);
    });
    if (!Number.isFinite(top)) return null;
    return { top, bottom, left: 0, right: 0, width: 0, height: bottom - top };
  };

  /** Team intro stays cream until CTA copy (not section padding) enters the viewport. */
  const isTeamIntroHoldingCream = (vh) => {
    const team = document.querySelector('.team-intro-section');
    const content = getCtaContentRect();
    if (!team || !content) return false;
    const tr = team.getBoundingClientRect();
    if (tr.bottom <= 0 || tr.top >= vh) return false;
    return content.top > vh * 0.76;
  };

  /** 0 = cream, 1 = dark — when CTA copy is substantially in view. */
  const getCtaFooterPageBlend = (vh) => {
    const r = getCtaContentRect();
    if (!r) return 0;
    if (r.bottom <= 0 || r.top >= vh) return 0;

    const visible = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const contentH = Math.max(r.bottom - r.top, 1);
    const visibleRatio = visible / contentH;
    const midY = (r.top + r.bottom) * 0.5;

    if (midY > vh * 0.2 && midY < vh * 0.85 && visibleRatio >= 0.42) return 1;

    const blendStartTop = vh * 0.9;
    const blendEndTop = vh * 0.45;
    if (r.top >= blendStartTop) return 0;
    if (r.top <= blendEndTop) return 1;

    const enterT = 1 - (r.top - blendEndTop) / (blendStartTop - blendEndTop);
    const visibilityT = Math.min(1, visibleRatio / 0.5);
    return Math.min(1, Math.max(enterT * 0.92, visibilityT * 0.85));
  };

  document.documentElement.setAttribute('data-landing-page', '');
  let currentRgb = CREAM.slice();
  let targetRgb = CREAM.slice();

  const measureTargetFromViewport = () => {
    const vh = window.innerHeight || 1;

    const scrollVideoSt = ScrollTrigger.getById('homeScrollVideo');
    if (scrollVideoSt?.isActive) {
      targetRgb = CREAM.slice();
      return;
    }

    const ctaBlend = getCtaFooterPageBlend(vh);

    if (isTeamIntroPageBgDominant(vh) || isLeavingCtaTowardTeamIntro(vh)) {
      targetRgb = CREAM.slice();
      return;
    }

    if (isCtaPageBgDominant(vh)) {
      targetRgb = ctaBlend >= 1 ? DARK.slice() : lerpRgb(CREAM, DARK, ctaBlend);
      return;
    }

    const weSolveBlend = getWeSolveCreamBlend(vh);
    const weSolveMetrics = getWeSolveSectionMetrics(vh);

    if (isWeSolvePageBgDominant(vh)) {
      if (weSolveBlend > 0 && weSolveBlend < 1) {
        targetRgb = lerpRgb(DARK, CREAM, weSolveBlend);
      } else {
        targetRgb = CREAM.slice();
      }
      return;
    }

    if (
      weSolveMetrics.inView &&
      weSolveMetrics.cover >= 0.18 &&
      weSolveMetrics.top < vh * 0.82
    ) {
      const enterBlend = Math.min(1, weSolveMetrics.cover / 0.32);
      targetRgb = lerpRgb(DARK, CREAM, Math.max(weSolveBlend, enterBlend));
      return;
    }

    if (isSeeMorePageBgDominant(vh) || isLeavingWeSolveTowardSeeMore(vh)) {
      targetRgb = DARK.slice();
      return;
    }

    if (isInUnifiedWorkBand(vh) || isInSeeMoreWearableCorridor(vh)) {
      targetRgb = DARK.slice();
      return;
    }

    const wearableSt = ScrollTrigger.getById('wearableScene');
    if (wearableSt?.isActive) {
      targetRgb = DARK.slice();
      return;
    }

    if (isTeamIntroHoldingCream(vh) && ctaBlend < 0.08) {
      targetRgb = CREAM.slice();
      return;
    }

    if (ctaBlend > 0.12 && !isLeavingCtaTowardTeamIntro(vh)) {
      targetRgb = ctaBlend >= 1 ? DARK.slice() : lerpRgb(CREAM, DARK, ctaBlend);
      return;
    }

    const seeMoreDom = getSeeMoreDominanceBlend(vh);

    if (isWeSolveHoldingCream(vh)) {
      targetRgb = CREAM.slice();
      return;
    }

    if (seeMoreDom >= 1) {
      targetRgb = DARK.slice();
      return;
    }

    if (seeMoreDom > 0) {
      if (
        isWeSolvePageBgDominant(vh) ||
        (weSolveMetrics.inView && weSolveMetrics.cover >= 0.16)
      ) {
        targetRgb = lerpRgb(DARK, CREAM, Math.max(1 - seeMoreDom, weSolveBlend));
      } else if (
        isSeeMorePageBgDominant(vh) ||
        isLeavingWeSolveTowardSeeMore(vh) ||
        isInSeeMoreWearableCorridor(vh) ||
        !isWeSolveBandInView(vh)
      ) {
        targetRgb = DARK.slice();
      } else {
        targetRgb = lerpRgb(CREAM, DARK, seeMoreDom);
      }
      return;
    }

    if (weSolveBlend >= 1) {
      targetRgb = CREAM.slice();
      return;
    }

    if (weSolveBlend > 0) {
      targetRgb = lerpRgb(DARK, CREAM, weSolveBlend);
      return;
    }

    const wearableDarkBlend = getWearableDarkBlend(vh);
    if (wearableDarkBlend >= 1) {
      targetRgb = DARK.slice();
      return;
    }
    if (wearableDarkBlend > 0) {
      targetRgb = lerpRgb(CREAM, DARK, wearableDarkBlend);
      return;
    }

    if (ctaBlend > 0) {
      targetRgb = lerpRgb(CREAM, DARK, ctaBlend);
      return;
    }

    targetRgb = CREAM.slice();
  };

  const landingBgTick = (_time, deltaTime) => {
    const dt = Math.min(Math.max(deltaTime || 0.016, 0.001), 0.05);
    const ease = 1 - Math.exp(-dt * 3.2);
    currentRgb = lerpRgb(currentRgb, targetRgb, ease);
    setLandingPageBackground(currentRgb);
  };

  setLandingPageBackground(CREAM);
  gsap.ticker.add(landingBgTick);

  const onRefreshLandingBg = () => {
    measureTargetFromViewport();
    landingBgTick(0, 0.016);
  };
  ScrollTrigger.addEventListener('refresh', onRefreshLandingBg);
  window.addEventListener('resize', onRefreshLandingBg);
  requestAnimationFrame(onRefreshLandingBg);

  return {
    measure: measureTargetFromViewport,
    dispose: () => {
      gsap.ticker.remove(landingBgTick);
      ScrollTrigger.removeEventListener('refresh', onRefreshLandingBg);
      window.removeEventListener('resize', onRefreshLandingBg);
    }
  };
}

export function initKamaanMainPage(): () => void {
  let disposeTeamIntroOrbit: (() => void) | null = null;
  let disposeLandingPageBg: (() => void) | null = null;
  const KAMAAN_BUILD_ID = '20260415b';
  window.KAMAAN_BUILD_ID = KAMAAN_BUILD_ID;

  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    const mainScript = Array.from(document.querySelectorAll('script[src]')).find((s) =>
      /\/js\/main\.js(\?|$)/.test(s.getAttribute('src') || '')
    );
    const mainCss = Array.from(document.querySelectorAll('link[rel="stylesheet"][href]')).find((l) =>
      /\/css\/main\.css(\?|$)/.test(l.getAttribute('href') || '')
    );
    // Legacy static stack only (Vite SPA has neither /js/main.js nor /css/main.css link tags).
    if (mainScript || mainCss) {
      console.info('[Kamaan build]', KAMAAN_BUILD_ID, {
        page: location.pathname,
        script: mainScript ? mainScript.getAttribute('src') : null,
        css: mainCss ? mainCss.getAttribute('href') : null
      });
      const scriptHref = mainScript ? mainScript.getAttribute('src') || '' : '';
      const cssHref = mainCss ? mainCss.getAttribute('href') || '' : '';
      const hasBuildQuery =
        scriptHref.includes(`v=${KAMAAN_BUILD_ID}`) || cssHref.includes(`v=${KAMAAN_BUILD_ID}`);
      if (!hasBuildQuery) {
        console.warn(
          '[Kamaan] Stale or different file path detected. Expected build query:',
          KAMAAN_BUILD_ID
        );
      }
    }
  }

  /** Fixed site nav (see css/main.css --site-nav-height): keep pins/sticky below it, not under z-index. */
  function syncSiteNavHeightCssVar() {
    try {
      if (document.body && document.body.classList.contains('case-study-page--case-ref')) {
        document.documentElement.style.setProperty('--site-nav-height', '0px');
        return;
      }
      const nav = document.querySelector('nav:not(.cs-ref-pills)');
      if (!nav) {
        document.documentElement.style.setProperty('--site-nav-height', '0px');
        return;
      }
      const h = Math.max(0, Math.round(nav.getBoundingClientRect().height));
      document.documentElement.style.setProperty('--site-nav-height', `${h || 64}px`);
    } catch (err) {
      document.documentElement.style.setProperty('--site-nav-height', '64px');
    }
  }

  function getSiteNavScrollTriggerInset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--site-nav-height').trim();
    const n = parseFloat(raw);
    // Keep a tiny guard gap so pinned content never visually touches/slips under the fixed nav.
    return Number.isFinite(n) ? Math.round(n) + 6 : 6;
  }

  const activeFullscreenPins = new Set();
  function setGsapFullscreenNavHidden(pinId, shouldHide) {
    if (!pinId) return;
    if (shouldHide) activeFullscreenPins.add(pinId);
    else activeFullscreenPins.delete(pinId);
    document.body.classList.toggle('is-gsap-fullscreen-active', activeFullscreenPins.size > 0);
  }

  syncSiteNavHeightCssVar();
  const onResizeNavHeight = () => syncSiteNavHeightCssVar();
  const onLoadNavHeight = () => {
    syncSiteNavHeightCssVar();
    ScrollTrigger.refresh();
  };
  const onScrollTriggerRefreshInit = () => {
    activeFullscreenPins.clear();
    document.body.classList.remove('is-gsap-fullscreen-active');
  };
  window.addEventListener('resize', onResizeNavHeight);
  window.addEventListener('load', onLoadNavHeight);
  ScrollTrigger.addEventListener('refreshInit', onScrollTriggerRefreshInit);

  /**
   * Desktop: Lenis smooth wheel scroll.
   * Touch / coarse pointer: native scroll only — Lenis + GSAP pins desync on fast flick
   * (scroll video, wearable, see-more), which freezes layout or leaves pin spacers wrong.
   */
  const useNativeTouchScroll =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none), (pointer: coarse)').matches;

  let lenisInstance = null;
  let nativeScrollForSt = null;

  if (!useNativeTouchScroll) {
    lenisInstance = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
    });

    registerLenisControl(
      () => lenisInstance?.stop(),
      () => lenisInstance?.start(),
    );

    lenisInstance.on('scroll', (e) => {
      const v = e && typeof e.velocity === 'number' ? e.velocity : 0;
      document.documentElement.classList.toggle('lenis-scrolling', Math.abs(v) > 0.02);
    });

    lenisInstance.on('scroll', ScrollTrigger.update);
    document.documentElement.classList.add('lenis');
  } else {
    registerLenisControl(() => {}, () => {});
    nativeScrollForSt = () => ScrollTrigger.update();
    window.addEventListener('scroll', nativeScrollForSt, { passive: true });
    ScrollTrigger.normalizeScroll(true);
    document.documentElement.setAttribute('data-native-touch-scroll', '');
  }

  ScrollTrigger.scrollerProxy(document.documentElement, {
    scrollTop(value) {
      if (lenisInstance) {
        if (arguments.length) {
          lenisInstance.scrollTo(value, { immediate: true });
        }
        return lenisInstance.scroll;
      }
      if (arguments.length) {
        window.scrollTo(0, value);
      }
      return window.scrollY;
    },
  });

  ScrollTrigger.addEventListener('refresh', () => {
    lenisInstance?.resize();
  });

  const bindAppScroll = (fn) => {
    if (lenisInstance) lenisInstance.on('scroll', fn);
    else window.addEventListener('scroll', fn, { passive: true });
  };

  const getAppScrollY = () => (lenisInstance ? lenisInstance.scroll : window.scrollY);

  /** Must be removed on dispose — otherwise React re-runs init and GSAP keeps calling raf on a destroyed Lenis. */
  const lenisGsapTick = (time) => {
    if (lenisInstance) lenisInstance.raf(time * 1000);
  };
  if (lenisInstance) gsap.ticker.add(lenisGsapTick);

  const landingPageBg = setupLandingPageBackground();
  disposeLandingPageBg = landingPageBg.dispose;
  bindAppScroll(landingPageBg.measure);

  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
    landingPageBg.measure();
  });

  /** SPA: align native scroll with Lenis start so .reveal IO sees in-viewport content. */
  try {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    lenisInstance?.scrollTo(0, { immediate: true });
  } catch (e) {
    /* ignore */
  }

  // --- Scroll reveal (Intersection Observer) ---
  const reveals = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          const delay = i * 80;
          setTimeout(() => entry.target.classList.add('visible'), delay);
        }
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
  );
  reveals.forEach((el) => revealObserver.observe(el));

  /** SPA: IntersectionObserver can miss the first frame after route change; force in-viewport reveals. */
  const forceRevealIfInView = () => {
    const vh = window.innerHeight || 0;
    reveals.forEach((el) => {
      if (el.classList.contains('visible')) return;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh * 0.92) el.classList.add('visible');
    });
  };
  forceRevealIfInView();
  requestAnimationFrame(forceRevealIfInView);
  const revealSafetyTimer1 = setTimeout(forceRevealIfInView, 250);
  const revealSafetyTimer2 = setTimeout(forceRevealIfInView, 650);

  // --- Floating cards: hover scale (via class so CSS keeps transform) ---
  document.querySelectorAll('.float-card').forEach((card) => {
    card.addEventListener('mouseenter', () => card.classList.add('hovered'));
    card.addEventListener('mouseleave', () => card.classList.remove('hovered'));
  });

  // --- Featured work: poster swaps to looping video on hover / focus ---
  if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    document.querySelectorAll('.featured-tile').forEach((tile) => {
      const video = tile.querySelector('.featured-tile__video');
      if (!video) return;

      const play = () => {
        video.play().catch(() => {});
      };
      const pause = () => {
        video.pause();
        try {
          video.currentTime = 0;
        } catch (err) {
          /* ignore */
        }
      };

      tile.addEventListener('mouseenter', play);
      tile.addEventListener('mouseleave', pause);
      tile.addEventListener('focus', play);
      tile.addEventListener('blur', pause);
    });
  }

  // --- Featured runway: sticky viewport + scroll-driven horizontal reveal ---
  const featuredRunway = document.getElementById('featured-runway');
  const featuredTrack = document.getElementById('featured-runway-track');
  const featuredSticky = featuredRunway ? featuredRunway.querySelector('.featured-runway__sticky') : null;
  const featuredSection = document.querySelector('.featured');
  const featuredHeader = featuredSection ? featuredSection.querySelector('.featured__header') : null;
  if (
    featuredSection &&
    isDomTarget(featuredHeader) &&
    gsap &&
    ScrollTrigger &&
    window.matchMedia('(min-width: 901px)').matches
  ) {
    const resetFeaturedIntroState = () => {
      featuredSection.style.setProperty('--ft-progress', '0');
      featuredSection.style.setProperty('--ft-dock', '0');
      featuredSection.style.setProperty('--fw-progress', '0');
      setGsapFullscreenNavHidden('featuredTextIntro', false);
    };

    const setupFeaturedIntro = () => {
      const old = ScrollTrigger.getById('featuredTextIntro');
      if (old) old.kill();
      gsap.set(featuredSection, {
        '--ft-progress': 0,
        '--ft-dock': 0,
        '--fw-progress': 0
      });

      const introTimeline = gsap.timeline({
        scrollTrigger: {
          id: 'featuredTextIntro',
          trigger: featuredHeader,
          start: () => 'top top+=' + getSiteNavScrollTriggerInset(),
          end: '+=250%',
          pin: featuredHeader,
          pinSpacing: true,
          anticipatePin: 1,
          scrub: 0.9,
          invalidateOnRefresh: true,
          onEnter: () => setGsapFullscreenNavHidden('featuredTextIntro', false),
          onEnterBack: () => setGsapFullscreenNavHidden('featuredTextIntro', false),
          onLeave: () => {
            featuredSection.style.setProperty('--ft-progress', '1');
            featuredSection.style.setProperty('--ft-dock', '1');
            featuredSection.style.setProperty('--fw-progress', '1');
            setGsapFullscreenNavHidden('featuredTextIntro', false);
          },
          onLeaveBack: resetFeaturedIntroState,
          onToggle: (self) => {
            if (!self.isActive && self.direction < 0) resetFeaturedIntroState();
          }
        },
      });
      introTimeline.to(featuredSection, {
        '--ft-progress': 1,
        '--fw-progress': 1,
        ease: 'none',
        duration: 0.74
      });
      introTimeline.to(featuredSection, {
        '--ft-dock': 1,
        ease: 'none',
        duration: 0.26
      });
    };
    setupFeaturedIntro();
    window.addEventListener('resize', () => {
      setupFeaturedIntro();
      ScrollTrigger.refresh();
    });
  }

  if (
    featuredRunway &&
    featuredTrack &&
    featuredSticky &&
    gsap &&
    ScrollTrigger &&
    window.matchMedia('(min-width: 901px)').matches
  ) {
    const featuredCards = Array.from(featuredTrack.querySelectorAll('.featured-runway__card'));
    const featuredKicker = document.getElementById('featured-runway-kicker');
    const featuredHeading = document.getElementById('featured-runway-heading');
    const featuredDesc = document.getElementById('featured-runway-desc');
    let lastActiveIdx = -1;

    const updateFeaturedCopy = (card) => {
      if (!card || !featuredHeading || !featuredDesc) return;
      const nextKicker = card.getAttribute('data-kicker') || 'Featured collection';
      const nextHeading = card.getAttribute('data-heading') || 'Selected projects in motion';
      const nextDesc =
        card.getAttribute('data-desc') ||
        'Dummy copy: this story updates for each featured visual as you scroll through the runway.';

      if (gsap) {
        gsap.to([featuredKicker, featuredHeading, featuredDesc], {
          autoAlpha: 0,
          y: 8,
          duration: 0.14,
          ease: 'power1.out',
          onComplete: () => {
            if (featuredKicker) featuredKicker.textContent = nextKicker;
            featuredHeading.textContent = nextHeading;
            featuredDesc.textContent = nextDesc;
            gsap.to([featuredKicker, featuredHeading, featuredDesc], {
              autoAlpha: 1,
              y: 0,
              duration: 0.22,
              ease: 'power2.out',
            });
          },
        });
      } else {
        if (featuredKicker) featuredKicker.textContent = nextKicker;
        featuredHeading.textContent = nextHeading;
        featuredDesc.textContent = nextDesc;
      }
    };

    const setActiveFeaturedCard = () => {
      if (!featuredCards.length) return;
      const viewport = featuredTrack.parentElement;
      if (!viewport) return;
      const vr = viewport.getBoundingClientRect();
      const targetX = vr.left + vr.width * 0.5; // center of fixed window-clip
      let activeIdx = 0;
      let best = Infinity;

      featuredCards.forEach((card, idx) => {
        const r = card.getBoundingClientRect();
        const cx = r.left + r.width * 0.5;
        const d = Math.abs(cx - targetX);
        if (d < best) {
          best = d;
          activeIdx = idx;
        }
      });

      featuredCards.forEach((card, idx) => {
        card.classList.toggle('is-active', idx === activeIdx);
        card.classList.toggle('is-preview', idx > activeIdx);
        card.classList.toggle('is-past', idx < activeIdx);
      });

      if (activeIdx !== lastActiveIdx) {
        lastActiveIdx = activeIdx;
        updateFeaturedCopy(featuredCards[activeIdx]);
      }
    };

    const setupFeaturedRunway = () => {
      const viewport = featuredTrack.parentElement;
      const viewportWidth = viewport ? viewport.clientWidth : 0;
      const overflow = Math.max(0, featuredTrack.scrollWidth - viewportWidth);
      const cards = Array.from(featuredTrack.querySelectorAll('.featured-runway__card'));
      const targetX = viewportWidth * 0.5;
      let neededTravel = overflow;
      if (cards.length) {
        const lastCard = cards[cards.length - 1];
        const lastCenter = lastCard.offsetLeft + lastCard.offsetWidth * 0.5;
        /* Allow enough travel so final cards can actually enter/center in the viewport target zone. */
        neededTravel = Math.max(overflow, lastCenter - targetX);
      }
      gsap.set(featuredTrack, { x: 0 });
      if (neededTravel <= 0) return;

      /* Horizontal distance for the runway, then a short extra scroll on the last slide before pin
         releases so See more begins slightly later. */
      const travelScroll = Math.max(neededTravel * 1.25, window.innerHeight * 1.6);
      const postHoldScroll = window.innerHeight * 1.3;
      const totalScroll = travelScroll + postHoldScroll;
      const travelFrac = travelScroll / totalScroll;

      const runwayTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: featuredRunway,
          start: () => 'top top+=' + getSiteNavScrollTriggerInset(),
          end: '+=' + totalScroll,
          pin: featuredSticky,
          pinSpacing: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
          onEnter: () => {
            featuredSection.style.setProperty('--fw-progress', '1');
            featuredSection.style.setProperty('--ft-progress', '1');
            featuredSection.style.setProperty('--ft-dock', '1');
            if (featuredSection) featuredSection.classList.add('is-runway-active');
            setGsapFullscreenNavHidden('featuredRunway', true);
          },
          onEnterBack: () => {
            featuredSection.style.setProperty('--fw-progress', '1');
            featuredSection.style.setProperty('--ft-progress', '1');
            featuredSection.style.setProperty('--ft-dock', '1');
            if (featuredSection) featuredSection.classList.add('is-runway-active');
            featuredRunway.classList.remove('is-ending');
            setGsapFullscreenNavHidden('featuredRunway', true);
          },
          onLeave: () => {
            if (featuredSection) featuredSection.classList.remove('is-runway-active');
            setGsapFullscreenNavHidden('featuredRunway', false);
          },
          onLeaveBack: () => {
            if (featuredSection) featuredSection.classList.remove('is-runway-active');
            setGsapFullscreenNavHidden('featuredRunway', false);
          },
          onUpdate: (self) => {
            setActiveFeaturedCard();
            const isEnding = self.progress >= travelFrac * 0.96;
            featuredRunway.classList.toggle('is-ending', isEnding);
          },
          onToggle: (self) => {
            if (self.isActive && featuredSection) featuredSection.classList.add('is-runway-active');
          },
        },
      });
      runwayTimeline.to(featuredTrack, { x: -neededTravel, duration: travelScroll, ease: 'none' });
      runwayTimeline.to({}, { duration: postHoldScroll });
      setActiveFeaturedCard();
    };

    setupFeaturedRunway();
    window.addEventListener('load', () => {
      ScrollTrigger.getAll().forEach((st) => {
        if (st.trigger === featuredRunway) st.kill();
      });
      setupFeaturedRunway();
      ScrollTrigger.refresh();
      setActiveFeaturedCard();
    });

    featuredTrack.querySelectorAll('img, video').forEach((media) => {
      const eventName = media.tagName === 'VIDEO' ? 'loadedmetadata' : 'load';
      media.addEventListener(
        eventName,
        () => {
          ScrollTrigger.getAll().forEach((st) => {
            if (st.trigger === featuredRunway) st.kill();
          });
          setupFeaturedRunway();
          ScrollTrigger.refresh();
          setActiveFeaturedCard();
        },
        { once: true }
      );
    });

    window.addEventListener('resize', () => {
      ScrollTrigger.getAll().forEach((st) => {
        if (st.trigger === featuredRunway) st.kill();
      });
      setupFeaturedRunway();
      ScrollTrigger.refresh();
      setActiveFeaturedCard();
    });
  }

  // --- Sidebar dots: five homepage anchors (We solve + Trust founders = one band) ---
  const sidebarAnchorSelectors = [
    '.hero',
    '.scroll-video-section',
    '#wearable',
    '.see-more-section',
    '.we-solve-trusted-band',
  ];
  const sidebarAnchors = sidebarAnchorSelectors
    .map((sel) => document.querySelector(sel))
    .filter((el) => el instanceof HTMLElement);
  const dots = document.querySelectorAll('.sidebar-dot');
  const updateSidebarDots = () => {
    if (!sidebarAnchors.length) return;
    const y = getAppScrollY() + window.innerHeight / 2;
    let activeIndex = 0;
    sidebarAnchors.forEach((anchor, i) => {
      if (anchor.offsetTop <= y) activeIndex = i;
    });
    dots.forEach((dot, i) => dot.classList.toggle('active', i === activeIndex));
  };
  bindAppScroll(updateSidebarDots);
  updateSidebarDots();

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const target = sidebarAnchors[i];
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // --- Spinning CTA: React HomePage owns navigation via onClick + navigate('/works') ---

  // --- See more orbit: line → circle intro, then scroll-reactive spin ---
  const seeMoreOrbitRoot = document.querySelector('.see-more-orbit');
  let seeMoreOrbitIntroDone = false;
  let seeMoreFormationIo = null;
  let seeMoreOrbitResizeTimer = null;
  let seeMoreOrbitRelayoutTimer = null;
  let seeMoreOrbitAngle = 0;
  let seeMoreSpinRamp = 0;
  let seeMoreOrbitTrackEl = null;
  let seeMoreLockedRingR = 0;
  let seeMoreFormationCooldownUntil = 0;

  const isSeeMoreClientLogosOrbit = (orbit) =>
    orbit instanceof Element && orbit.classList.contains('see-more-orbit--client-logos');

  const getSeeMoreOrbitTrack = () => {
    if (seeMoreOrbitTrackEl?.isConnected) return seeMoreOrbitTrackEl;
    const track = document.querySelector('.see-more-orbit .orbit-track');
    seeMoreOrbitTrackEl = track instanceof HTMLElement ? track : null;
    return seeMoreOrbitTrackEl;
  };

  const applySeeMoreOrbitSpin = (degrees) => {
    const spin = Number.isFinite(degrees) ? degrees : 0;
    const track = getSeeMoreOrbitTrack();
    if (!track) return;
    track.style.transform = `rotate(${spin}deg)`;
    track.querySelectorAll('.orbit-card').forEach((c) => {
      if (c instanceof HTMLElement) c.style.setProperty('--orbit-spin', `${spin}deg`);
    });
  };

  const resetSeeMoreOrbitSpin = () => {
    seeMoreOrbitAngle = 0;
    seeMoreSpinRamp = 0;
    applySeeMoreOrbitSpin(0);
  };

  const layoutSeeMoreOrbitCards = () => {
    const orbit = document.querySelector('.see-more-orbit');
    const cards = orbit?.querySelectorAll('.orbit-track > .orbit-card');
    if (!orbit || !cards?.length) return null;
    const w = orbit.getBoundingClientRect().width;
    if (!Number.isFinite(w) || w < 64) return null;
    const N = cards.length;
    const narrowUi =
      typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches;
    const clientLogos = isSeeMoreClientLogosOrbit(orbit);
    const fallback = Math.min(200, Math.max(72, w * 0.15));
    let cardPx = fallback;
    if (clientLogos) {
      cardPx = narrowUi ? Math.min(w * 0.155, 82) : Math.min(Math.max(104, w * 0.22), 240);
    } else {
      cards.forEach((card) => {
        if (card instanceof HTMLElement) {
          const cw = card.getBoundingClientRect().width;
          if (cw > 12) cardPx = Math.max(cardPx, cw);
        }
      });
    }
    const sinHalf = Math.sin(Math.PI / Math.max(N, 1));
    const rChord = (cardPx * 1.1) / (2 * Math.max(sinHalf, 0.001));
    const ctaEl = orbit.querySelector('.spinning-cta');
    const labelEl = orbit.querySelector('.spinning-cta .center-text');
    const measureEl =
      labelEl instanceof HTMLElement ? labelEl : ctaEl instanceof HTMLElement ? ctaEl : null;
    let labelRadius = 0;
    if (measureEl instanceof HTMLElement) {
      // Use layout box (offset*) so hover `transform: scale()` on `.center-text` does not
      // shrink/expand the ring and pull tiles through the headline on pointerenter/leave.
      const ow = measureEl.offsetWidth;
      const oh = measureEl.offsetHeight;
      if (ow > 12 && oh > 12) {
        labelRadius = Math.hypot(ow, oh) * 0.5;
      } else {
        const b = measureEl.getBoundingClientRect();
        labelRadius = Math.hypot(b.width, b.height) * 0.5;
      }
    }
    if (!(labelRadius > 24)) {
      labelRadius =
        narrowUi && clientLogos ? Math.max(w * 0.2, 88) : Math.max(w * 0.24, 150);
    } else if (narrowUi && clientLogos && labelRadius > w * 0.34) {
      labelRadius = w * 0.34;
    }
    const centerPad = narrowUi && clientLogos ? 64 : 48;
    const rClearCenter = labelRadius + cardPx * 0.55 + centerPad;
    const ringMinFrac = clientLogos ? (narrowUi ? 0.4 : 0.46) : narrowUi ? 0.32 : 0.3;
    const Rlo = Math.max(rChord, rClearCenter, w * ringMinFrac);
    let R = Number.isFinite(Rlo) ? Rlo : Math.max(w * 0.32, 140);
    if (clientLogos) {
      const preferredR = w * (narrowUi ? 0.42 : 0.48);
      R = Math.max(R, preferredR, rClearCenter * 1.06);
    }
    if (narrowUi && clientLogos) {
      const Rcap = w * 0.48;
      if (R > Rcap) R = Rcap;
      if (R < rChord) R = rChord;
    }
    if (seeMoreLockedRingR > 0 && orbit.classList.contains('is-forming')) {
      R = seeMoreLockedRingR;
    }
    const edgeBleed = cardPx * 0.5 + (clientLogos ? 16 : 12);
    const maxRingR = Math.max(
      rChord * 0.96,
      w * (clientLogos ? 0.58 : 0.5) - edgeBleed * 0.72
    );
    if (R > maxRingR) R = maxRingR;
    const lineGap = Math.min(160, Math.max(36, (w * 0.92 - cardPx * N) / Math.max(N - 1, 1)));
    const circle = (i) => {
      const angle = -Math.PI / 2 + (i / N) * 2 * Math.PI;
      return {
        x: Math.cos(angle) * R,
        y: Math.sin(angle) * R,
        r: 0,
      };
    };
    const line = (i) => ({ x: (i - (N - 1) / 2) * lineGap, y: 0, r: 0 });
    return { orbit, cards, N, circle, line, w, R };
  };

  const applySeeMoreLineLayout = () => {
    const L = layoutSeeMoreOrbitCards();
    if (!L) return;
    L.cards.forEach((card, i) => {
      const p = L.line(i);
      gsap.set(card, { '--x': `${p.x}px`, '--y': `${p.y}px`, '--r': `${p.r}deg` });
    });
  };

  const applySeeMoreCircleLayout = () => {
    const L = layoutSeeMoreOrbitCards();
    if (!L) return L;
    seeMoreLockedRingR = L.R;
    L.cards.forEach((card, i) => {
      const c = L.circle(i);
      gsap.set(card, { '--x': `${c.x}px`, '--y': `${c.y}px`, '--r': `${c.r}deg` });
    });
    return L;
  };

  const parseOrbitCssPx = (el, prop) => {
    const raw = el && getComputedStyle(el).getPropertyValue(prop).trim();
    const m = raw && /^(-?[\d.]+)px$/.exec(raw);
    return m ? parseFloat(m[1]) : NaN;
  };

  const placeSeeMoreCardsOnRing = (L, { animate = false, duration = 0.5 } = {}) => {
    if (!L) return;
    L.cards.forEach((card, i) => {
      const c = L.circle(i);
      const vars = {
        '--x': `${c.x}px`,
        '--y': `${c.y}px`,
        '--r': `${c.r}deg`,
      };
      if (animate) {
        gsap.to(card, { ...vars, duration, ease: 'power2.out', overwrite: 'auto' });
      } else {
        gsap.set(card, vars);
      }
    });
  };

  /** Logos still on the intro line or behind the headline — not on the ring. */
  const isSeeMoreCardOffRing = (card, L) => {
    const x = parseOrbitCssPx(card, '--x');
    const y = parseOrbitCssPx(card, '--y');
    if (!Number.isFinite(x) || !Number.isFinite(y)) return true;
    const r = Math.hypot(x, y);
    const targetR = L.R;
    if (Math.abs(r - targetR) < 20) return false;
    const onIntroLine = Math.abs(y) < 8 && Math.abs(x) < L.w * 0.52;
    const behindHeadline = r < Math.min(40, targetR * 0.22);
    return onIntroLine || behindHeadline;
  };

  const easeSeeMoreCenterStuckCards = (onDone) => {
    const L = layoutSeeMoreOrbitCards();
    if (!L) {
      onDone?.();
      return;
    }
    const stuck = [];
    L.cards.forEach((card, i) => {
      if (!(card instanceof HTMLElement)) return;
      if (isSeeMoreCardOffRing(card, L)) stuck.push({ card, c: L.circle(i) });
    });
    if (!stuck.length) {
      onDone?.();
      return;
    }
    const tl = gsap.timeline({ onComplete: onDone });
    stuck.forEach(({ card, c }) => {
      tl.to(
        card,
        {
          '--x': `${c.x}px`,
          '--y': `${c.y}px`,
          '--r': `${c.r}deg`,
          duration: 1.05,
          ease: 'power2.inOut',
          overwrite: 'auto',
        },
        0
      );
    });
  };

  const waitForSeeMoreOrbitMedia = async (orbit, timeoutMs = 5000) => {
    const media = orbit.querySelectorAll('.orbit-card__img, .orbit-card__video');
    if (!media.length) return;

    const settleImage = async (img) => {
      if (!img.complete) {
        await new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      }
      try {
        if (typeof img.decode === 'function') await img.decode();
      } catch {
        /* ignore */
      }
    };

    await Promise.race([
      Promise.all(
        [...media].map(async (el) => {
          if (el instanceof HTMLImageElement) return settleImage(el);
          if (el instanceof HTMLVideoElement && el.readyState < 2) {
            await new Promise((resolve) => {
              el.addEventListener('loadeddata', resolve, { once: true });
              el.addEventListener('error', resolve, { once: true });
            });
          }
        })
      ),
      new Promise((resolve) => {
        window.setTimeout(resolve, timeoutMs);
      }),
    ]);
  };

  const scheduleSeeMoreOrbitRelayout = () => {
    if (!seeMoreOrbitIntroDone) return;
    if (performance.now() < seeMoreFormationCooldownUntil) return;
    if (seeMoreOrbitRelayoutTimer) clearTimeout(seeMoreOrbitRelayoutTimer);
    seeMoreOrbitRelayoutTimer = setTimeout(() => {
      seeMoreOrbitRelayoutTimer = null;
      if (performance.now() < seeMoreFormationCooldownUntil) return;
      const L = layoutSeeMoreOrbitCards();
      if (!L) return;
      if (seeMoreLockedRingR > 0 && Math.abs(L.R - seeMoreLockedRingR) < 18) return;
      seeMoreLockedRingR = L.R;
      placeSeeMoreCardsOnRing(L, { animate: true, duration: 0.55 });
    }, 150);
  };

  const SEE_MORE_FORMATION_DURATION = 1.65;
  const SEE_MORE_CLIENT_CIRCLE_DURATION = 1.15;

  /** Client logos: equal spacing on a fixed-radius ring (no horizontal line intro). */
  const tweenSeeMoreClientCircleFormation = (L, onDone) => {
    if (!L?.cards?.length) {
      onDone?.();
      return;
    }
    seeMoreLockedRingR = L.R;
    const tl = gsap.timeline({ onComplete: onDone });
    L.cards.forEach((card, i) => {
      const to = L.circle(i);
      const from = { x: to.x * 0.9, y: to.y * 0.9 };
      gsap.set(card, {
        '--x': `${from.x}px`,
        '--y': `${from.y}px`,
        '--r': `${to.r}deg`,
      });
      tl.to(
        card,
        {
          '--x': `${to.x}px`,
          '--y': `${to.y}px`,
          '--r': `${to.r}deg`,
          duration: SEE_MORE_CLIENT_CIRCLE_DURATION,
          ease: 'power2.out',
          overwrite: 'auto',
        },
        0
      );
    });
  };

  const tweenSeeMoreCardsOntoRing = (L, onDone) => {
    if (!L?.cards?.length) {
      onDone?.();
      return;
    }
    seeMoreLockedRingR = L.R;
    const tl = gsap.timeline({ onComplete: onDone });
    L.cards.forEach((card, i) => {
      const from = L.line(i);
      const to = L.circle(i);
      gsap.set(card, {
        '--x': `${from.x}px`,
        '--y': `${from.y}px`,
        '--r': `${from.r}deg`,
      });
      tl.fromTo(
        card,
        {
          '--x': `${from.x}px`,
          '--y': `${from.y}px`,
          '--r': `${from.r}deg`,
          immediateRender: false,
        },
        {
          '--x': `${to.x}px`,
          '--y': `${to.y}px`,
          '--r': `${to.r}deg`,
          duration: SEE_MORE_FORMATION_DURATION,
          ease: 'power2.inOut',
          overwrite: 'auto',
        },
        0
      );
    });
  };

  const runSeeMoreFormation = (attempt = 0) => {
    const L = layoutSeeMoreOrbitCards();
    if (!L) {
      if (attempt < 90) {
        requestAnimationFrame(() => runSeeMoreFormation(attempt + 1));
        return;
      }
      document.querySelector('.see-more-orbit')?.classList.remove('is-forming');
      return;
    }
    const { orbit } = L;
    const clientLogos = isSeeMoreClientLogosOrbit(orbit);
    orbit.classList.remove('is-formed');
    seeMoreOrbitIntroDone = false;
    seeMoreLockedRingR = 0;
    resetSeeMoreOrbitSpin();
    gsap.killTweensOf(L.cards);

    const finishFormation = () => {
      const Lf = layoutSeeMoreOrbitCards();
      if (Lf) {
        seeMoreLockedRingR = Lf.R;
        placeSeeMoreCardsOnRing(Lf, { animate: false });
      }
      const done = () => {
        seeMoreFormationCooldownUntil = performance.now() + 5000;
        seeMoreOrbitIntroDone = true;
        seeMoreSpinRamp = 0;
        orbit.classList.remove('is-forming');
        orbit.classList.add('is-formed');
      };
      if (clientLogos) {
        done();
        return;
      }
      easeSeeMoreCenterStuckCards(done);
    };

    void (async () => {
      await waitForSeeMoreOrbitMedia(orbit);
      if (!orbit.classList.contains('is-forming')) return;
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      if (!orbit.classList.contains('is-forming')) return;
      const L2 = clientLogos ? applySeeMoreCircleLayout() : layoutSeeMoreOrbitCards();
      if (!L2) return;
      if (!clientLogos) applySeeMoreLineLayout();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!orbit.classList.contains('is-forming')) return;
          const skipOrbitTween =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(max-width: 767.98px)').matches;
          if (clientLogos && skipOrbitTween) {
            placeSeeMoreCardsOnRing(L2, { animate: false });
            finishFormation();
          } else if (clientLogos) {
            tweenSeeMoreClientCircleFormation(L2, finishFormation);
          } else {
            tweenSeeMoreCardsOntoRing(L2, finishFormation);
          }
        });
      });
    })();
  };

  /** Client logo ring: layout + spin immediately (no line intro / long media wait). */
  const bootstrapSeeMoreClientOrbit = () => {
    const orbit = document.querySelector('.see-more-orbit');
    if (!orbit || !isSeeMoreClientLogosOrbit(orbit)) return false;
    const cards = orbit.querySelectorAll('.orbit-track > .orbit-card');
    if (cards.length < 2) return false;

    orbit.classList.remove('is-forming');
    orbit.classList.add('is-formed');
    gsap.killTweensOf(cards);
    const L = applySeeMoreCircleLayout();
    if (L) placeSeeMoreCardsOnRing(L, { animate: false });
    seeMoreFormationCooldownUntil = performance.now() + 2500;
    seeMoreOrbitIntroDone = true;
    seeMoreSpinRamp = 0;
    return true;
  };

  const scheduleSeeMoreFormation = () => {
    const o = document.querySelector('.see-more-orbit');
    if (!o || o.classList.contains('is-forming') || o.classList.contains('is-formed')) return;
    const cards = o.querySelectorAll('.orbit-track > .orbit-card');
    if (cards.length < 2) return;

    if (isSeeMoreClientLogosOrbit(o)) {
      o.classList.add('is-forming');
      applySeeMoreCircleLayout();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => bootstrapSeeMoreClientOrbit());
      });
      return;
    }

    o.classList.add('is-forming');
    applySeeMoreLineLayout();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        runSeeMoreFormation();
      });
    });
  };

  let seeMoreSectionRevealed = false;

  const ensureSeeMoreVisible = () => {
    const sec = document.querySelector('.see-more-section');
    if (!sec) return;
    gsap.set(sec, {
      autoAlpha: 1,
      opacity: 1,
      visibility: 'visible',
      pointerEvents: 'auto',
      clearProps: 'transform'
    });
    const stage = sec.querySelector('.see-more-stage');
    if (stage) {
      gsap.set(stage, {
        autoAlpha: 1,
        opacity: 1,
        visibility: 'visible',
        clearProps: 'transform,width,height,borderRadius'
      });
    }
  };

  const activateSeeMoreSection = () => {
    if (!seeMoreSectionRevealed) {
      seeMoreSectionRevealed = true;
      if (isSeeMoreClientLogosOrbit(document.querySelector('.see-more-orbit'))) {
        bootstrapSeeMoreClientOrbit();
      } else {
        tryStartSeeMoreOrbit();
      }
    } else {
      tryStartSeeMoreOrbit();
    }
  };

  const tryStartSeeMoreOrbit = () => {
    const orbit = document.querySelector('.see-more-orbit');
    if (!orbit) return;
    if (orbit.classList.contains('is-formed')) {
      if (!seeMoreOrbitIntroDone) bootstrapSeeMoreClientOrbit();
      return;
    }
    if (orbit.classList.contains('is-forming')) return;
    const cards = orbit.querySelectorAll('.orbit-track > .orbit-card');
    if (cards.length < 2) return;
    scheduleSeeMoreFormation();
  };

  const seeMoreSectionEl = document.querySelector('.see-more-section');

  if (seeMoreSectionEl) {
    ensureSeeMoreVisible();
    if (seeMoreOrbitRoot && isSeeMoreClientLogosOrbit(seeMoreOrbitRoot)) {
      applySeeMoreCircleLayout();
    }
  }
  if (seeMoreSectionEl && seeMoreOrbitRoot) {
    seeMoreFormationIo?.disconnect();
    seeMoreFormationIo = null;

    const seeMoreMobile =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 767.98px)').matches;
    seeMoreFormationIo = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const minRatio = seeMoreMobile ? 0.22 : 0.12;
        if (!entry?.isIntersecting || entry.intersectionRatio < minRatio) return;
        ensureSeeMoreVisible();
        activateSeeMoreSection();
      },
      {
        threshold: [0, 0.12, 0.22, 0.28, 0.45],
        rootMargin: seeMoreMobile ? '0px 0px -12% 0px' : '0px 0px 4% 0px',
      }
    );
    seeMoreFormationIo.observe(seeMoreSectionEl);
    requestAnimationFrame(() => {
      ensureSeeMoreVisible();
      const r = seeMoreSectionEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const peekOk = seeMoreMobile
        ? r.top < vh * 0.72 && r.bottom > vh * 0.14
        : r.top < vh * 0.98 && r.bottom > 0;
      if (peekOk) activateSeeMoreSection();
    });

    if (gsap && ScrollTrigger) {
      ScrollTrigger.create({
        id: 'seeMoreInView',
        trigger: seeMoreSectionEl,
        start: seeMoreMobile ? 'top 78%' : 'top 88%',
        onEnter: () => {
          ensureSeeMoreVisible();
          activateSeeMoreSection();
        },
        onEnterBack: () => {
          ensureSeeMoreVisible();
          activateSeeMoreSection();
        }
      });
    }
  }

  const onSeeMoreOrbitItemsChanged = () => {
    const orbit = document.querySelector('.see-more-orbit');
    if (!orbit) return;
    seeMoreOrbitTrackEl = null;
    const cards = orbit.querySelectorAll('.orbit-track > .orbit-card');
    if (cards.length) gsap.killTweensOf(cards);
    const neverStarted = !orbit.classList.contains('is-formed') && !orbit.classList.contains('is-forming');
    if (!neverStarted) {
      orbit.classList.remove('is-formed', 'is-forming');
      seeMoreOrbitIntroDone = false;
      seeMoreLockedRingR = 0;
      resetSeeMoreOrbitSpin();
    }
    if (isSeeMoreClientLogosOrbit(orbit)) applySeeMoreCircleLayout();
    else applySeeMoreLineLayout();
    const sec = document.querySelector('.see-more-section');
    if (!sec) return;
    const r = sec.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.98 && r.bottom > 0 && cards.length >= 2) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => tryStartSeeMoreOrbit());
      });
    }
  };
  if (seeMoreOrbitRoot) {
    document.addEventListener('kamaan:see-more-orbit-items', onSeeMoreOrbitItemsChanged);
  }

  const onSeeMoreOrbitResize = () => {
    if (seeMoreOrbitResizeTimer) clearTimeout(seeMoreOrbitResizeTimer);
    seeMoreOrbitResizeTimer = setTimeout(() => {
      seeMoreOrbitResizeTimer = null;
      if (!seeMoreOrbitIntroDone) {
        const orbit = document.querySelector('.see-more-orbit');
        if (orbit?.classList.contains('is-forming')) return;
        const sec = document.querySelector('.see-more-section');
        const secInView =
          sec &&
          sec.getBoundingClientRect().top < window.innerHeight * 0.98 &&
          sec.getBoundingClientRect().bottom > 0;
        if (isSeeMoreClientLogosOrbit(orbit) && secInView) {
          bootstrapSeeMoreClientOrbit();
        } else if (isSeeMoreClientLogosOrbit(orbit)) {
          applySeeMoreCircleLayout();
        } else {
          applySeeMoreLineLayout();
        }
        return;
      }
      const L = layoutSeeMoreOrbitCards();
      if (!L) return;
      if (seeMoreLockedRingR > 0 && Math.abs(L.R - seeMoreLockedRingR) < 22) return;
      seeMoreLockedRingR = L.R;
      placeSeeMoreCardsOnRing(L, { animate: true, duration: 0.4 });
      if (!isSeeMoreClientLogosOrbit(L.orbit)) easeSeeMoreCenterStuckCards();
    }, 100);
  };
  if (seeMoreOrbitRoot) {
    window.addEventListener('resize', onSeeMoreOrbitResize, { passive: true });
    seeMoreOrbitRoot.addEventListener(
      'load',
      (e) => {
        const t = e.target;
        if (!(t instanceof HTMLImageElement) || !t.classList.contains('orbit-card__img')) return;
        if (!seeMoreOrbitIntroDone || performance.now() < seeMoreFormationCooldownUntil) return;
        scheduleSeeMoreOrbitRelayout();
      },
      true
    );
  }

  const seeMoreForOrbit = seeMoreOrbitRoot ? document.querySelector('.see-more-section') : null;
  if (seeMoreForOrbit && seeMoreOrbitRoot) {
    const baseSpeed = 7; // faster default
    const maxBoost = 150;
    const hoverBoost = 10;
    let rafId = 0;
    let lastTs = 0;
    let boostSpeed = 0;
    let currentSpeed = baseSpeed;
    let lastScrollY = getAppScrollY();
    let isHoveringSeeMore = false;

    const isInSeeMoreViewport = () => {
      const rect = seeMoreForOrbit.getBoundingClientRect();
      const mid = window.innerHeight * 0.5;
      return rect.top <= mid && rect.bottom >= mid;
    };

    const animateOrbit = (timestamp) => {
      if (!lastTs) lastTs = timestamp;
      const dt = Math.min((timestamp - lastTs) / 1000, 0.05);
      lastTs = timestamp;

      boostSpeed *= Math.pow(0.2, dt);
      const targetSpeed = baseSpeed + boostSpeed + (isHoveringSeeMore ? hoverBoost : 0);
      currentSpeed += (targetSpeed - currentSpeed) * Math.min(dt * 10, 1);
      const orbitEl = document.querySelector('.see-more-orbit');
      const canSpin =
        seeMoreOrbitIntroDone ||
        (orbitEl instanceof Element && orbitEl.classList.contains('is-formed'));
      if (canSpin && !seeMoreOrbitIntroDone && orbitEl?.classList.contains('is-formed')) {
        seeMoreOrbitIntroDone = true;
      }
      if (canSpin) {
        seeMoreSpinRamp = Math.min(1, seeMoreSpinRamp + dt / 1.1);
        seeMoreOrbitAngle += currentSpeed * dt * seeMoreSpinRamp;
        applySeeMoreOrbitSpin(seeMoreOrbitAngle);
      } else if (isInSeeMoreViewport()) {
        tryStartSeeMoreOrbit();
        seeMoreSpinRamp = 0;
        applySeeMoreOrbitSpin(seeMoreOrbitAngle);
      } else {
        seeMoreSpinRamp = 0;
        applySeeMoreOrbitSpin(0);
      }
      rafId = requestAnimationFrame(animateOrbit);
    };

    const onScroll = () => {
      const nextScrollY = getAppScrollY();
      const delta = nextScrollY - lastScrollY;
      lastScrollY = nextScrollY;

      // Only downward scroll inside See More should create a short speed burst.
      if (delta > 0 && isInSeeMoreViewport()) {
        boostSpeed = Math.min(boostSpeed + delta * 0.14, maxBoost);
      }
    };

    const startOrbit = () => {
      if (!rafId) rafId = requestAnimationFrame(animateOrbit);
    };

    const stopOrbit = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    startOrbit();
    seeMoreForOrbit.addEventListener('mouseenter', () => {
      isHoveringSeeMore = true;
    });
    seeMoreForOrbit.addEventListener('mouseleave', () => {
      isHoveringSeeMore = false;
    });
    bindAppScroll(onScroll);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopOrbit();
      else startOrbit();
    });

  }

  // --- Works: filter by industry ---
  let worksPopBound = false;
  const updateWorksCenterPop = () => {
    const worksCards = Array.from(document.querySelectorAll('.works-card'));
    const viewportCenter = window.innerHeight * 0.5;
    const activeRange = window.innerHeight * 0.58;

    worksCards.forEach((card, index) => {
      if (card.closest('.works-playground')) {
        card.style.setProperty('--center-scale', '1');
        card.style.setProperty('--center-lift', '0px');
        card.style.setProperty('--center-rotate', '0deg');
        card.style.setProperty('--center-glow', '0');
        return;
      }
      if (card.style.display === 'none' || !card.classList.contains('is-visible')) return;
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.top + rect.height * 0.5;
      const distance = Math.abs(cardCenter - viewportCenter);
      const t = Math.max(0, 1 - distance / activeRange);
      const scale = 0.82 + t * 0.26;
      const lift = -4 - t * 18;
      const side = index % 2 === 0 ? -1 : 1;
      const rotate = side * (1 - t) * 2.8;
      card.style.setProperty('--center-scale', scale.toFixed(3));
      card.style.setProperty('--center-lift', lift.toFixed(2) + 'px');
      card.style.setProperty('--center-rotate', rotate.toFixed(2) + 'deg');
      card.style.setProperty('--center-glow', t.toFixed(3));
    });
  };

  const initWorksCards = () => {
    const worksCards = Array.from(document.querySelectorAll('.works-card'));
    if (!worksCards.length) return;
    const cardsObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const card = entry.target;
          const index = worksCards.indexOf(card);
          setTimeout(() => card.classList.add('is-visible'), Math.max(0, index) * 55);
          cardsObserver.unobserve(card);
        });
      },
      { threshold: 0.18 }
    );
    worksCards.forEach((card) => cardsObserver.observe(card));
    if (!worksPopBound) {
      bindAppScroll(updateWorksCenterPop);
      window.addEventListener('resize', updateWorksCenterPop);
      worksPopBound = true;
    }
    requestAnimationFrame(updateWorksCenterPop);
  };

  initWorksCards();
  window.addEventListener('kamaan:works-rendered', initWorksCards);

  const worksFilter = document.getElementById('works-industry');
  if (worksFilter) {
    worksFilter.addEventListener('change', function () {
      const value = this.value;
      document.querySelectorAll('.works-card').forEach(function (card) {
        const show = value === 'all' || card.getAttribute('data-industry') === value;
        if (show) {
          card.style.display = '';
          requestAnimationFrame(() => {
            card.classList.remove('is-filtered-out');
            card.classList.add('is-visible');
            const evt = new Event('resize');
            window.dispatchEvent(evt);
          });
        } else {
          card.classList.add('is-filtered-out');
          setTimeout(() => {
            if (card.classList.contains('is-filtered-out')) card.style.display = 'none';
          }, 220);
        }
      });
    });
  }

  // --- Works page: freeze poster previews only (hover window videos play on demand) ---
  const worksCardVideos = Array.from(
    document.querySelectorAll('.works-playground video.works-card-poster')
  ) as HTMLVideoElement[];
  if (worksCardVideos.length) {
    worksCardVideos.forEach((video) => {
      video.autoplay = false;
      video.loop = false;
      video.removeAttribute('autoplay');
      video.removeAttribute('loop');
      const freeze = () => {
        try {
          video.pause();
          video.currentTime = 0;
        } catch (ignore) {}
      };
      freeze();
      video.addEventListener('loadeddata', freeze);
    });
  }

  // --- Services v2: sticky rail active state ---
  const serviceRails = Array.from(document.querySelectorAll('[data-service-rail]'));
  const serviceSteps = Array.from(document.querySelectorAll('[data-service-step]'));
  const servicePanels = Array.from(document.querySelectorAll('[data-service-panel]'));
  const serviceVisuals = Array.from(document.querySelectorAll('[data-service-visual]'));
  const servicesMobileMql = window.matchMedia('(max-width: 700px)');
  const isServicesMobileLayout = () => servicesMobileMql.matches;

  if (serviceRails.length && servicePanels.length) {
    const railById = new Map(serviceRails.map((rail) => [rail.getAttribute('data-service-rail'), rail]));
    const visualById = new Map(
      serviceVisuals.map((panel) => [panel.getAttribute('data-service-visual'), panel])
    );
    const serviceStepIds = ['design', 'develop', 'market', 'manage'];
    let activeServiceId = null;

    const serviceCopyParagraphs = Array.from(document.querySelectorAll('.services-v2-copy p'));
    const prepareServiceWords = () => {
      serviceCopyParagraphs.forEach((p) => {
        if (p.getAttribute('data-word-split') === '1') return;
        const text = (p.textContent || '').trim();
        if (!text) return;
        p.setAttribute('data-word-split', '1');
        p.classList.add('services-v2-word-cloud');
        p.textContent = '';
        const words = text.split(/\s+/);
        words.forEach((word, idx) => {
          const node = document.createElement('span');
          node.className = 'services-v2-word';
          node.textContent = word;
          p.appendChild(node);
          if (idx < words.length - 1) p.appendChild(document.createTextNode(' '));
        });
      });
    };

    const flickerWordsInPanel = (id) => {
      const panel = document.querySelector(`.services-v2-panel[data-service-panel="${id}"]`);
      if (!panel) return;
      const words = Array.from(panel.querySelectorAll('.services-v2-word'));
      const shuffled = words
        .map((word) => ({ word: word, sort: Math.random() }))
        .sort((a, b) => a.sort - b.sort)
        .map((x) => x.word);
      shuffled.forEach((word) => {
        word.classList.remove('is-flicker');
        void word.offsetWidth;
        const delay = Math.floor(Math.random() * 1200); // 0-1.2s random reveal window
        word.style.animationDelay = `${delay}ms`;
        word.classList.add('is-flicker');
      });
    };

    prepareServiceWords();

    const activateRail = (id) => {
      serviceRails.forEach((rail) => {
        rail.classList.toggle('active', rail.getAttribute('data-service-rail') === id);
      });
      servicePanels.forEach((panel) => {
        panel.classList.toggle('is-active', panel.getAttribute('data-service-panel') === id);
      });
      serviceVisuals.forEach((panel) => {
        panel.classList.toggle('is-active', panel.getAttribute('data-service-visual') === id);
      });
      if (activeServiceId !== id) {
        if (!isServicesMobileLayout()) {
          flickerWordsInPanel(id);
        }
        activeServiceId = id;
      }
    };

    serviceRails.forEach((rail) => {
      rail.addEventListener('click', (e) => {
        const id = rail.getAttribute('data-service-rail');
        const href = rail.getAttribute('href');
        if (href && href.startsWith('#')) e.preventDefault();
        activateRail(id);
        if (isServicesMobileLayout()) {
          const anchor = document.getElementById(`service-${id}`);
          const navOffset = 84;
          if (anchor && lenisInstance) {
            lenisInstance.scrollTo(anchor, { offset: -navOffset, duration: 1.05 });
          } else if (anchor) {
            const y = anchor.getBoundingClientRect().top + window.scrollY - navOffset;
            window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
          }
          return;
        }
        const step = document.querySelector(`[data-service-step="${id}"]`);
        if (step && lenisInstance) {
          lenisInstance.scrollTo(step, { offset: 0, duration: 1.1 });
        } else if (step) {
          step.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });

    const updateActiveByCoverage = () => {
      if (isServicesMobileLayout()) {
        let bestId: string | null = null;
        let bestRatio = -1;
        servicePanels.forEach((panel) => {
          const rect = panel.getBoundingClientRect();
          const visible = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
          const ratio = rect.height > 0 ? visible / rect.height : 0;
          const pid = panel.getAttribute('data-service-panel');
          if (pid && ratio > bestRatio) {
            bestRatio = ratio;
            bestId = pid;
          }
        });
        if (bestId && railById.has(bestId)) {
          activateRail(bestId);
        }
        return;
      }

      let bestId = null;
      let bestVisibleRatio = -1;
      let bestStep = null;

      serviceSteps.forEach((step) => {
        const rect = step.getBoundingClientRect();
        const visible = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
        const ratio = rect.height > 0 ? visible / rect.height : 0;
        if (ratio > bestVisibleRatio) {
          bestVisibleRatio = ratio;
          bestId = step.getAttribute('data-service-step');
          bestStep = step;
        }
      });

      serviceSteps.forEach((step) => {
        step.classList.toggle('is-current', step === bestStep);
      });

      if (bestId && railById.has(bestId)) {
        activateRail(bestId);
      }
    };

    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const syncVisualGalleryScroll = () => {
      if (isServicesMobileLayout()) {
        serviceStepIds.forEach((id) => {
          const panel = visualById.get(id);
          const track = panel?.querySelector('.services-v2-gallery-track');
          if (track) track.style.removeProperty('transform');
        });
        return;
      }
      serviceStepIds.forEach((id) => {
        const panel = visualById.get(id);
        if (!panel) return;
        const track = panel.querySelector('.services-v2-gallery-track');
        if (!track) return;
        const stepsForId = serviceSteps.filter(
          (step) => step.getAttribute('data-service-step') === id
        );
        if (!stepsForId.length) return;
        const firstRect = stepsForId[0].getBoundingClientRect();
        const lastRect = stepsForId[stepsForId.length - 1].getBoundingClientRect();
        const range = Math.max(1, lastRect.bottom - firstRect.top);
        const cursor = window.innerHeight * 0.52;
        const progress = clamp((cursor - firstRect.top) / range, 0, 1);
        const maxShift = Math.max(0, track.scrollHeight - panel.clientHeight + 12);
        track.style.transform = `translate3d(0, ${(-maxShift * progress).toFixed(1)}px, 0)`;
      });
    };

    const syncRailProgress = () => {
      if (isServicesMobileLayout()) {
        serviceRails.forEach((rail) => {
          rail.style.removeProperty('--rail-progress');
        });
        return;
      }
      serviceStepIds.forEach((id) => {
        const rail = railById.get(id);
        if (!rail) return;
        const stepsForId = serviceSteps.filter(
          (step) => step.getAttribute('data-service-step') === id
        );
        if (!stepsForId.length) return;
        const firstRect = stepsForId[0].getBoundingClientRect();
        const lastRect = stepsForId[stepsForId.length - 1].getBoundingClientRect();
        const range = Math.max(1, lastRect.bottom - firstRect.top);
        const cursor = window.innerHeight * 0.52;
        const progress = clamp((cursor - firstRect.top) / range, 0, 1);
        rail.style.setProperty('--rail-progress', progress.toFixed(3));
      });
    };

    bindAppScroll(updateActiveByCoverage);
    bindAppScroll(syncVisualGalleryScroll);
    bindAppScroll(syncRailProgress);
    window.addEventListener('resize', updateActiveByCoverage);
    window.addEventListener('resize', syncVisualGalleryScroll);
    window.addEventListener('resize', syncRailProgress);
    updateActiveByCoverage();
    syncVisualGalleryScroll();
    syncRailProgress();
  }

  // --- Homepage: scroll video reveal (rebuilt clean implementation) ---
  const scrollVideoSection = document.querySelector('.scroll-video-section');
  const scrollVideoSticky = scrollVideoSection ? scrollVideoSection.querySelector('.scroll-video-sticky') : null;
  const scrollVideoShell = scrollVideoSection ? scrollVideoSection.querySelector('.scroll-video-shell') : null;
  const scrollVideoOverlay = scrollVideoSection ? scrollVideoSection.querySelector('.scroll-video-overlay') : null;
  const scrollVideo = document.getElementById('scroll-video');

  if (scrollVideoSection && scrollVideoSticky && scrollVideoShell && scrollVideo && gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    scrollVideo.loop = true;
    scrollVideo.muted = true;
    scrollVideo.defaultMuted = true;
    scrollVideo.playsInline = true;
    scrollVideo.preload = 'auto';
    scrollVideo.playbackRate = 1;
    scrollVideo.load();
    scrollVideo.pause();

    const playVideo = () => {
      const maybePromise = scrollVideo.play();
      if (maybePromise && typeof maybePromise.then === 'function') maybePromise.catch(() => {});
    };
    const pauseVideo = () => {
      scrollVideo.pause();
    };

    const getViewportHeight = () => window.visualViewport?.height ?? window.innerHeight;

    const getFullscreenScale = () => {
      const shellRect = scrollVideoShell.getBoundingClientRect();
      if (!shellRect.width || !shellRect.height) return 1;
      const targetW = window.innerWidth;
      const targetH = getViewportHeight();
      return Math.max(targetW / shellRect.width, targetH / shellRect.height);
    };

    const buildScrollVideoReveal = () => {
      const existing = ScrollTrigger.getById('homeScrollVideo');
      if (existing) existing.kill();
      gsap.set(scrollVideoShell, { clearProps: 'all' });
      if (scrollVideoOverlay) gsap.set(scrollVideoOverlay, { clearProps: 'all' });

      const tl = gsap.timeline({
        scrollTrigger: {
          id: 'homeScrollVideo',
          trigger: scrollVideoSection,
          start: 'top top',
          end: '+=170%',
          pin: scrollVideoSticky,
          pinSpacing: true,
          scrub: 0.9,
          anticipatePin: 1,
          fastScrollEnd: true,
          invalidateOnRefresh: true,
          onEnter: () => {
            setGsapFullscreenNavHidden('scrollVideo', true);
            playVideo();
          },
          onEnterBack: () => {
            setGsapFullscreenNavHidden('scrollVideo', true);
            playVideo();
          },
          onLeave: () => {
            setGsapFullscreenNavHidden('scrollVideo', false);
            pauseVideo();
          },
          onLeaveBack: () => {
            setGsapFullscreenNavHidden('scrollVideo', false);
            pauseVideo();
          }
        }
      });

      tl.fromTo(
        scrollVideoShell,
        { scale: 0.86, borderRadius: 24 },
        { scale: () => getFullscreenScale(), borderRadius: 0, ease: 'none' },
        0
      );

      if (scrollVideoOverlay) {
        tl.to(scrollVideoOverlay, { autoAlpha: 0, ease: 'none' }, 0.2);
      }

      return tl;
    };

    let scrollVideoTimeline = buildScrollVideoReveal();

    const rebuildScrollVideoReveal = () => {
      if (scrollVideoTimeline) scrollVideoTimeline.kill();
      scrollVideoTimeline = buildScrollVideoReveal();
      ScrollTrigger.refresh();
    };

    window.addEventListener('resize', rebuildScrollVideoReveal);
    window.addEventListener('load', rebuildScrollVideoReveal);
    scrollVideo.addEventListener('loadedmetadata', rebuildScrollVideoReveal, { once: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pauseVideo();
      } else if (
        scrollVideoTimeline &&
        scrollVideoTimeline.scrollTrigger &&
        scrollVideoTimeline.scrollTrigger.isActive
      ) {
        playVideo();
      }
    });
  }

  // --- Homepage: wearable pinned scene ---
  const wearableSection = document.getElementById('wearable');
  if (wearableSection && gsap && ScrollTrigger) {
    const copyRoot = document.getElementById('wearable-copy');
    const copyMotion = document.getElementById('wearable-copy-motion');
    const line1 = document.getElementById('wearable-line1');
    const subtitle = document.querySelector('#wearable-title .subtitle');
    const mainEl = document.getElementById('wearable-main');
    const canvas = document.getElementById('wearable-main-canvas');
    const galleryWrap = document.getElementById('wearable-gallery-wrapper');
    const galleryMove = document.getElementById('wearable-gallery-move-container');
    const inner = wearableSection.querySelector('.section__inner');

    if (
      copyRoot &&
      copyMotion &&
      line1 &&
      mainEl &&
      canvas &&
      galleryWrap &&
      galleryMove &&
      inner
    ) {
      const splitLineToChars = (container, text, srLabel) => {
        container.textContent = '';
        const sr = document.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = srLabel;
        container.appendChild(sr);

        for (const ch of text) {
          const clip = document.createElement('span');
          clip.className = 'char-clip';
          clip.setAttribute('aria-hidden', 'true');
          const innerChar = document.createElement('span');
          innerChar.className = 'char-inner';
          innerChar.textContent = ch === ' ' ? '\u00a0' : ch;
          clip.appendChild(innerChar);
          container.appendChild(clip);
        }
      };

      const buildGalleryStrip = (moveEl, slides) => {
        moveEl.innerHTML = '';
        slides.forEach((slide, i) => {
          const src = typeof slide === 'string' ? slide : slide.src;
          const alt =
            typeof slide === 'object' && slide.alt ? slide.alt : `Wearable demo gallery image ${i + 1}`;

          const item = document.createElement('div');
          item.className = 'wearable-gallery-item';
          item.style.setProperty('--i', String(i));
          const itemInner = document.createElement('div');
          itemInner.className = 'wearable-gallery-item-inner';

          const img = document.createElement('img');
          img.src = src;
          img.alt = alt;
          img.loading = 'lazy';
          img.decoding = 'async';

          itemInner.appendChild(img);
          item.appendChild(itemInner);
          moveEl.appendChild(item);
        });
      };

      const drawCanvas = () => {};
      const scheduleDrawCanvas = () => {};

      const isWearableMobile = () => window.matchMedia('(max-width: 767.98px)').matches;

      /** Window chrome (gradient / grain canvas) stays hidden at all times. */
      const syncWearableWindowChrome = () => {
        mainEl?.classList.add('is-window-at-full');
      };
      syncWearableWindowChrome();

      const galleryGapPx = () => {
        const ww = galleryWrap.clientWidth;
        if (ww < 16) return 10;
        return isWearableMobile()
          ? Math.round(Math.min(16, Math.max(10, ww * 0.02)))
          : Math.round(Math.min(28, Math.max(16, ww * 0.03)));
      };

      const galleryMaxTilePx = () => {
        const w = galleryWrap.clientWidth;
        const h = galleryWrap.clientHeight;
        if (w < 16 || h < 16) return 120;
        return isWearableMobile()
          ? Math.min(w * 0.96, h * 0.99)
          : Math.min(w * 0.9, h * 0.98);
      };

      const galleryMinTilePx = (maxTile) => {
        const mobile = isWearableMobile();
        return maxTile * (mobile ? 0.56 : 0.52);
      };

      /** Single max scale for the centered slide (no second jump at is-slide-full). */
      const galleryFocusMaxScale = (maxTile, minTile) => {
        const ratio = maxTile / Math.max(minTile, 1);
        return isWearableMobile() ? Math.min(ratio, 1.55) : Math.min(ratio, 2.08);
      };

      const wearableGalleryLayoutMin = () => (isWearableMobile() ? 72 : 120);

      const wearableIntroWindowSize = () => {
        if (isWearableMobile()) {
          const side = Math.min(
            window.innerWidth * 0.82,
            window.innerHeight * 0.48,
            window.innerWidth - 48,
            400
          );
          return { w: side, h: side };
        }
        const side = Math.min(window.innerWidth * 0.42, 280);
        return { w: side, h: side };
      };

      let galleryLayoutReady = false;
      let galleryScrollCacheKey = '';
      let galleryScrollCache = { startX: 0, endX: 0 };
      let lastGalleryWrapSizeKey = '';

      const invalidateGalleryLayout = () => {
        galleryLayoutReady = false;
        galleryScrollCacheKey = '';
        lastGalleryWrapSizeKey = '';
      };

      const galleryWrapSizeKey = () => {
        const w = galleryWrap.clientWidth;
        const h = galleryWrap.clientHeight;
        return `${Math.round(w)}x${Math.round(h)}`;
      };

      /** Layout only after the docked window is large enough (avoids stacked slides after expand). */
      const ensureGalleryStripLayout = () => {
        const w = galleryWrap.clientWidth;
        const h = galleryWrap.clientHeight;
        const min = wearableGalleryLayoutMin();
        if (w < min || h < min) return false;
        const sizeKey = galleryWrapSizeKey();
        if (!galleryLayoutReady || sizeKey !== lastGalleryWrapSizeKey) {
          layoutGallerySlides();
          lastGalleryWrapSizeKey = sizeKey;
        }
        return galleryLayoutReady;
      };

      /** x offset so slide `index` is centered in the gallery viewport. */
      const galleryScrollXForSlideCenter = (index) => {
        if (!ensureGalleryStripLayout()) return null;
        const w = galleryWrap.clientWidth;
        if (w < 16) return null;
        const items = galleryMove.querySelectorAll('.wearable-gallery-item');
        const n = items.length;
        if (!n) return null;
        const clamped = Math.max(0, Math.min(index, n - 1));
        const gap = Number(galleryWrap.dataset.wearableGap) || galleryGapPx();
        let slideCenter = 0;
        for (let i = 0; i < clamped; i += 1) {
          slideCenter += items[i].offsetWidth + gap;
        }
        slideCenter += items[clamped].offsetWidth * 0.5;
        return w * 0.5 - slideCenter;
      };

      const galleryScrollXForFirstCentered = () => galleryScrollXForSlideCenter(0) ?? 0;

      /** Mobile: strip starts off-screen right so slides peek in during the dock tween. */
      const galleryScrollXPeekFromRight = () => {
        const centered = galleryScrollXForFirstCentered();
        if (!isWearableMobile()) return centered;
        const w = galleryWrap.clientWidth || window.innerWidth;
        return centered + Math.max(w * 0.58, 140);
      };

      const galleryScrollXForLastCentered = () => {
        const items = galleryMove.querySelectorAll('.wearable-gallery-item');
        const n = items.length;
        if (!n) return 0;
        return galleryScrollXForSlideCenter(n - 1) ?? 0;
      };

      /** Gallery scroll runs after the docked window finishes resizing (see timeline `dock` label). */
      const galleryScrollTimelineStart = () => (isWearableMobile() ? 0.58 + 0.22 : 0.58 + 0.26);
      const galleryScrollTimelineDuration = () => (isWearableMobile() ? 0.86 : 0.78);
      const galleryPeekTimelineStart = () => 0.58;
      const galleryPeekTimelineEnd = () => 0.58 + 0.26;

      /**
       * Map ScrollTrigger progress (0–1 over the full pin) to gallery strip progress (0–1).
       * Uses timeline labels — do not gate on a fixed progress like 0.58 (that skips early slides).
       */
      const galleryScrollProgressFromScene = (sceneProgress) => {
        const total = tl.duration();
        if (total < 0.001) return 0;
        const currentTime = sceneProgress * total;
        const start =
          typeof tl.labels.gallerySlideStart === 'number'
            ? tl.labels.gallerySlideStart
            : galleryScrollTimelineStart();
        const end =
          typeof tl.labels.gallerySlideComplete === 'number'
            ? tl.labels.gallerySlideComplete
            : start + galleryScrollTimelineDuration();
        const span = Math.max(0.001, end - start);
        if (currentTime <= start) return 0;
        return Math.min(1, (currentTime - start) / span);
      };

      const readGalleryScrollEndpoints = () => {
        if (!ensureGalleryStripLayout()) return { startX: 0, endX: 0 };
        const key = `${galleryWrapSizeKey()}|${galleryWrap.dataset.wearableMinTile || ''}`;
        if (key === galleryScrollCacheKey) return galleryScrollCache;
        const startX = galleryScrollXForFirstCentered();
        const endX = galleryScrollXForLastCentered();
        galleryScrollCacheKey = key;
        galleryScrollCache = { startX, endX };
        return galleryScrollCache;
      };

      const syncGalleryStripScroll = (sceneProgress) => {
        if (!ensureGalleryStripLayout()) return;
        const { startX, endX } = readGalleryScrollEndpoints();
        const total = tl.duration();
        const currentTime = sceneProgress * total;

        if (isWearableMobile()) {
          const peekStart = galleryPeekTimelineStart();
          const peekEnd = galleryPeekTimelineEnd();
          if (currentTime < peekStart) {
            gsap.set(galleryMove, { x: galleryScrollXPeekFromRight() });
            return;
          }
          if (currentTime < peekEnd) {
            const peekT = (currentTime - peekStart) / Math.max(0.001, peekEnd - peekStart);
            gsap.set(galleryMove, {
              x: gsap.utils.interpolate(galleryScrollXPeekFromRight(), startX, peekT),
            });
            return;
          }
        }

        const t = galleryScrollProgressFromScene(sceneProgress);
        gsap.set(galleryMove, { x: gsap.utils.interpolate(startX, endX, t) });
      };

      const resetWearableGalleryStrip = () => {
        gsap.set(galleryMove, { x: galleryScrollXForFirstCentered() });
        galleryMove.querySelectorAll('.wearable-gallery-item-inner').forEach((inner) => {
          if (inner instanceof HTMLElement) {
            gsap.set(inner, { clearProps: 'transform,filter,opacity' });
          }
        });
        mainEl?.classList.remove('is-slide-full');
      };

      /** Centered 1:1 opener — avoids docked left + small width after scroll up/down. */
      const applyWearableIntroWindow = () => {
        const { w, h } = wearableIntroWindowSize();
        gsap.set(mainEl, {
          opacity: 0,
          scale: 1,
          transformOrigin: '50% 50%',
          left: '50%',
          top: wearableIntroCenterTop(),
          xPercent: -50,
          yPercent: -50,
          width: w,
          height: h
        });
        gsap.set(galleryWrap, { opacity: 0 });
        resetWearableGalleryStrip();
      };

      const layoutGallerySlides = () => {
        const ww = galleryWrap.clientWidth;
        if (ww < 16) return;
        const maxTile = galleryMaxTilePx();
        const minTile = galleryMinTilePx(maxTile);
        const gap = galleryGapPx();
        galleryMove.style.gap = `${gap}px`;
        galleryWrap.dataset.wearableMaxTile = String(maxTile);
        galleryWrap.dataset.wearableMinTile = String(minTile);
        galleryWrap.dataset.wearableGap = String(gap);
        const tilePx = `${minTile}px`;
        galleryMove.querySelectorAll('.wearable-gallery-item').forEach((el) => {
          if (!(el instanceof HTMLElement)) return;
          el.style.setProperty('--tile-size', tilePx);
          el.style.width = tilePx;
          el.style.minWidth = tilePx;
          el.style.flexBasis = tilePx;
          el.style.height = tilePx;
        });
        galleryLayoutReady = true;
        galleryScrollCacheKey = '';
        lastGalleryWrapSizeKey = galleryWrapSizeKey();
      };

      const readGalleryTileMetrics = () => {
        const maxTile = Number(galleryWrap.dataset.wearableMaxTile) || galleryMaxTilePx();
        const minTile = Number(galleryWrap.dataset.wearableMinTile) || galleryMinTilePx(maxTile);
        const gap = Number(galleryWrap.dataset.wearableGap) || galleryGapPx();
        const pitch = minTile + gap;
        const maxScale = galleryFocusMaxScale(maxTile, minTile);
        return { maxTile, minTile, gap, pitch, maxScale };
      };

      const measureGalleryTravel = () => {
        const start = galleryScrollXForFirstCentered();
        const end = galleryScrollXForLastCentered();
        return Math.max(0, Math.abs(end - start));
      };

      const updateGallerySlideFocus = () => {
        const items = galleryMove.querySelectorAll('.wearable-gallery-item');
        if (!items.length) return;
        if (parseFloat(getComputedStyle(galleryWrap).opacity) < 0.03) {
          resetWearableGalleryStrip();
          items.forEach((item) => {
            item.classList.remove('is-active');
          });
          mainEl?.classList.remove('is-slide-full');
          syncWearableWindowChrome({ repaint: false });
          return;
        }

        syncWearableWindowChrome({ repaint: false });

        if (!ensureGalleryStripLayout()) return;

        const view = galleryWrap.getBoundingClientRect();
        if (view.width < 8) return;
        const centerX = view.left + view.width * 0.5;
        const focusHalfWidth = isWearableMobile() ? view.width * 0.32 : view.width * 0.14;
        const { maxScale } = readGalleryTileMetrics();

        let bestIdx = 0;
        let bestDist = Infinity;

        items.forEach((item, i) => {
          const ir = item.getBoundingClientRect();
          const cx = ir.left + ir.width * 0.5;
          const d = Math.abs(cx - centerX);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        });

        /** Chrome-only — does not change scale (avoids a second size jump). */
        const isSlideFull = bestDist < focusHalfWidth * (isWearableMobile() ? 0.1 : 0.08);
        mainEl?.classList.toggle('is-slide-full', isSlideFull);

        items.forEach((item, i) => {
          const ir = item.getBoundingClientRect();
          const cx = ir.left + ir.width * 0.5;
          const dist = Math.abs(cx - centerX);
          const itemInner = item.querySelector('.wearable-gallery-item-inner');
          if (!itemInner) return;

          const t = Math.min(1, dist / Math.max(focusHalfWidth, 1));
          const ease = t * t * t;
          const focus = 1 - ease;
          const smoothFocus = focus * focus * (3 - 2 * focus);
          const scale = 1 + (maxScale - 1) * smoothFocus;

          const opacity =
            i === bestIdx ? 1 : Math.max(0, 1 - (isWearableMobile() ? 0.68 : 0.78) * ease);

          itemInner.style.transform = `translate3d(0,0,0) scale(${scale.toFixed(4)})`;
          itemInner.style.opacity = String(opacity);
          item.classList.toggle('is-active', i === bestIdx);
        });
      };

      const refreshGalleryStripAtFullWindow = () => {
        invalidateGalleryLayout();
        if (!ensureGalleryStripLayout()) return;
        const wearableSt = ScrollTrigger.getById('wearableScene');
        if (wearableSt) syncGalleryStripScroll(wearableSt.progress);
        updateGallerySlideFocus();
      };

      const pad = () =>
        getComputedStyle(wearableSection).getPropertyValue('--wearable-pad').trim() || '24px';

      const seeMoreHandoffEl = document.querySelector('.see-more-section');

      const wearableSceneTrigger =
        isWearableMobile() && isDomTarget(inner) ? inner : wearableSection;

      /** Mobile: pin when the stage is centered in the viewport. */
      const wearableSceneScrollStart = () =>
        isWearableMobile()
          ? 'center center'
          : 'top top+=' + getSiteNavScrollTriggerInset();
      const wearableSceneEndTrigger = isDomTarget(seeMoreHandoffEl)
        ? seeMoreHandoffEl
        : wearableSection;

      /** Space reserved for docked “Our work” heading above the gallery */
      const wearableGalleryTopChrome = () =>
        isWearableMobile() ? 'clamp(76px, 12vh, 104px)' : 'clamp(112px, 18vh, 180px)';
      const wearableMainDockTop = () => wearableGalleryTopChrome();
      const wearableMainDockYPercent = () => 0;
      const wearableMainDockHeight = () =>
        isWearableMobile()
          ? `calc(100dvh - ${wearableGalleryTopChrome()} - ${wearableMainBottomInset()} - ${pad()})`
          : `calc(100% - ${wearableGalleryTopChrome()} - 2 * ${pad()} - ${wearableMainBottomInset()})`;
      const wearableMainBottomInset = () =>
        isWearableMobile() ? 'clamp(12px, 2.5vh, 28px)' : 'clamp(18px, 3.8vh, 48px)';
      const wearableIntroCenterTop = () => (isWearableMobile() ? '50%' : '54%');
      const wearableDockCopyTop = () =>
        isWearableMobile() ? 'clamp(12px, 2.5vh, 28px)' : 'clamp(18px, 4vh, 56px)';
      const wearableDockCopyScale = () => (isWearableMobile() ? 0.58 : 0.52);
      const wearableDockProgress = () => (isWearableMobile() ? 0.72 : 0.52);
      const wearableMobileGridProgress = () => galleryPeekTimelineEnd();

      const syncWearableMobileLayout = (progress) => {
        if (!isWearableMobile() || !(inner instanceof HTMLElement)) return;
        const docked = progress >= wearableMobileGridProgress();
        const wasDocked = inner.classList.contains('is-wearable-mobile-layout');
        inner.classList.toggle('is-wearable-mobile-layout', docked);
        if (docked && !wasDocked) {
          gsap.set(copyRoot, {
            left: pad(),
            top: wearableDockCopyTop(),
            xPercent: 0,
            yPercent: 0,
            clearProps: 'transform',
          });
          gsap.set(mainEl, {
            clearProps:
              'top,left,right,bottom,xPercent,yPercent,width,height,scale,transform',
            scale: 1,
            position: 'relative',
          });
          invalidateGalleryLayout();
          layoutGallerySlides();
          refreshGalleryStripAtFullWindow();
          updateGallerySlideFocus();
        } else if (!docked && wasDocked) {
          gsap.set(mainEl, { clearProps: 'position' });
        }
      };

      const revealWearableGalleryWhenReady = (attempt = 0) => {
        invalidateGalleryLayout();
        layoutGallerySlides();
        if (!ensureGalleryStripLayout()) {
          if (attempt < 16) {
            requestAnimationFrame(() => revealWearableGalleryWhenReady(attempt + 1));
          }
          return;
        }
        refreshGalleryStripAtFullWindow();
        if (isWearableMobile()) {
          gsap.set(mainEl, { scale: 1, clearProps: 'scale' });
        }
        updateGallerySlideFocus();
      };

      const lineText = (wearableSection.getAttribute('data-wearable-line') || 'Our works').trim();
      const subtitleText = (wearableSection.getAttribute('data-wearable-subtitle') || "it's wearable").trim();
      if (subtitle && !subtitle.hasAttribute('data-react-wearable-subtitle')) {
        subtitle.textContent = subtitleText;
      }

      if (!line1.querySelector('.char-clip')) {
        splitLineToChars(line1, lineText, lineText);
      }
      if (!galleryMove.querySelector('.wearable-gallery-item')) {
        buildGalleryStrip(galleryMove, WEARABLE_GALLERY_IMAGES);
      }
      const charInners = gsap.utils.toArray('#wearable-line1 .char-inner');

      gsap.set(charInners, { y: '1.08em', opacity: 0 });
      gsap.set(copyMotion, {
        transformOrigin: isWearableMobile() ? '50% 50%' : '12% 100%',
        scale: isWearableMobile() ? 1 : 0.82,
        y: isWearableMobile() ? 0 : 48,
      });
      gsap.set(copyRoot, {
        left: '50%',
        top: isWearableMobile() ? wearableIntroCenterTop() : '46%',
        xPercent: -50,
        yPercent: -50,
      });

      const { w: introW, h: introH } = wearableIntroWindowSize();
      gsap.set(mainEl, {
        opacity: 0,
        scale: isWearableMobile() ? 1 : 0.55,
        transformOrigin: '50% 50%',
        left: '50%',
        top: wearableIntroCenterTop(),
        xPercent: -50,
        yPercent: -50,
        width: introW,
        height: introH
      });
      gsap.set(galleryWrap, { opacity: 0 });

      gsap.set(inner, { autoAlpha: 1 });

      const setWearablePinStacking = (active) => {
        if (inner instanceof HTMLElement) {
          inner.style.zIndex = active ? '5' : '';
        }
      };

      let wearableSceneRaf = 0;
      let wearableSceneProgress = 0;
      const runWearableSceneFrame = () => {
        wearableSceneRaf = 0;
        syncGalleryStripScroll(wearableSceneProgress);
        syncWearableWindowChrome({ repaint: false });
        updateGallerySlideFocus();
      };
      const scheduleWearableSceneFrame = (progress) => {
        wearableSceneProgress = progress;
        if (wearableSceneRaf) return;
        wearableSceneRaf = requestAnimationFrame(runWearableSceneFrame);
      };

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          id: 'wearableScene',
          trigger: wearableSceneTrigger,
          start: () => wearableSceneScrollStart(),
          // End pin as See more enters (thin .work-see-more-spacer is the only gap above it).
          endTrigger: wearableSceneEndTrigger,
          end: isDomTarget(seeMoreHandoffEl) ? 'top bottom' : '+=520%',
          scrub: 0.45,
          pin: inner,
          pinSpacing: false,
          anticipatePin: isWearableMobile() ? 0 : 1,
          invalidateOnRefresh: true,
          onEnter(self) {
            setWearablePinStacking(true);
            setGsapFullscreenNavHidden('wearableScene', true);
            syncWearableMobileLayout(self.progress);
            invalidateGalleryLayout();
            requestAnimationFrame(() => {
              scheduleDrawCanvas();
              refreshGalleryStripAtFullWindow();
            });
          },
          onEnterBack(self) {
            setWearablePinStacking(true);
            setGsapFullscreenNavHidden('wearableScene', true);
            syncWearableMobileLayout(self.progress);
            invalidateGalleryLayout();
            requestAnimationFrame(() => {
              scheduleDrawCanvas();
              refreshGalleryStripAtFullWindow();
            });
          },
          onLeave() {
            if (inner instanceof HTMLElement) {
              inner.classList.remove('is-wearable-mobile-layout');
            }
            setWearablePinStacking(false);
            ensureSeeMoreVisible();
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                setGsapFullscreenNavHidden('wearableScene', false);
                ScrollTrigger.refresh();
              });
            });
          },
          onUpdate(self) {
            copyRoot.classList.toggle('is-docked', self.progress >= wearableDockProgress());
            syncWearableMobileLayout(self.progress);
            wearableSection.style.setProperty('--wearable-progress', String(self.progress.toFixed(4)));
            scheduleWearableSceneFrame(self.progress);
          },
          onLeaveBack() {
            if (inner instanceof HTMLElement) {
              inner.classList.remove('is-wearable-mobile-layout');
            }
            setWearablePinStacking(true);
            setGsapFullscreenNavHidden('wearableScene', false);
            mainEl?.classList.remove('is-window-at-full', 'is-slide-full');
            copyRoot?.classList.remove('is-docked');
            gsap.set(copyRoot, {
              left: '50%',
              top: isWearableMobile() ? wearableIntroCenterTop() : '46%',
              xPercent: -50,
              yPercent: -50,
              clearProps: 'transform',
            });
            gsap.set(copyMotion, {
              scale: isWearableMobile() ? 1 : 0.82,
              y: isWearableMobile() ? 0 : 48,
              transformOrigin: isWearableMobile() ? '50% 50%' : '12% 100%',
              clearProps: 'transform',
            });
            gsap.set(inner, { autoAlpha: 1, clearProps: 'visibility' });
            applyWearableIntroWindow();
            invalidateGalleryLayout();
            layoutGallerySlides();
            syncWearableWindowChrome({ repaint: true });
          },
        }
      });

      tl.to(
        charInners,
        {
          y: 0,
          opacity: 1,
          duration: 0.2,
          stagger: { each: 0.014, from: 'start' },
          ease: 'power1.out'
        },
        0
      );
      if (!isWearableMobile()) {
        tl.to(copyMotion, { scale: 1.06, y: -16, duration: 0.22, ease: 'power2.out' }, 0.12);
        tl.to(copyMotion, { scale: 1.02, y: -12, duration: 0.1, ease: 'power1.out' }, 0.31);
      }
      if (subtitle) {
        tl.to(subtitle, { opacity: 1, duration: 0.08, ease: 'power1.out' }, 0.28);
      }
      if (!isWearableMobile()) {
        tl.to(mainEl, { opacity: 1, duration: 0.1 }, 0.32);
        tl.to(mainEl, { scale: 0.92, duration: 0.16, ease: 'power2.out' }, 0.36);
        tl.to(mainEl, { scale: 1, duration: 0.14, ease: 'power2.inOut' }, 0.5);
      }

      tl.addLabel('dock', 0.58);
      tl.to(
        copyRoot,
        {
          left: () => pad(),
          top: () => wearableDockCopyTop(),
          xPercent: 0,
          yPercent: 0,
          duration: 0.22,
          ease: 'power2.inOut'
        },
        'dock'
      );
      tl.to(
        copyMotion,
        {
          scale: () => wearableDockCopyScale(),
          y: 0,
          transformOrigin: 'left top',
          duration: 0.22,
          ease: 'power2.inOut'
        },
        'dock'
      );
      tl.to(
        mainEl,
        isWearableMobile()
          ? {
              opacity: 1,
              left: () => pad(),
              top: () => wearableMainDockTop(),
              xPercent: 0,
              yPercent: 0,
              width: () => `calc(100% - 2 * ${pad()})`,
              height: () => wearableMainDockHeight(),
              scale: 1,
              duration: 0.26,
              ease: 'power2.inOut',
            }
          : {
              left: () => pad(),
              top: () => wearableMainDockTop(),
              xPercent: 0,
              yPercent: () => wearableMainDockYPercent(),
              width: () => `calc(100% - 2 * ${pad()})`,
              height: () => wearableMainDockHeight(),
              scale: 1,
              duration: 0.26,
              ease: 'power2.inOut',
            },
        'dock'
      );
      if (isWearableMobile()) {
        tl.call(revealWearableGalleryWhenReady, null, 'dock');
        tl.to(galleryWrap, { opacity: 1, duration: 0.22 }, 'dock');
        tl.addLabel('gallerySlideStart', 'dock+=0.22');
      } else {
        tl.call(revealWearableGalleryWhenReady, null, 'dock+=0.26');
        tl.to(galleryWrap, { opacity: 1, duration: 0.08 }, 'dock+=0.26');
        tl.addLabel('gallerySlideStart', 'dock+=0.26');
      }
      tl.to({}, { duration: galleryScrollTimelineDuration() }, 'gallerySlideStart');
      tl.addLabel('gallerySlideComplete', '>');
      tl.to({}, { duration: 0.28 });

      drawCanvas(true);
      requestAnimationFrame(() => {
        layoutGallerySlides();
        ScrollTrigger.refresh();
        const wearableSt = ScrollTrigger.getById('wearableScene');
        if (wearableSt) syncGalleryStripScroll(wearableSt.progress);
        syncWearableWindowChrome({ repaint: true });
        updateGallerySlideFocus();
        ensureSeeMoreVisible();
        setWearablePinStacking(Boolean(wearableSt?.isActive));
        const seeMoreEl = document.querySelector('.see-more-section');
        if (seeMoreEl) {
          const r = seeMoreEl.getBoundingClientRect();
          const vh = window.innerHeight;
          if (r.top < vh * 0.72 && r.bottom > vh * 0.14) {
            activateSeeMoreSection();
          }
        }
      });

      let wearableResizeRaf = 0;
      window.addEventListener('resize', () => {
        if (wearableResizeRaf) return;
        wearableResizeRaf = requestAnimationFrame(() => {
          wearableResizeRaf = 0;
          invalidateGalleryLayout();
          layoutGallerySlides();
          scheduleDrawCanvas();
          const wearableSt = ScrollTrigger.getById('wearableScene');
          if (wearableSt) syncGalleryStripScroll(wearableSt.progress);
          ScrollTrigger.refresh();
          updateGallerySlideFocus();
        });
      });
    }
  }

  // --- Services: client confessions — horizontal marquee (drag + wheel) ---
  const confessionsMarquee = document.getElementById('client-confessions-marquee');
  const confessionsCursor = document.getElementById('confessions-cursor');
  const confessionsFinePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;

  if (confessionsMarquee && confessionsCursor && confessionsFinePointer) {
    const moveConfessionsCursor = (e) => {
      confessionsCursor.style.left = `${e.clientX}px`;
      confessionsCursor.style.top = `${e.clientY}px`;
    };
    confessionsMarquee.addEventListener('pointerenter', (e) => {
      confessionsCursor.classList.add('is-visible');
      moveConfessionsCursor(e);
      document.addEventListener('pointermove', moveConfessionsCursor);
    });
    confessionsMarquee.addEventListener('pointerleave', () => {
      confessionsCursor.classList.remove('is-visible');
      confessionsCursor.classList.remove('confessions-cursor--right');
      document.removeEventListener('pointermove', moveConfessionsCursor);
    });
  }

  if (confessionsMarquee) {
    let marqueeInitialized = false;

    const initConfessionsMarquee = () => {
      if (marqueeInitialized) return;
      const track = confessionsMarquee.querySelector('.services-v2-marquee-track');
      const firstSet = confessionsMarquee.querySelector('.services-v2-marquee-set');
      const quoteCards = () => confessionsMarquee.querySelectorAll('.services-v2-quote-card');
      if (!track || !firstSet) return;
      marqueeInitialized = true;

      let x = 0;
      let vel = -0.42;
      const autoVel = -0.48;
      let setWidth = 0;
      let showSkew = 0;
      let showTiltBase = 0;

      const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

      const measure = () => {
        const activeSet = confessionsMarquee.querySelector('.services-v2-marquee-set');
        setWidth = activeSet ? activeSet.getBoundingClientRect().width : 0;
      };

      let dragging = false;
      let lastPointerX = 0;
      let dragPointerId = /** @type {number | null} */ (null);

      const touchLikeMarquee = () =>
        window.innerWidth <= 700 ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

      const onPointerMoveDoc = (e) => {
        if (!dragging) return;
        const raw = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        const maxStep = touchLikeMarquee() ? 48 : 120;
        const dx = clamp(raw, -maxStep, maxStep);
        x += dx;
        vel += dx * (touchLikeMarquee() ? 0.42 : 0.95);
      };

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        confessionsMarquee.classList.remove('is-dragging');
        document.removeEventListener('pointermove', onPointerMoveDoc);
        document.removeEventListener('pointerup', endDrag);
        document.removeEventListener('pointercancel', endDrag);
        if (dragPointerId != null) {
          try {
            confessionsMarquee.releasePointerCapture(dragPointerId);
          } catch {
            /* ignore */
          }
          dragPointerId = null;
        }
        if (touchLikeMarquee()) {
          const cap = 9;
          vel = clamp(vel, -cap, cap);
        }
      };

      const onPointerDown = (e) => {
        if (e.button !== 0) return;
        dragging = true;
        dragPointerId = e.pointerId;
        confessionsMarquee.classList.add('is-dragging');
        lastPointerX = e.clientX;
        try {
          confessionsMarquee.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        document.addEventListener('pointermove', onPointerMoveDoc);
        document.addEventListener('pointerup', endDrag);
        document.addEventListener('pointercancel', endDrag);
      };

      confessionsMarquee.addEventListener('pointerdown', onPointerDown);

      confessionsMarquee.addEventListener(
        'wheel',
        (e) => {
          if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
          e.preventDefault();
          vel -= e.deltaY * 0.26;
        },
        { passive: false }
      );

      measure();
      window.addEventListener('resize', measure);
      requestAnimationFrame(() => measure());

      const tick = () => {
        const mobileMarquee = window.innerWidth <= 700;
        const touchPhysics = touchLikeMarquee();
        x += vel;
        if (!dragging) {
          const damp = touchPhysics ? 0.22 : 0.07;
          vel += (autoVel - vel) * damp;
        }

        const maxVel = touchPhysics ? 10 : 42;
        vel = clamp(vel, -maxVel, maxVel);

        if (setWidth > 0) {
          while (x <= -setWidth) x += setWidth;
          while (x > 0) x -= setWidth;
        }

        const targetSkew = clamp(vel * 0.065, -7, 7);
        showSkew += (targetSkew - showSkew) * 0.22;
        const targetTilt = clamp(vel * 0.2, -11, 11);
        showTiltBase += (targetTilt - showTiltBase) * 0.2;

        if (mobileMarquee) {
          track.style.transform = `translate3d(${x}px,0,0)`;
          quoteCards().forEach((card) => {
            card.style.setProperty('--card-tilt', '0deg');
          });
        } else {
          track.style.transform = `translate3d(${x}px,0,0) skewX(${showSkew}deg)`;

          quoteCards().forEach((card, i) => {
            const pairGroup = Math.floor(i / 2) % 2;
            const stagger = (pairGroup === 0 ? 1 : -1) * 1.1;
            const t = showTiltBase + stagger;
            card.style.setProperty('--card-tilt', `${t}deg`);
          });
        }

        if (confessionsCursor && confessionsFinePointer) {
          confessionsCursor.classList.toggle('confessions-cursor--right', vel > 0.15);
        }

        requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    };

    window.addEventListener('kamaan:confessions-rendered', initConfessionsMarquee);
    initConfessionsMarquee();
  }

  // Trust by Founders: fan videos from GET /api/trusted-founders.php (admin CMS → Supabase bucket).

  // --- Homepage: dynamic team intro orbit ---
  const teamIntroSection = document.getElementById('team-intro-section');
  const teamIntroOrbit = document.getElementById('team-intro-orbit');
  const teamIntroEyebrow = document.getElementById('team-intro-eyebrow');
  const teamIntroLine1 = document.getElementById('team-intro-line-1');
  const teamIntroLine2 = document.getElementById('team-intro-line-2');
  const teamIntroCta = document.getElementById('team-intro-cta');
  const teamIntroManagedByReact =
    teamIntroSection && teamIntroSection.hasAttribute('data-react-team-intro');

  if (teamIntroSection && teamIntroOrbit && !teamIntroManagedByReact) {
    fetch('/api/team-intro.php', { credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load team intro section.');
        return res.json();
      })
      .then((payload) => {
        if (!teamIntroOrbit.isConnected) return;
        const settings = payload && payload.settings ? payload.settings : {};
        const members = Array.isArray(payload && payload.members) ? payload.members : [];

        if (teamIntroEyebrow && settings.eyebrow) teamIntroEyebrow.textContent = settings.eyebrow;
        if (teamIntroLine1 && settings.headline_line_1) teamIntroLine1.textContent = settings.headline_line_1;
        if (teamIntroLine2 && settings.headline_line_2) teamIntroLine2.textContent = settings.headline_line_2;
        if (teamIntroCta && settings.cta_label) teamIntroCta.textContent = settings.cta_label;
        if (teamIntroCta && settings.cta_href) teamIntroCta.setAttribute('href', settings.cta_href);

        disposeTeamIntroOrbit?.();
        disposeTeamIntroOrbit = null;

        teamIntroOrbit.innerHTML = '';
        if (!members.length) return;

        const total = members.length;
        const orbitCards = [];
        members.forEach((member, index) => {
          const imageUrl = member && member.image_url ? String(member.image_url).trim() : '';
          if (!imageUrl) return;

          const card = document.createElement('figure');
          card.className = 'team-intro-card';
          const baseAngle = (360 / Math.max(total, 1)) * index;
          const sizeMod = index % 3 === 0 ? 1.05 : index % 3 === 1 ? 0.92 : 1;
          const tilt = (index % 2 === 0 ? -1 : 1) * (4 + (index % 3) * 1.8);
          card.style.setProperty('--tilt', `${tilt}deg`);
          card.style.setProperty('--size', `clamp(${Math.round(74 * sizeMod)}px, ${Math.round(9.5 * sizeMod)}vw, ${Math.round(130 * sizeMod)}px)`);
          card.setAttribute('data-base-angle', String(baseAngle));
          card.setAttribute('data-speed', '0.22');

          const img = document.createElement('img');
          img.src = imageUrl;
          const altFromDb = member && member.alt_text ? String(member.alt_text) : '';
          const nameFromDb = member && member.member_name ? String(member.member_name) : '';
          img.alt = altFromDb || nameFromDb || 'Team member';
          img.loading = 'lazy';
          img.decoding = 'async';
          card.appendChild(img);
          teamIntroOrbit.appendChild(card);
          orbitCards.push(card);
        });

        if (!orbitCards.length) return;

        disposeTeamIntroOrbit = startTeamIntroOrbitAnimation(teamIntroOrbit);
      })
      .catch(() => {
        disposeTeamIntroOrbit?.();
        disposeTeamIntroOrbit = null;
        teamIntroOrbit.innerHTML = '';
      });
  }

  return () => {
    disposeLandingPageBg?.();
    disposeLandingPageBg = null;
    disposeTeamIntroOrbit?.();
    disposeTeamIntroOrbit = null;
    try {
      try {
        if (seeMoreFormationIo) {
          seeMoreFormationIo.disconnect();
          seeMoreFormationIo = null;
        }
      } catch {
        /* ignore */
      }
      try {
        if (seeMoreOrbitResizeTimer) clearTimeout(seeMoreOrbitResizeTimer);
      } catch {
        /* ignore */
      }
      try {
        window.removeEventListener('resize', onSeeMoreOrbitResize);
      } catch {
        /* ignore */
      }
      try {
        document.removeEventListener('kamaan:see-more-orbit-items', onSeeMoreOrbitItemsChanged);
      } catch {
        /* ignore */
      }
      try {
        clearTimeout(revealSafetyTimer1);
        clearTimeout(revealSafetyTimer2);
        revealObserver.disconnect();
      } catch {
        /* ignore */
      }
      window.removeEventListener('resize', onResizeNavHeight);
      window.removeEventListener('load', onLoadNavHeight);
      ScrollTrigger.removeEventListener('refreshInit', onScrollTriggerRefreshInit);
      document.documentElement.style.removeProperty('--landing-page-bg');
      document.documentElement.removeAttribute('data-landing-page');
      document.documentElement.removeAttribute('data-landing-bg-dark');
      try {
        if (lenisInstance) gsap.ticker.remove(lenisGsapTick);
      } catch {
        /* ignore */
      }
      try {
        if (nativeScrollForSt) {
          window.removeEventListener('scroll', nativeScrollForSt);
          nativeScrollForSt = null;
        }
        ScrollTrigger.normalizeScroll(false);
      } catch {
        /* ignore */
      }
      try {
        ScrollTrigger.getAll().forEach((st) => st.kill());
      } catch {
        /* ignore */
      }
      try {
        if (lenisInstance) {
          lenisInstance.destroy();
          lenisInstance = null;
        }
      } catch {
        /* ignore */
      }
      unregisterLenisControl();
    } finally {
      document.body.classList.remove('is-gsap-fullscreen-active');
      document.documentElement.classList.remove('lenis', 'lenis-scrolling');
      document.documentElement.removeAttribute('data-native-touch-scroll');
    }
  };
}

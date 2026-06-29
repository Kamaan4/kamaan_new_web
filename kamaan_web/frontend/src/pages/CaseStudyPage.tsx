import '@/css/case-study.css';
import { Seo } from '@/components/Seo';
import { useLayoutEffect, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import caseStudyRootHtml from '@/markup/case-study-root.html?raw';
import { initCaseStudyPage } from '@/motion/caseStudyPage';
import { loadScript } from '@/lib/loadScript';

import { worksDetailPath } from '@/lib/slugify';

const CASE_STUDY_MOBILE_MQ = '(max-width: 900px)';

function isCaseStudyMobileViewport() {
  return typeof window.matchMedia === 'function' && window.matchMedia(CASE_STUDY_MOBILE_MQ).matches;
}

function syncCaseStudyScrollLock() {
  document.documentElement.classList.toggle('case-study-lock', !isCaseStudyMobileViewport());
}

function wireWorksDetailPath(slug: string) {
  const path = worksDetailPath(slug);
  window.history.replaceState(window.history.state, '', path);
}

function initRipples() {
  const w = window as unknown as {
    jQuery?: (sel: string) => {
      length: number;
      ripples?: (opts: Record<string, unknown>) => unknown;
      on?: (ev: string, fn: () => void) => unknown;
      get?: (i: number) => HTMLCanvasElement | null;
    };
  };
  const $ = w.jQuery;
  if (!$) return;
  const $rippleArea = $('#case-study-hero.ripple-bg');
  if (!$rippleArea.length || typeof $rippleArea.ripples !== 'function') return;

  let rippleTimeout = 0;
  let motionCheckInterval = 0;
  let isPlaying = false;

  const stopMotionCheck = () => {
    if (motionCheckInterval) {
      window.clearInterval(motionCheckInterval);
      motionCheckInterval = 0;
    }
  };

  const startMotionCheck = () => {
    const el = $rippleArea.get(0);
    if (!el || typeof el.getContext !== 'function') return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    let lastFrame: Uint8ClampedArray | null = null;
    let stillCounter = 0;
    stopMotionCheck();

    motionCheckInterval = window.setInterval(() => {
      try {
        const frame = ctx.getImageData(0, 0, 10, 10).data;
        if (lastFrame) {
          let diff = 0;
          for (let i = 0; i < frame.length; i++) diff += Math.abs(frame[i] - lastFrame[i]);
          stillCounter = diff < 12 ? stillCounter + 1 : 0;
          if (stillCounter >= 5) {
            $rippleArea.ripples?.('pause');
            isPlaying = false;
            stopMotionCheck();
          }
        }
        lastFrame = frame;
      } catch {
        stopMotionCheck();
      }
    }, 220);
  };

  const resumeRipple = () => {
    if (!isPlaying) {
      $rippleArea.ripples?.('play');
      isPlaying = true;
    }
    if (rippleTimeout) window.clearTimeout(rippleTimeout);
    stopMotionCheck();
    rippleTimeout = window.setTimeout(startMotionCheck, 1800);
  };

  try {
    $rippleArea.ripples({
      resolution: 72,
      perturbance: 0.02,
      dropRadius: 46,
      interactive: true,
    });
    $rippleArea.on?.('mousemove touchmove', resumeRipple);
    $rippleArea.ripples?.('pause');
  } catch {
    /* WebGL unavailable */
  }
}

export function CaseStudyPage() {
  const { slug: slugParam } = useParams();
  const slug = (slugParam || '').trim();

  useLayoutEffect(() => {
    if (!slug) return;
    wireWorksDetailPath(slug);

    try {
      if (sessionStorage.getItem('cs-slide-enter') === '1') {
        sessionStorage.removeItem('cs-slide-enter');
        document.body.classList.add('cs-ref-slide-enter-pending');
        requestAnimationFrame(() => {
          document.body.classList.remove('cs-ref-slide-enter-pending');
          document.body.classList.add('cs-ref-slide-entering');
        });
        const enterTimer = window.setTimeout(() => {
          document.body.classList.remove('cs-ref-slide-entering');
        }, 540);
        return () => window.clearTimeout(enterTimer);
      }
    } catch {
      /* ignore */
    }
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    syncCaseStudyScrollLock();
    document.body.className = 'case-study-page case-study-page--case-ref';

    let cancelled = false;
    let rippleTimer = 0;
    const cleanupCaseStudy = initCaseStudyPage(slug);

    const onResize = () => syncCaseStudyScrollLock();
    window.addEventListener('resize', onResize, { passive: true });

    const runRipples = async () => {
      try {
        await loadScript('https://code.jquery.com/jquery-3.6.0.min.js');
        if (cancelled) return;
        await loadScript('https://cdn.jsdelivr.net/gh/sirxemic/jquery.ripples/dist/jquery.ripples-min.js');
        if (cancelled) return;
        rippleTimer = window.setTimeout(() => {
          if (!cancelled) initRipples();
        }, 900);
      } catch {
        /* ignore */
      }
    };
    void runRipples();

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      if (rippleTimer) window.clearTimeout(rippleTimer);
      cleanupCaseStudy();
      document.documentElement.classList.remove('case-study-lock');
      document.body.classList.remove('cs-ref-slide-exiting', 'cs-ref-slide-entering', 'cs-ref-slide-enter-pending');
      document.body.className = '';
      try {
        const w = window as unknown as {
          jQuery?: (sel: string) => { ripples?: (a: string) => void; length: number };
        };
        const jq = w.jQuery;
        const el = jq?.('#case-study-hero.ripple-bg');
        if (el && el.length) el.ripples?.('destroy');
      } catch {
        /* ignore */
      }
    };
  }, [slug]);

  if (!slug) {
    return <p className="case-study-error">Missing slug.</p>;
  }

  return (
    <>
      <Seo
        title={`${slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} · Case Study · Kamaan`}
        description="A Kamaan case study — the strategy, design, and build behind the work."
        type="article"
      />
      <div key={slug} dangerouslySetInnerHTML={{ __html: caseStudyRootHtml.trim() }} />
    </>
  );
}

/**
 * /services landing — sticky rail, scroll-driven panels, confessions marquee.
 * Uses native window scroll so position:sticky works on desktop (Lenis breaks sticky).
 */
const MOBILE_MQ = '(max-width: 700px)';

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

let activeDispose: (() => void) | null = null;

function scrollToElement(el: HTMLElement, offset = 0): void {
  const y = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}

export function initServicesPage(): () => void {
  activeDispose?.();
  activeDispose = null;

  const section = document.querySelector('.services-main');
  if (!section) return () => {};

  const serviceRails = Array.from(document.querySelectorAll<HTMLElement>('[data-service-rail]'));
  const serviceSteps = Array.from(document.querySelectorAll('[data-service-step]'));
  const servicePanels = Array.from(document.querySelectorAll('[data-service-panel]'));
  const serviceVisuals = Array.from(document.querySelectorAll('[data-service-visual]'));
  const isMobile = () =>
    typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_MQ).matches;

  const cleanups: Array<() => void> = [];

  const bindScroll = (fn: () => void) => {
    window.addEventListener('scroll', fn, { passive: true });
    cleanups.push(() => window.removeEventListener('scroll', fn));
  };

  if (serviceRails.length && servicePanels.length) {
    const railById = new Map(
      serviceRails.map((rail) => [rail.getAttribute('data-service-rail'), rail]),
    );
    const visualById = new Map(
      serviceVisuals.map((panel) => [panel.getAttribute('data-service-visual'), panel]),
    );
    const serviceStepIds = ['design', 'develop', 'market', 'manage'];
    let activeServiceId: string | null = null;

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

    const flickerWordsInPanel = (id: string) => {
      const panel = document.querySelector(`.services-v2-panel[data-service-panel="${id}"]`);
      if (!panel) return;
      const words = Array.from(panel.querySelectorAll('.services-v2-word'));
      const shuffled = words
        .map((word) => ({ word, sort: Math.random() }))
        .sort((a, b) => a.sort - b.sort)
        .map((x) => x.word);
      shuffled.forEach((word) => {
        word.classList.remove('is-flicker');
        void (word as HTMLElement).offsetWidth;
        const delay = Math.floor(Math.random() * 1200);
        (word as HTMLElement).style.animationDelay = `${delay}ms`;
        word.classList.add('is-flicker');
      });
    };

    prepareServiceWords();

    const activateRail = (id: string) => {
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
        if (!isMobile()) flickerWordsInPanel(id);
        activeServiceId = id;
      }
    };

    serviceRails.forEach((rail) => {
      const onClick = (e: Event) => {
        const id = rail.getAttribute('data-service-rail');
        const href = rail.getAttribute('href');
        if (href?.startsWith('#')) e.preventDefault();
        if (!id) return;
        activateRail(id);
        if (isMobile()) {
          const anchor = document.getElementById(`service-${id}`);
          if (anchor) scrollToElement(anchor, 84);
          return;
        }
        const step = document.querySelector(`[data-service-step="${id}"]`);
        if (step instanceof HTMLElement) {
          const navInset = parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue('--site-nav-height'),
          );
          const railOffset = Number.isFinite(navInset) ? navInset + 118 : 118;
          scrollToElement(step, railOffset);
        }
      };
      rail.addEventListener('click', onClick);
      cleanups.push(() => rail.removeEventListener('click', onClick));
    });

    const updateActiveByCoverage = () => {
      if (isMobile()) {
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
        if (bestId && railById.has(bestId)) activateRail(bestId);
        return;
      }

      let bestId: string | null = null;
      let bestVisibleRatio = -1;
      let bestStep: Element | null = null;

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

      if (bestId && railById.has(bestId)) activateRail(bestId);
    };

    const syncVisualGalleryScroll = () => {
      if (isMobile()) {
        serviceStepIds.forEach((id) => {
          const panel = visualById.get(id);
          const track = panel?.querySelector('.services-v2-gallery-track');
          if (track instanceof HTMLElement) track.style.removeProperty('transform');
        });
        return;
      }
      serviceStepIds.forEach((id) => {
        const panel = visualById.get(id);
        if (!(panel instanceof HTMLElement)) return;
        const track = panel.querySelector('.services-v2-gallery-track');
        if (!(track instanceof HTMLElement)) return;
        const stepsForId = serviceSteps.filter(
          (step) => step.getAttribute('data-service-step') === id,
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
      if (isMobile()) {
        serviceRails.forEach((rail) => rail.style.removeProperty('--rail-progress'));
        return;
      }
      serviceStepIds.forEach((id) => {
        const rail = railById.get(id);
        if (!rail) return;
        const stepsForId = serviceSteps.filter(
          (step) => step.getAttribute('data-service-step') === id,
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

    bindScroll(updateActiveByCoverage);
    bindScroll(syncVisualGalleryScroll);
    bindScroll(syncRailProgress);

    const onResize = () => {
      updateActiveByCoverage();
      syncVisualGalleryScroll();
      syncRailProgress();
    };
    window.addEventListener('resize', onResize);
    cleanups.push(() => window.removeEventListener('resize', onResize));

    const refreshGalleryMetrics = () => {
      syncVisualGalleryScroll();
      syncRailProgress();
    };

    window.addEventListener('kamaan:services-rendered', refreshGalleryMetrics);
    cleanups.push(() =>
      window.removeEventListener('kamaan:services-rendered', refreshGalleryMetrics),
    );

    updateActiveByCoverage();
    syncVisualGalleryScroll();
    syncRailProgress();
  }

  const confessionsMarquee = document.getElementById('client-confessions-marquee');
  const confessionsCursor = document.getElementById('confessions-cursor');
  const confessionsFinePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;

  if (confessionsMarquee && confessionsCursor && confessionsFinePointer) {
    const moveConfessionsCursor = (e: PointerEvent) => {
      confessionsCursor.style.left = `${e.clientX}px`;
      confessionsCursor.style.top = `${e.clientY}px`;
    };
    const onEnter = (e: PointerEvent) => {
      confessionsCursor.classList.add('is-visible');
      moveConfessionsCursor(e);
      document.addEventListener('pointermove', moveConfessionsCursor);
    };
    const onLeave = () => {
      confessionsCursor.classList.remove('is-visible');
      confessionsCursor.classList.remove('confessions-cursor--right');
      document.removeEventListener('pointermove', moveConfessionsCursor);
    };
    confessionsMarquee.addEventListener('pointerenter', onEnter);
    confessionsMarquee.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      confessionsMarquee.removeEventListener('pointerenter', onEnter);
      confessionsMarquee.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('pointermove', moveConfessionsCursor);
    });
  }

  if (confessionsMarquee) {
    let marqueeInitialized = false;
    let marqueeRaf = 0;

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

      const measure = () => {
        const activeSet = confessionsMarquee.querySelector('.services-v2-marquee-set');
        setWidth = activeSet ? activeSet.getBoundingClientRect().width : 0;
      };

      const DRAG_AXIS_THRESHOLD = 10;
      let dragging = false;
      let lastPointerX = 0;
      let dragPointerId: number | null = null;
      let pendingPointerId: number | null = null;
      let dragAxis: 'pending' | 'horizontal' | 'vertical' = 'pending';
      let pointerStartX = 0;
      let pointerStartY = 0;
      let docListenersActive = false;

      const touchLikeMarquee = () =>
        window.innerWidth <= 700 ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

      const removeDocListeners = () => {
        if (!docListenersActive) return;
        document.removeEventListener('pointermove', onPointerMoveDoc);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        docListenersActive = false;
      };

      const releaseCapture = () => {
        if (dragPointerId == null) return;
        try {
          confessionsMarquee.releasePointerCapture(dragPointerId);
        } catch {
          /* ignore */
        }
        dragPointerId = null;
      };

      const resetPointerState = () => {
        const wasDragging = dragging;
        dragging = false;
        pendingPointerId = null;
        dragAxis = 'pending';
        confessionsMarquee.classList.remove('is-dragging');
        releaseCapture();
        removeDocListeners();
        if (wasDragging && touchLikeMarquee()) vel = clamp(vel, -9, 9);
      };

      const onPointerMoveDoc = (e: PointerEvent) => {
        if (pendingPointerId == null || e.pointerId !== pendingPointerId) return;

        if (dragAxis === 'pending') {
          const dx = e.clientX - pointerStartX;
          const dy = e.clientY - pointerStartY;
          if (Math.abs(dx) < DRAG_AXIS_THRESHOLD && Math.abs(dy) < DRAG_AXIS_THRESHOLD) return;

          if (Math.abs(dy) > Math.abs(dx)) {
            dragAxis = 'vertical';
            resetPointerState();
            return;
          }

          dragAxis = 'horizontal';
          dragging = true;
          confessionsMarquee.classList.add('is-dragging');
          dragPointerId = e.pointerId;
          lastPointerX = e.clientX;
          try {
            confessionsMarquee.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
        }

        if (!dragging || dragAxis !== 'horizontal') return;

        const raw = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        const maxStep = touchLikeMarquee() ? 48 : 120;
        const step = clamp(raw, -maxStep, maxStep);
        x += step;
        vel += step * (touchLikeMarquee() ? 0.42 : 0.95);
      };

      const onPointerUp = (e: PointerEvent) => {
        if (pendingPointerId == null || e.pointerId !== pendingPointerId) return;
        resetPointerState();
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        if (pendingPointerId != null) resetPointerState();

        pendingPointerId = e.pointerId;
        dragAxis = 'pending';
        pointerStartX = e.clientX;
        pointerStartY = e.clientY;
        lastPointerX = e.clientX;

        document.addEventListener('pointermove', onPointerMoveDoc);
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('pointercancel', onPointerUp);
        docListenersActive = true;
      };

      const onWheel = (e: WheelEvent) => {
        // Horizontal wheel/trackpad drives the marquee; vertical wheel scrolls the page.
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        vel -= e.deltaX * 0.26;
      };

      confessionsMarquee.addEventListener('pointerdown', onPointerDown);
      confessionsMarquee.addEventListener('wheel', onWheel, { passive: false });
      cleanups.push(() => {
        confessionsMarquee.removeEventListener('pointerdown', onPointerDown);
        confessionsMarquee.removeEventListener('wheel', onWheel);
        resetPointerState();
        cancelAnimationFrame(marqueeRaf);
      });

      measure();
      window.addEventListener('resize', measure);
      cleanups.push(() => window.removeEventListener('resize', measure));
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

        if (track instanceof HTMLElement) {
          if (mobileMarquee) {
            track.style.transform = `translate3d(${x}px,0,0)`;
            quoteCards().forEach((card) => {
              (card as HTMLElement).style.setProperty('--card-tilt', '0deg');
            });
          } else {
            track.style.transform = `translate3d(${x}px,0,0) skewX(${showSkew}deg)`;
            quoteCards().forEach((card, i) => {
              const pairGroup = Math.floor(i / 2) % 2;
              const stagger = (pairGroup === 0 ? 1 : -1) * 1.1;
              const t = showTiltBase + stagger;
              (card as HTMLElement).style.setProperty('--card-tilt', `${t}deg`);
            });
          }
        }

        if (confessionsCursor && confessionsFinePointer) {
          confessionsCursor.classList.toggle('confessions-cursor--right', vel > 0.15);
        }

        marqueeRaf = requestAnimationFrame(tick);
      };

      marqueeRaf = requestAnimationFrame(tick);
    };

    window.addEventListener('kamaan:confessions-rendered', initConfessionsMarquee);
    cleanups.push(() =>
      window.removeEventListener('kamaan:confessions-rendered', initConfessionsMarquee),
    );
    initConfessionsMarquee();
  }

  try {
    window.scrollTo(0, 0);
  } catch {
    /* ignore */
  }

  const dispose = () => {
    cleanups.forEach((fn) => fn());
    if (activeDispose === dispose) activeDispose = null;
  };

  activeDispose = dispose;
  return dispose;
}

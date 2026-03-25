/**
 * Kamaan — Main JavaScript
 * Scroll reveal, sidebar nav, and UI interactions
 */

(function () {
  'use strict';

  /** Lenis smooth scroll — same family as Griflan-style sites (html.lenis) */
  let lenisInstance = null;
  if (typeof Lenis !== 'undefined') {
    lenisInstance = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.15
    });

    lenisInstance.on('scroll', (e) => {
      const v = e && typeof e.velocity === 'number' ? e.velocity : 0;
      document.documentElement.classList.toggle('lenis-scrolling', Math.abs(v) > 0.02);
    });

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      lenisInstance.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenisInstance.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => {
        lenisInstance.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }

    document.documentElement.classList.add('lenis');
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

  // --- Floating cards: hover scale (via class so CSS keeps transform) ---
  document.querySelectorAll('.float-card').forEach((card) => {
    card.addEventListener('mouseenter', () => card.classList.add('hovered'));
    card.addEventListener('mouseleave', () => card.classList.remove('hovered'));
  });

  // --- Sidebar dots: active state based on scroll position ---
  const sections = document.querySelectorAll('section, .see-more-section, .cta-footer');
  const dots = document.querySelectorAll('.sidebar-dot');
  const updateSidebarDots = () => {
    const y = window.scrollY + window.innerHeight / 2;
    let activeIndex = 0;
    sections.forEach((section, i) => {
      if (section.offsetTop <= y) activeIndex = i;
    });
    dots.forEach((dot, i) => dot.classList.toggle('active', i === activeIndex));
  };
  window.addEventListener('scroll', updateSidebarDots, { passive: true });
  updateSidebarDots(); // run once on load

  // --- Sidebar dots: click to scroll to section ---
  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const target = sections[i];
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // --- Spinning CTA: click to scroll to work or portfolio ---
  const spinningCta = document.querySelector('.spinning-cta');
  if (spinningCta) {
    spinningCta.addEventListener('click', () => {
      window.location.href = 'works.html';
    });
  }

  // --- See more orbit: scroll-reactive speed burst ---
  const orbitTrack = document.querySelector('.orbit-track');
  if (orbitTrack) {
    const baseSpeed = 7; // faster default
    const maxBoost = 150;
    const seeMoreForOrbit = document.querySelector('.see-more-section');
    const hoverBoost = 10;
    let rafId = 0;
    let lastTs = 0;
    let angle = 0;
    let boostSpeed = 0;
    let currentSpeed = baseSpeed;
    let lastScrollY = window.scrollY;
    let isHoveringSeeMore = false;

    const isInSeeMoreViewport = () => {
      if (!seeMoreForOrbit) return false;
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
      angle += currentSpeed * dt;
      orbitTrack.style.transform = `rotate(${angle}deg)`;
      rafId = requestAnimationFrame(animateOrbit);
    };

    const onScroll = () => {
      const nextScrollY = window.scrollY;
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
    if (seeMoreForOrbit) {
      seeMoreForOrbit.addEventListener('mouseenter', () => {
        isHoveringSeeMore = true;
      });
      seeMoreForOrbit.addEventListener('mouseleave', () => {
        isHoveringSeeMore = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopOrbit();
      else startOrbit();
    });
  }

  // --- See more section: switch to white when centered ---
  const seeMoreSection = document.querySelector('.see-more-section');
  const seeMoreStage = document.querySelector('.see-more-stage');
  if (seeMoreSection) {
    const hasGsapScroll = Boolean(window.gsap && window.ScrollTrigger);

    if (hasGsapScroll && seeMoreStage) {
      gsap.registerPlugin(ScrollTrigger);

      gsap.timeline({
        scrollTrigger: {
          trigger: seeMoreSection,
          start: 'top top',
          end: '+=140%',
          scrub: 0.9,
          pin: true,
          anticipatePin: 1,
          onEnter: () => seeMoreSection.classList.add('is-active'),
          onEnterBack: () => seeMoreSection.classList.add('is-active'),
          onLeave: () => seeMoreSection.classList.remove('is-active'),
          onLeaveBack: () => seeMoreSection.classList.remove('is-active')
        }
      }).to(seeMoreStage, {
        width: '100vw',
        height: '100vh',
        borderRadius: 0,
        ease: 'none'
      });
    } else {
      const seeMoreObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            seeMoreSection.classList.toggle('is-active', entry.isIntersecting);
          });
        },
        { threshold: 0.55 }
      );
      seeMoreObserver.observe(seeMoreSection);
    }
  }

  // --- Works: filter by industry ---
  const worksCards = Array.from(document.querySelectorAll('.works-card'));
  if (worksCards.length) {
    const cardsObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const card = entry.target;
          const index = worksCards.indexOf(card);
          setTimeout(() => card.classList.add('is-visible'), index * 55);
          cardsObserver.unobserve(card);
        });
      },
      { threshold: 0.18 }
    );
    worksCards.forEach((card) => cardsObserver.observe(card));

    const updateWorksCenterPop = () => {
      const viewportCenter = window.innerHeight * 0.5;
      const activeRange = window.innerHeight * 0.58;

      worksCards.forEach((card, index) => {
        if (card.style.display === 'none' || !card.classList.contains('is-visible')) return;
        const rect = card.getBoundingClientRect();
        const cardCenter = rect.top + rect.height * 0.5;
        const distance = Math.abs(cardCenter - viewportCenter);
        const t = Math.max(0, 1 - distance / activeRange);
        const scale = 0.82 + t * 0.26; // 0.82 (far) -> 1.08 (near center)
        const lift = -4 - t * 18; // near center floats up more
        const side = index % 2 === 0 ? -1 : 1;
        const rotate = side * (1 - t) * 2.8;
        card.style.setProperty('--center-scale', scale.toFixed(3));
        card.style.setProperty('--center-lift', lift.toFixed(2) + 'px');
        card.style.setProperty('--center-rotate', rotate.toFixed(2) + 'deg');
        card.style.setProperty('--center-glow', t.toFixed(3));
      });
    };

    const bindWorksPopScroll = () => {
      if (lenisInstance) lenisInstance.on('scroll', updateWorksCenterPop);
      else window.addEventListener('scroll', updateWorksCenterPop, { passive: true });
    };

    bindWorksPopScroll();
    window.addEventListener('resize', updateWorksCenterPop);
    requestAnimationFrame(updateWorksCenterPop);
  }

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

  // --- Services v2: sticky rail active state ---
  const serviceRails = Array.from(document.querySelectorAll('[data-service-rail]'));
  const serviceSteps = Array.from(document.querySelectorAll('[data-service-step]'));
  const servicePanels = Array.from(document.querySelectorAll('[data-service-panel]'));
  const serviceVisuals = Array.from(document.querySelectorAll('[data-service-visual]'));

  if (serviceRails.length && serviceSteps.length) {
    const railById = new Map(serviceRails.map((rail) => [rail.getAttribute('data-service-rail'), rail]));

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
    };

    serviceRails.forEach((rail) => {
      rail.addEventListener('click', (e) => {
        const id = rail.getAttribute('data-service-rail');
        const href = rail.getAttribute('href');
        if (href && href.startsWith('#')) e.preventDefault();
        activateRail(id);
        const step = document.querySelector(`[data-service-step="${id}"]`);
        if (step && lenisInstance) {
          lenisInstance.scrollTo(step, { offset: 0, duration: 1.1 });
        } else if (step) {
          step.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });

    const updateActiveByCoverage = () => {
      let bestId = null;
      let bestVisibleRatio = -1;

      serviceSteps.forEach((step) => {
        const rect = step.getBoundingClientRect();
        const visible = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
        const ratio = rect.height > 0 ? visible / rect.height : 0;
        if (ratio > bestVisibleRatio) {
          bestVisibleRatio = ratio;
          bestId = step.getAttribute('data-service-step');
        }
      });

      if (bestId && railById.has(bestId)) activateRail(bestId);
    };

    const bindScroll = (fn) => {
      if (lenisInstance) lenisInstance.on('scroll', fn);
      else window.addEventListener('scroll', fn, { passive: true });
    };
    bindScroll(updateActiveByCoverage);
    window.addEventListener('resize', updateActiveByCoverage);
    updateActiveByCoverage();
  }

  // --- Services v2: make field chips interactive ---
  const serviceFieldButtons = Array.from(document.querySelectorAll('.services-v2-field-btn'));
  if (serviceFieldButtons.length) {
    serviceFieldButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const group = btn.closest('.services-v2-fields');
        if (!group) return;
        group.querySelectorAll('.services-v2-field-btn').forEach((peer) => {
          peer.classList.toggle('is-active', peer === btn);
        });
      });
    });
  }

  // --- Homepage: scroll video reveal (GSAP + ScrollTrigger) ---
  const scrollVideoSection = document.querySelector('.scroll-video-section');
  const scrollVideoShell = document.querySelector('.scroll-video-shell');
  const scrollVideoOverlay = document.querySelector('.scroll-video-overlay');
  const scrollVideo = document.getElementById('scroll-video');

  if (
    scrollVideoSection &&
    scrollVideoShell &&
    scrollVideo &&
    window.gsap &&
    window.ScrollTrigger
  ) {
    gsap.registerPlugin(ScrollTrigger);

    scrollVideo.loop = true;
    scrollVideo.muted = true;
    scrollVideo.defaultMuted = true;
    scrollVideo.playsInline = true;
    scrollVideo.preload = 'auto';
    scrollVideo.playbackRate = 1;
    scrollVideo.load();

    const playVideo = () => {
      const p = scrollVideo.play();
      if (p && typeof p.then === 'function') {
        p.catch(() => {});
      }
    };
    const pauseVideo = () => {
      scrollVideo.pause();
    };
    pauseVideo();

    const getCoverScale = () => {
      const baseWidth = scrollVideoShell.offsetWidth;
      const baseHeight = scrollVideoShell.offsetHeight;
      if (!baseWidth || !baseHeight) return 1.12;
      const scaleX = window.innerWidth / baseWidth;
      const scaleY = window.innerHeight / baseHeight;
      return Math.max(scaleX, scaleY);
    };

    const revealTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: scrollVideoSection,
        start: 'top top',
        end: '+=180%',
        scrub: 0.9,
        pin: '.scroll-video-sticky',
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onEnter: playVideo,
        onEnterBack: playVideo,
        onLeave: pauseVideo,
        onLeaveBack: pauseVideo
      }
    });

    revealTimeline.fromTo(
      scrollVideoShell,
      { scale: 0.78, borderRadius: 20 },
      { scale: () => getCoverScale(), borderRadius: 0, ease: 'none' },
      0
    );

    if (scrollVideoOverlay) {
      revealTimeline.to(scrollVideoOverlay, { autoAlpha: 0, ease: 'none' }, 0.22);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseVideo();
      else if (revealTimeline.scrollTrigger && revealTimeline.scrollTrigger.isActive) playVideo();
    });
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
    const track = confessionsMarquee.querySelector('.services-v2-marquee-track');
    const firstSet = confessionsMarquee.querySelector('.services-v2-marquee-set');
    const quoteCards = () => confessionsMarquee.querySelectorAll('.services-v2-quote-card');
    if (track && firstSet) {
      let x = 0;
      let vel = -0.42;
      const autoVel = -0.48;
      let setWidth = 0;
      let showSkew = 0;
      let showTiltBase = 0;

      const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

      const measure = () => {
        setWidth = firstSet.getBoundingClientRect().width;
      };

      let dragging = false;
      let lastPointerX = 0;

      const onPointerMoveDoc = (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        x += dx;
        vel += dx * 0.95;
      };

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        confessionsMarquee.classList.remove('is-dragging');
        document.removeEventListener('pointermove', onPointerMoveDoc);
        document.removeEventListener('pointerup', endDrag);
      };

      const onPointerDown = (e) => {
        if (e.button !== 0) return;
        dragging = true;
        confessionsMarquee.classList.add('is-dragging');
        lastPointerX = e.clientX;
        document.addEventListener('pointermove', onPointerMoveDoc);
        document.addEventListener('pointerup', endDrag);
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
        x += vel;
        if (!dragging) {
          vel += (autoVel - vel) * 0.07;
        }

        if (setWidth > 0) {
          while (x <= -setWidth) x += setWidth;
          while (x > 0) x -= setWidth;
        }

        const targetSkew = clamp(vel * 0.065, -7, 7);
        showSkew += (targetSkew - showSkew) * 0.22;
        const targetTilt = clamp(vel * 0.2, -11, 11);
        showTiltBase += (targetTilt - showTiltBase) * 0.2;

        track.style.transform = `translate3d(${x}px,0,0) skewX(${showSkew}deg)`;

        quoteCards().forEach((card, i) => {
          const pairGroup = Math.floor(i / 2) % 2;
          const stagger = (pairGroup === 0 ? 1 : -1) * 1.1;
          const t = showTiltBase + stagger;
          card.style.setProperty('--card-tilt', `${t}deg`);
        });

        if (confessionsCursor && confessionsFinePointer) {
          confessionsCursor.classList.toggle('confessions-cursor--right', vel > 0.15);
        }

        requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    }
  }
})();

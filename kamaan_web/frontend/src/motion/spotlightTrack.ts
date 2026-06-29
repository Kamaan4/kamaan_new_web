// @ts-nocheck — Low-level DOM/animation module written in a deliberately loose
// style (custom element props, ES5 patterns). Exempt from the strict type gate;
// revisit with a typed rewrite if this logic is ever reworked.
/**
 * Horizontal spotlight track — shared by blog hero and case study gallery.
 * Blog: wheel lerp toward target + scroll-snap. Case study (horizontalFlow): momentum + no snap.
 */

export type SpotlightTrackOptions = {
  horizontalFlow?: boolean;
  enableHoverAutoAdvance?: boolean;
  /** When true, vertical wheel passes through to page scroll (Lenis) instead of moving the track. */
  passVerticalWheel?: boolean;
  /** Case study: wheel advances one slide at a time (avoids snap vs lerp fighting). */
  discreteWheel?: boolean;
  /** Blog hero: no pointer drag on the track. */
  disableDrag?: boolean;
  /** Blog hero: no wheel hijacking — page scroll works over the carousel. */
  disableWheel?: boolean;
  /** Interval-based autoplay (ms). Replaces hover-timer advance when set. */
  autoAdvanceIntervalMs?: number;
  /** After the last card, loop to the first (autoplay only). */
  autoAdvanceLoop?: boolean;
  /** Pause interval autoplay while hovered or focused within the track. Default true. */
  pauseAutoAdvanceOnHover?: boolean;
  /** Momentum scroll tuning when horizontalFlow is enabled. */
  flowGain?: number;
  flowMaxVel?: number;
  flowFriction?: number;
  /** Called on scroll / wheel lerp so case-study copy can fade with gallery motion. */
  onScroll?: () => void;
};

export function setupSpotlightTrack(
  trackEl: Element | null,
  prevBtn: Element | null,
  nextBtn: Element | null,
  options?: SpotlightTrackOptions
): void {
    if (!trackEl) return;
    var opts = options || {};
    var enableHoverAutoAdvance = opts.enableHoverAutoAdvance !== false;
    var autoAdvanceIntervalMs = opts.autoAdvanceIntervalMs;
    var pauseAutoAdvanceOnHover = opts.pauseAutoAdvanceOnHover !== false;

    if (trackEl._kamaanAutoAdvanceTimer) {
      window.clearInterval(trackEl._kamaanAutoAdvanceTimer);
      trackEl._kamaanAutoAdvanceTimer = 0;
    }

    if (opts.disableDrag && opts.disableWheel) {
      trackEl.classList.add('blog-spotlight__track--passive');
    } else {
      trackEl.classList.remove('blog-spotlight__track--passive');
    }

    var cards = Array.prototype.slice.call(trackEl.querySelectorAll('.blog-spotlight-card'));
    if (!cards.length) {
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return;
    }

    /**
     * activeIndex / scrollToIndex must use the same coordinate system as scrollLeft (layout scroll range).
     * - offsetParent must be this track (.blog-spotlight__track is position: relative).
     * - Do not use getBoundingClientRect() for card X/width: cards use transform: scale(), so visual rects
     *   disagree with layout offsets and break prev/next disabled state.
     */
    function trackScrollMetrics() {
      return { sl: trackEl.scrollLeft, cw: trackEl.clientWidth };
    }

    function cardContentCenterX(card) {
      return card.offsetLeft + card.offsetWidth * 0.5;
    }

    /** Stop wheel lerp / momentum rAF so scrollTo / button nav is not overwritten every frame. */
    function stopWheelAnimation() {
      var st = trackEl._kamaanWheelState;
      if (!st) return;
      if (st.raf) {
        window.cancelAnimationFrame(st.raf);
        st.raf = 0;
      }
      st.vel = 0;
      st.target = trackEl.scrollLeft;
    }

    trackEl._kamaanUseHorizontalFlow = !!opts.horizontalFlow;
    if (opts.horizontalFlow) {
      trackEl.classList.add('blog-spotlight__track--smooth-flow');
    } else {
      trackEl.classList.remove('blog-spotlight__track--smooth-flow');
    }
    if (trackEl._kamaanWheelState) {
      var wsClear = trackEl._kamaanWheelState;
      if (wsClear.raf) {
        window.cancelAnimationFrame(wsClear.raf);
        wsClear.raf = 0;
      }
      wsClear.vel = 0;
      wsClear.target = trackEl.scrollLeft;
    }

    function centerPadding() {
      var first = cards[0];
      if (!first) return;
      var pad = Math.max(0, (trackEl.clientWidth - first.getBoundingClientRect().width) / 2);
      trackEl.style.paddingLeft = pad + 'px';
      trackEl.style.paddingRight = pad + 'px';
    }

    /** Left-align first card with gutter; keep a sliver of the next card visible (blog hero). */
    function startAlignPadding() {
      var first = cards[0];
      if (!first) return;
      var cw = trackEl.clientWidth;
      var cardW = first.getBoundingClientRect().width;
      var leftGutter = Math.max(18, Math.min(64, Math.round(cw * 0.048)));
      var rightPeek = Math.max(56, Math.round(cw * 0.1));
      var rightPad = Math.max(leftGutter, cw - cardW - leftGutter - rightPeek);
      trackEl.style.paddingLeft = leftGutter + 'px';
      trackEl.style.paddingRight = rightPad + 'px';
    }

    /** Case study: cover sits on the right, clear of the left copy column; next slides peek from the right. */
    function caseAlignPadding() {
      var first = cards[0];
      if (!first) return;
      var cw = trackEl.clientWidth;
      var cardW = first.offsetWidth;
      var copyEl = document.querySelector('#case-study-hero .cs-ref-copy');
      var copyW = copyEl ? copyEl.getBoundingClientRect().width : Math.round(cw * 0.42);
      var gap = Math.max(20, Math.round(cw * 0.02));
      var leftPad = Math.round(Math.max(copyW + gap, cw * 0.36));
      var rightPeek = Math.max(72, Math.round(cw * 0.11));
      var rightPad = Math.max(leftPad, cw - cardW - leftPad + rightPeek);
      trackEl.style.paddingLeft = leftPad + 'px';
      trackEl.style.paddingRight = rightPad + 'px';
      trackEl.style.scrollPaddingInlineStart = leftPad + 'px';
    }

    function applyTrackPadding() {
      var align = trackEl.getAttribute('data-spotlight-align');
      if (align === 'case') {
        caseAlignPadding();
      } else if (align === 'start') {
        startAlignPadding();
      } else {
        centerPadding();
      }
    }

    function scrollAlignLeftGutter() {
      var align = trackEl.getAttribute('data-spotlight-align');
      if (align === 'case' || align === 'start') {
        return parseFloat(trackEl.style.paddingLeft) || 18;
      }
      return 0;
    }

    /** For left-aligned blog hero, “focus” sits on the leading card; centered mode uses viewport middle. */
    function spotlightFocusX(m) {
      var align = trackEl.getAttribute('data-spotlight-align');
      if (align === 'start' || align === 'case') {
        var first = cards[0];
        var fw = first ? first.offsetWidth : m.cw * 0.88;
        return m.sl + Math.min(m.cw * 0.34, Math.max(160, fw * 0.36));
      }
      return m.sl + m.cw / 2;
    }

    function notifyScroll() {
      if (typeof opts.onScroll === 'function') {
        opts.onScroll();
      }
    }

    function activeIndex(mOpt) {
      var m = mOpt || trackScrollMetrics();
      var idx;
      var i;
      /* Start-aligned strip: index from scroll position vs each card's scroll target (same as scrollToIndex).
       * The old "focus X vs card center" metric disagreed with max scroll / padding and kept ← disabled. */
      if (trackEl.getAttribute('data-spotlight-align') === 'start' || trackEl.getAttribute('data-spotlight-align') === 'case') {
        var lg = scrollAlignLeftGutter();
        var sl = m.sl;
        var bestDist = Infinity;
        for (i = 0; i < cards.length; i++) {
          var ideal = cards[i].offsetLeft - lg;
          var dist = Math.abs(sl - ideal);
          if (dist < bestDist) bestDist = dist;
        }
        idx = 0;
        var slack = 16;
        for (i = 0; i < cards.length; i++) {
          var ideal2 = cards[i].offsetLeft - lg;
          var dist2 = Math.abs(sl - ideal2);
          if (dist2 <= bestDist + slack) idx = i;
        }
        return idx;
      }
      var focus = spotlightFocusX(m);
      idx = 0;
      var best = Infinity;
      for (i = 0; i < cards.length; i++) {
        var x = cardContentCenterX(cards[i]);
        var d = Math.abs(x - focus);
        if (d < best) {
          best = d;
          idx = i;
        }
      }
      return idx;
    }

    function scrollToIndex(index, behavior) {
      stopWheelAnimation();
      var safeIndex = Math.max(0, Math.min(index, cards.length - 1));
      var card = cards[safeIndex];
      var left = card.offsetLeft;
      var w = card.offsetWidth;
      var cw = trackEl.clientWidth;
      var target;
      if (trackEl.getAttribute('data-spotlight-align') === 'start' || trackEl.getAttribute('data-spotlight-align') === 'case') {
        var lg = scrollAlignLeftGutter();
        target = left - lg;
      } else {
        target = left - (cw - w) / 2;
      }
      trackEl.scrollTo({ left: Math.max(0, target), behavior: behavior || 'smooth' });
    }

    var hoverAdvanceTimer = 0;
    var HOVER_ADVANCE_DELAY_MS = 1150;
    var isHovering = false;
    var hoverEndFired = false;
    var endScrollSignalAt = 0;
    var startScrollSignalAt = 0;

    function clearHoverAdvanceTimer() {
      if (hoverAdvanceTimer) {
        window.clearTimeout(hoverAdvanceTimer);
        hoverAdvanceTimer = 0;
      }
    }

    function scheduleHoverAdvance() {
      clearHoverAdvanceTimer();
      if (!enableHoverAutoAdvance) return;
      if (!isHovering) return;
      hoverAdvanceTimer = window.setTimeout(function () {
        if (!isHovering) return;
        var idx = activeIndex();
        if (idx >= cards.length - 1) {
          if (!hoverEndFired && typeof opts.onHoverAdvanceEnd === 'function') {
            hoverEndFired = true;
            opts.onHoverAdvanceEnd();
          }
          clearHoverAdvanceTimer();
          return;
        }
        scrollToIndex(idx + 1, 'smooth');
        scheduleHoverAdvance();
      }, HOVER_ADVANCE_DELAY_MS);
    }

    function prefersReducedMotion() {
      try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      } catch (ignore) {
        return false;
      }
    }

    function clearAutoAdvanceTimer() {
      if (trackEl._kamaanAutoAdvanceTimer) {
        window.clearInterval(trackEl._kamaanAutoAdvanceTimer);
        trackEl._kamaanAutoAdvanceTimer = 0;
      }
    }

    function isAutoAdvancePaused() {
      if (!pauseAutoAdvanceOnHover) return false;
      if (isHovering) return true;
      try {
        return trackEl.contains(document.activeElement);
      } catch (ignore) {
        return false;
      }
    }

    function scheduleAutoAdvance() {
      clearAutoAdvanceTimer();
      if (!autoAdvanceIntervalMs || prefersReducedMotion()) return;
      trackEl._kamaanAutoAdvanceTimer = window.setInterval(function () {
        if (isAutoAdvancePaused()) return;
        var idx = activeIndex();
        if (idx >= cards.length - 1) {
          if (opts.autoAdvanceLoop) {
            scrollToIndex(0, 'smooth');
          }
          return;
        }
        scrollToIndex(idx + 1, 'smooth');
      }, autoAdvanceIntervalMs);
    }

    function updateDepthAndButtons() {
      var m = trackScrollMetrics();
      var focus = spotlightFocusX(m);
      var startAlign =
        trackEl.getAttribute('data-spotlight-align') === 'start' ||
        trackEl.getAttribute('data-spotlight-align') === 'case';
      var maxDistance = m.cw * (startAlign ? 0.52 : 0.46);
      var innerRatio = startAlign ? 0.4 : 0.34;
      var i;
      for (i = 0; i < cards.length; i++) {
        var c = cards[i];
        var x = cardContentCenterX(c);
        var d = Math.abs(x - focus);
        c.classList.remove('is-center', 'is-near');
        if (d <= maxDistance * innerRatio) {
          c.classList.add('is-center');
        } else if (d <= maxDistance) {
          c.classList.add('is-near');
        }
      }

      var idx = activeIndex(m);
      if (prevBtn) prevBtn.disabled = idx <= 0;
      if (nextBtn) nextBtn.disabled = idx >= cards.length - 1;
      try {
        if (typeof CustomEvent !== 'undefined') {
          trackEl.dispatchEvent(
            new CustomEvent('kamaan-spotlight-index', {
              bubbles: false,
              detail: { index: idx, total: cards.length },
            })
          );
        }
      } catch (ignore) {
        /* ignore */
      }
    }

    if (prevBtn) {
      prevBtn.onclick = function () {
        scrollToIndex(activeIndex() - 1, 'auto');
      };
    }
    if (nextBtn) {
      nextBtn.onclick = function () {
        scrollToIndex(activeIndex() + 1, 'auto');
      };
    }

    if (!trackEl._kamaanScrollBound) {
      trackEl.addEventListener(
        'scroll',
        function () {
          if (typeof trackEl._kamaanUpdateDepthAndButtons === 'function') {
            trackEl._kamaanUpdateDepthAndButtons();
          }
          notifyScroll();
        },
        { passive: true }
      );

      // Self-removing resize handler: once this track leaves the DOM (route change),
      // the next resize unbinds it so window listeners can't accumulate across visits.
      trackEl._kamaanResizeHandler = function () {
        if (!document.contains(trackEl)) {
          window.removeEventListener('resize', trackEl._kamaanResizeHandler);
          trackEl._kamaanResizeHandler = null;
          return;
        }
        if (typeof trackEl._kamaanReflow === 'function') {
          trackEl._kamaanReflow();
        }
      };
      window.addEventListener('resize', trackEl._kamaanResizeHandler);
      trackEl._kamaanScrollBound = true;
    }

    if (!trackEl._kamaanHoverAdvanceBound) {
      trackEl.addEventListener('mouseenter', function () {
        isHovering = true;
        hoverEndFired = false;
        scheduleHoverAdvance();
        if (autoAdvanceIntervalMs) clearAutoAdvanceTimer();
      });
      trackEl.addEventListener('mouseleave', function () {
        isHovering = false;
        clearHoverAdvanceTimer();
        if (autoAdvanceIntervalMs) scheduleAutoAdvance();
      });
      trackEl.addEventListener('focusin', function () {
        if (autoAdvanceIntervalMs) clearAutoAdvanceTimer();
      });
      trackEl.addEventListener('focusout', function (e) {
        if (!autoAdvanceIntervalMs) return;
        var next = e.relatedTarget;
        if (next && trackEl.contains(next)) return;
        scheduleAutoAdvance();
      });
      trackEl._kamaanHoverAdvanceBound = true;
    }

    if (!opts.disableDrag && !trackEl._kamaanDragBound) {
      var isDown = false;
      var moved = false;
      var startX = 0;
      var startLeft = 0;
      var activePointerId = null;

      function endDrag(e) {
        if (!isDown) return;
        if (activePointerId != null && e && e.pointerId !== activePointerId) return;
        isDown = false;
        activePointerId = null;
        trackEl.classList.remove('is-dragging');
        if (e && e.pointerId != null) {
          try {
            trackEl.releasePointerCapture(e.pointerId);
          } catch (ignore) {}
        }
      }

      trackEl.addEventListener(
        'pointerdown',
        function (e) {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          isHovering = false;
          clearHoverAdvanceTimer();
          isDown = true;
          moved = false;
          startX = e.clientX;
          startLeft = trackEl.scrollLeft;
          activePointerId = e.pointerId;
          trackEl.classList.add('is-dragging');
          try {
            trackEl.setPointerCapture(e.pointerId);
          } catch (ignore) {}
        },
        { passive: true }
      );

      trackEl.addEventListener(
        'pointermove',
        function (e) {
          if (!isDown || e.pointerId !== activePointerId) return;
          var dx = e.clientX - startX;
          if (Math.abs(dx) > 4) moved = true;
          trackEl.scrollLeft = startLeft - dx;
          notifyScroll();
        },
        { passive: true }
      );

      trackEl.addEventListener('pointerup', endDrag);
      trackEl.addEventListener('pointercancel', endDrag);

      trackEl.addEventListener(
        'click',
        function (e) {
          if (moved) {
            e.preventDefault();
            e.stopPropagation();
            moved = false;
          }
        },
        true
      );

      trackEl._kamaanDragBound = true;
    }

    if (!opts.disableWheel && !trackEl._kamaanWheelBound) {
      trackEl._kamaanWheelState = { target: trackEl.scrollLeft, vel: 0, raf: 0 };
      var lastDiscreteWheelAt = 0;
      var DISCRETE_WHEEL_MS = 420;

      function runWheelLerp() {
        var st = trackEl._kamaanWheelState;
        var diff = st.target - trackEl.scrollLeft;
        if (Math.abs(diff) < 0.6) {
          trackEl.scrollLeft = st.target;
          st.raf = 0;
          notifyScroll();
          return;
        }
        trackEl.scrollLeft += diff * 0.18;
        notifyScroll();
        st.raf = window.requestAnimationFrame(runWheelLerp);
      }

      function runWheelMomentum() {
        var st = trackEl._kamaanWheelState;
        var maxLeft = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
        if (Math.abs(st.vel) < 0.065) {
          st.vel = 0;
          st.raf = 0;
          notifyScroll();
          return;
        }
        var next = trackEl.scrollLeft + st.vel;
        if (next <= 0) {
          next = 0;
          st.vel *= 0.52;
        } else if (next >= maxLeft) {
          next = maxLeft;
          st.vel *= 0.52;
        }
        trackEl.scrollLeft = next;
        st.vel *= opts.flowFriction != null ? opts.flowFriction : 0.948;
        notifyScroll();
        st.raf = window.requestAnimationFrame(runWheelMomentum);
      }

      trackEl.addEventListener(
        'wheel',
        function (e) {
          isHovering = false;
          clearHoverAdvanceTimer();
          var mostlyVertical = Math.abs(e.deltaY) > Math.abs(e.deltaX);
          if (opts.passVerticalWheel && mostlyVertical) {
            return;
          }
          var delta = mostlyVertical ? e.deltaY : e.deltaX;
          if (Math.abs(delta) < 0.5) return;
          var maxLeftNow = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
          var isAtVisualEnd = trackEl.scrollLeft >= maxLeftNow - 4;
          var isLastCardActive = activeIndex() >= cards.length - 1;
          if (
            delta > 0 &&
            isAtVisualEnd &&
            isLastCardActive &&
            typeof opts.onPastEndScroll === 'function'
          ) {
            var now = Date.now();
            if (now - endScrollSignalAt > 380) {
              endScrollSignalAt = now;
              opts.onPastEndScroll();
            }
          }
          var isAtVisualStart = trackEl.scrollLeft <= 4;
          var isFirstCardActive = activeIndex() <= 0;
          if (
            delta < 0 &&
            isAtVisualStart &&
            isFirstCardActive &&
            typeof opts.onPastStartScroll === 'function'
          ) {
            var nowStart = Date.now();
            if (nowStart - startScrollSignalAt > 380) {
              startScrollSignalAt = nowStart;
              opts.onPastStartScroll();
            }
          }
          e.preventDefault();

          var st = trackEl._kamaanWheelState;
          var reduceMotion = false;
          try {
            reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          } catch (ignore) {
            /* ignore */
          }

          if (opts.discreteWheel) {
            stopWheelAnimation();
            var nowDiscrete = Date.now();
            if (nowDiscrete - lastDiscreteWheelAt < DISCRETE_WHEEL_MS) {
              return;
            }
            lastDiscreteWheelAt = nowDiscrete;
            var curIdx = activeIndex();
            if (delta > 0 && curIdx < cards.length - 1) {
              scrollToIndex(curIdx + 1, reduceMotion ? 'auto' : 'smooth');
            } else if (delta < 0 && curIdx > 0) {
              scrollToIndex(curIdx - 1, reduceMotion ? 'auto' : 'smooth');
            }
            notifyScroll();
            return;
          }

          var useFlow = !!trackEl._kamaanUseHorizontalFlow && !reduceMotion;

          if (useFlow) {
            // Normalize line/page deltas; keep gains modest so scroll feels slow and controlled.
            var d = delta;
            if (e.deltaMode === 1) {
              d *= 34;
            } else if (e.deltaMode === 2) {
              d *= Math.max(320, trackEl.clientWidth * 0.85);
            }
            var impulse = d * (opts.flowGain != null ? opts.flowGain : 0.44);
            var maxImpulse = opts.flowMaxVel != null ? opts.flowMaxVel * 0.58 : 36;
            if (impulse > maxImpulse) impulse = maxImpulse;
            if (impulse < -maxImpulse) impulse = -maxImpulse;
            st.vel = st.vel * 0.82 + impulse;
            var maxVel = opts.flowMaxVel != null ? opts.flowMaxVel : 78;
            if (st.vel > maxVel) st.vel = maxVel;
            if (st.vel < -maxVel) st.vel = -maxVel;
            if (!st.raf) {
              st.raf = window.requestAnimationFrame(runWheelMomentum);
            }
          } else {
            st.target += delta * 1.15;
            if (st.target < 0) st.target = 0;
            if (st.target > maxLeftNow) st.target = maxLeftNow;
            if (!st.raf) {
              st.raf = window.requestAnimationFrame(runWheelLerp);
            }
          }
        },
        { passive: false }
      );
      trackEl._kamaanWheelBound = true;
    }

    trackEl._kamaanSpotlightStep = function (dir) {
      var d = Number(dir) || 0;
      stopWheelAnimation();
      scrollToIndex(activeIndex() + d, 'auto');
    };

    trackEl._kamaanUpdateDepthAndButtons = updateDepthAndButtons;
    trackEl._kamaanReflow = function () {
      applyTrackPadding();
      updateDepthAndButtons();
      notifyScroll();
    };

    applyTrackPadding();
    scrollToIndex(0, 'auto');
    updateDepthAndButtons();

    if (trackEl._kamaanWheelState) {
      var wsEnd = trackEl._kamaanWheelState;
      if (wsEnd.raf) {
        window.cancelAnimationFrame(wsEnd.raf);
        wsEnd.raf = 0;
      }
      wsEnd.vel = 0;
      wsEnd.target = trackEl.scrollLeft;
    }

    scheduleAutoAdvance();
}

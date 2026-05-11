/**
 * Horizontal spotlight track — shared by blog hero and case study gallery.
 * Same behavior as the original blog spotlight (wheel lerp, drag, snap, prev/next).
 */
(function (global) {
  'use strict';

  function setupSpotlight(trackEl, prevBtn, nextBtn, options) {
    if (!trackEl) return;
    var opts = options || {};
    var enableHoverAutoAdvance = opts.enableHoverAutoAdvance !== false;

    var cards = Array.prototype.slice.call(trackEl.querySelectorAll('.blog-spotlight-card'));
    if (!cards.length) {
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return;
    }

    function centerPadding() {
      var first = cards[0];
      if (!first) return;
      var pad = Math.max(0, (trackEl.clientWidth - first.getBoundingClientRect().width) / 2);
      trackEl.style.paddingLeft = pad + 'px';
      trackEl.style.paddingRight = pad + 'px';
    }

    function activeIndex() {
      var centerX = trackEl.scrollLeft + trackEl.clientWidth / 2;
      var idx = 0;
      var best = Infinity;
      var i;
      for (i = 0; i < cards.length; i++) {
        var c = cards[i];
        var x = c.offsetLeft + c.offsetWidth / 2;
        var d = Math.abs(x - centerX);
        if (d < best) {
          best = d;
          idx = i;
        }
      }
      return idx;
    }

    function scrollToIndex(index, behavior) {
      var safeIndex = Math.max(0, Math.min(index, cards.length - 1));
      var card = cards[safeIndex];
      var target = card.offsetLeft - (trackEl.clientWidth - card.offsetWidth) / 2;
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

    function updateDepthAndButtons() {
      var centerX = trackEl.scrollLeft + trackEl.clientWidth / 2;
      var maxDistance = trackEl.clientWidth * 0.46;
      var i;
      for (i = 0; i < cards.length; i++) {
        var c = cards[i];
        var x = c.offsetLeft + c.offsetWidth / 2;
        var d = Math.abs(x - centerX);
        c.classList.remove('is-center', 'is-near');
        if (d <= maxDistance * 0.34) {
          c.classList.add('is-center');
        } else if (d <= maxDistance) {
          c.classList.add('is-near');
        }
      }

      var idx = activeIndex();
      if (prevBtn) prevBtn.disabled = idx <= 0;
      if (nextBtn) nextBtn.disabled = idx >= cards.length - 1;
    }

    if (prevBtn) {
      prevBtn.onclick = function () {
        scrollToIndex(activeIndex() - 1, 'smooth');
      };
    }
    if (nextBtn) {
      nextBtn.onclick = function () {
        scrollToIndex(activeIndex() + 1, 'smooth');
      };
    }

    if (!trackEl._kamaanScrollBound) {
      trackEl.addEventListener(
        'scroll',
        function () {
          if (typeof trackEl._kamaanUpdateDepthAndButtons === 'function') {
            trackEl._kamaanUpdateDepthAndButtons();
          }
        },
        { passive: true }
      );

      window.addEventListener('resize', function () {
        if (typeof trackEl._kamaanReflow === 'function') {
          trackEl._kamaanReflow();
        }
      });
      trackEl._kamaanScrollBound = true;
    }

    if (!trackEl._kamaanHoverAdvanceBound) {
      trackEl.addEventListener('mouseenter', function () {
        isHovering = true;
        hoverEndFired = false;
        scheduleHoverAdvance();
      });
      trackEl.addEventListener('mouseleave', function () {
        isHovering = false;
        clearHoverAdvanceTimer();
      });
      trackEl._kamaanHoverAdvanceBound = true;
    }

    if (!trackEl._kamaanDragBound) {
      var isDown = false;
      var moved = false;
      var startX = 0;
      var startLeft = 0;

      trackEl.addEventListener('mousedown', function (e) {
        isHovering = false;
        clearHoverAdvanceTimer();
        isDown = true;
        moved = false;
        startX = e.clientX;
        startLeft = trackEl.scrollLeft;
        trackEl.classList.add('is-dragging');
      });

      window.addEventListener('mousemove', function (e) {
        if (!isDown) return;
        var dx = e.clientX - startX;
        if (Math.abs(dx) > 4) moved = true;
        trackEl.scrollLeft = startLeft - dx;
      });

      window.addEventListener('mouseup', function () {
        if (!isDown) return;
        isDown = false;
        trackEl.classList.remove('is-dragging');
      });

      trackEl.addEventListener('mouseleave', function () {
        if (!isDown) return;
        isDown = false;
        trackEl.classList.remove('is-dragging');
      });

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

    if (!trackEl._kamaanWheelBound) {
      var wheelTarget = trackEl.scrollLeft;
      var wheelAnim = 0;

      function runWheelAnim() {
        var diff = wheelTarget - trackEl.scrollLeft;
        if (Math.abs(diff) < 0.6) {
          trackEl.scrollLeft = wheelTarget;
          wheelAnim = 0;
          return;
        }
        trackEl.scrollLeft += diff * 0.18;
        wheelAnim = window.requestAnimationFrame(runWheelAnim);
      }

      trackEl.addEventListener(
        'wheel',
        function (e) {
          isHovering = false;
          clearHoverAdvanceTimer();
          var mostlyVertical = Math.abs(e.deltaY) > Math.abs(e.deltaX);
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
          wheelTarget += delta * 1.15;
          var maxLeft = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
          if (wheelTarget < 0) wheelTarget = 0;
          if (wheelTarget > maxLeft) wheelTarget = maxLeft;
          if (!wheelAnim) {
            wheelAnim = window.requestAnimationFrame(runWheelAnim);
          }
        },
        { passive: false }
      );
      trackEl._kamaanWheelBound = true;
    }

    trackEl._kamaanUpdateDepthAndButtons = updateDepthAndButtons;
    trackEl._kamaanReflow = function () {
      centerPadding();
      updateDepthAndButtons();
    };

    centerPadding();
    scrollToIndex(0, 'auto');
    updateDepthAndButtons();
  }

  global.kamaanSetupSpotlightTrack = setupSpotlight;
})(typeof window !== 'undefined' ? window : this);

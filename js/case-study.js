/**
 * Case study hero loader (injected markup + API).
 * Data: GET /api/case-study.php?slug=
 */
(function () {
  var params = new URLSearchParams(window.location.search);
  var slug = (params.get('slug') || '').trim().toLowerCase();
  var nextCaseStudyUrl = '';
  var previousCaseStudyUrl = '';
  var hasGalleryImages = false;
  var isNavigatingToNextCase = false;
  var NAV_SESSION_KEY = 'kamaanCaseStudyNavHandoff';
  var hoverNextTimer = 0;
  var HOVER_NEXT_DELAY_MS = 700;
  var hoverSwitchSuspendedUntil = 0;

  var loading = document.getElementById('case-study-loading');
  var errEl = document.getElementById('case-study-error');
  var shell = document.getElementById('case-study-hero');
  var caseStudyOverlapTeardown = null;

  (function applyEnterTransitionHint() {
    try {
      var raw = window.sessionStorage.getItem(NAV_SESSION_KEY);
      if (!raw) return;
      var payload = JSON.parse(raw);
      var at = Number(payload && payload.at);
      if (!at || Date.now() - at > 5000) {
        window.sessionStorage.removeItem(NAV_SESSION_KEY);
        return;
      }
      document.body.classList.add('cs-page-entering');
      window.setTimeout(function () {
        document.body.classList.remove('cs-page-entering');
      }, 700);
      window.sessionStorage.removeItem(NAV_SESSION_KEY);
    } catch (ignore) {
      // Ignore storage issues; transition is enhancement only.
    }
  })();

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  function showError(msg) {
    if (loading) {
      loading.classList.remove('is-exiting');
      loading.hidden = true;
    }
    if (shell) shell.hidden = true;
    if (caseStudyOverlapTeardown) {
      caseStudyOverlapTeardown();
      caseStudyOverlapTeardown = null;
    }
    var stripErr = document.getElementById('case-study-h-strip');
    if (stripErr) stripErr.innerHTML = '';
    if (errEl) {
      errEl.hidden = false;
      var p = errEl.querySelector('p');
      if (p) p.textContent = msg;
    }
  }

  function revealCaseStudyShell() {
    if (!shell) return;
    shell.hidden = false;
    // Next frame so CSS transition can animate from initial state.
    window.requestAnimationFrame(function () {
      shell.classList.add('is-visible');
    });
  }

  function fadeOutLoadingThenReveal() {
    if (!loading) {
      revealCaseStudyShell();
      return;
    }
    loading.classList.add('is-exiting');
    window.setTimeout(function () {
      loading.hidden = true;
      revealCaseStudyShell();
    }, 420);
  }

  function goToCaseStudy(targetUrl) {
    if (!targetUrl || isNavigatingToNextCase) return;
    isNavigatingToNextCase = true;
    var overlay = document.getElementById('cs-page-transition-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'cs-page-transition-overlay';
      overlay.className = 'cs-page-transition-overlay';
      document.body.appendChild(overlay);
    }
    if (shell) shell.classList.add('cs-ref-shell--switching');
    overlay.classList.add('is-active');
    try {
      window.sessionStorage.setItem(
        NAV_SESSION_KEY,
        JSON.stringify({
          at: Date.now(),
          from: slug
        })
      );
    } catch (ignore) {
      // Continue even if storage is unavailable.
    }
    window.setTimeout(function () {
      window.location.href = targetUrl;
    }, 520);
  }

  function goToNextCaseStudy() {
    goToCaseStudy(nextCaseStudyUrl);
  }

  function goToPreviousCaseStudy() {
    goToCaseStudy(previousCaseStudyUrl);
  }


  function normalizeHeroBg(input) {
    var raw = String(input || '').trim();
    if (!raw) return '#0a0a0a';
    var m = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return raw;
    var h = m[1];
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    var r = parseInt(h.slice(0, 2), 16);
    var g = parseInt(h.slice(2, 4), 16);
    var b = parseInt(h.slice(4, 6), 16);
    if (!isFinite(r + g + b)) return '#0a0a0a';
    var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum > 0.45) return '#0a0a0a';
    return '#' + h;
  }

  function resetHeroShellState() {
    if (!shell) return;
    shell.classList.remove(
      'cs-ref--gallery-scroll',
      'cs-ref--gallery-entering',
      'cs-ref--gallery-preview',
      'cs-ref-shell--hover'
    );
    shell.style.removeProperty('--cs-gallery-slide-nudge');
    shell.style.setProperty('--cs-gallery', '0');
    shell.style.setProperty('--cs-center-progress', '0');
  }

  function resolveMediaUrl(url) {
    if (!url) return '';
    var s = String(url).trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (s.indexOf('//') === 0) return s;
    return new URL(s.replace(/^\//, ''), window.location.href).href;
  }

  function collectImageUrls(data) {
    var urls = [];
    var poster = (data.promo_video_poster_url || '').trim();
    if (poster) urls.push(resolveMediaUrl(poster));

    var items = data.gallery;
    if (Array.isArray(items)) {
      for (var i = 0; i < items.length; i++) {
        var mediaType = (items[i].media_type != null ? String(items[i].media_type) : 'image').trim().toLowerCase();
        if (mediaType === 'video') continue;
        var u = resolveMediaUrl(items[i].image_url || '');
        if (u) urls.push(u);
      }
    }
    return urls;
  }

  /**
   * Hide hero copy while spotlight cards geometrically overlap it (desktop).
   */
  function bindCaseStudyCopyGalleryOverlap(strip, copyEl) {
    if (caseStudyOverlapTeardown) {
      caseStudyOverlapTeardown();
      caseStudyOverlapTeardown = null;
    }
    if (!strip || !copyEl) return;

    var OVERLAP_RATIO = 0.055;

    function rectOverlapArea(a, b) {
      var left = Math.max(a.left, b.left);
      var top = Math.max(a.top, b.top);
      var right = Math.min(a.right, b.right);
      var bottom = Math.min(a.bottom, b.bottom);
      var w = right - left;
      var h = bottom - top;
      if (w <= 0 || h <= 0) return 0;
      return w * h;
    }

    function update() {
      if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 900px)').matches) {
        copyEl.classList.remove('cs-ref-copy--hidden-by-gallery');
        return;
      }
      var cards = strip.querySelectorAll('.blog-spotlight-card');
      if (!cards.length) {
        copyEl.classList.remove('cs-ref-copy--hidden-by-gallery');
        return;
      }
      var copyRect = copyEl.getBoundingClientRect();
      var copyArea = copyRect.width * copyRect.height;
      if (!copyArea) return;

      var totalOverlap = 0;
      var i;
      for (i = 0; i < cards.length; i++) {
        totalOverlap += rectOverlapArea(copyRect, cards[i].getBoundingClientRect());
      }
      copyEl.classList.toggle('cs-ref-copy--hidden-by-gallery', totalOverlap / copyArea >= OVERLAP_RATIO);
    }

    var raf = 0;
    function onScrollOrResize() {
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        update();
      });
    }

    strip.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    var imgs = strip.querySelectorAll('img');
    for (var j = 0; j < imgs.length; j++) {
      if (!imgs[j].complete) {
        imgs[j].addEventListener('load', onScrollOrResize, { once: true });
      }
    }

    update();

    caseStudyOverlapTeardown = function () {
      strip.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      copyEl.classList.remove('cs-ref-copy--hidden-by-gallery');
    };
  }

  /** Same markup/classes as blog spotlight — behavior from js/spotlight-track.js */
  function applyHeroImageStrip(data) {
    var strip = document.getElementById('case-study-h-strip');
    var prevBtn = document.getElementById('case-study-spot-prev');
    var nextBtn = document.getElementById('case-study-spot-next');
    var visual = document.getElementById('case-study-visual');

    if (!strip) return;

    var urls = collectImageUrls(data);
    hasGalleryImages = urls.length > 0;
    var title = (data.title || 'Project').replace(/</g, '').slice(0, 120);

    strip.innerHTML = '';

    if (urls.length === 0) {
      if (caseStudyOverlapTeardown) {
        caseStudyOverlapTeardown();
        caseStudyOverlapTeardown = null;
      }
      strip.innerHTML =
        '<p class="blog-cat__empty" style="padding:24px;">No images yet.</p>';
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (visual) visual.hidden = false;
      return;
    }

    var slides = [];
    var i;
    for (i = 0; i < urls.length; i++) {
      slides.push(
        '<div class="blog-spotlight-card blog-spotlight-card--case">' +
          '<div class="blog-spotlight-card__media">' +
          '<img src="' +
          escapeHtml(urls[i]) +
          '" alt="' +
          escapeHtml(title + ' — image ' + (i + 1)) +
          '" width="1200" height="740" loading="' +
          (i === 0 ? 'eager' : 'lazy') +
          '" decoding="async">' +
          '</div>' +
          '</div>'
      );
    }
    strip.innerHTML = slides.join('');

    if (visual) visual.hidden = false;

    if (typeof window.kamaanSetupSpotlightTrack === 'function') {
      window.kamaanSetupSpotlightTrack(strip, prevBtn, nextBtn, {
        enableHoverAutoAdvance: false,
        onHoverAdvanceEnd: function () {
          goToNextCaseStudy();
        },
        onPastEndScroll: function () {
          goToNextCaseStudy();
        }
      });
    }

    strip.addEventListener('mouseenter', function () {
      if (!nextCaseStudyUrl || isNavigatingToNextCase) return;
      if (Date.now() < hoverSwitchSuspendedUntil) return;
      if (hoverNextTimer) window.clearTimeout(hoverNextTimer);
      hoverNextTimer = window.setTimeout(function () {
        if (Date.now() < hoverSwitchSuspendedUntil) return;
        goToNextCaseStudy();
      }, HOVER_NEXT_DELAY_MS);
    });

    strip.addEventListener('mouseleave', function () {
      if (hoverNextTimer) {
        window.clearTimeout(hoverNextTimer);
        hoverNextTimer = 0;
      }
    });

    strip.addEventListener(
      'wheel',
      function () {
        hoverSwitchSuspendedUntil = Date.now() + 1200;
        if (hoverNextTimer) {
          window.clearTimeout(hoverNextTimer);
          hoverNextTimer = 0;
        }
      },
      { passive: true }
    );

    var copyAside = document.querySelector('.cs-ref-copy');
    bindCaseStudyCopyGalleryOverlap(strip, copyAside);
  }

  function buildServicesList(data) {
    var badge = (data.promo_badge || '').trim();
    if (badge.indexOf(',') >= 0) {
      return badge.split(',').map(function (s) {
        return s.trim();
      }).filter(Boolean);
    }

    var out = [];
    var ind = (data.industry || '').trim();
    if (ind) out.push(ind);
    if (badge && badge !== ind) out.push(badge);
    return out;
  }

  function applyServices(data) {
    var block = document.getElementById('case-study-services-block');
    var ul = document.getElementById('case-study-services-list');
    var row = document.getElementById('case-study-copy-row');
    if (!ul || !block) return;

    var items = buildServicesList(data);
    ul.innerHTML = '';

    if (!items.length) {
      block.hidden = true;
      if (row) row.classList.add('cs-ref-copy-row--solo');
      return;
    }

    block.hidden = false;
    if (row) row.classList.remove('cs-ref-copy-row--solo');

    for (var i = 0; i < items.length; i++) {
      var li = document.createElement('li');
      li.textContent = items[i];
      ul.appendChild(li);
    }
  }

  function applyLedeAndLaunch(data) {
    var ledeEl = document.getElementById('case-study-lede');
    var launchEl = document.getElementById('case-study-launch');
    var launchLabelEl = document.getElementById('case-study-launch-label');
    var rawIntro = (data.hero_intro != null ? String(data.hero_intro) : '').trim();
    var rawTag = (data.tagline != null ? String(data.tagline) : '').trim();
    var fallback =
      (data.promo_headline != null ? String(data.promo_headline) : '').trim() ||
      (data.post_video_description != null ? String(data.post_video_description).trim().split(/\n/)[0] : '');
    var lede = rawIntro || rawTag || fallback;

    if (ledeEl) {
      ledeEl.textContent = lede;
      ledeEl.hidden = !lede;
    }

    var live = (data.launch_project_url != null ? String(data.launch_project_url) : '').trim();
    if (!launchEl) return;

    launchEl.hidden = false;
    var launchLabel = (data.launch_project_label != null ? String(data.launch_project_label) : '').trim() || 'Launch project';
    if (launchLabelEl) launchLabelEl.textContent = launchLabel;
    var href = live || '#';
    if (!/^https?:\/\//i.test(href) && href.indexOf('/') !== 0 && href.indexOf('./') !== 0) {
      if (/^[\w.-]+\.[a-z]{2,}/i.test(href)) {
        href = 'https://' + href;
      }
    }

    launchEl.setAttribute('href', href);
    if (/^https?:\/\//i.test(href)) {
      launchEl.setAttribute('target', '_blank');
      launchEl.setAttribute('rel', 'noopener noreferrer');
    } else {
      launchEl.removeAttribute('target');
      launchEl.removeAttribute('rel');
    }
  }

  function applyPromoKicker(data) {
    var kick = document.getElementById('case-study-promo-kicker');
    if (!kick) return;
    var k = (data.promo_kicker || '').trim();
    kick.textContent = k;
    kick.hidden = !k;
  }

  if (!slug) {
    showError('No project selected. Open a case study from Works or add ?slug= in the URL.');
    return;
  }

  var apiUrl = new URL('/api/case-study.php', window.location.origin);
  apiUrl.searchParams.set('slug', slug);

  function parseJsonBody(res, text) {
    var body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch (ignore) {
      var snippet = (text || '').replace(/\s+/g, ' ').trim().slice(0, 220);
      throw new Error(
        'The API did not return JSON. Serve over http(s) (not file://), run the Node API (e.g. server on :3000) with Vite proxying /api, then open /api/case-study.php?slug=test. ' +
        (snippet ? 'Got: ' + snippet : '')
      );
    }

    if (!res.ok) {
      throw new Error((body && body.error) || 'Could not load this case study.');
    }
    return body;
  }

  var controller = new AbortController();
  var timeoutMs = 15000;
  var timeoutId = window.setTimeout(function () {
    controller.abort();
  }, timeoutMs);

  function clearApiTimeout() {
    window.clearTimeout(timeoutId);
  }

  fetch(apiUrl.toString(), { credentials: 'same-origin', signal: controller.signal })
    .then(function (res) {
      clearApiTimeout();
      return res.text().then(function (text) {
        return parseJsonBody(res, text);
      });
    })
    .then(function (data) {
      if (!shell) {
        showError('Missing #case-study-hero in the page.');
        return;
      }

      if (errEl) errEl.hidden = true;
      fadeOutLoadingThenReveal();

      var bg = normalizeHeroBg(data.hero_color || '#0a0a0a');
      shell.style.backgroundColor = bg;

      var titleEl = document.getElementById('case-study-title');
      if (titleEl) titleEl.textContent = data.title || '';

      var nextSlugFromApi = (data.next_slug != null ? String(data.next_slug) : '').trim();
      if (nextSlugFromApi && nextSlugFromApi !== slug) {
        nextCaseStudyUrl = '/case-study/' + encodeURIComponent(nextSlugFromApi);
      } else {
        nextCaseStudyUrl = '';
      }
      var prevSlugFromApi = (data.previous_slug != null ? String(data.previous_slug) : '').trim();
      if (prevSlugFromApi && prevSlugFromApi !== slug) {
        previousCaseStudyUrl = '/case-study/' + encodeURIComponent(prevSlugFromApi);
      } else {
        previousCaseStudyUrl = '';
      }

      applyPromoKicker(data);
      applyLedeAndLaunch(data);
      applyServices(data);
      resetHeroShellState();
      applyHeroImageStrip(data);

      var bookEl = document.getElementById('case-study-book');
      if (bookEl) {
        var bookUrl = (data.book_call_url || '').trim() || '/contact';
        bookEl.setAttribute('href', bookUrl);
        if (/^https?:\/\//i.test(bookUrl)) {
          bookEl.setAttribute('rel', 'noopener noreferrer');
          bookEl.setAttribute('target', '_blank');
        } else {
          bookEl.removeAttribute('target');
          bookEl.removeAttribute('rel');
        }
      }

      document.title = (data.title || 'Case study') + ' - Kamaan';
    })
    .catch(function (e) {
      clearApiTimeout();
      if (e.name === 'AbortError') {
        showError(
          'Request timed out after ' +
          timeoutMs / 1000 +
          's. Ensure the API is running, then try: ' +
          apiUrl.pathname +
          apiUrl.search
        );
        return;
      }
      showError(e.message || 'Something went wrong.');
    });
  window.addEventListener(
    'wheel',
    function (e) {
      if (hasGalleryImages || isNavigatingToNextCase) return;
      var delta = Number(e.deltaY) || 0;
      if (Math.abs(delta) < 1) return;
      if (delta > 0) {
        goToNextCaseStudy();
      } else {
        goToPreviousCaseStudy();
      }
    },
    { passive: true }
  );
})();

  /* Smooth vertical scrolling on the case study page. */
  if (typeof Lenis !== 'undefined' && !window.__kamaanCaseStudyLenis) {
    window.__kamaanCaseStudyLenis = true;
    var lenis = new Lenis({
      duration: 1.28,
      easing: function (t) {
        return Math.min(1, 1.001 - Math.pow(2, -10 * t));
      },
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.06
    });
    document.documentElement.classList.add('lenis');
    function lenisRaf(t) {
      lenis.raf(t);
      requestAnimationFrame(lenisRaf);
    }
    requestAnimationFrame(lenisRaf);
  }

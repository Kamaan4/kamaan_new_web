/**
 * Case study hero loader (injected markup + API).
 * Data: GET /api/case-study.php?slug=
 */
import Lenis from 'lenis';
import { setupSpotlightTrack } from './spotlightTrack';

export function initCaseStudyPage(slug: string): () => void {
  var normalizedSlug = (slug || '').trim().toLowerCase();
  var loading = document.getElementById('case-study-loading');
  var errEl = document.getElementById('case-study-error');
  var shell = document.getElementById('case-study-hero');
  var caseStudyOverlapTeardown = null;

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
    // DB / uploads use ./media/... — relative to current path that becomes /works/.../media/... (404).
    if (s.indexOf('./media/') === 0) {
      s = '/media/' + s.slice('./media/'.length);
    } else if (s.charAt(0) !== '/' && s.indexOf('media/') === 0) {
      s = '/' + s;
    }
    // Root-relative (/media/...) must resolve from origin, not from /works/:slug/
    if (s.charAt(0) === '/') return new URL(s, window.location.origin).href;
    return new URL(s, window.location.href).href;
  }

  function collectGalleryItems(data) {
    var items = data.gallery;
    if (!Array.isArray(items)) return [];
    var out = [];
    var i;
    for (i = 0; i < items.length; i++) {
      var mediaType = (items[i].media_type != null ? String(items[i].media_type) : 'image').trim().toLowerCase();
      if (mediaType === 'video') continue;
      var url = resolveMediaUrl(items[i].image_url || items[i].media_url || '');
      if (!url) continue;
      out.push({
        url: url,
        caption: String(items[i].caption || '').trim(),
      });
    }
    return out;
  }

  function collectHeroStripUrls(data) {
    var urls = [];
    var seen = {};

    function pushUrl(raw) {
      var u = resolveMediaUrl(raw || '');
      if (!u || seen[u]) return;
      seen[u] = true;
      urls.push(u);
    }

    pushUrl(data.cover_url || '');
    return urls;
  }

  function syncSiteNavHeight() {
    var nav = document.querySelector('nav:not(.cs-ref-pills)');
    var h = 64;
    if (nav) {
      h = Math.max(0, Math.round(nav.getBoundingClientRect().height)) || 64;
    }
    document.documentElement.style.setProperty('--site-nav-height', h + 'px');
  }

  function refreshPageScroll() {
    syncSiteNavHeight();
    if (lenis) {
      lenis.resize();
      window.requestAnimationFrame(function () {
        lenis?.resize();
      });
    }
  }

  function applyScrollGallery(data) {
    var section = document.getElementById('case-study-scroll-gallery');
    var inner = document.getElementById('case-study-scroll-gallery-inner');
    if (!section || !inner) return;

    var gallery = collectGalleryItems(data);
    if (!gallery.length) {
      section.hidden = true;
      inner.innerHTML = '';
      refreshPageScroll();
      return;
    }

    var title = (data.title || 'Project').replace(/</g, '').slice(0, 120);
    section.hidden = false;
    inner.innerHTML = gallery
      .map(function (item, idx) {
        return (
          '<figure class="cs-ref-scroll-gallery__item">' +
          '<img src="' +
          escapeHtml(item.url) +
          '" alt="' +
          escapeHtml(title + ', gallery ' + (idx + 1)) +
          '" loading="lazy" decoding="async">' +
          (item.caption
            ? '<figcaption class="cs-ref-scroll-gallery__caption">' + escapeHtml(item.caption) + '</figcaption>'
            : '') +
          '</figure>'
        );
      })
      .join('');
    refreshPageScroll();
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

  /** Same markup/classes as blog spotlight — behavior from spotlightTrack module */
  function applyHeroImageStrip(data) {
    var strip = document.getElementById('case-study-h-strip');
    var prevBtn = document.getElementById('case-study-spot-prev');
    var nextBtn = document.getElementById('case-study-spot-next');
    var visual = document.getElementById('case-study-visual');

    if (!strip) return;

    var urls = collectHeroStripUrls(data);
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
          escapeHtml(title + ', image ' + (i + 1)) +
          '" width="1200" height="740" loading="' +
          (i === 0 ? 'eager' : 'lazy') +
          '" decoding="async">' +
          '</div>' +
          '</div>'
      );
    }
    strip.innerHTML = slides.join('');

    if (visual) visual.hidden = false;

    setupSpotlightTrack(strip, prevBtn, nextBtn, {
      enableHoverAutoAdvance: false,
      horizontalFlow: urls.length > 1,
      passVerticalWheel: true,
    });

    var scrollCue = document.getElementById('case-study-scroll-cue');
    var galleryCount = collectGalleryItems(data).length;
    if (scrollCue) scrollCue.hidden = galleryCount === 0;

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

  var lenis: Lenis | null = null;
  var lenisRafId = 0;
  var controller = new AbortController();
  var timeoutMs = 15000;
  var timeoutId = window.setTimeout(function () {
    controller.abort();
  }, timeoutMs);

  function clearApiTimeout() {
    window.clearTimeout(timeoutId);
  }

  function stopLenis() {
    if (lenisRafId) {
      window.cancelAnimationFrame(lenisRafId);
      lenisRafId = 0;
    }
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
    document.documentElement.classList.remove('lenis');
  }

  function startLenis() {
    stopLenis();
    lenis = new Lenis({
      duration: 1.28,
      easing: function (t) {
        return Math.min(1, 1.001 - Math.pow(2, -10 * t));
      },
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.06,
    });
    document.documentElement.classList.add('lenis');
    function lenisRaf(t: number) {
      lenis?.raf(t);
      lenisRafId = window.requestAnimationFrame(lenisRaf);
    }
    lenisRafId = window.requestAnimationFrame(lenisRaf);
  }

  function teardown() {
    clearApiTimeout();
    controller.abort();
    if (caseStudyOverlapTeardown) {
      caseStudyOverlapTeardown();
      caseStudyOverlapTeardown = null;
    }
    stopLenis();
  }

  if (!normalizedSlug) {
    clearApiTimeout();
    showError('No project selected. Open a case study from Works.');
    return () => {};
  }

  startLenis();

  var apiUrl = new URL('/api/case-study.php', window.location.origin);
  apiUrl.searchParams.set('slug', normalizedSlug);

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

      applyPromoKicker(data);
      applyLedeAndLaunch(data);
      applyServices(data);
      resetHeroShellState();
      applyHeroImageStrip(data);
      applyScrollGallery(data);
      refreshPageScroll();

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

  return teardown;
}

/**
 * Case study hero loader (injected markup + API).
 * Data: GET /api/case-study.php?slug=
 */
import { setupSpotlightTrack } from './spotlightTrack';

export function initCaseStudyPage(slug: string): () => void {
  var normalizedSlug = (slug || '').trim().toLowerCase();
  var loading = document.getElementById('case-study-loading');
  var errEl = document.getElementById('case-study-error');
  var shell = document.getElementById('case-study-hero');
  var caseStudyOverlapTeardown = null;
  var caseStudyGalleryTeardown = null;
  var lastHeroData = null;
  var galleryLayoutMobile = false;
  var worksSequence = [];
  var nextNavLock = false;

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
    if (caseStudyGalleryTeardown) {
      caseStudyGalleryTeardown();
      caseStudyGalleryTeardown = null;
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
    var sorted = items.slice();
    sorted.sort(function (a, b) {
      return Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
    });
    var out = [];
    var i;
    for (i = 0; i < sorted.length; i++) {
      var mediaType = (sorted[i].media_type != null ? String(sorted[i].media_type) : 'image').trim().toLowerCase();
      if (mediaType === 'video') continue;
      var url = resolveMediaUrl(sorted[i].image_url || sorted[i].media_url || '');
      if (!url) continue;
      out.push({
        url: url,
        caption: String(sorted[i].caption || '').trim(),
      });
    }
    return out;
  }

  function isCaseStudyMobile() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 900px)').matches;
  }

  function applyStripAlignment(strip) {
    if (!strip) return;
    if (isCaseStudyMobile()) {
      strip.removeAttribute('data-spotlight-align');
    } else {
      strip.setAttribute('data-spotlight-align', 'case');
    }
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

    var gallery = collectGalleryItems(data);
    for (var g = 0; g < gallery.length; g++) {
      pushUrl(gallery[g].url);
    }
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

  /**
   * Devin-style: copy stays readable on the cover slide, then fades as gallery slides in from the right.
   */
  function bindCaseStudyCopyScrollFade(strip, copyEl, heroShell) {
    if (caseStudyOverlapTeardown) {
      caseStudyOverlapTeardown();
      caseStudyOverlapTeardown = null;
    }
    if (!strip || !copyEl) return;

    function resetCopyVisual() {
      copyEl.classList.remove('cs-ref-copy--hidden-by-gallery');
      copyEl.style.opacity = '';
      copyEl.style.transform = '';
      copyEl.style.filter = '';
      copyEl.style.pointerEvents = '';
      copyEl.style.visibility = '';
      if (heroShell) {
        heroShell.style.removeProperty('--cs-gallery');
        heroShell.classList.remove('cs-ref--gallery-scroll');
      }
    }

    function update() {
      if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 900px)').matches) {
        resetCopyVisual();
        return;
      }

      var cards = strip.querySelectorAll('.blog-spotlight-card');
      if (!cards.length) {
        resetCopyVisual();
        return;
      }

      if (cards.length <= 1 || strip.scrollLeft < 6) {
        resetCopyVisual();
        return;
      }

      var first = cards[0];
      var second = cards[1];
      var step = second.offsetLeft - first.offsetLeft;
      if (step <= 0) {
        resetCopyVisual();
        return;
      }

      var progress = strip.scrollLeft / step;
      if (progress < 0) progress = 0;
      if (progress > 1) progress = 1;
      var opacity = 1 - progress;

      copyEl.classList.remove('cs-ref-copy--hidden-by-gallery');
      copyEl.style.opacity = String(opacity);
      copyEl.style.transform = opacity < 1 ? 'translateX(' + (-10 * (1 - opacity)).toFixed(2) + 'px)' : '';
      copyEl.style.filter = '';
      copyEl.style.pointerEvents = opacity < 0.2 ? 'none' : '';
      copyEl.style.visibility = opacity < 0.04 ? 'hidden' : 'visible';

      if (heroShell) {
        heroShell.style.setProperty('--cs-gallery', String(1 - opacity));
        heroShell.classList.toggle('cs-ref--gallery-scroll', opacity < 0.98);
      }
    }

    var raf = 0;
    function scheduleUpdate() {
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        update();
      });
    }

    strip.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    var imgs = strip.querySelectorAll('img');
    for (var j = 0; j < imgs.length; j++) {
      if (!imgs[j].complete) {
        imgs[j].addEventListener('load', scheduleUpdate, { once: true });
      }
    }

    scheduleUpdate();

    caseStudyOverlapTeardown = function () {
      strip.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      resetCopyVisual();
    };

    return scheduleUpdate;
  }

  function teardownDesktopGallery(strip) {
    if (caseStudyOverlapTeardown) {
      caseStudyOverlapTeardown();
      caseStudyOverlapTeardown = null;
    }
    if (caseStudyGalleryTeardown) {
      caseStudyGalleryTeardown();
      caseStudyGalleryTeardown = null;
    }
    if (strip) strip.innerHTML = '';
  }

  function normalizeWorksSequence(raw) {
    if (!Array.isArray(raw)) return [];
    var sorted = raw.slice();
    sorted.sort(function (a, b) {
      return Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || Number(a.id ?? 0) - Number(b.id ?? 0);
    });
    var out = [];
    var i;
    for (i = 0; i < sorted.length; i++) {
      var slug = String(sorted[i].slug || '').trim();
      var title = String(sorted[i].title || '').trim();
      if (!slug) continue;
      out.push({ slug: slug, title: title || slug });
    }
    return out;
  }

  function resolveNextProject(currentSlug) {
    if (!worksSequence.length) return null;
    var cur = String(currentSlug || '').trim().toLowerCase();
    var idx = -1;
    var i;
    for (i = 0; i < worksSequence.length; i++) {
      if (worksSequence[i].slug.toLowerCase() === cur) {
        idx = i;
        break;
      }
    }
    if (idx < 0) return worksSequence[0];
    return worksSequence[(idx + 1) % worksSequence.length];
  }

  function navigateToNextCaseStudy(slug) {
    var target = String(slug || '').trim();
    if (nextNavLock || !target) return;
    nextNavLock = true;
    window.location.assign('/works/' + encodeURIComponent(target));
  }

  function buildNextCaseStudyCardHtml(next) {
    if (!next || !next.slug) return '';
    var href = '/works/' + encodeURIComponent(next.slug);
    var preview = escapeHtml(next.title || 'Next project');
    return (
      '<a href="' +
      href +
      '" class="blog-spotlight-card blog-spotlight-card--case blog-spotlight-card--next cs-ref-next-card-link" data-next-slug="' +
      escapeHtml(next.slug) +
      '">' +
      '<div class="cs-ref-next-card">' +
      '<p class="cs-ref-next-card__preview">' +
      preview +
      '</p>' +
      '<div class="cs-ref-next-card__cta">' +
      '<span class="cs-ref-next-card__label">Scroll to explore next case study</span>' +
      '<span class="cs-ref-next-card__line" aria-hidden="true"></span>' +
      '<span class="cs-ref-next-card__arrow" aria-hidden="true">→</span>' +
      '</div>' +
      '</div>' +
      '</a>'
    );
  }

  function buildMobileNextCardHtml(next) {
    if (!next || !next.slug) return '';
    var href = '/works/' + encodeURIComponent(next.slug);
    return (
      '<a href="' +
      href +
      '" class="cs-ref-mobile-next" data-next-slug="' +
      escapeHtml(next.slug) +
      '">' +
      '<p class="cs-ref-mobile-next__preview">' +
      escapeHtml(next.title || 'Next project') +
      '</p>' +
      '<div class="cs-ref-mobile-next__cta">' +
      '<span class="cs-ref-mobile-next__label">Scroll to explore next case study</span>' +
      '<span class="cs-ref-mobile-next__arrow" aria-hidden="true">→</span>' +
      '</div>' +
      '</a>'
    );
  }

  function bindNextCaseStudyNav(strip, nextSlug) {
    if (!strip || !nextSlug) return function () {};

    function onClick(e) {
      var link = e.target && e.target.closest ? e.target.closest('[data-next-slug]') : null;
      if (!link || !strip.contains(link)) return;
      e.preventDefault();
      navigateToNextCaseStudy(link.getAttribute('data-next-slug') || nextSlug);
    }

    strip.addEventListener('click', onClick);

    return function () {
      strip.removeEventListener('click', onClick);
    };
  }

  function applyMobileGallery(urls, title, next) {
    var mobileGal = document.getElementById('case-study-mobile-gallery');
    var visual = document.getElementById('case-study-visual');
    var strip = document.getElementById('case-study-h-strip');

    teardownDesktopGallery(strip);

    if (visual) visual.hidden = true;

    if (!mobileGal) return;

    if (!urls.length) {
      mobileGal.hidden = true;
      mobileGal.innerHTML = '';
      return;
    }

    var html = '';
    var i;
    for (i = 0; i < urls.length; i++) {
      html +=
        '<figure class="cs-ref-mobile-figure">' +
        '<img src="' +
        escapeHtml(urls[i]) +
        '" alt="' +
        escapeHtml(title + ', image ' + (i + 1)) +
        '" width="1200" height="740" loading="' +
        (i === 0 ? 'eager' : 'lazy') +
        '" decoding="async">' +
        '</figure>';
    }
    mobileGal.innerHTML = html + buildMobileNextCardHtml(next);
    mobileGal.hidden = false;

    if (next && next.slug) {
      var mobileNext = mobileGal.querySelector('[data-next-slug]');
      if (mobileNext) {
        mobileNext.addEventListener('click', function (e) {
          e.preventDefault();
          navigateToNextCaseStudy(next.slug);
        });
      }
    }
  }

  function bindGalleryLayoutResize(strip, syncCopyFade) {
    if (caseStudyGalleryTeardown) caseStudyGalleryTeardown();

    function onResizeLayout() {
      if (!lastHeroData) return;
      var nowMobile = isCaseStudyMobile();
      if (nowMobile !== galleryLayoutMobile) {
        applyHeroImageStrip(lastHeroData);
        return;
      }
      if (nowMobile || !strip) return;
      applyStripAlignment(strip);
      if (typeof strip._kamaanReflow === 'function') {
        strip._kamaanReflow();
      }
      if (syncCopyFade) syncCopyFade();
    }

    window.addEventListener('resize', onResizeLayout);
    caseStudyGalleryTeardown = function () {
      window.removeEventListener('resize', onResizeLayout);
    };
  }

  /** Desktop: smooth horizontal strip with copy fade. Mobile: stacked centered images. */
  function applyHeroImageStrip(data) {
    lastHeroData = data;

    var strip = document.getElementById('case-study-h-strip');
    var prevBtn = document.getElementById('case-study-spot-prev');
    var nextBtn = document.getElementById('case-study-spot-next');
    var visual = document.getElementById('case-study-visual');
    var mobileGal = document.getElementById('case-study-mobile-gallery');
    var scrollCue = document.getElementById('case-study-scroll-cue');

    if (!strip) return;

    var urls = collectHeroStripUrls(data);
    var title = (data.title || 'Project').replace(/</g, '').slice(0, 120);
    var nextProject = resolveNextProject(normalizedSlug);

    if (isCaseStudyMobile()) {
      applyMobileGallery(urls, title, nextProject);
      if (scrollCue) scrollCue.hidden = true;
      galleryLayoutMobile = true;
      bindGalleryLayoutResize(null, null);
      return;
    }

    if (mobileGal) {
      mobileGal.hidden = true;
      mobileGal.innerHTML = '';
    }

    teardownDesktopGallery(strip);

    if (urls.length === 0) {
      strip.innerHTML =
        '<p class="blog-cat__empty" style="padding:24px;">No images yet.</p>';
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (visual) visual.hidden = false;
      if (scrollCue) scrollCue.hidden = true;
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
    var nextCardHtml = buildNextCaseStudyCardHtml(nextProject);
    if (nextCardHtml) slides.push(nextCardHtml);
    strip.innerHTML = slides.join('');

    if (visual) visual.hidden = false;

    applyStripAlignment(strip);

    var copyAside = document.querySelector('.cs-ref-copy');
    var syncCopyFade = bindCaseStudyCopyScrollFade(strip, copyAside, shell);
    var nextSlug = nextProject && nextProject.slug ? nextProject.slug : '';

    setupSpotlightTrack(strip, prevBtn, nextBtn, {
      enableHoverAutoAdvance: false,
      horizontalFlow: true,
      flowGain: 0.22,
      flowMaxVel: 38,
      flowFriction: 0.915,
      onScroll: syncCopyFade || undefined,
      onPastEndScroll: nextSlug
        ? function () {
            navigateToNextCaseStudy(nextSlug);
          }
        : undefined,
    });

    var teardownNextNav = bindNextCaseStudyNav(strip, nextSlug);

    bindGalleryLayoutResize(strip, syncCopyFade);
    var resizeTeardown = caseStudyGalleryTeardown;
    caseStudyGalleryTeardown = function () {
      teardownNextNav();
      if (resizeTeardown) resizeTeardown();
    };

    galleryLayoutMobile = false;

    if (typeof strip._kamaanReflow === 'function') {
      strip._kamaanReflow();
    }
    if (syncCopyFade) syncCopyFade();

    if (scrollCue) {
      scrollCue.hidden = urls.length <= 0 && !nextSlug;
      scrollCue.textContent = 'Scroll to explore >>';
    }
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

    if (!live) {
      launchEl.hidden = true;
      return;
    }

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

  var controller = new AbortController();
  var timeoutMs = 15000;
  var timeoutId = window.setTimeout(function () {
    controller.abort();
  }, timeoutMs);

  function clearApiTimeout() {
    window.clearTimeout(timeoutId);
  }

  function teardown() {
    clearApiTimeout();
    controller.abort();
    if (caseStudyOverlapTeardown) {
      caseStudyOverlapTeardown();
      caseStudyOverlapTeardown = null;
    }
    if (caseStudyGalleryTeardown) {
      caseStudyGalleryTeardown();
      caseStudyGalleryTeardown = null;
    }
  }

  if (!normalizedSlug) {
    clearApiTimeout();
    showError('No project selected. Open a case study from Works.');
    return () => {};
  }

  syncSiteNavHeight();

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

  var worksUrl = new URL('/api/works-projects.php', window.location.origin);

  Promise.all([
    fetch(apiUrl.toString(), { credentials: 'same-origin', signal: controller.signal }).then(function (res) {
      clearApiTimeout();
      return res.text().then(function (text) {
        return parseJsonBody(res, text);
      });
    }),
    fetch(worksUrl.toString(), { credentials: 'same-origin', signal: controller.signal })
      .then(function (res) {
        if (!res.ok) return [];
        return res.json();
      })
      .catch(function () {
        return [];
      }),
  ])
    .then(function (results) {
      var data = results[0];
      worksSequence = normalizeWorksSequence(results[1]);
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
      syncSiteNavHeight();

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

import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { SiteNav } from '@/components/SiteNav';
import { SiteFooter } from '@/components/SiteFooter';
import { WhatsAppPopup } from '@/components/WhatsAppPopup';
import { useFooterTheme } from '@/hooks/useFooterTheme';
import { trackPageView } from '@/lib/analytics';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';
import { SITE_URL } from '@/lib/siteUrl';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';
import { localeFromPath, stripLocale, toEnglishPath, toGermanPath } from '@/lib/locale';
import { DE } from '@/i18n/de';
import { ConsentBanner } from '@/components/ConsentBanner';
import '@/css/locale.css';

/** German pages whose main content is still English (deeper service pages, case studies). */
function isEnglishOnlyGermanPage(pathname: string): boolean {
  return /^\/de\/services\/[^/]+\/[^/]+/.test(pathname) || /^\/de\/works\/[^/]+/.test(pathname);
}

/**
 * Keeps German visitors on the German site: any link inside a /de page that
 * points at an English page with a German version (e.g. "/contact" in shared
 * markup) is sent to the German one instead. Links to pages with no German
 * version (blog, …) are left alone.
 */
function useGermanLinkRewrite(enabled: boolean) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!enabled) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.hasAttribute('data-locale-link') || a.hasAttribute('download')) return;
      if (a.target && a.target !== '_self') return;
      const href = a.getAttribute('href') || '';
      if (!href.startsWith('/') || href.startsWith('//')) return;
      const german = toGermanPath(href);
      if (!german || german === href) return;
      e.preventDefault();
      navigate(german);
    };
    // Capture phase so this runs before React Router's own Link handler.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [enabled, navigate]);
}

/** Organization structured data — emitted site-wide for rich results. */
const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Kamaan Solutions',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/media/logo.png`,
  sameAs: [
    DEFAULT_SITE_SETTINGS.social_instagram_url,
    DEFAULT_SITE_SETTINGS.social_linkedin_url,
    DEFAULT_SITE_SETTINGS.social_upwork_url,
  ].filter(Boolean),
};

function shouldSkipKamaanMain(pathname: string) {
  if (pathname.startsWith('/case-study')) return true;
  if (/^\/works\/[^/]+/.test(pathname)) return true;
  if (pathname === '/booking') return true;
  if (pathname.startsWith('/team/aubi') || pathname.startsWith('/team/founder')) return true;
  if (pathname.startsWith('/admin')) return true;
  if (pathname.startsWith('/blog')) return true;
  if (pathname.startsWith('/white-label')) return true;
  if (pathname.startsWith('/services')) return true;
  if (pathname.startsWith('/free-audit')) return true;
  if (pathname === '/privacy' || pathname === '/privacy-policy') return true;
  if (pathname === '/datenschutz' || pathname === '/impressum') return true;
  return false;
}

function isTeamMarketingRoute(pathname: string) {
  return pathname.startsWith('/team/aubi') || pathname.startsWith('/team/founder');
}

export function RootLayout() {
  const { pathname: fullPathname } = useLocation();
  const de = localeFromPath(fullPathname) === 'de';
  // Page styling/motion is keyed on the English route ("/de/services" behaves like "/services").
  const pathname = stripLocale(fullPathname);
  useGermanLinkRewrite(de);
  useFooterTheme();
  const disposeMainRef = useRef<(() => void) | null>(null);
  const isFirstRouteRef = useRef(true);

  useLayoutEffect(() => {
    // index.html's inline snippets already fired GA4/Meta's page-load PageView
    // for whichever route the browser hard-loaded — skip re-firing for that one.
    if (isFirstRouteRef.current) {
      isFirstRouteRef.current = false;
    } else {
      trackPageView(fullPathname);
    }
    document.documentElement.setAttribute('data-kamaan-route', pathname);
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (isTeamMarketingRoute(pathname)) {
      document.body.classList.add('team-marketing-body');
    } else {
      document.body.classList.remove('team-marketing-body');
    }
    disposeMainRef.current?.();
    disposeMainRef.current = null;

    let cancelled = false;
    if (!shouldSkipKamaanMain(pathname)) {
      import('@/motion/kamaanMainPage').then(({ initKamaanMainPage }) => {
        if (cancelled) return;
        const dispose = initKamaanMainPage();
        disposeMainRef.current = dispose;
      });
    }

    return () => {
      cancelled = true;
      disposeMainRef.current?.();
      disposeMainRef.current = null;
      // Purge GSAP/Lenis scroll chrome on the way OUT — in the layout cleanup
      // (destroy) phase, before the next route's children mount and register
      // their own ScrollTriggers. Running this on ENTRY instead (RootLayout is
      // the parent, so its effect fires after the child page's effects) killed
      // the incoming page's triggers on cached SPA navigations — which is why
      // /white-label's scroll animations only worked after a hard refresh.
      purgeSpaScrollSurface();
      document.documentElement.removeAttribute('data-kamaan-route');
      document.body.classList.remove('team-marketing-body');
    };
  }, [fullPathname]);

  // Only pages that truly exist in both languages get language alternates
  // (not /team → /de, not the German-only Impressum).
  const englishHref = toEnglishPath(fullPathname);
  const candidate = toGermanPath(fullPathname);
  const germanHref =
    candidate && pathname !== '/impressum' && toEnglishPath(candidate) === englishHref ? candidate : null;

  return (
    <>
      <Helmet>
        <html lang={de ? 'de' : 'en'} />
        <meta property="og:site_name" content="Kamaan Solutions" />
        <meta property="og:locale" content={de ? 'de_DE' : 'en_US'} />
        {/* Tell search engines the two language versions belong together. */}
        {germanHref ? <link rel="alternate" hrefLang="de" href={`${SITE_URL}${germanHref}`} /> : null}
        {germanHref ? <link rel="alternate" hrefLang="en" href={`${SITE_URL}${englishHref}`} /> : null}
        {germanHref ? <link rel="alternate" hrefLang="x-default" href={`${SITE_URL}${englishHref}`} /> : null}
        <script type="application/ld+json">{JSON.stringify(ORGANIZATION_SCHEMA)}</script>
      </Helmet>
      <SiteNav />
      {de && isEnglishOnlyGermanPage(fullPathname) ? (
        <div className="de-english-only-note" role="note" lang="de">
          {DE.englishOnly.text} <Link to="/de/services">{DE.englishOnly.back}</Link>
        </div>
      ) : null}
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
      <SiteFooter />
      <WhatsAppPopup />
      {de ? <ConsentBanner /> : null}
    </>
  );
}

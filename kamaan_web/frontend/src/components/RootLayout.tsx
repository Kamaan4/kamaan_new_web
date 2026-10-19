import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, useLayoutEffect, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { SiteNav } from '@/components/SiteNav';
import { SiteFooter } from '@/components/SiteFooter';
import { WhatsAppPopup } from '@/components/WhatsAppPopup';
import { useFooterTheme } from '@/hooks/useFooterTheme';
import { trackPageView } from '@/lib/analytics';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';
import { SITE_URL } from '@/lib/siteUrl';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';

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
  return false;
}

function isTeamMarketingRoute(pathname: string) {
  return pathname.startsWith('/team/aubi') || pathname.startsWith('/team/founder');
}

export function RootLayout() {
  const { pathname } = useLocation();
  useFooterTheme();
  const disposeMainRef = useRef<(() => void) | null>(null);
  const isFirstRouteRef = useRef(true);

  useLayoutEffect(() => {
    // index.html's inline snippets already fired GA4/Meta's page-load PageView
    // for whichever route the browser hard-loaded — skip re-firing for that one.
    if (isFirstRouteRef.current) {
      isFirstRouteRef.current = false;
    } else {
      trackPageView(pathname);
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
  }, [pathname]);

  return (
    <>
      <Helmet>
        <html lang="en" />
        <meta property="og:site_name" content="Kamaan Solutions" />
        <meta property="og:locale" content="en_US" />
        <script type="application/ld+json">{JSON.stringify(ORGANIZATION_SCHEMA)}</script>
      </Helmet>
      <SiteNav />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
      <SiteFooter />
      <WhatsAppPopup />
    </>
  );
}

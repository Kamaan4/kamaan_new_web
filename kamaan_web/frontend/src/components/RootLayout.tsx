import { Outlet, useLocation } from 'react-router-dom';
import { useLayoutEffect, useRef } from 'react';
import { SiteNav } from '@/components/SiteNav';
import { SiteFooter } from '@/components/SiteFooter';
import { useFooterTheme } from '@/hooks/useFooterTheme';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';

function shouldSkipKamaanMain(pathname: string) {
  if (pathname.startsWith('/case-study')) return true;
  if (/^\/works\/[^/]+/.test(pathname)) return true;
  if (pathname === '/booking') return true;
  if (pathname.startsWith('/team/aubi') || pathname.startsWith('/team/founder')) return true;
  if (pathname.startsWith('/admin')) return true;
  if (pathname.startsWith('/blog')) return true;
  if (pathname.startsWith('/white-label')) return true;
  if (pathname.startsWith('/services')) return true;
  return false;
}

function isTeamMarketingRoute(pathname: string) {
  return pathname.startsWith('/team/aubi') || pathname.startsWith('/team/founder');
}

export function RootLayout() {
  const { pathname } = useLocation();
  useFooterTheme();
  const disposeMainRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-kamaan-route', pathname);
    purgeSpaScrollSurface();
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

    if (shouldSkipKamaanMain(pathname)) {
      return () => {
        disposeMainRef.current?.();
        disposeMainRef.current = null;
        document.documentElement.removeAttribute('data-kamaan-route');
        document.body.classList.remove('team-marketing-body');
      };
    }

    let cancelled = false;
    import('@/motion/kamaanMainPage').then(({ initKamaanMainPage }) => {
      if (cancelled) return;
      const dispose = initKamaanMainPage();
      disposeMainRef.current = dispose;
    });

    return () => {
      cancelled = true;
      disposeMainRef.current?.();
      disposeMainRef.current = null;
      document.documentElement.removeAttribute('data-kamaan-route');
      document.body.classList.remove('team-marketing-body');
    };
  }, [pathname]);

  return (
    <>
      <SiteNav />
      <Outlet />
      <SiteFooter />
    </>
  );
}

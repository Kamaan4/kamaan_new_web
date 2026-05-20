import { Outlet, useLocation } from 'react-router-dom';
import { useLayoutEffect, useRef } from 'react';
import { SiteNav } from '@/components/SiteNav';
import { DynamicFooter } from '@/components/DynamicFooter';
import { BottomNav } from '@/components/BottomNav';
import { useFooterTheme } from '@/hooks/useFooterTheme';
import { initKamaanMainPage } from '@/motion/kamaanMainPage';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';

function shouldSkipKamaanMain(pathname: string) {
  if (pathname.startsWith('/case-study')) return true;
  if (pathname === '/booking') return true;
  if (pathname.startsWith('/team/founder')) return true;
  if (pathname.startsWith('/admin')) return true;
  if (pathname.startsWith('/blog')) return true;
  if (/^\/services\/[^/]+\/[^/]+$/.test(pathname)) return true;
  return false;
}

export function RootLayout() {
  const { pathname } = useLocation();
  useFooterTheme();
  const disposeMainRef = useRef<(() => void) | null>(null);

  /**
   * Run teardown + scroll reset + init in one layout phase so we never paint a new route while the
   * previous Lenis instance is still alive (useEffect cleanup runs too late — IO never sees .reveal
   * in view and content stays opacity:0 until a full reload).
   */
  useLayoutEffect(() => {
    purgeSpaScrollSurface();
    disposeMainRef.current?.();
    disposeMainRef.current = null;

    document.documentElement.setAttribute('data-kamaan-route', pathname);

    if (shouldSkipKamaanMain(pathname)) {
      return () => {
        disposeMainRef.current?.();
        disposeMainRef.current = null;
        document.documentElement.removeAttribute('data-kamaan-route');
      };
    }

    const dispose = initKamaanMainPage();
    disposeMainRef.current = dispose;

    return () => {
      disposeMainRef.current?.();
      disposeMainRef.current = null;
      document.documentElement.removeAttribute('data-kamaan-route');
    };
  }, [pathname]);

  const isServiceOfferingPage = /^\/services\/[^/]+\/[^/]+$/.test(pathname);

  return (
    <>
      <SiteNav />
      <Outlet />
      {pathname.startsWith('/team/founder') || isServiceOfferingPage ? null : <DynamicFooter />}
      {isServiceOfferingPage ? null : <BottomNav />}
    </>
  );
}

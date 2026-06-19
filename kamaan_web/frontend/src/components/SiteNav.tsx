import { Link, useLocation } from 'react-router-dom';
import { useEffect, useId, useRef, useState } from 'react';
import { SiteLogoLink } from '@/components/SiteLogoLink';
import { prefetchTeamPageData, prefetchWhiteLabelPage, prefetchWorksPageData } from '@/lib/prefetchRoutes';
import { startAppScroll, stopAppScroll } from '@/motion/lenisControl';

export function SiteNav() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const mobilePanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (mobilePanelRef.current) mobilePanelRef.current.inert = !menuOpen;
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    stopAppScroll();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      startAppScroll();
    };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);

  const warmWhiteLabel = () => prefetchWhiteLabelPage();
  const warmTeam = () => prefetchTeamPageData();
  const warmWorks = () => prefetchWorksPageData();

  return (
    <nav className="site-nav" aria-label="Main">
      <button
        type="button"
        className={`nav-mobile-backdrop${menuOpen ? ' is-open' : ''}`}
        aria-label="Close menu"
        tabIndex={menuOpen ? 0 : -1}
        onClick={close}
      />

      <div
        ref={mobilePanelRef}
        id={menuId}
        className={`nav-mobile-panel${menuOpen ? ' is-open' : ''}`}
        aria-hidden={!menuOpen}
      >
        <ul className="nav-mobile-links">
          <li>
            <Link
              to="/works"
              aria-current={pathname.startsWith('/works') ? 'page' : undefined}
              onClick={close}
              onMouseEnter={warmWorks}
              onFocus={warmWorks}
            >
              Works
            </Link>
          </li>
          <li>
            <Link to="/services" aria-current={pathname.startsWith('/services') ? 'page' : undefined} onClick={close}>
              Services
            </Link>
          </li>
          <li>
            <Link
              to="/white-label"
              aria-current={pathname.startsWith('/white-label') ? 'page' : undefined}
              onClick={close}
              onMouseEnter={warmWhiteLabel}
              onFocus={warmWhiteLabel}
            >
              White Label
            </Link>
          </li>
          <li>
            <Link
              to="/team"
              aria-current={pathname === '/team' || pathname.startsWith('/team/') ? 'page' : undefined}
              onClick={close}
              onMouseEnter={warmTeam}
              onFocus={warmTeam}
            >
              Team
            </Link>
          </li>
          <li>
            <Link to="/blog" aria-current={pathname.startsWith('/blog') ? 'page' : undefined} onClick={close}>
              Blog
            </Link>
          </li>
          <li>
            <Link to="/contact" className="nav-cta nav-mobile-cta" onClick={close}>
              Get started →
            </Link>
          </li>
        </ul>
      </div>

      <div className="site-nav-inner">
        <SiteLogoLink onClick={close} />

        <button
          type="button"
          className={`nav-mobile-toggle${menuOpen ? ' is-open' : ''}`}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="nav-mobile-toggle-bar" aria-hidden />
          <span className="nav-mobile-toggle-bar" aria-hidden />
          <span className="nav-mobile-toggle-bar" aria-hidden />
        </button>

        <ul className="nav-links">
          <li>
            <Link
              to="/works"
              aria-current={pathname.startsWith('/works') ? 'page' : undefined}
              onMouseEnter={warmWorks}
              onFocus={warmWorks}
            >
              Works
            </Link>
          </li>
          <li>
            <Link to="/services" aria-current={pathname.startsWith('/services') ? 'page' : undefined}>Services</Link>
          </li>
          <li>
            <Link
              to="/white-label"
              aria-current={pathname.startsWith('/white-label') ? 'page' : undefined}
              onMouseEnter={warmWhiteLabel}
              onFocus={warmWhiteLabel}
            >
              White Label
            </Link>
          </li>
          <li>
            <Link
              to="/team"
              aria-current={pathname === '/team' || pathname.startsWith('/team/') ? 'page' : undefined}
              onMouseEnter={warmTeam}
              onFocus={warmTeam}
            >
              Team
            </Link>
          </li>
          <li>
            <Link to="/blog" aria-current={pathname.startsWith('/blog') ? 'page' : undefined}>
              Blog
            </Link>
          </li>
          <li>
            <Link to="/contact" className="nav-cta">
              Get started →
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}

import { Link, useLocation } from 'react-router-dom';
import { useEffect, useId, useRef, useState } from 'react';
import { SiteLogoLink } from '@/components/SiteLogoLink';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { prefetchTeamPageData, prefetchWhiteLabelPage, prefetchWorksPageData } from '@/lib/prefetchRoutes';
import { startAppScroll, stopAppScroll } from '@/motion/lenisControl';
import { localeFromPath, stripLocale } from '@/lib/locale';
import { DE } from '@/i18n/de';

type NavItem = {
  to: string;
  label: string;
  isCurrent: (path: string) => boolean;
  warm?: () => void;
};

const EN_ITEMS: NavItem[] = [
  { to: '/works', label: 'Works', isCurrent: (p) => p.startsWith('/works'), warm: () => prefetchWorksPageData() },
  { to: '/services', label: 'Services', isCurrent: (p) => p.startsWith('/services') },
  { to: '/white-label', label: 'White Label', isCurrent: (p) => p.startsWith('/white-label'), warm: () => prefetchWhiteLabelPage() },
  { to: '/team', label: 'Team', isCurrent: (p) => p === '/team' || p.startsWith('/team/'), warm: () => prefetchTeamPageData() },
  { to: '/blog', label: 'Blog', isCurrent: (p) => p.startsWith('/blog') },
];

// German site: no Team, White Label or Blog (English-only / not for this audience).
const DE_ITEMS: NavItem[] = [
  { to: '/de/works', label: DE.nav.works, isCurrent: (p) => p.startsWith('/works'), warm: () => prefetchWorksPageData() },
  { to: '/de/services', label: DE.nav.services, isCurrent: (p) => p.startsWith('/services') },
  { to: '/de/contact', label: DE.nav.contact, isCurrent: (p) => p.startsWith('/contact') },
];

export function SiteNav() {
  const { pathname } = useLocation();
  const de = localeFromPath(pathname) === 'de';
  const path = stripLocale(pathname);
  const items = de ? DE_ITEMS : EN_ITEMS;
  const ctaTo = de ? '/de/contact' : '/contact';
  const ctaLabel = de ? DE.nav.cta : 'Get started →';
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

  const renderItems = (mobile: boolean) =>
    items.map((item) => (
      <li key={item.to}>
        <Link
          to={item.to}
          aria-current={item.isCurrent(path) ? 'page' : undefined}
          onClick={mobile ? close : undefined}
          onMouseEnter={item.warm}
          onFocus={item.warm}
        >
          {item.label}
        </Link>
      </li>
    ));

  return (
    <nav className="site-nav" aria-label="Main">
      <button
        type="button"
        className={`nav-mobile-backdrop${menuOpen ? ' is-open' : ''}`}
        aria-label={de ? DE.nav.closeMenu : 'Close menu'}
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
          {renderItems(true)}
          <li>
            <LanguageSwitch onClick={close} className="lang-switch--mobile" />
          </li>
          <li>
            <Link to={ctaTo} className="nav-cta nav-mobile-cta" onClick={close}>
              {ctaLabel}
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
          aria-label={menuOpen ? (de ? DE.nav.closeMenu : 'Close menu') : de ? DE.nav.openMenu : 'Open menu'}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="nav-mobile-toggle-bar" aria-hidden />
          <span className="nav-mobile-toggle-bar" aria-hidden />
          <span className="nav-mobile-toggle-bar" aria-hidden />
        </button>

        <ul className="nav-links">
          {renderItems(false)}
          <li>
            <LanguageSwitch />
          </li>
          <li>
            <Link to={ctaTo} className="nav-cta">
              {ctaLabel}
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}

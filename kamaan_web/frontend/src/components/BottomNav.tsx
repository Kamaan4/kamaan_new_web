import { Link } from 'react-router-dom';
import { SiteLogoLink } from '@/components/SiteLogoLink';
import { useLocale } from '@/lib/locale';
import { DE } from '@/i18n/de';

const EN_LINKS = [
  { to: '/works', label: 'Works' },
  { to: '/services', label: 'Services' },
  { to: '/white-label', label: 'White Label' },
  { to: '/team', label: 'Team' },
  { to: '/blog', label: 'Blog' },
  { to: '/contact', label: 'Contact' },
  { to: '/privacy', label: 'Privacy' },
];

const DE_LINKS = [
  { to: '/de/works', label: DE.nav.works },
  { to: '/de/services', label: DE.nav.services },
  { to: '/de/contact', label: DE.nav.contact },
  { to: '/de/impressum', label: DE.nav.impressum },
  { to: '/de/datenschutz', label: DE.nav.privacy },
];

export function BottomNav() {
  const links = useLocale() === 'de' ? DE_LINKS : EN_LINKS;
  return (
    <div className="bottom-nav">
      <SiteLogoLink className="bottom-nav-logo" imgClassName="bottom-nav-logo-img" />
      <ul className="bottom-nav-links">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to}>{l.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

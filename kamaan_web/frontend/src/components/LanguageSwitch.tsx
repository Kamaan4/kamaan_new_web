import { Link, useLocation } from 'react-router-dom';
import { localeFromPath, toEnglishPath, toGermanPath } from '@/lib/locale';

/**
 * DE | EN switch. Each side is a plain link to the same page in the other
 * language, so the choice is "hard": the address itself carries the language.
 */
export function LanguageSwitch({ onClick, className = '' }: { onClick?: () => void; className?: string }) {
  const { pathname, hash } = useLocation();
  const locale = localeFromPath(pathname);
  const deHref = toGermanPath(pathname) ?? '/de';
  const enHref = toEnglishPath(pathname) + (locale === 'en' ? hash : '');

  return (
    <span className={`lang-switch ${className}`.trim()} aria-label={locale === 'de' ? 'Sprache wählen' : 'Choose language'}>
      <Link
        to={deHref}
        hrefLang="de"
        lang="de"
        aria-current={locale === 'de' ? 'true' : undefined}
        className={locale === 'de' ? 'is-active' : undefined}
        data-locale-link
        onClick={onClick}
      >
        DE
      </Link>
      <span aria-hidden="true" className="lang-switch__sep">|</span>
      <Link
        to={enHref}
        hrefLang="en"
        lang="en"
        aria-current={locale === 'en' ? 'true' : undefined}
        className={locale === 'en' ? 'is-active' : undefined}
        data-locale-link
        onClick={onClick}
      >
        EN
      </Link>
    </span>
  );
}

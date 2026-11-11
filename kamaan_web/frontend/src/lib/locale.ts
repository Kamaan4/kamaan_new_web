import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * The German site lives under /de. The language is part of the address, so a
 * visitor who arrives on /de stays in German on every click (logo, menu,
 * footer) until they press the EN switch themselves. No browser-language or
 * location guessing.
 */
export type Locale = 'en' | 'de';

export const DE_PREFIX = '/de';

export function localeFromPath(pathname: string): Locale {
  return pathname === DE_PREFIX || pathname.startsWith(`${DE_PREFIX}/`) ? 'de' : 'en';
}

/** '/de/services' → '/services', '/de' → '/'. English paths come back unchanged. */
export function stripLocale(pathname: string): string {
  if (localeFromPath(pathname) !== 'de') return pathname;
  return pathname.slice(DE_PREFIX.length) || '/';
}

/**
 * English paths that have a German counterpart, mapped to it. Anything not
 * listed (blog, white-label, free audit, …) has no German version.
 */
const DE_PATH_MAP: Record<string, string> = {
  '/': '/de',
  '/services': '/de/services',
  '/works': '/de/works',
  '/contact': '/de/contact',
  '/booking': '/de/booking',
  '/privacy': '/de/datenschutz',
  '/privacy-policy': '/de/datenschutz',
  // No team page on the German site.
  '/team': '/de',
};

const DE_PREFIX_MATCHES = ['/services/', '/works/'];

/** German address for an English path, or null when that page has no German version. */
export function toGermanPath(path: string): string | null {
  const [base, rest = ''] = splitSuffix(path);
  if (localeFromPath(base) === 'de') return path;
  const mapped = DE_PATH_MAP[base];
  if (mapped) return mapped + rest;
  if (DE_PREFIX_MATCHES.some((p) => base.startsWith(p))) return DE_PREFIX + base + rest;
  if (base.startsWith('/team/')) return DE_PREFIX;
  return null;
}

/** English address for a German path. */
export function toEnglishPath(path: string): string {
  const [base, rest = ''] = splitSuffix(path);
  const stripped = stripLocale(base);
  if (stripped === '/datenschutz') return '/privacy' + rest;
  // The Impressum is German-only; the closest English page is the privacy policy.
  if (stripped === '/impressum') return '/privacy';
  return stripped + rest;
}

function splitSuffix(path: string): [string, string] {
  const i = path.search(/[?#]/);
  return i === -1 ? [path, ''] : [path.slice(0, i), path.slice(i)];
}

export function useLocale(): Locale {
  return localeFromPath(useLocation().pathname);
}

/** Returns a function that turns an English site path into the right one for the current language. */
export function useLocalePath(): (path: string) => string {
  const locale = useLocale();
  return useCallback(
    (path: string) => (locale === 'de' ? toGermanPath(path) ?? path : path),
    [locale],
  );
}

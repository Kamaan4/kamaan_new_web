/**
 * Canonical public origin for the marketing site — used to build absolute
 * canonical / Open Graph URLs. Must match the host declared in
 * public/robots.txt and public/sitemap.xml. If the canonical host ever changes
 * (e.g. apex vs www), change it here only.
 */
export const SITE_URL = 'https://www.kamaansolutions.com';

/** Absolute canonical URL for a router pathname (no trailing slash except root). */
export function canonicalUrl(pathname: string): string {
  if (!pathname || pathname === '/') return `${SITE_URL}/`;
  const clean = pathname.replace(/\/+$/, '');
  return `${SITE_URL}${clean}`;
}

/** Resolve an image path to an absolute URL for social cards. */
export function absoluteImageUrl(image?: string): string | undefined {
  if (!image) return undefined;
  const s = image.trim();
  if (!s) return undefined;
  if (/^https?:\/\//i.test(s)) return s;
  return `${SITE_URL}${s.startsWith('/') ? '' : '/'}${s}`;
}

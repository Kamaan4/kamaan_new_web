/** URL segment from a display title — e.g. "Devin AI" → "devin-ai". */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Blog slug from title or slug field — strips pasted URLs before slugifying. */
export function blogSlugFromInput(raw: string): string {
  let s = String(raw || '').trim();
  if (!s) return '';

  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      const parts = u.pathname.split('/').filter(Boolean);
      s = parts.length ? parts[parts.length - 1] : u.hostname.replace(/^www\./i, '');
    } catch {
      s = s.replace(/^https?:\/\//i, '').split(/[/?#]/)[0] || s;
    }
  }

  s = s.replace(/^\/+|\/+$/g, '');
  return slugifyTitle(s);
}

export function worksDetailPath(slug: string): string {
  return `/works/${encodeURIComponent(slug.trim())}`;
}

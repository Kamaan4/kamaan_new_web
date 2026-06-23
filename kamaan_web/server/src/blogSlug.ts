/** Normalize blog post slug — strips pasted URLs and full paths before slugifying. */
export function normalizeBlogSlug(raw: string): string {
  let s = String(raw ?? '').trim();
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
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

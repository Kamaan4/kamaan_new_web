/** Resolve `/images/...` from the design export to `public/team-marketing/images/` (Vite `BASE_URL`). */
export function tmAsset(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = path.startsWith('/') ? path.slice(1) : path;
  const mapped = normalized.replace(/^images\//, 'team-marketing/images/');
  const segs = mapped.split('/').filter(Boolean);
  const encoded = segs.map(encodeURIComponent).join('/');
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${encoded}`;
}

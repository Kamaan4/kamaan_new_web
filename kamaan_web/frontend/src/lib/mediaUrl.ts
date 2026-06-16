/** Normalize CMS media paths (./media/…, /media/…) and absolute URLs for use in the DOM. */
export function resolveMediaUrl(url: string): string {
  let s = String(url ?? '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('//')) return s;
  if (s.startsWith('./media/')) {
    s = `/media/${s.slice('./media/'.length)}`;
  } else if (!s.startsWith('/') && s.startsWith('media/')) {
    s = `/${s}`;
  }
  if (s.startsWith('/')) {
    return new URL(s, window.location.origin).href;
  }
  return new URL(s, window.location.href).href;
}

/** URL segment from a display title — e.g. "Devin AI" → "devin-ai". */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function worksDetailPath(slug: string): string {
  return `/works/${encodeURIComponent(slug.trim())}`;
}

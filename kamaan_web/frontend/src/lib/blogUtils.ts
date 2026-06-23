import type { BlogPostRow } from '@/lib/api';
import { formatBlogCategoryLabel, postMatchesBlogFilter } from '@/lib/blogCategories';

export function formatDate(iso?: string) {
  if (!iso) return '';
  const parts = String(iso).slice(0, 10).split('-');
  if (parts.length !== 3) return String(iso);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/** Long form e.g. "June 27, 2025" for hero cards */
export function formatDateLong(iso?: string) {
  if (!iso) return '';
  const d = new Date(String(iso));
  if (Number.isNaN(d.getTime())) return formatDate(iso);
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatCategory(label: string) {
  return formatBlogCategoryLabel(label);
}

export function readingMinutesFromHtml(html: string): number {
  const stripped = String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return 0;
  const words = stripped.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function excerptOf(p: BlogPostRow) {
  const t = (p.meta_excerpt || '').trim();
  if (t) return t;
  const preview = (p.preview_text || '').trim();
  if (preview) return preview;
  const html = String(p.content_html || '');
  if (!html) return '';
  const stripped = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '';
  return stripped.length > 180 ? `${stripped.slice(0, 177).trim()}...` : stripped;
}

export function hasCat(p: BlogPostRow, key: string) {
  return postMatchesBlogFilter(
    Array.isArray(p.categories_list) ? p.categories_list : [],
    key,
  );
}

export function readingTimeLabel(post: BlogPostRow) {
  const mins = Number(post.reading_minutes || post.read_time_minutes || 0);
  if (mins > 0) return `${mins} min`;
  const computed = readingMinutesFromHtml(String(post.content_html || ''));
  if (computed > 0) return `${computed} min`;
  return '';
}

export function sortPosts(posts: BlogPostRow[]) {
  return posts.slice().sort((a, b) => {
    const fa = Number(a.is_featured) ? 1 : 0;
    const fb = Number(b.is_featured) ? 1 : 0;
    if (fb !== fa) return fb - fa;
    const ta = String(a.published_at || '');
    const tb = String(b.published_at || '');
    if (ta < tb) return 1;
    if (ta > tb) return -1;
    return 0;
  });
}

export function postPath(slug: string) {
  const clean = String(slug || '').trim();
  if (!clean) return '/blog';
  return `/blog/${encodeURIComponent(clean)}`;
}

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

export function collectTopics(posts: BlogPostRow[]) {
  const topics = ['all'];
  const seen: Record<string, boolean> = { all: true };
  posts.forEach((p) => {
    const list = Array.isArray(p.categories_list) ? p.categories_list : [];
    list.forEach((raw) => {
      const key = String(raw || '')
        .toLowerCase()
        .trim();
      if (!key || seen[key]) return;
      seen[key] = true;
      topics.push(key);
    });
  });
  return topics.slice(0, 6);
}

export function postPath(slug: string) {
  return `/blog/post/${encodeURIComponent(slug)}`;
}

function escapeHtml(s: string) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

export function spotlightCardHtml(post: BlogPostRow) {
  const list = Array.isArray(post.categories_list) ? post.categories_list : [];
  const topCategory = list.length ? formatCategory(String(list[0])) : 'Blog';
  const extraCats = Math.max(0, list.length - 1);
  const tagLabel = extraCats ? `${topCategory} +${extraCats}` : topCategory;
  const dateLong = formatDateLong(post.published_at);
  const timePart = readingTimeLabel(post);
  const href = postPath(String(post.slug || ''));
  const ex = excerptOf(post);
  const excerptHtml = ex ? `<p class="blog-spotlight-card__excerpt">${escapeHtml(ex)}</p>` : '';
  const readHtml = timePart ? `<span class="blog-spotlight-card__read">${escapeHtml(timePart)}</span>` : '';
  const dateHtml = dateLong ? `<span class="blog-spotlight-card__date">${escapeHtml(dateLong)}</span>` : '';
  return (
    `<a href="${escapeHtml(href)}" class="blog-spotlight-card">` +
    '<div class="blog-spotlight-card__media">' +
    `<img src="${escapeHtml(post.image_url || '')}" alt="${escapeHtml(post.title || 'Blog post')}" width="1400" height="860" loading="lazy" decoding="async">` +
    '</div>' +
    '<div class="blog-spotlight-card__body">' +
    '<div class="blog-spotlight-card__head">' +
    `<span class="blog-spotlight-card__tag">${escapeHtml(tagLabel)}</span>` +
    '</div>' +
    `<h2 class="blog-spotlight-card__title">${escapeHtml(post.title || '')}</h2>` +
    excerptHtml +
    '<span class="blog-spotlight-card__dot" aria-hidden="true"></span>' +
    `<div class="blog-spotlight-card__footer-meta">${readHtml}${dateHtml}</div>` +
    '</div></a>'
  );
}

export function blogGridCardHtml(p: BlogPostRow) {
  const ex = excerptOf(p);
  const tags = Array.isArray(p.categories_list) ? p.categories_list : [];
  const tag = tags.length ? formatCategory(String(tags[0])) : 'Blog';
  const extraCats = Math.max(0, tags.length - 1);
  const countHtml = extraCats
    ? `<span class="blog-card__count">+${extraCats}</span>`
    : '';
  const time = readingTimeLabel(p) || '5 min';
  const date = formatDateLong(p.published_at);
  const href = postPath(String(p.slug || ''));
  return (
    `<a href="${escapeHtml(href)}" class="blog-card__link">` +
    '<div class="blog-card__media">' +
    `<img src="${escapeHtml(p.image_url || '')}" alt="${escapeHtml(p.title || 'Blog post')}" width="800" height="500" loading="lazy" decoding="async">` +
    '</div>' +
    '<div class="blog-card__body">' +
    '<div class="blog-card__meta">' +
    `<span class="blog-card__tag">${escapeHtml(tag)}</span>` +
    countHtml +
    '</div>' +
    `<h3 class="blog-card__title">${escapeHtml(p.title || '')}</h3>` +
    (ex ? `<p class="blog-card__excerpt">${escapeHtml(ex)}</p>` : '') +
    '<div class="blog-card__footer">' +
    `<div class="blog-card__time">${escapeHtml(time)}</div>` +
    (date ? `<div class="blog-card__date">${escapeHtml(date)}</div>` : '') +
    '</div>' +
    '</div></a>'
  );
}

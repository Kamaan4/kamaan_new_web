import DOMPurify from 'dompurify';

/** Preserve admin-authored formatting (colors, sizes, tables) on the public blog. */
export function sanitizeBlogHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ADD_ATTR: ['style', 'target', 'rel', 'colspan', 'rowspan', 'align'],
    ADD_TAGS: ['font'],
  });
}

const LEGACY_MAP: Record<string, string> = {
  design: 'design',
  develop: 'development',
  development: 'development',
  market: 'marketing',
  marketing: 'marketing',
  manage: 'management',
  management: 'management',
  hosting: 'development',
  service: 'management',
};

const ALLOWED = ['design', 'development', 'marketing', 'management', 'events', 'news'];

export function normalizeBlogCategorySlug(raw: string): string | null {
  const key = String(raw || '')
    .toLowerCase()
    .trim();
  if (!key) return null;
  if (key in LEGACY_MAP) return LEGACY_MAP[key];
  if (ALLOWED.includes(key)) return key;
  return null;
}

export function normalizeBlogCategoriesCsv(input: string): string {
  const parts = String(input || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const norm = normalizeBlogCategorySlug(part);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out.join(',');
}

export function normalizeCategoriesFromPost(body: Record<string, unknown>): string {
  const direct = String(body.categories ?? '').trim();
  if (direct) return normalizeBlogCategoriesCsv(direct);

  const out: string[] = [];
  for (const key of ALLOWED) {
    if (String(body[`cat_${key}`] ?? '') === '1') out.push(key);
  }
  for (const legacy of ['develop', 'market', 'manage', 'hosting', 'service']) {
    if (String(body[`cat_${legacy}`] ?? '') === '1') {
      const norm = normalizeBlogCategorySlug(legacy);
      if (norm && !out.includes(norm)) out.push(norm);
    }
  }
  return normalizeBlogCategoriesCsv(out.join(','));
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

export type BlogPillarKey = 'design' | 'development' | 'marketing' | 'management';

export const BLOG_PILLARS: { key: BlogPillarKey; label: string; aliases: readonly string[] }[] = [
  { key: 'design', label: 'Design', aliases: ['design'] },
  { key: 'development', label: 'Development', aliases: ['development', 'develop'] },
  { key: 'marketing', label: 'Marketing', aliases: ['marketing', 'market'] },
  { key: 'management', label: 'Management', aliases: ['management', 'manage'] },
];

export const BLOG_FILTER_PILLS = [
  { key: 'all', label: 'All' },
  ...BLOG_PILLARS.map((p) => ({ key: p.key, label: p.label })),
  { key: 'events', label: 'Events' },
  { key: 'news', label: 'News' },
] as const;

const LEGACY_MAP: Record<string, BlogPillarKey> = {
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

export function normalizeBlogCategorySlug(raw: string): BlogPillarKey | string | null {
  const key = String(raw || '')
    .toLowerCase()
    .trim();
  if (!key) return null;
  if (key in LEGACY_MAP) return LEGACY_MAP[key];
  if (key === 'events' || key === 'news') return key;
  return key;
}

export function normalizeBlogCategoriesList(categories: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of categories) {
    const norm = normalizeBlogCategorySlug(raw);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export function formatBlogCategoryLabel(raw: string): string {
  const norm = normalizeBlogCategorySlug(raw);
  if (!norm) return 'Blog';
  const pillar = BLOG_PILLARS.find((p) => p.key === norm);
  if (pillar) return pillar.label;
  if (norm === 'events') return 'Events';
  if (norm === 'news') return 'News';
  return norm.charAt(0).toUpperCase() + norm.slice(1);
}

export function postMatchesBlogFilter(categoriesList: string[] | undefined, filterKey: string): boolean {
  if (filterKey === 'all') return true;
  const list = normalizeBlogCategoriesList(Array.isArray(categoriesList) ? categoriesList : []);
  if (filterKey === 'events' || filterKey === 'news') {
    return list.includes(filterKey);
  }
  const pillar = BLOG_PILLARS.find((p) => p.key === filterKey);
  if (!pillar) return false;
  return list.some((c) => pillar.aliases.includes(c) || c === pillar.key);
}

export function categoriesStringFromSlugs(slugs: string[]): string {
  return normalizeBlogCategoriesList(slugs).join(',');
}

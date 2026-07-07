import { SITE_URL, absoluteImageUrl } from '@/lib/siteUrl';

/**
 * Builders for schema.org JSON-LD blocks. These are rendered into <head> via the
 * <JsonLd> component so Google can surface rich results (article cards, breadcrumb
 * trails, service listings). Absolute URLs only — search engines ignore relative ones.
 */

type BreadcrumbItem = { name: string; path: string };

/** BreadcrumbList — the Home › Section › Page trail shown under a result. */
export function breadcrumbJsonLd(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === '/' ? '/' : item.path.replace(/\/+$/, '')}`,
    })),
  };
}

type ArticleInput = {
  title: string;
  description?: string;
  image?: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
  author?: string;
};

/** Article — for blog posts and editorial case studies. */
export function articleJsonLd(input: ArticleInput): Record<string, unknown> {
  const url = `${SITE_URL}${input.path.replace(/\/+$/, '')}`;
  const img = absoluteImageUrl(input.image);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.title,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    publisher: {
      '@type': 'Organization',
      name: 'Kamaan Solutions',
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/media/logo.png` },
    },
  };
  if (input.description) data.description = input.description;
  if (img) data.image = [img];
  if (input.datePublished) data.datePublished = input.datePublished;
  if (input.dateModified || input.datePublished)
    data.dateModified = input.dateModified || input.datePublished;
  if (input.author) data.author = { '@type': 'Person', name: input.author };
  return data;
}

type ServiceInput = {
  name: string;
  description?: string;
  path: string;
  serviceType?: string;
};

/** Service — for individual service-offering pages. */
export function serviceJsonLd(input: ServiceInput): Record<string, unknown> {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: input.name,
    url: `${SITE_URL}${input.path.replace(/\/+$/, '')}`,
    provider: {
      '@type': 'Organization',
      name: 'Kamaan Solutions',
      url: `${SITE_URL}/`,
    },
    areaServed: 'Worldwide',
  };
  if (input.description) data.description = input.description;
  if (input.serviceType) data.serviceType = input.serviceType;
  return data;
}

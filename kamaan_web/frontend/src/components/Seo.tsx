import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { absoluteImageUrl, canonicalUrl } from '@/lib/siteUrl';

type SeoProps = {
  /** Full document title (already includes the brand suffix). */
  title: string;
  description?: string;
  /** Social share image — absolute URL or site-relative path. */
  image?: string;
  /** Open Graph type: 'website' for pages, 'article' for blog posts / case studies. */
  type?: 'website' | 'article';
  /** Keep this route out of search results. */
  noindex?: boolean;
};

/**
 * Single source of truth for per-page SEO: title, meta description, canonical
 * link, and Open Graph + Twitter card tags. Use once per page instead of a bare
 * <Helmet><title>. react-helmet-async dedupes by tag, so the page's values win
 * over the site-wide defaults set in RootLayout.
 */
export function Seo({ title, description, image, type = 'website', noindex }: SeoProps) {
  const { pathname } = useLocation();
  const url = canonicalUrl(pathname);
  const img = absoluteImageUrl(image);

  return (
    <Helmet>
      <title>{title}</title>
      {description ? <meta name="description" content={description} /> : null}
      <link rel="canonical" href={url} />
      {noindex ? <meta name="robots" content="noindex, nofollow" /> : null}

      <meta property="og:type" content={type} />
      <meta property="og:title" content={title} />
      {description ? <meta property="og:description" content={description} /> : null}
      <meta property="og:url" content={url} />
      {img ? <meta property="og:image" content={img} /> : null}

      <meta name="twitter:card" content={img ? 'summary_large_image' : 'summary'} />
      <meta name="twitter:title" content={title} />
      {description ? <meta name="twitter:description" content={description} /> : null}
      {img ? <meta name="twitter:image" content={img} /> : null}
    </Helmet>
  );
}

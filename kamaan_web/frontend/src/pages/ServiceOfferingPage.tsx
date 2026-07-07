import { Seo } from '@/components/Seo';
import { useEffect, useLayoutEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';
import { apiFetch } from '@/lib/api';
import {
  getRelatedServiceOfferings,
  getServiceOffering,
  getServiceOfferingPageContent,
  getServiceOfferingPath,
  type ServiceOffering,
} from '@/lib/serviceOfferings';
import { ServiceStoryPage } from '@/pages/ServiceStoryPage';
import { JsonLd } from '@/components/JsonLd';
import { serviceJsonLd, breadcrumbJsonLd } from '@/lib/structuredData';

async function fetchOffering(category: string, slug: string): Promise<ServiceOffering | null> {
  try {
    const data = await apiFetch<ServiceOffering>(
      `/api/service-offerings.php?category=${encodeURIComponent(category)}&slug=${encodeURIComponent(slug)}`,
    );
    if (data?.title) return data;
  } catch {
    /* fallback */
  }
  return getServiceOffering(category, slug) ?? null;
}

export function ServiceOfferingPage() {
  usePurgeSpaScrollOnUnmount();
  const { category = '', slug = '' } = useParams();
  const { data: offering, isLoading } = useQuery({
    queryKey: ['service-offering', category, slug],
    queryFn: () => fetchOffering(category, slug),
    enabled: Boolean(category && slug),
  });
  const relatedRows = offering ? getRelatedServiceOfferings(offering) : [];

  useEffect(() => {
    document.body.classList.add('services-page-body', 'service-offering-page-body');
    return () => {
      document.body.classList.remove('services-page-body', 'service-offering-page-body');
    };
  }, []);

  useLayoutEffect(() => {
    purgeSpaScrollSurface();
  }, [category, slug]);

  if (isLoading) {
    return (
      <main className="service-offering-page">
        <div className="service-offering-page__inner">
          <p className="service-offering-error">Loading…</p>
        </div>
      </main>
    );
  }

  if (!offering) {
    return (
      <main className="service-offering-page">
        <div className="service-offering-page__inner">
          <p className="service-offering-error">This service page could not be found.</p>
          <Link to="/services" className="service-offering-back">
            ← Back to Services
          </Link>
        </div>
      </main>
    );
  }

  const page = getServiceOfferingPageContent(offering);

  // Story-scroll template (new design) — used when the offering has story copy.
  if (page.story) {
    return <ServiceStoryPage offering={offering} story={page.story} related={relatedRows} />;
  }

  const eyebrow = offering.title.toUpperCase();

  return (
    <>
      <Seo title={`${offering.title} · Kamaan`} description={offering.summary} />
      <JsonLd
        data={[
          serviceJsonLd({
            name: offering.title,
            description: offering.summary,
            path: getServiceOfferingPath(offering),
            serviceType: offering.category,
          }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Services', path: '/services' },
            { name: offering.title, path: getServiceOfferingPath(offering) },
          ]),
        ]}
      />

      <main className="service-offering-page">
        <div className="service-offering-page__viewport">
          <div className="service-offering-page__inner">
          <header className="service-offering-hero reveal">
            <p className="service-offering-eyebrow">{eyebrow}</p>
            <h1 className="service-offering-headline">{page.headline}</h1>
            <div className="service-offering-sublines">
              {page.sublines.filter(Boolean).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            <Link to="/contact" className="service-offering-cta-primary">
              Start a Project <span aria-hidden="true">{'\u2197\uFE0E'}</span>
            </Link>
          </header>

          <section className="service-offering-pillars reveal" aria-label="How we deliver this service">
            {page.pillars.map((pillar) => (
              <article key={pillar.label} className="service-offering-pillar">
                <h2 className="service-offering-pillar__label">{pillar.label}</h2>
                <p className="service-offering-pillar__text">{pillar.description}</p>
              </article>
            ))}
          </section>

          {relatedRows.length > 0 ? (
            <section className="service-offering-related reveal" aria-label="Related services">
              <h2 className="service-offering-related__title">RELATED SERVICES</h2>
              <div className="service-offering-related__grid">
                {relatedRows.map((row) => (
                  <Link
                    key={getServiceOfferingPath(row.offering)}
                    to={getServiceOfferingPath(row.offering)}
                    className="service-offering-related__card"
                  >
                    <span className="service-offering-related__card-title">
                      {row.title ?? row.offering.slug.replace(/-/g, ' ')}
                    </span>
                    {row.summary ? (
                      <span className="service-offering-related__card-summary">{row.summary}</span>
                    ) : null}
                    <span className="service-offering-related__card-cta">Explore {'\u2197\uFE0E'}</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <Link to="/services" className="service-offering-back reveal">
            ← Back to Services
          </Link>
          </div>
        </div>
      </main>
    </>
  );
}

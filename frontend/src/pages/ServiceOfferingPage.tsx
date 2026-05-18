import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import {
  SERVICE_CATEGORY_LABELS,
  getOfferingsByCategory,
  getServiceOffering,
  getServiceOfferingPath,
  type ServiceCategory,
} from '@/lib/serviceOfferings';

const CATEGORY_IDS: Record<ServiceCategory, string> = {
  design: 'service-design',
  develop: 'service-develop',
  market: 'service-market',
  manage: 'service-manage',
};

export function ServiceOfferingPage() {
  usePurgeSpaScrollOnUnmount();
  const { category = '', slug = '' } = useParams();
  const offering = getServiceOffering(category, slug);
  const cat = offering?.category;
  const siblings = cat ? getOfferingsByCategory(cat).filter((o) => o.slug !== slug) : [];

  useEffect(() => {
    document.body.classList.add('services-page-body');
    return () => document.body.classList.remove('services-page-body');
  }, []);

  if (!offering) {
    return (
      <main className="service-offering-main">
        <p className="service-offering-error">This service page could not be found.</p>
        <Link to="/services" className="service-offering-back">
          ← Back to Services
        </Link>
      </main>
    );
  }

  const categoryLabel = SERVICE_CATEGORY_LABELS[offering.category];
  const servicesAnchor = `#${CATEGORY_IDS[offering.category]}`;

  return (
    <>
      <Helmet>
        <title>
          {offering.title} — {categoryLabel} — Kamaan
        </title>
        <meta name="description" content={offering.summary} />
      </Helmet>

      <main className="service-offering-main">
        <nav className="service-offering-nav" aria-label="Breadcrumb">
          <Link to="/services">Services</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/services${servicesAnchor}`}>{categoryLabel}</Link>
          <span aria-hidden="true">/</span>
          <span>{offering.title}</span>
        </nav>

        <header className="service-offering-hero reveal">
          <p className="service-offering-eyebrow">{categoryLabel}</p>
          <h1>{offering.title}</h1>
          <p className="service-offering-lead">{offering.intro}</p>
        </header>

        <div className="service-offering-body reveal">
          {offering.body.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </div>

        <section className="service-offering-deliverables reveal" aria-labelledby="deliverables-heading">
          <h2 id="deliverables-heading">What you get</h2>
          <ul>
            {offering.deliverables.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        {siblings.length > 0 ? (
          <section className="service-offering-related reveal" aria-labelledby="related-heading">
            <h2 id="related-heading">More in {categoryLabel}</h2>
            <div className="services-v2-fields service-offering-related-grid">
              {siblings.map((s) => (
                <Link key={s.slug} to={getServiceOfferingPath(s)} className="services-v2-field-btn">
                  {s.title}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <footer className="service-offering-cta reveal">
          <p>Ready to scope {offering.title.toLowerCase()}?</p>
          <div className="service-offering-cta-actions">
            <Link to="/contact" className="services-v2-contact-btn">
              Let&apos;s connect
            </Link>
            <Link to={`/services${servicesAnchor}`} className="service-offering-back">
              ← All {categoryLabel} services
            </Link>
          </div>
        </footer>
      </main>
    </>
  );
}

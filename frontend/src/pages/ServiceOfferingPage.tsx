import { Helmet } from 'react-helmet-async';
import { useEffect, useLayoutEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';
import {
  getRelatedServiceOfferings,
  getServiceOffering,
  getServiceOfferingPageContent,
  getServiceOfferingPath,
} from '@/lib/serviceOfferings';

export function ServiceOfferingPage() {
  usePurgeSpaScrollOnUnmount();
  const { category = '', slug = '' } = useParams();
  const offering = getServiceOffering(category, slug);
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
  const eyebrow = offering.title.toUpperCase();

  return (
    <>
      <Helmet>
        <title>
          {offering.title} — Kamaan
        </title>
        <meta name="description" content={offering.summary} />
      </Helmet>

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
              Start a Project <span aria-hidden="true">↗</span>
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
            <section className="service-offering-related reveal" aria-labelledby="related-heading">
              <h2 id="related-heading" className="service-offering-related__heading">
                RELATED SERVICES
              </h2>
              <div className="service-offering-related__grid">
                {relatedRows.map(({ offering: s, title, summary }) => {
                  const cardTitle = title ?? s.title;
                  const cardSummary = summary ?? s.summary;
                  const path = getServiceOfferingPath(s);
                  return (
                    <Link
                      key={`${s.category}-${s.slug}`}
                      to={path}
                      className="service-offering-related-card"
                      aria-label={`${cardTitle} — ${cardSummary}`}
                    >
                      <h3>{cardTitle}</h3>
                      <p>{cardSummary}</p>
                      <span className="service-offering-related-card__explore">
                        Explore <span aria-hidden="true">↗</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
              <div className="service-offering-related__cta">
                <Link to="/contact" className="service-offering-cta-primary">
                  Start a Project <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </section>
          ) : null}
          </div>

          <footer className="service-offering-footer" aria-label="Site footer">
            <div className="service-offering-footer__brand">
              <p className="service-offering-footer__logo">KAMAAN SOLUTIONS</p>
              <p className="service-offering-footer__tagline">
                We remove the gap between strategy, design, and launch.
              </p>
            </div>
            <div className="service-offering-footer__contact">
              <a href="mailto:hello@kamaansolutions.com">hello@kamaansolutions.com</a>
              <a href="https://kamaansolutions.com" target="_blank" rel="noopener noreferrer">
                kamaansolutions.com
              </a>
            </div>
            <nav className="service-offering-footer__nav" aria-label="Footer">
              <Link to="/services">Services</Link>
              <Link to="/works">Works</Link>
              <Link to="/contact">Contact</Link>
            </nav>
          </footer>
        </div>
      </main>
    </>
  );
}

import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { JsonLd } from '@/components/JsonLd';
import { serviceJsonLd, breadcrumbJsonLd } from '@/lib/structuredData';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import {
  getServiceOfferingPath,
  type ResolvedServiceRelated,
  type ServiceOffering,
  type ServiceStoryContent,
} from '@/lib/serviceOfferings';

type ServiceStoryPageProps = {
  offering: ServiceOffering;
  story: ServiceStoryContent;
  related: ResolvedServiceRelated[];
};

/**
 * Story-scroll service detail template: problem → why it happens → how we
 * fix it → life after launch → booking CTA. Sections fade in as they enter
 * the viewport (own observer — `.reveal` is force-disabled on /services).
 */
export function ServiceStoryPage({ offering, story, related }: ServiceStoryPageProps) {
  const { data: settings } = useSiteSettings();

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.story-reveal'));
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [offering.category, offering.slug]);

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

      <main className="service-story">
        <div className="service-story__inner">
          {/* 1 — The problem you feel */}
          <header className="service-story-hero">
            <p className="service-story-eyebrow service-story-hero__load" style={{ '--load': '0ms' } as React.CSSProperties}>
              {eyebrow}
            </p>
            <h1 className="service-story-headline service-story-hero__load" style={{ '--load': '140ms' } as React.CSSProperties}>
              {story.headline}
            </h1>
            <p className="service-story-lede service-story-hero__load" style={{ '--load': '300ms' } as React.CSSProperties}>
              {story.lede}
            </p>
            <div className="service-story-scrollhint service-story-hero__load" style={{ '--load': '460ms' } as React.CSSProperties} aria-hidden="true">
              <span className="service-story-scrollhint__arrow">↓</span>
              <span>Keep scrolling</span>
            </div>
          </header>

          {/* 2 — Sound familiar? */}
          <section className="service-story-section" aria-label={story.painLabel}>
            <p className="service-story-label story-reveal">{story.painLabel}</p>
            <div className="service-story-pains">
              {story.pains.map((pain, i) => (
                <article
                  key={pain.title}
                  className="service-story-pain story-reveal"
                  style={{ '--d': `${i * 110}ms` } as React.CSSProperties}
                >
                  <h2 className="service-story-pain__title">{pain.title}</h2>
                  <p className="service-story-pain__text">{pain.text}</p>
                </article>
              ))}
            </div>
          </section>

          {/* 3 — Why it happens */}
          <section className="service-story-section" aria-label={story.shiftLabel}>
            <p className="service-story-label story-reveal">{story.shiftLabel}</p>
            <h2 className="service-story-shift__title story-reveal">{story.shiftTitle}</h2>
            <div className="service-story-shift__body">
              {story.shiftParagraphs.map((text, i) => (
                <p key={text} className="story-reveal" style={{ '--d': `${i * 120}ms` } as React.CSSProperties}>
                  {text}
                </p>
              ))}
            </div>
          </section>

          {/* 4 — How we fix it */}
          <section className="service-story-section" aria-label={story.approachLabel}>
            <p className="service-story-label story-reveal">{story.approachLabel}</p>
            <ol className="service-story-steps">
              {story.steps.map((step, i) => (
                <li
                  key={step.title}
                  className="service-story-step story-reveal"
                  style={{ '--d': `${i * 90}ms` } as React.CSSProperties}
                >
                  <span className="service-story-step__num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="service-story-step__body">
                    <h3 className="service-story-step__title">{step.title}</h3>
                    <p className="service-story-step__text">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            {offering.deliverables.length > 0 ? (
              <div className="service-story-deliverables story-reveal">
                <p className="service-story-deliverables__label">{story.deliverablesLabel}</p>
                <ul className="service-story-deliverables__list">
                  {offering.deliverables.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          {/* 5 — Life after launch */}
          <section className="service-story-section" aria-label={story.afterLabel}>
            <p className="service-story-label story-reveal">{story.afterLabel}</p>
            <h2 className="service-story-after__title story-reveal">{story.afterTitle}</h2>
            <ul className="service-story-after__list">
              {story.afterItems.map((item, i) => (
                <li
                  key={item}
                  className="service-story-after__item story-reveal"
                  style={{ '--d': `${i * 110}ms` } as React.CSSProperties}
                >
                  <span className="service-story-after__tick" aria-hidden="true">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          {/* 6 — The invitation */}
          <section className="service-story-closing story-reveal" aria-label="Book a call">
            <h2 className="service-story-closing__title">{story.closingTitle}</h2>
            <p className="service-story-closing__text">{story.closingText}</p>
            <div className="service-story-closing__actions">
              <a
                className="service-story-cta"
                href={settings.booking_url}
                target="_blank"
                rel="noreferrer"
              >
                {story.ctaLabel} <span aria-hidden="true">{'↗︎'}</span>
              </a>
              <Link className="service-story-closing__alt" to="/contact">
                Prefer to write first? Contact us
              </Link>
            </div>
          </section>

          {/* Related services */}
          {related.length > 0 ? (
            <section className="service-story-related story-reveal" aria-label="Related services">
              <p className="service-story-label">Related services</p>
              <div className="service-story-related__grid">
                {related.map((row) => (
                  <Link
                    key={getServiceOfferingPath(row.offering)}
                    to={getServiceOfferingPath(row.offering)}
                    className="service-story-related__card"
                  >
                    <span className="service-story-related__card-title">
                      {row.title ?? row.offering.title}
                    </span>
                    {row.summary ?? row.offering.summary ? (
                      <span className="service-story-related__card-summary">
                        {row.summary ?? row.offering.summary}
                      </span>
                    ) : null}
                    <span className="service-story-related__card-cta">
                      Explore {'↗︎'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <Link to="/services" className="service-offering-back story-reveal">
            ← Back to Services
          </Link>
        </div>
      </main>
    </>
  );
}

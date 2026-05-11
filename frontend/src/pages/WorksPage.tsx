import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useEffect, useMemo } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { apiFetch, type WorksProject } from '@/lib/api';

export function WorksPage() {
  usePurgeSpaScrollOnUnmount();
  useEffect(() => {
    document.body.classList.add('works-page-body');
    return () => document.body.classList.remove('works-page-body');
  }, []);

  const { data: items } = useQuery({
    queryKey: ['works-projects'],
    queryFn: () => apiFetch<WorksProject[]>('/api/works-projects.php'),
  });

  const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('kamaan:works-rendered'));
  }, [list]);

  return (
    <>
      <Helmet>
        <title>Our Work — Kamaan</title>
      </Helmet>
      <main className="works-page-main">
        <div className="works-section works-page">
          <div className="works-header reveal">
            <div className="works-heading-copy">
              <p className="works-eyebrow">Selected case studies</p>
              <h1 className="works-title">Our Work</h1>
              <p className="works-header-sub">
                A curated mix of brand, product, and growth-focused design work across early teams and scaling businesses.
              </p>
            </div>
            <div className="works-filter-wrap">
              <label htmlFor="works-industry" className="works-filter-label">
                Industry
              </label>
              <select id="works-industry" className="works-filter" aria-label="Filter by industry" defaultValue="all">
                <option value="all">All</option>
                <option value="sport">Sport</option>
                <option value="ecommerce">E-commerce</option>
                <option value="saas">SaaS</option>
                <option value="beauty">Beauty & Wellness</option>
                <option value="finance">Finance</option>
                <option value="telecom">Telecom</option>
                <option value="interior">Interior</option>
                <option value="water">Beverage</option>
              </select>
            </div>
          </div>
          <p className="works-scroll-hint reveal">Explore case studies</p>
          <div className="works-scroll-viewport reveal">
            <div className="works-page-grid">
              {list.map((it) => {
                  const slug = String(it.slug || '').trim();
                  const title = String(it.title || '').trim();
                  if (!slug || !title) return null;
                  const cats = String(it.categories || '').trim();
                  const mediaType = String(it.main_media_type || 'image');
                  const mediaUrl = String(it.main_media_url || '').trim() || '/media/showreel-120fps.mp4';
                  return (
                    <Link
                      key={slug}
                      to={`/case-study/${encodeURIComponent(slug)}`}
                      className="works-card is-visible"
                      data-industry={String(it.industry || 'all').trim().toLowerCase()}
                    >
                      {mediaType === 'video' ? (
                        <div className="works-card-image works-card-video-wrap">
                          <video className="works-card-video" muted preload="metadata" playsInline poster="">
                            <source src={mediaUrl} type="video/mp4" />
                          </video>
                        </div>
                      ) : (
                        <div className="works-card-image">
                          <img src={mediaUrl} alt={title} />
                        </div>
                      )}
                      <h2 className="works-card-title">{title}</h2>
                      <p className="works-card-categories">{cats || '—'}</p>
                    </Link>
                  );
                })}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

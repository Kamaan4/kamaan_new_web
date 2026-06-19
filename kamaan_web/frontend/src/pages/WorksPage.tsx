import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useEffect, useMemo, useState } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { WorksPlaygroundCard } from '@/components/WorksPlaygroundCard';
import { WorksPlaygroundSkeleton } from '@/components/WorksPlaygroundSkeleton';
import { apiFetch, type WorksProject } from '@/lib/api';

export function WorksPage() {
  usePurgeSpaScrollOnUnmount();
  const [industry, setIndustry] = useState('all');

  useEffect(() => {
    document.body.classList.add('works-page-body', 'works-playground-body');
    return () => {
      document.body.classList.remove('works-page-body', 'works-playground-body');
    };
  }, []);

  const { data: items, isPending } = useQuery({
    queryKey: ['works-projects'],
    queryFn: () => apiFetch<WorksProject[]>('/api/works-projects.php'),
  });

  const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);

  const filtered = useMemo(() => {
    if (industry === 'all') return list;
    return list.filter((it) => String(it.industry || '').trim().toLowerCase() === industry);
  }, [list, industry]);

  useEffect(() => {
    if (isPending || !filtered.length) return;
    window.dispatchEvent(new CustomEvent('kamaan:works-rendered'));
  }, [filtered, isPending]);

  return (
    <>
      <Helmet>
        <title>Our Work · Kamaan</title>
      </Helmet>
      <main className="works-page-main works-playground-main">
        <div className="works-section works-page works-playground">
          <header className="works-playground-hero reveal">
            <h1 className="works-playground-title">Our Work</h1>
            <div className="works-playground-meta">
              <p className="works-header-sub">
                A curated mix of brand, product, and growth-focused design work across early teams and scaling
                businesses.
              </p>
              <div className="works-filter-wrap">
                <label htmlFor="works-industry" className="works-filter-label">
                  Industry
                </label>
                <select
                  id="works-industry"
                  className="works-filter"
                  aria-label="Filter by industry"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                >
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
          </header>

          <p className="works-playground-section-label reveal">Explore case studies</p>

          <div className="works-playground-grid">
            {isPending ? (
              <WorksPlaygroundSkeleton count={4} />
            ) : (
              filtered.map((it) => {
                const slug = String(it.slug || '').trim();
                const title = String(it.title || '').trim();
                const mediaUrl = String(it.main_media_url || '').trim();
                if (!slug || !title || !mediaUrl) return null;
                return (
                  <WorksPlaygroundCard
                    key={slug}
                    slug={slug}
                    title={title}
                    categories={String(it.categories || '').trim() || undefined}
                    mediaType={String(it.main_media_type || 'image')}
                    mediaUrl={mediaUrl}
                    industry={String(it.industry || 'all').trim().toLowerCase()}
                  />
                );
              })
            )}
            {!isPending && filtered.length === 0 && list.length > 0 && (
              <p style={{ gridColumn: '1/-1', opacity: 0.5, fontFamily: 'var(--brand-font-body)' }}>
                No projects in this category yet.
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

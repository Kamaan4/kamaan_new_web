import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useEffect, useMemo, useState } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { WorksPlaygroundCard } from '@/components/WorksPlaygroundCard';
import { WorksPlaygroundSkeleton } from '@/components/WorksPlaygroundSkeleton';
import { apiFetch, type WorksProject } from '@/lib/api';
import {
  WORKS_TYPES,
  emptyWorksTypeRecord,
  parseWorksTypes,
  projectMatchesTypeFilter,
  worksTypesFromRecord,
  type WorksTypeValue,
} from '@/lib/worksTypes';

export function WorksPage() {
  usePurgeSpaScrollOnUnmount();
  const [typeFilters, setTypeFilters] = useState<Record<WorksTypeValue, boolean>>(
    emptyWorksTypeRecord,
  );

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
  const selectedTypes = useMemo(() => worksTypesFromRecord(typeFilters), [typeFilters]);

  const filtered = useMemo(() => {
    return list.filter((it) =>
      projectMatchesTypeFilter(String(it.industry || ''), selectedTypes),
    );
  }, [list, selectedTypes]);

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
              <fieldset className="works-filter-wrap works-filter-fieldset">
                <legend className="works-filter-label">Type</legend>
                <div className="works-filter-checks" role="group" aria-label="Filter by type">
                  {WORKS_TYPES.map((t) => (
                    <label key={t.value} className="works-filter-check">
                      <input
                        type="checkbox"
                        checked={typeFilters[t.value]}
                        onChange={(e) =>
                          setTypeFilters((current) => ({
                            ...current,
                            [t.value]: e.target.checked,
                          }))
                        }
                      />
                      <span>{t.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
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
                const types = parseWorksTypes(String(it.industry || ''));
                return (
                  <WorksPlaygroundCard
                    key={slug}
                    slug={slug}
                    title={title}
                    categories={String(it.categories || '').trim() || undefined}
                    mediaType={String(it.main_media_type || 'image')}
                    mediaUrl={mediaUrl}
                    types={types.length ? types : ['design']}
                  />
                );
              })
            )}
            {!isPending && filtered.length === 0 && list.length > 0 && (
              <p style={{ gridColumn: '1/-1', opacity: 0.5, fontFamily: 'var(--brand-font-body)' }}>
                No projects match the selected types.
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

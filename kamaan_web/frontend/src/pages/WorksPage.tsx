import { useQuery } from '@tanstack/react-query';
import { Seo } from '@/components/Seo';
import { useEffect, useMemo, useState } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { WorksPlaygroundCard } from '@/components/WorksPlaygroundCard';
import { WorksPlaygroundSkeleton } from '@/components/WorksPlaygroundSkeleton';
import { WorksTypeFilterDropdown } from '@/components/WorksTypeFilterDropdown';
import { apiFetch, type WorksProject } from '@/lib/api';
import { useLocale } from '@/lib/locale';
import {
  emptyWorksTypeRecord,
  parseWorksTypes,
  projectMatchesTypeFilter,
  worksTypesFromRecord,
  type WorksTypeValue,
} from '@/lib/worksTypes';

export function WorksPage() {
  usePurgeSpaScrollOnUnmount();
  const de = useLocale() === 'de';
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
      {de ? (
        <Seo
          title="Unsere Projekte · Kamaan"
          description="Ausgewählte Fallstudien aus Branding, Produktdesign, Entwicklung und Marketing für wachsende Unternehmen."
        />
      ) : (
        <Seo
          title="Our Work · Kamaan"
          description="Selected case studies in brand, product, and growth-focused design, development, and marketing for scaling businesses."
        />
      )}
      <main className="works-page-main works-playground-main">
        <div className="works-section works-page works-playground">
          <header className="works-playground-hero reveal">
            <h1 className="works-playground-title">{de ? 'Unsere Projekte' : 'Our Work'}</h1>
            <div className="works-playground-meta">
              <p className="works-header-sub">
                {de
                  ? 'Eine kuratierte Auswahl an Marken-, Produkt- und Wachstumsprojekten – für junge Teams ebenso wie für wachsende Unternehmen.'
                  : 'A curated mix of brand, product, and growth-focused design work across early teams and scaling businesses.'}
              </p>
              <WorksTypeFilterDropdown value={typeFilters} onChange={setTypeFilters} />
            </div>
          </header>

          <p className="works-playground-section-label reveal">
            {de ? 'Fallstudien entdecken' : 'Explore case studies'}
          </p>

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
                    comingSoon={Number(it.coming_soon) === 1}
                  />
                );
              })
            )}
            {!isPending && filtered.length === 0 && list.length > 0 && (
              <p style={{ gridColumn: '1/-1', opacity: 0.5, fontFamily: 'var(--brand-font-body)' }}>
                {de ? 'Keine Projekte passen zu den gewählten Kategorien.' : 'No projects match the selected types.'}
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

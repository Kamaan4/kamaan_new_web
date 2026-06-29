import { useQuery } from '@tanstack/react-query';
import { Seo } from '@/components/Seo';
import { useEffect, useMemo } from 'react';
import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';
import { WorksPlaygroundSkeleton } from '@/components/WorksPlaygroundSkeleton';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { apiFetch } from '@/lib/api';
import { tmAsset } from '@/pages/team-marketing/teamMarketingAssets';

type TeamPageMember = {
  id: string;
  image_url: string;
  alt_text?: string;
  member_name: string;
  member_role?: string;
  is_active?: boolean | number;
};

type TeamPagePayload = {
  members?: TeamPageMember[];
};

const AUBI_HREF = '/team/aubi';

const FALLBACK_MEMBERS: TeamPageMember[] = [
  {
    id: 'aubi',
    image_url: tmAsset('/images/hero-photo.png'),
    member_name: 'Aubi Khan',
    member_role: 'Founder · Operator · Builder',
  },
];

export function TeamPage() {
  usePurgeSpaScrollOnUnmount();

  useEffect(() => {
    document.body.classList.add('works-page-body', 'works-playground-body');
    return () => {
      document.body.classList.remove('works-page-body', 'works-playground-body');
    };
  }, []);

  const { data, isPending, isError } = useQuery({
    queryKey: ['team-page'],
    queryFn: () => apiFetch<TeamPagePayload>('/api/team-page.php'),
  });

  const members = useMemo(() => {
    if (isPending) return [];
    const rows = Array.isArray(data?.members) ? data.members : [];
    const active = rows.filter(
      (m) =>
        m.is_active !== false &&
        m.is_active !== 0 &&
        String(m.image_url || '').trim() &&
        String(m.member_name || '').trim(),
    );
    if (active.length) return active;
    return isError ? FALLBACK_MEMBERS : [];
  }, [data, isPending, isError]);

  useEffect(() => {
    if (!members.length) return;
    window.dispatchEvent(new CustomEvent('kamaan:works-rendered'));
  }, [members]);

  return (
    <>
      <Seo
        title="Team · Kamaan"
        description="Meet the Kamaan team — the designers, developers, and marketers behind the work."
      />
      <main className="works-page-main works-playground-main">
        <div className="works-section works-page works-playground">
          <header className="works-playground-hero reveal">
            <h1 className="works-playground-title">Our Team</h1>
            <div className="works-playground-meta">
              <p className="works-header-sub">
                Founders, operators, and builders behind Kamaan, the people who turn strategy into shipped work.
              </p>
            </div>
          </header>

          <p className="works-playground-section-label reveal">Meet the team</p>

          <div className="works-playground-grid">
            {isPending ? (
              <WorksPlaygroundSkeleton count={4} />
            ) : (
              members.map((member, index) => {
                const name = String(member.member_name || '').trim();
                const image = String(member.image_url || '').trim();
                if (!name || !image) return null;
                const role = String(member.member_role || '').trim();
                return (
                  <PlaygroundHoverCard
                    key={String(member.id)}
                    to={index === 0 ? AUBI_HREF : undefined}
                    title={name}
                    categories={role || undefined}
                    mediaType="image"
                    mediaUrl={image}
                  />
                );
              })
            )}
          </div>
        </div>
      </main>
    </>
  );
}

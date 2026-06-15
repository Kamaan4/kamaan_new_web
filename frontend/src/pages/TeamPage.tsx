import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useEffect, useMemo } from 'react';
import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { apiFetch } from '@/lib/api';
import { tmAsset } from '@/pages/team-marketing/teamMarketingAssets';

type TeamIntroMember = {
  id: string;
  image_url: string;
  alt_text?: string;
  member_name: string;
  member_role?: string;
  profile_url?: string;
};

type TeamIntroPayload = {
  members?: TeamIntroMember[];
};

const FOUNDER_FALLBACK = {
  title: 'Aubi Khan',
  role: 'Founder · Operator · Builder',
  image: tmAsset('/images/hero-photo.png'),
};

export function TeamPage() {
  usePurgeSpaScrollOnUnmount();

  useEffect(() => {
    document.body.classList.add('works-page-body', 'works-playground-body');
    return () => {
      document.body.classList.remove('works-page-body', 'works-playground-body');
    };
  }, []);

  const { data } = useQuery({
    queryKey: ['team-intro'],
    queryFn: () => apiFetch<TeamIntroPayload>('/api/team-intro.php'),
  });

  const members = useMemo(() => {
    const rows = Array.isArray(data?.members) ? data.members : [];
    const active = rows.filter((m) => String(m.image_url || '').trim() && String(m.member_name || '').trim());
    if (active.length) return active;
    return [
      {
        id: 'founder',
        image_url: FOUNDER_FALLBACK.image,
        member_name: FOUNDER_FALLBACK.title,
        member_role: FOUNDER_FALLBACK.role,
        profile_url: '/team/founder',
      },
    ];
  }, [data]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('kamaan:works-rendered'));
  }, [members]);

  return (
    <>
      <Helmet>
        <title>Team — Kamaan</title>
      </Helmet>
      <main className="works-page-main works-playground-main">
        <div className="works-section works-page works-playground">
          <header className="works-playground-hero reveal">
            <h1 className="works-playground-title">Our Team</h1>
            <div className="works-playground-meta">
              <p className="works-header-sub">
                Founders, operators, and builders behind Kamaan — the people who turn strategy into shipped work.
              </p>
            </div>
          </header>

          <p className="works-playground-section-label reveal">Meet the team</p>

          <div className="works-playground-grid">
            {members.map((member) => {
              const name = String(member.member_name || '').trim();
              const image = String(member.image_url || '').trim();
              if (!name || !image) return null;
              const role = String(member.member_role || '').trim();
              const href = String(member.profile_url || '').trim() || undefined;
              return (
                <PlaygroundHoverCard
                  key={String(member.id)}
                  to={href}
                  title={name}
                  categories={role || undefined}
                  mediaType="image"
                  mediaUrl={image}
                />
              );
            })}
          </div>
        </div>
      </main>
    </>
  );
}

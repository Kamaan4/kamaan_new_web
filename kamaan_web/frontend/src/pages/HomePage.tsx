import { useEffect, useMemo, useRef, useState } from 'react';
import { Seo } from '@/components/Seo';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { apiFetch, type OurWorksGalleryPayload, type TrustedFoundersPayload, type WorksProject } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { worksDetailPath } from '@/lib/slugify';
import { ExpertiseSection } from '@/components/ExpertiseSection';
import { HomeAudienceSection, HomeFaqSection } from '@/components/HomeAudienceSections';
import { OurWorksGallerySection } from '@/components/OurWorksGallerySection';
import { SiteCta } from '@/components/SiteCta';
import { TrustedFoundersSection } from '@/components/TrustedFoundersSection';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { trackBookCallClick } from '@/lib/analytics';
import { useLocale } from '@/lib/locale';
import { DE } from '@/i18n/de';

const ORBIT_CARD_COUNT = 10;

/**
 * See more orbit: **client logos only** when `SEE_MORE_LOGO_COUNT` is greater than 0.
 * Dev/prod URLs are `/media/...` — static files from `frontend/public/media/`; admin uploads from `kamaan_web/media/`.
 *
 * Files are expected as **`Logo-01 (1).svg` … `Logo-NN (1).svg`** (two-digit index, space, Windows-style `(1)` before the extension).
 * Tweak `SEE_MORE_LOGO_BEFORE_EXT` if your copy omits the space (`'(1)'`) or uses another suffix.
 *
 * Use **one orbit tile per file** (`SEE_MORE_LOGO_COUNT` tiles).
 *
 * **Crest (+ optional pair):** set `SEE_MORE_LOGO_INDEX_DENTARIA` / `SEE_MORE_LOGO_INDEX_CREST` (1-based, must be in the pool).
 * They are placed in **consecutive** slots first when both are set. Use `SEE_MORE_LOGO_EXCLUDE` to drop files (Logo-04 is excluded).
 *
 * Override the ring with `SEE_MORE_LOGO_SLOT_ORDER` (length = pool size, values from the pool), or set
 * `SEE_MORE_LOGO_COUNT` to `0` for portfolio thumbnails from works API.
 */
/** 1-based `Logo-NN` files to skip on the ring (e.g. `4` → no `Logo-04`). */
const SEE_MORE_LOGO_EXCLUDE: readonly number[] = [4];
const SEE_MORE_LOGO_POOL = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !SEE_MORE_LOGO_EXCLUDE.includes(n));
const SEE_MORE_LOGO_COUNT = SEE_MORE_LOGO_POOL.length;
/** Optional subfolder under `frontend/public/media/`, e.g. `clients/` → `/media/clients/Logo-01 (1).svg` */
const SEE_MORE_LOGO_PREFIX = '';
/** File extension for orbit logos (`png`, `webp`, `svg`, …). */
const SEE_MORE_LOGO_EXT = 'svg';
/**
 * Inserted after `Logo-NN` and before `.<ext>`, e.g. `' (1)'` → `Logo-03 (1).svg`.
 */
const SEE_MORE_LOGO_BEFORE_EXT = ' (1)';
/**
 * 1-based indices for `Logo-NN…` that must sit **next to each other** on the ring (no other logo between them
 * on the short arc). They are emitted first as `[first, second, …rest]` so slot 0 and slot 1 are always that pair.
 * Set either to `0` to skip and use `SEE_MORE_LOGO_SLOT_ORDER` or natural `1…N`.
 */
/** Set to `0` when that logo is excluded from `SEE_MORE_LOGO_POOL`. */
const SEE_MORE_LOGO_INDEX_DENTARIA = 0;
const SEE_MORE_LOGO_INDEX_CREST = 5;
/**
 * Clockwise slot order (values must be in `SEE_MORE_LOGO_POOL`). `null` = pair-leading or pool order.
 */
const SEE_MORE_LOGO_SLOT_ORDER: readonly number[] | null = [5, 1, 2, 3, 6, 7, 8, 9];

type WeSolveCard = {
  number: string;
  headline: string;
  body: string;
  strikes: readonly string[];
};

const WE_SOLVE_CARDS: readonly WeSolveCard[] = [
  {
    number: '01',
    headline: 'No design team? → We build yours, on demand.',
    body: 'Senior designers embedded in your workflow, no hiring, no overhead.',
    strikes: ['Recruitment delays', 'Onboarding cycles', 'Inconsistent output'],
  },
  {
    number: '02',
    headline: 'Dev and design out of sync? → One team, one handoff.',
    body: 'Design and development under one roof, so nothing gets lost between the two.',
    strikes: ['Broken briefs', 'Misread mockups', 'Rework cycles'],
  },
  {
    number: '03',
    headline: 'Ads spending but not converting? → Strategy before spend.',
    body: 'We build the funnel, the creative, and the targeting before a single dollar goes live.',
    strikes: ['Wasted ad budget', 'Low ROAS', 'No clear attribution'],
  },
  {
    number: '04',
    headline: 'Brand that blends in? → Identity that commands attention.',
    body: 'Distinct visuals and tone that make your market stop, look, and remember.',
    strikes: ['Generic logo', 'Forgettable style', 'Zero recognition'],
  },
];

function weSolveCollapsedHeadline(headline: string): string {
  const splitAt = headline.indexOf(' → ');
  return splitAt >= 0 ? headline.slice(0, splitAt) : headline;
}

function seeMoreLogoUrl(index1Based: number): string {
  const ext = SEE_MORE_LOGO_EXT.replace(/^\./, '');
  const nn = String(index1Based).padStart(2, '0');
  const filename = `Logo-${nn}${SEE_MORE_LOGO_BEFORE_EXT}.${ext}`;
  const prefix = SEE_MORE_LOGO_PREFIX.replace(/^\/+|\/+$/g, '');
  const pathRest = prefix ? `${prefix}/${filename}` : filename;
  const encoded = pathRest.split('/').map((seg) => encodeURIComponent(seg)).join('/');
  return `/media/${encoded}`;
}

function defaultSeeMoreLogoSlotOrder(): number[] {
  return [...SEE_MORE_LOGO_POOL];
}

/**
 * `first` and `second` are placed in orbit slots **0 and 1** (always neighbours on the circle). Remaining logos
 * follow in ascending numeric order so the rest of the ring stays predictable.
 */
function seeMoreLogoOrderPairLeading(pool: readonly number[], first: number, second: number): number[] {
  if (
    first < 1 ||
    second < 1 ||
    first === second ||
    !pool.includes(first) ||
    !pool.includes(second)
  ) {
    return defaultSeeMoreLogoSlotOrder();
  }
  const others = pool.filter((x) => x !== first && x !== second);
  others.sort((a, b) => a - b);
  return [first, second, ...others];
}

function resolvedSeeMoreLogoSlotOrder(): number[] {
  const pool = SEE_MORE_LOGO_POOL;
  const n = pool.length;
  const seq = SEE_MORE_LOGO_SLOT_ORDER;
  if (seq && seq.length === n) {
    const ok = seq.every((v) => pool.includes(v));
    if (ok) return [...seq];
  }
  if (
    SEE_MORE_LOGO_INDEX_DENTARIA > 0 &&
    SEE_MORE_LOGO_INDEX_CREST > 0 &&
    pool.includes(SEE_MORE_LOGO_INDEX_DENTARIA) &&
    pool.includes(SEE_MORE_LOGO_INDEX_CREST)
  ) {
    return seeMoreLogoOrderPairLeading(pool, SEE_MORE_LOGO_INDEX_DENTARIA, SEE_MORE_LOGO_INDEX_CREST);
  }
  return defaultSeeMoreLogoSlotOrder();
}

type OrbitItem =
  | {
      key: string;
      kind: 'work';
      slug: string;
      title: string;
      mediaType: string;
      url: string;
    }
  | { key: string; kind: 'fallback'; url: string; alt?: string };

function buildOrbitItems(works: WorksProject[] | undefined): OrbitItem[] {
  if (SEE_MORE_LOGO_COUNT > 0) {
    const order = resolvedSeeMoreLogoSlotOrder();
    return order.map((idx, i) => ({
      key: `see-more-logo-slot-${i}-Logo-${String(idx).padStart(2, '0')}`,
      kind: 'fallback' as const,
      url: seeMoreLogoUrl(idx),
      alt: `Client logo ${String(idx).padStart(2, '0')}`,
    }));
  }

  const list = Array.isArray(works) ? works : [];
  const fromApi: OrbitItem[] = list
    .filter((w) => String(w.slug || '').trim() && String(w.main_media_url || '').trim())
    .slice(0, ORBIT_CARD_COUNT)
    .map((w, i) => ({
      key: `work-${String(w.slug)}-${i}`,
      kind: 'work' as const,
      slug: String(w.slug).trim(),
      title: String(w.title || w.slug).trim(),
      mediaType: String(w.main_media_type || 'image'),
      url: resolveMediaUrl(String(w.main_media_url).trim()),
    }));
  const out: OrbitItem[] = [...fromApi];
  let w = 0;
  while (out.length < ORBIT_CARD_COUNT && fromApi.length > 0) {
    const src = fromApi[w % fromApi.length];
    out.push({
      key: `fallback-pad-${w}`,
      kind: 'fallback',
      url: src.url,
    });
    w += 1;
  }
  return out.slice(0, ORBIT_CARD_COUNT);
}

/** Fixed px width so `grid-template-columns` can interpolate smoothly (clamp/fr mix snaps). */
const WE_SOLVE_COLLAPSED_PX = 160;

function WeSolveSection() {
  const de = useLocale() === 'de';
  const cards: readonly WeSolveCard[] = de ? DE.weSolveCards : WE_SOLVE_CARDS;
  const [active, setActive] = useState(0);
  const gridTemplateColumns = cards.map((_, i) =>
    i === active ? 'minmax(0, 1fr)' : `${WE_SOLVE_COLLAPSED_PX}px`,
  ).join(' ');

  return (
    <section className="we-solve-section" aria-labelledby="we-solve-title">
      <h2 id="we-solve-title" className="we-solve-title reveal">
        {de ? DE.home.weSolve : 'We solve'}
      </h2>
      <div
        className="we-solve-grid reveal"
        style={{ gridTemplateColumns }}
      >
        {cards.map((card, index) => {
          const isExpanded = active === index;
          return (
            <button
              key={card.number}
              type="button"
              className={`we-solve-card${isExpanded ? ' is-expanded' : ''}`}
              aria-expanded={isExpanded}
              onClick={() => setActive(index)}
            >
              <span className="we-solve-card__number" aria-hidden="true">
                {card.number}
              </span>
              <p className="we-solve-card__headline">
                <span className="we-solve-card__headline-full">{card.headline}</span>
                <span className="we-solve-card__headline-short">{weSolveCollapsedHeadline(card.headline)}</span>
              </p>
              <div className="we-solve-card__detail" aria-hidden={!isExpanded}>
                <p className="we-solve-card__body">{card.body}</p>
                <p className="we-solve-card__strikes">
                  {card.strikes.map((item) => (
                    <s key={item}>{item}</s>
                  ))}
                </p>
              </div>
              <span className="we-solve-card__arrow" aria-hidden={isExpanded}>
                {/* U+FE0E forces the plain text glyph so iOS doesn't render ↘ as a color emoji. */}
                {'\u2198\uFE0E'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function TickerItems() {
  return (
    <>
      <span>Helvetic Padel Series</span>
      <span className="dot">·</span>
      <span>Digital Aura</span>
      <span className="dot">·</span>
      <span>Maraya Rituals</span>
      <span className="dot">·</span>
      <span>Amena</span>
      <span className="dot">·</span>
      <span>Interior Moderna</span>
      <span className="dot">·</span>
      <span>Wasssl</span>
      <span className="dot">·</span>
      <span>Shaal</span>
      <span className="dot">·</span>
      <span>EbbnFlow</span>
      <span className="dot">·</span>
    </>
  );
}

export function HomePage() {
  usePurgeSpaScrollOnUnmount();
  const { data: siteSettings } = useSiteSettings();
  const navigate = useNavigate();
  const de = useLocale() === 'de';
  const tickerTrackRef = useRef<HTMLDivElement>(null);

  const { data: ourWorksGallery } = useQuery({
    queryKey: ['our-works-gallery'],
    queryFn: () => apiFetch<OurWorksGalleryPayload>('/api/our-works-gallery.php'),
  });
  const { data: worksProjects } = useQuery({
    queryKey: ['works-projects'],
    queryFn: () => apiFetch<WorksProject[]>('/api/works-projects.php'),
  });
  const { data: trustedFounders } = useQuery({
    queryKey: ['trusted-founders'],
    queryFn: () => apiFetch<TrustedFoundersPayload>('/api/trusted-founders.php'),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  // German site uses its own wording; the stat is the same figure as the CMS line ("40+ founders").
  const trustedTitle = de ? DE.home.trustedTitle : trustedFounders?.settings?.main_title?.trim() ?? '';
  const trustedStat = de ? DE.home.trustedStat : trustedFounders?.settings?.stat_line?.trim() ?? '';
  const trustedFounderVideos = useMemo(() => {
    const videos = trustedFounders?.videos ?? [];
    return videos
      .map((row) => {
        const raw = String(row.video_url ?? '').trim();
        if (!raw) return null;
        const poster = String(row.poster_url ?? '').trim();
        return {
          slot: Number(row.slot),
          src: resolveMediaUrl(raw),
          label: String(row.label ?? '').trim(),
          poster: poster ? resolveMediaUrl(poster) : '',
        };
      })
      .filter(
        (row): row is { slot: number; src: string; label: string; poster: string } =>
          row !== null && row.slot >= 1,
      )
      .sort((a, b) => a.slot - b.slot);
  }, [trustedFounders]);
  const orbitItems = useMemo(() => buildOrbitItems(worksProjects), [worksProjects]);
  const orbitItemsKey = useMemo(() => orbitItems.map((i) => i.key).join('|'), [orbitItems]);
  const prevOrbitItemsKey = useRef<string | null>(null);

  useEffect(() => {
    if (prevOrbitItemsKey.current === null) {
      prevOrbitItemsKey.current = orbitItemsKey;
      return;
    }
    if (prevOrbitItemsKey.current === orbitItemsKey) return;
    prevOrbitItemsKey.current = orbitItemsKey;
    document.dispatchEvent(new CustomEvent('kamaan:see-more-orbit-items'));
  }, [orbitItemsKey]);

  useEffect(() => {
    const track = tickerTrackRef.current;
    if (!track) return;
    let dispose: (() => void) | null = null;
    let cancelled = false;
    void import('@/motion/tickerMarquee').then((m) => {
      if (cancelled) return;
      dispose = m.initTickerMarquee(track);
    });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return (
    <>
      <Seo
        title={de ? DE.home.seoTitle : 'Full-Service Digital Agency for Brands & Startups | Kamaan'}
        description={
          de
            ? siteSettings.seo_default_description
            : 'Kamaan is a full-service digital agency for brands and startups: branding, web design, development and marketing in one team. Book an intro call.'
        }
        image={siteSettings.seo_og_image_url || undefined}
      />
      <div className="sidebar" role="navigation" aria-label={de ? 'Seitenbereiche' : 'Page sections'}>
        {(de ? DE.home.sections : ['Hero section', 'Expertise section', 'Works section', 'Services section', 'Team section']).map(
          (label, i) => (
            <button key={label} type="button" className={`sidebar-dot${i === 0 ? ' active' : ''}`} aria-label={label} />
          ),
        )}
      </div>

      <section className="hero">
        <h1 className="reveal">
          {de
            ? siteSettings.home_hero_title.split('©').map((part, i) => {
                if (i === 0) return <span key={i}>{part}</span>;
                // Glue the © circle to the letters right after it ("©reative"), so a
                // narrow phone screen can't break the line between them. A soft
                // hyphen (­) in the copy is still allowed to break the word.
                const glued = part.match(/^[^\s­]*/)?.[0] ?? '';
                return (
                  <span key={i}>
                    <span className="hero-nowrap">
                      <span className="copyright-c">©</span>
                      {glued}
                    </span>
                    {part.slice(glued.length)}
                  </span>
                );
              })
            : 'Full-service digital agency for brands that want to scale'}
        </h1>

        <div className="ticker-wrap reveal">
          <div className="ticker-track" ref={tickerTrackRef}>
            <div className="ticker-set">
              <TickerItems />
            </div>
            <div className="ticker-set" aria-hidden="true">
              <TickerItems />
            </div>
            <div className="ticker-set" aria-hidden="true">
              <TickerItems />
            </div>
            <div className="ticker-set" aria-hidden="true">
              <TickerItems />
            </div>
          </div>
        </div>

        <p className="reveal">{siteSettings.home_hero_subcopy}</p>

        <a
          href={siteSettings.home_hero_cta_url}
          target="_blank"
          rel="noopener noreferrer"
          className="hero-cta reveal"
          onClick={() => trackBookCallClick('home_hero')}
        >
          {siteSettings.home_hero_cta_label}
          <span className="icon">📞</span>
        </a>
      </section>

      <ExpertiseSection />

      <OurWorksGallerySection slots={ourWorksGallery?.slots ?? []} />

      <section
        className="work-see-more-spacer"
        aria-hidden="true"
        data-work-see-more-gap
      />

      <section className="see-more-section" aria-label={de ? DE.home.seeMoreLabel : 'See more work'}>
        <div className="see-more-stage">
          <div
            className={
              SEE_MORE_LOGO_COUNT > 0 ? 'see-more-orbit see-more-orbit--client-logos' : 'see-more-orbit'
            }
          >
            <div className="orbit-track">
              {orbitItems.map((item) => (
                <div key={item.key} className="orbit-card">
                  {item.kind === 'work' ? (
                    <Link
                      to={(de ? '/de' : '') + worksDetailPath(item.slug)}
                      className="orbit-card__link"
                      title={item.title}
                    >
                      <div className="orbit-card__inner">
                        {item.mediaType === 'video' ? (
                          <video
                            className="orbit-card__img"
                            muted
                            playsInline
                            preload="metadata"
                            loop
                            aria-label={item.title}
                          >
                            <source src={item.url} type="video/mp4" />
                          </video>
                        ) : (
                          <img
                            src={item.url}
                            alt={item.title}
                            className="orbit-card__img"
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                      </div>
                    </Link>
                  ) : (
                    <div className="orbit-card__inner">
                      <img
                        src={item.url}
                        alt={item.alt ?? ''}
                        className="orbit-card__img"
                        loading="eager"
                        decoding="sync"
                        width={240}
                        height={240}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button
              className="spinning-cta"
              type="button"
              aria-label={de ? DE.home.seeMoreLabel : 'See more work'}
              onClick={() => navigate(de ? '/de/works' : '/works')}
            >
              <span className="center-text">
                {de ? DE.home.seeMore[0] : 'See more'}
                <br />
                {de ? DE.home.seeMore[1] : 'work'}
              </span>
            </button>
          </div>
        </div>
      </section>

      <section
        className="see-more-we-solve-spacer"
        aria-hidden="true"
        data-see-more-we-solve-handoff
      />

      <div className="we-solve-trusted-band">
        <WeSolveSection />

        <TrustedFoundersSection title={trustedTitle} stat={trustedStat} videos={trustedFounderVideos} />
      </div>

      {de ? null : (
        <>
          <HomeAudienceSection />
          <HomeFaqSection />
        </>
      )}

      <SiteCta />
    </>
  );
}


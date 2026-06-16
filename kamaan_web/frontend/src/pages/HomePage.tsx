import type { CSSProperties } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { apiFetch, type TrustedFoundersPayload, type WorksProject } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { TRUSTED_FOUNDER_SLOT_COUNT } from '@/lib/trustedFoundersConstants';
import { WEARABLE_GALLERY_IMAGES } from '@/motion/wearableGalleryImages';
import { SiteCta } from '@/components/SiteCta';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { startTeamIntroOrbitAnimation } from '@/motion/teamIntroOrbitAnimation';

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
 * `SEE_MORE_LOGO_COUNT` to `0` for portfolio thumbnails + wearable fallbacks.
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
    body: 'We build the funnel, the creative, and the targeting before a single dirham goes live.',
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

/**
 * Trust by Founders fan strip — videos loaded from /api/trusted-founders.php (admin CMS → Supabase bucket).
 */
function TrustedFounderFanVideo({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;

    const tryPlay = () => {
      void video.play().catch(() => {
        /* Autoplay policy or missing codec — keep controls-free look; hover/focus still shows the card */
      });
    };

    const host = video.closest('.stacked-card.social-fan__card');
    const io =
      typeof IntersectionObserver !== 'undefined' && host
        ? new IntersectionObserver(
            (entries) => {
              for (const e of entries) {
                if (e.isIntersecting) tryPlay();
              }
            },
            { threshold: 0.06, rootMargin: '0px 0px 12% 0px' }
          )
        : null;
    if (host && io) io.observe(host);

    const onVis = () => {
      if (document.visibilityState === 'visible') tryPlay();
    };

    video.addEventListener('loadeddata', tryPlay);
    video.addEventListener('canplay', tryPlay);
    document.addEventListener('visibilitychange', onVis);
    tryPlay();

    return () => {
      video.removeEventListener('loadeddata', tryPlay);
      video.removeEventListener('canplay', tryPlay);
      document.removeEventListener('visibilitychange', onVis);
      io?.disconnect();
    };
  }, [src]);

  if (!src) {
    return <div className="stacked-card-video stacked-card-video--empty" aria-hidden="true" />;
  }

  return (
    <video
      ref={ref}
      className="stacked-card-video"
      muted
      loop
      playsInline
      autoPlay
      preload="metadata"
      title={title}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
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
  let wi = 0;
  const wearableGalleryUrl = (slide: (typeof WEARABLE_GALLERY_IMAGES)[number]) =>
    typeof slide === 'string' ? slide : slide.src;

  while (out.length < ORBIT_CARD_COUNT && wi < WEARABLE_GALLERY_IMAGES.length) {
    const url = wearableGalleryUrl(WEARABLE_GALLERY_IMAGES[wi]);
    wi += 1;
    out.push({ key: `fallback-${wi}`, kind: 'fallback', url });
  }
  let w = 0;
  while (out.length < ORBIT_CARD_COUNT) {
    out.push({
      key: `fallback-pad-${w}`,
      kind: 'fallback',
      url: wearableGalleryUrl(WEARABLE_GALLERY_IMAGES[w % WEARABLE_GALLERY_IMAGES.length]),
    });
    w += 1;
  }
  return out.slice(0, ORBIT_CARD_COUNT);
}

const DEFAULT_WEARABLE_LINE = 'Our work';

type TeamIntroSettings = {
  eyebrow?: string;
  headline_line_1?: string;
  headline_line_2?: string;
  cta_label?: string;
  cta_href?: string;
};

type TeamIntroMember = {
  image_url?: string;
  alt_text?: string;
  member_name?: string;
};

function teamIntroCardMotionStyle(index: number, total: number): CSSProperties {
  const sizeMod = index % 3 === 0 ? 1.05 : index % 3 === 1 ? 0.92 : 1;
  const tilt = (index % 2 === 0 ? -1 : 1) * (4 + (index % 3) * 1.8);
  return {
    '--tilt': `${tilt}deg`,
    '--size': `clamp(${Math.round(74 * sizeMod)}px, ${Math.round(9.5 * sizeMod)}vw, ${Math.round(130 * sizeMod)}px)`
  } as CSSProperties;
}

function isExternalHref(href: string) {
  return /^https?:\/\//i.test(href) || href.startsWith('//') || href.startsWith('mailto:');
}

function TeamIntroCta({ href, label }: { href: string; label: string }) {
  const className = 'team-intro-cta reveal';
  const id = 'team-intro-cta';
  if (isExternalHref(href)) {
    return (
      <a className={className} id={id} href={href}>
        {label}
      </a>
    );
  }
  return (
    <Link className={className} id={id} to={href.startsWith('/') ? href : `/${href}`}>
      {label}
    </Link>
  );
}

/** Fixed px width so `grid-template-columns` can interpolate smoothly (clamp/fr mix snaps). */
const WE_SOLVE_COLLAPSED_PX = 160;

function WeSolveSection() {
  const [active, setActive] = useState(0);
  const gridTemplateColumns = WE_SOLVE_CARDS.map((_, i) =>
    i === active ? 'minmax(0, 1fr)' : `${WE_SOLVE_COLLAPSED_PX}px`,
  ).join(' ');

  return (
    <section className="we-solve-section" aria-labelledby="we-solve-title">
      <h2 id="we-solve-title" className="we-solve-title reveal">
        We solve
      </h2>
      <div
        className="we-solve-grid reveal"
        style={{ gridTemplateColumns }}
      >
        {WE_SOLVE_CARDS.map((card, index) => {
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
                ↘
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
  const orbitRef = useRef<HTMLDivElement>(null);
  const [teamSettings, setTeamSettings] = useState<TeamIntroSettings | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamIntroMember[]>([]);
  const [activeFounderSlot, setActiveFounderSlot] = useState<number | null>(null);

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
  const trustedTitle =
    trustedFounders?.settings?.main_title?.trim() || 'Trust by Founders';
  const trustedStat = trustedFounders?.settings?.stat_line?.trim() || '+40 founders';
  const trustedVideoSlots = useMemo(() => {
    const videos = trustedFounders?.videos ?? [];
    return Array.from({ length: TRUSTED_FOUNDER_SLOT_COUNT }, (_, i) => {
      const slotNum = i + 1;
      const row = videos.find((v) => Number(v.slot) === slotNum);
      const raw = String(row?.video_url ?? '').trim();
      return {
        slot: slotNum,
        src: raw ? resolveMediaUrl(raw) : '',
      };
    });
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
    const ac = new AbortController();
    fetch('/api/team-intro.php', { credentials: 'same-origin', signal: ac.signal })
      .then((res) => {
        if (!res.ok) throw new Error('team intro');
        return res.json();
      })
      .then((payload) => {
        setTeamSettings(payload?.settings ?? {});
        setTeamMembers(Array.isArray(payload?.members) ? payload.members : []);
      })
      .catch(() => {
        /* keep baked-in defaults in JSX */
      });
    return () => ac.abort();
  }, []);

  const orbitMembers = useMemo(
    () => teamMembers.filter((m) => m.is_active !== false && m.is_active !== 0 && m.image_url?.trim()),
    [teamMembers]
  );

  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit || !orbitMembers.length) return;
    return startTeamIntroOrbitAnimation(orbit);
  }, [orbitMembers]);

  const eyebrow = teamSettings?.eyebrow ?? 'Built for Value';
  const line1 = teamSettings?.headline_line_1 ?? 'Over';
  const line2 = teamSettings?.headline_line_2 ?? 'Volume';
  const ctaLabel = teamSettings?.cta_label ?? 'Know more about us';
  const ctaHref = (teamSettings?.cta_href ?? '/team').trim() || '/team';

  return (
    <>
      <Helmet>
        <title>
          Kamaan {siteSettings.seo_site_title_suffix} | The design partner for top-tier companies
        </title>
        <meta name="description" content={siteSettings.seo_default_description} />
        {siteSettings.seo_og_image_url ? (
          <meta property="og:image" content={siteSettings.seo_og_image_url} />
        ) : null}
      </Helmet>
      <div className="sidebar" role="navigation" aria-label="Page sections">
        <button type="button" className="sidebar-dot active" aria-label="Hero section" />
        <button type="button" className="sidebar-dot" aria-label="Showreel section" />
        <button type="button" className="sidebar-dot" aria-label="Works section" />
        <button type="button" className="sidebar-dot" aria-label="Services section" />
        <button type="button" className="sidebar-dot" aria-label="Team section" />
      </div>

      <section className="hero">
        <h1 className="reveal">
          {siteSettings.home_hero_title.split('©').map((part, i, arr) =>
            i < arr.length - 1 ? (
              <span key={i}>
                {part}
                <span className="copyright-c">©</span>
              </span>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </h1>

        <div className="ticker-wrap reveal">
          <div className="ticker-track">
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
        >
          {siteSettings.home_hero_cta_label}
          <span className="icon">📞</span>
        </a>
      </section>

      <section className="scroll-video-section">
        <div className="scroll-video-sticky">
          <div className="scroll-video-shell">
            <video id="scroll-video" className="scroll-video-media" muted playsInline preload="metadata">
              <source src="/media/showreel-120fps.mp4" type="video/mp4" />
            </video>
            <div className="scroll-video-overlay">
              <p>120fps showreel</p>
            </div>
          </div>
        </div>
      </section>

      <section id="wearable" className="wearable-scroll-section" aria-label="Wearable gallery showcase">
        <div className="section__inner">
          <div id="wearable-copy">
            <div id="wearable-copy-motion">
              <h4 id="wearable-title">
                <span className="split-line" id="wearable-line1" aria-label={DEFAULT_WEARABLE_LINE}>
                  <span className="sr-only">{DEFAULT_WEARABLE_LINE}</span>
                  {DEFAULT_WEARABLE_LINE.split('').map((ch, i) => (
                    <span key={i} className="char-clip" aria-hidden="true">
                      <span className="char-inner">{ch === ' ' ? '\u00a0' : ch}</span>
                    </span>
                  ))}
                </span>
              </h4>
            </div>
          </div>

          <div id="wearable-main">
            <canvas id="wearable-main-canvas" width={850} height={1100} aria-hidden="true" />
            <div id="wearable-gallery-wrapper">
              <div id="wearable-gallery-move-container">
                {WEARABLE_GALLERY_IMAGES.map((slide, i) => {
                  const src = typeof slide === 'string' ? slide : slide.src;
                  const alt =
                    typeof slide === 'string'
                      ? `Our work gallery image ${i + 1}`
                      : slide.alt;
                  return (
                  <div
                    key={src}
                    className="wearable-gallery-item"
                    style={{ '--i': String(i) } as CSSProperties}
                  >
                    <div className="wearable-gallery-item-inner">
                      <img src={src} alt={alt} loading="lazy" decoding="async" />
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="work-see-more-spacer"
        aria-hidden="true"
        data-work-see-more-gap
      />

      <section className="see-more-section" aria-label="See more work">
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
                      to={`/case-study/${encodeURIComponent(item.slug)}`}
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
            <button className="spinning-cta" type="button" aria-label="See more work" onClick={() => navigate('/works')}>
              <span className="center-text">
                See more
                <br />
                work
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

        <section className="trusted-section">
          <div className="trusted-layout">
            <div className="trusted-copy reveal">
              <h2 className="trusted-title" id="trusted-founders-title">
                {trustedTitle}
              </h2>
              <p className="trusted-stat">
                <span className="founders-count" id="trusted-founders-stat">
                  {trustedStat}
                </span>
              </p>
            </div>
            <div className="trusted-cards-wrap" aria-label="Founder stories">
              <div className="stacked-cards social-fan" role="list" id="trusted-founders-fan">
                {trustedVideoSlots.map(({ slot, src }) => (
                  <div
                    key={`trusted-founder-${slot}`}
                    className={`stacked-card social-fan__card${activeFounderSlot === slot ? ' is-active' : ''}`}
                    role="listitem"
                    tabIndex={0}
                    onClick={() => setActiveFounderSlot((prev) => (prev === slot ? null : slot))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveFounderSlot((prev) => (prev === slot ? null : slot));
                      }
                    }}
                  >
                    <TrustedFounderFanVideo src={src} title={`Founder story ${slot}`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section
        className="team-intro-section"
        id="team-intro-section"
        data-react-team-intro=""
        aria-label="Team introduction"
      >
        <div className="team-intro-stage">
          <div className="team-intro-type-stack">
            <p className="team-intro-eyebrow reveal" id="team-intro-eyebrow">
              {eyebrow}
            </p>
            <h2 className="team-intro-title reveal">
              <span id="team-intro-line-1">{line1}</span>
              <span id="team-intro-line-2">{line2}</span>
            </h2>
          </div>
          <TeamIntroCta href={ctaHref} label={ctaLabel} />
          <div className="team-intro-orbit" id="team-intro-orbit" ref={orbitRef} aria-hidden="true">
            {orbitMembers.map((member, index) => (
              <figure
                key={`${member.image_url}-${index}`}
                className="team-intro-card"
                style={teamIntroCardMotionStyle(index, orbitMembers.length)}
                data-base-angle={String((360 / Math.max(orbitMembers.length, 1)) * index)}
                data-speed="0.22"
              >
                <img
                  src={resolveMediaUrl(String(member.image_url).trim())}
                  alt={
                    (member.alt_text && String(member.alt_text).trim()) ||
                    (member.member_name && String(member.member_name).trim()) ||
                    'Team member'
                  }
                  loading="lazy"
                  decoding="async"
                />
              </figure>
            ))}
          </div>
        </div>
      </section>

      <SiteCta />
    </>
  );
}


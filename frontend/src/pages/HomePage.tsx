import type { CSSProperties } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { apiFetch, type WorksProject } from '@/lib/api';
import { WEARABLE_GALLERY_IMAGES } from '@/motion/wearableGalleryImages';
import { startTeamIntroOrbitAnimation } from '@/motion/teamIntroOrbitAnimation';

const ORBIT_CARD_COUNT = 10;

/**
 * See more orbit: **client logos only** when `SEE_MORE_LOGO_COUNT` is greater than 0.
 * Dev/prod URLs are `/media/...` — Vite serves **`media/` at the repository root**. Filenames must match exactly.
 *
 * Files are expected as **`Logo-01 (1).svg` … `Logo-NN (1).svg`** (two-digit index, space, Windows-style `(1)` before the extension).
 * Tweak `SEE_MORE_LOGO_BEFORE_EXT` if your copy omits the space (`'(1)'`) or uses another suffix.
 *
 * Use **one orbit tile per file** (`SEE_MORE_LOGO_COUNT` tiles).
 *
 * **Dentaria + Crest:** set `SEE_MORE_LOGO_INDEX_DENTARIA` / `SEE_MORE_LOGO_INDEX_CREST` (1-based logo index, same as the `NN` in `Logo-NN`).
 * They are placed in **consecutive** orbit slots first (`[Dentaria, Crest, …others]`) so no third logo sits between them
 * (the old “min/max + move middle” logic could still leave another file between the two on the ring).
 *
 * Override the whole ring with `SEE_MORE_LOGO_SLOT_ORDER` (length = count, permutation of `1…N`), or set
 * `SEE_MORE_LOGO_COUNT` to `0` for portfolio thumbnails + wearable fallbacks.
 */
const SEE_MORE_LOGO_COUNT = 9;
/** Optional subfolder under repo `media/`, e.g. `clients/` → `/media/clients/Logo-01 (1).svg` */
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
const SEE_MORE_LOGO_INDEX_DENTARIA = 4;
const SEE_MORE_LOGO_INDEX_CREST = 5;
/**
 * Full clockwise slot order; when set, must be length `SEE_MORE_LOGO_COUNT` and ignored if invalid.
 * When `null`, order is built from the Dentaria/Crest pair above (or plain `1…N` if either index is `0`).
 */
const SEE_MORE_LOGO_SLOT_ORDER: readonly number[] | null = null;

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
  return Array.from({ length: SEE_MORE_LOGO_COUNT }, (_, i) => i + 1);
}

/**
 * `first` and `second` are placed in orbit slots **0 and 1** (always neighbours on the circle). Remaining logos
 * follow in ascending numeric order so the rest of the ring stays predictable.
 */
function seeMoreLogoOrderPairLeading(n: number, first: number, second: number): number[] {
  if (n < 1 || first < 1 || second < 1 || first > n || second > n || first === second) {
    return defaultSeeMoreLogoSlotOrder();
  }
  const others = Array.from({ length: n }, (_, i) => i + 1).filter((x) => x !== first && x !== second);
  others.sort((a, b) => a - b);
  return [first, second, ...others];
}

function resolvedSeeMoreLogoSlotOrder(): number[] {
  const n = SEE_MORE_LOGO_COUNT;
  const seq = SEE_MORE_LOGO_SLOT_ORDER;
  if (seq && seq.length === n) {
    const ok = seq.every((v) => Number.isInteger(v) && v >= 1 && v <= n);
    if (ok) return [...seq];
  }
  if (
    SEE_MORE_LOGO_INDEX_DENTARIA > 0 &&
    SEE_MORE_LOGO_INDEX_CREST > 0 &&
    SEE_MORE_LOGO_INDEX_DENTARIA <= n &&
    SEE_MORE_LOGO_INDEX_CREST <= n
  ) {
    return seeMoreLogoOrderPairLeading(n, SEE_MORE_LOGO_INDEX_DENTARIA, SEE_MORE_LOGO_INDEX_CREST);
  }
  return defaultSeeMoreLogoSlotOrder();
}

/**
 * Trust by Founders — fan strip: each slot is an image or a looping video.
 * `file` must match the filename on disk exactly (spaces OK — URL-encoded automatically).
 * Prefer repo-root **`media/`** next to `frontend/` (Vite serves it at `/media/…`); `frontend/public/media/` also works.
 */
type TrustedFounderFanItem =
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'video'; file: string; title: string };

function mediaFileUrl(file: string): string {
  return `/media/${encodeURIComponent(file)}`;
}

/**
 * Fan strip: many browsers ignore or stall `autoplay` on several `<video>`s at once when `preload` is light.
 * Observe the card and call `play()` when it enters view; load full media so the first frame appears.
 */
function TrustedFounderFanVideo({ file, title }: { file: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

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
  }, [file]);

  return (
    <video
      ref={ref}
      className="stacked-card-video"
      muted
      loop
      playsInline
      autoPlay
      preload="auto"
      title={title}
    >
      <source src={mediaFileUrl(file)} type="video/mp4" />
    </video>
  );
}

/** Seven cards, left → right in the fan. Videos: repo-root `media/` (Vite) or `frontend/public/media/`. */
const TRUSTED_FOUNDER_FAN_MEDIA: readonly TrustedFounderFanItem[] = [
  { kind: 'video', file: 'WilliamEliezerReview.mp4', title: 'William Eliezer review' },
  { kind: 'video', file: 'rev2.mp4', title: 'Review 2' },
  { kind: 'video', file: 'rev3.mp4', title: 'Review 3' },
  { kind: 'video', file: 'rev4.mp4', title: 'Review 4' },
  { kind: 'video', file: 'rev5.mp4', title: 'Review 5' },
  { kind: 'video', file: 'rev6.mp4', title: 'Review 6' },
  { kind: 'video', file: 'rtc.mp4', title: 'RTC' },
];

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
      url: String(w.main_media_url).trim(),
    }));
  const out: OrbitItem[] = [...fromApi];
  let wi = 0;
  while (out.length < ORBIT_CARD_COUNT && wi < WEARABLE_GALLERY_IMAGES.length) {
    const url = WEARABLE_GALLERY_IMAGES[wi];
    wi += 1;
    out.push({ key: `fallback-${wi}`, kind: 'fallback', url });
  }
  let w = 0;
  while (out.length < ORBIT_CARD_COUNT) {
    out.push({
      key: `fallback-pad-${w}`,
      kind: 'fallback',
      url: WEARABLE_GALLERY_IMAGES[w % WEARABLE_GALLERY_IMAGES.length],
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
  const orbitRef = useRef<HTMLDivElement>(null);
  const [teamSettings, setTeamSettings] = useState<TeamIntroSettings | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamIntroMember[]>([]);

  const { data: worksProjects } = useQuery({
    queryKey: ['works-projects'],
    queryFn: () => apiFetch<WorksProject[]>('/api/works-projects.php'),
  });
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

  const orbitMembers = useMemo(() => teamMembers.filter((m) => m.image_url?.trim()), [teamMembers]);

  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit || !orbitMembers.length) return;
    return startTeamIntroOrbitAnimation(orbit);
  }, [orbitMembers]);

  const eyebrow = teamSettings?.eyebrow ?? 'Built for Value';
  const line1 = teamSettings?.headline_line_1 ?? 'Over';
  const line2 = teamSettings?.headline_line_2 ?? 'Volume';
  const ctaLabel = teamSettings?.cta_label ?? 'Know more about us';
  const ctaHref = (teamSettings?.cta_href ?? '/services').trim() || '/services';

  return (
    <>
      <Helmet>
        <title>Kamaan — The design partner for top-tier companies</title>
      </Helmet>
      <div className="sidebar">
        <div className="sidebar-dot active" />
        <div className="sidebar-dot" />
        <div className="sidebar-dot" />
        <div className="sidebar-dot" />
        <div className="sidebar-dot" />
      </div>

      <section className="hero">
        <h1 className="reveal">
          The <span className="copyright-c">©</span>reative
          <br />
          partner brands trust
          <br />
          to scale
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

        <p className="reveal">
          Strategy-led design and development for early-stage startups to scaling businesses, that care about growth,
          not just aesthetics.
        </p>

        <Link to="/contact" className="hero-cta reveal">
          Book an intro call
          <span className="icon">📞</span>
          <span className="icon">🎥</span>
        </Link>
      </section>

      <section className="scroll-video-section">
        <div className="scroll-video-sticky">
          <div className="scroll-video-shell">
            <video id="scroll-video" className="scroll-video-media" muted playsInline preload="auto">
              <source src="/media/showreel-120fps.mp4" type="video/mp4" />
            </video>
            <div className="scroll-video-overlay">
              <p>120fps showreel</p>
              <p>hello</p>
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
                {WEARABLE_GALLERY_IMAGES.map((src, i) => (
                  <div
                    key={src}
                    className="wearable-gallery-item"
                    style={{ '--i': String(i) } as CSSProperties}
                  >
                    <div className="wearable-gallery-item-inner">
                      <img src={src} alt={`Wearable demo gallery image ${i + 1}`} loading="lazy" decoding="async" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="see-more-section">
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
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button className="spinning-cta" type="button" aria-label="See more work">
              <span className="center-text">
                See more
                <br />
                work
              </span>
            </button>
          </div>
          <div className="see-more-bottom-cta reveal">
            <p className="see-more-bottom-cta__label">Book a free discovery call</p>
            <Link to="/contact" className="see-more-bottom-cta__btn">
              <span className="see-more-bottom-cta__btn-text">Book a call</span>
              <span className="see-more-bottom-cta__btn-icons" aria-hidden="true">
                <span className="see-more-bottom-cta__avatar" />
                <span className="see-more-bottom-cta__phone">📞</span>
              </span>
            </Link>
          </div>
        </div>
      </div>

      <section className="ship-section">
        <h2 className="reveal">
          What we ship.
          <br />
          Our ways to move fast
        </h2>

        <div className="ship-cards">
          <div className="services-row reveal">
            <div className="service-card" style={{ background: 'var(--black)', color: 'var(--cream)' }}>
              <div className="service-icon">⬡</div>
              <div className="service-name">Brand Identity</div>
              <div className="service-desc">
                Logo systems, color palettes, typography, and brand guidelines that hold up across every touchpoint —
                digital, print, and beyond.
              </div>
              <div className="service-clients">Shaal · Maraya Rituals · Amena</div>
            </div>
            <div className="service-card" style={{ background: '#f0ebe0', color: 'var(--black)' }}>
              <div className="service-icon" style={{ color: 'var(--accent-orange)' }}>
                ◈
              </div>
              <div className="service-name">Web Design & Dev</div>
              <div className="service-desc">
                High-converting websites and platforms built with precision. From marketing sites to complex SaaS
                dashboards and e-commerce stores.
              </div>
              <div className="service-clients" style={{ color: 'var(--gray-mid)' }}>
                Helvetic Padel · EbbnFlow · Interior Moderna
              </div>
            </div>
            <div className="service-card" style={{ background: '#1e1e1e', color: 'var(--cream)' }}>
              <div className="service-icon">◎</div>
              <div className="service-name">Pitch Decks</div>
              <div className="service-desc">
                Investor-grade decks that communicate traction, vision, and differentiation — structured to help
                founders raise faster.
              </div>
              <div className="service-clients">Wasssl · Digital Aura · EbbnFlow</div>
            </div>
          </div>

          <div className="ship-card-sub reveal" style={{ marginTop: 16 }}>
            <div>
              <div
                style={{
                  fontSize: '11px',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.4)',
                  marginBottom: 12,
                }}
              >
                How we work
              </div>
              <h3>Investor-proof decks that raise faster.</h3>
              <p
                style={{
                  color: 'rgba(255,255,255,0.5)',
                  fontSize: 13,
                  marginTop: 10,
                  maxWidth: 360,
                  lineHeight: 1.6,
                }}
              >
                We&apos;ve helped founders close pre-seed to Series A rounds with decks that don&apos;t just look good
                — they tell the right story to the right room.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
              <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12, textAlign: 'right' }}>Avg. turnaround</div>
              <div
                style={{
                  color: 'var(--cream)',
                  fontFamily: "'Playfair Display', serif",
                  fontSize: 48,
                  fontWeight: 900,
                  lineHeight: 1,
                  letterSpacing: -2,
                }}
              >
                5 days
              </div>
              <Link to="/contact" className="ship-card-btn" style={{ textDecoration: 'none', display: 'inline-block' }}>
                Start a deck →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="trusted-section">
        <div className="trusted-layout">
          <div className="trusted-copy reveal">
            <h2 className="trusted-title" id="trusted-founders-title">
              Trust by Founders
            </h2>
            <p className="trusted-stat">
              <span className="founders-count" id="trusted-founders-stat">
                +40 founders
              </span>
            </p>
          </div>
          <div className="trusted-cards-wrap" aria-label="Founder stories">
            <div className="stacked-cards social-fan" role="list" id="trusted-founders-fan">
              {TRUSTED_FOUNDER_FAN_MEDIA.map((item, i) => (
                <div key={`trusted-founder-${i}`} className="stacked-card social-fan__card" role="listitem" tabIndex={0}>
                  {item.kind === 'video' ? (
                    <TrustedFounderFanVideo file={item.file} title={item.title} />
                  ) : (
                    <img
                      className="stacked-card-video"
                      src={item.src}
                      alt={item.alt}
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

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
                  src={String(member.image_url).trim()}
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

      <div className="cta-footer">
        <h2 className="reveal">
          Interfaces people love.
          <br />
          <em>
            Systems businesses
            <br />
            trust.
          </em>
        </h2>
        <p className="reveal">Join founders who trust Kamaan to make their vision undeniable.</p>
        <Link to="/contact" className="footer-cta-btn reveal">
          Start a project ↗
        </Link>
      </div>
    </>
  );
}


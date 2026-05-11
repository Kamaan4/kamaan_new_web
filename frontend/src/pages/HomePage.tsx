import type { CSSProperties } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { WEARABLE_GALLERY_IMAGES } from '@/motion/wearableGalleryImages';
import { startTeamIntroOrbitAnimation } from '@/motion/teamIntroOrbitAnimation';

const DEFAULT_WEARABLE_LINE = 'So portable,';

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
                <span className="subtitle" aria-hidden="true" data-react-wearable-subtitle="">
                  it&apos;s wearable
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
          <div className="see-more-orbit">
            <div className="orbit-track" aria-hidden="true">
              <div className="orbit-card card-1">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-2">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-3">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-4">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-5">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-6">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-7">
                <span>GIF</span>
              </div>
              <div className="orbit-card card-8">
                <span>GIF</span>
              </div>
            </div>
            <button className="spinning-cta" type="button" aria-label="See more work">
              <span className="center-text">
                See more
                <br />
                work
              </span>
            </button>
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
          <div className="trusted-cards-wrap" aria-label="Founder stories in motion">
            <div className="stacked-cards social-fan" role="list" id="trusted-founders-fan">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="stacked-card social-fan__card" role="listitem" tabIndex={0}>
                  <video className="stacked-card-video" muted loop playsInline autoPlay preload="auto">
                    <source
                      src={i % 2 === 0 ? '/media/showreel-120fps.mp4' : '/media/buisnessmeeting.mp4'}
                      type="video/mp4"
                    />
                  </video>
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

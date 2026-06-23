import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { fanCardStyle } from '@/lib/trustedFoundersFanLayout';

export type TrustedFounderVideoItem = {
  slot: number;
  src: string;
  label: string;
  /** First-frame cover. When present the heavy video only loads on click. */
  poster?: string;
};

type LightboxProps = {
  open: boolean;
  item: TrustedFounderVideoItem | null;
  onClose: () => void;
};

export function TrustedFounderLightbox({ open, item, onClose }: LightboxProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  useEffect(() => {
    const video = videoRef.current;
    if (!open || !video) {
      video?.pause();
      return;
    }
    video.currentTime = 0;
    void video.play().catch(() => {
      /* User may need to tap play in native controls */
    });
    return () => {
      video.pause();
    };
  }, [open, item?.src]);

  if (!open || !item) return null;

  const src = resolveMediaUrl(item.src);
  const caption = item.label.trim();

  return (
    <div className="trusted-founder-lightbox" role="presentation">
      <button type="button" className="trusted-founder-lightbox__backdrop" aria-label="Close video" onClick={onClose} />
      <div
        className="trusted-founder-lightbox__panel"
        role="dialog"
        aria-modal="true"
        aria-label={caption || 'Founder video'}
      >
        <button type="button" className="trusted-founder-lightbox__close" aria-label="Close" onClick={onClose}>
          ×
        </button>
        <video
          ref={videoRef}
          className="trusted-founder-lightbox__video"
          src={src}
          controls
          playsInline
          preload="auto"
        />
        {caption ? <p className="trusted-founder-lightbox__caption">{caption}</p> : null}
      </div>
    </div>
  );
}

type FanCardProps = {
  item: TrustedFounderVideoItem;
  fanStyle?: CSSProperties;
  isActive: boolean;
  onActivate: () => void;
  onOpen: () => void;
};

function TrustedFounderFanCard({ item, fanStyle, isActive, onActivate, onOpen }: FanCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const src = resolveMediaUrl(item.src);

  const pausePreview = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  };

  const playPreview = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    void video.play().catch(() => {
      /* Hover preview is optional */
    });
  };

  const handleClick = () => {
    onActivate();
    onOpen();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <div
      className={`stacked-card social-fan__card${isActive ? ' is-active' : ''}`}
      role="listitem"
      tabIndex={0}
      style={fanStyle}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={playPreview}
      onMouseLeave={pausePreview}
      onFocus={playPreview}
      onBlur={pausePreview}
    >
      {item.poster ? (
        // Lightweight cover: the real video (10–20MB) loads only when the card is opened.
        // Load the poster eagerly (not lazily) so the thumbnail is already painted by the
        // time the user scrolls down — otherwise they briefly see an empty white card.
        <img
          className="stacked-card-video"
          src={item.poster}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
          aria-hidden="true"
        />
      ) : (
        // No cover yet → still don't eagerly download; hover (desktop) loads on demand.
        <video
          ref={videoRef}
          className="stacked-card-video"
          src={src}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
        />
      )}
      <span className="trusted-founder-card__play" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="44" height="44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="24" cy="24" r="23" stroke="currentColor" strokeWidth="1.5" opacity="0.9" />
          <path d="M20 16l14 8-14 8V16z" fill="currentColor" />
        </svg>
      </span>
      {item.label.trim() ? (
        <span className="trusted-founder-card__label">{item.label.trim()}</span>
      ) : null}
    </div>
  );
}

type SectionProps = {
  title: string;
  stat: string;
  videos: TrustedFounderVideoItem[];
};

export function TrustedFoundersSection({ title, stat, videos }: SectionProps) {
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [lightboxItem, setLightboxItem] = useState<TrustedFounderVideoItem | null>(null);
  const [isMobileCarousel, setIsMobileCarousel] = useState(false);
  const copyRef = useRef<HTMLDivElement>(null);

  // This text loads async (after the page's global scroll-reveal observer has already
  // scanned the DOM), so it never gets marked "visible" and stays at opacity:0. Reveal
  // it ourselves once it has mounted with content.
  useEffect(() => {
    if (!title && !stat) return;
    const el = copyRef.current;
    if (!el) return;
    const id = requestAnimationFrame(() => el.classList.add('visible'));
    return () => cancelAnimationFrame(id);
  }, [title, stat]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)');
    const sync = () => setIsMobileCarousel(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const openLightbox = (item: TrustedFounderVideoItem) => {
    setLightboxItem(item);
  };

  const closeLightbox = () => {
    setLightboxItem(null);
    setActiveSlot(null);
  };

  useEffect(() => {
    if (!lightboxItem) return;
    document.querySelectorAll('#trusted-founders-fan video').forEach((node) => {
      (node as HTMLVideoElement).pause();
    });
  }, [lightboxItem]);

  const count = videos.length;

  if (!title && !stat && count === 0) {
    return null;
  }

  return (
    <section className="trusted-section">
      <div className="trusted-layout">
        {title || stat ? (
          <div className="trusted-copy reveal" ref={copyRef}>
            {title ? (
              <h2 className="trusted-title" id="trusted-founders-title">
                {title}
              </h2>
            ) : null}
            {stat ? (
              <p className="trusted-stat">
                <span className="founders-count" id="trusted-founders-stat">
                  {stat}
                </span>
              </p>
            ) : null}
          </div>
        ) : null}
        {count > 0 ? (
          <div
            className={`trusted-cards-wrap${isMobileCarousel ? ' is-mobile-carousel' : ''}`}
            aria-label="Founder stories"
          >
            <div
              className={`stacked-cards social-fan social-fan--count-${count}`}
              role="list"
              id="trusted-founders-fan"
            >
              {videos.map((item, index) => (
                <TrustedFounderFanCard
                  key={`trusted-founder-${item.slot}`}
                  item={item}
                  fanStyle={isMobileCarousel ? undefined : fanCardStyle(index, count)}
                  isActive={activeSlot === item.slot}
                  onActivate={() => setActiveSlot(item.slot)}
                  onOpen={() => openLightbox(item)}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <TrustedFounderLightbox open={lightboxItem !== null} item={lightboxItem} onClose={closeLightbox} />
    </section>
  );
}

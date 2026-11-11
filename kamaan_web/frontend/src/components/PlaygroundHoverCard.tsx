import { useCallback, useMemo, useRef, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { useLocale } from '@/lib/locale';

type PlaygroundHoverCardProps = {
  to?: string;
  title: string;
  categories?: string;
  mediaType?: string;
  mediaUrl: string;
  className?: string;
  /** Locked "Coming soon" card: shows a badge, no case-study link, no hover preview. */
  comingSoon?: boolean;
  'data-type'?: string;
  /** @deprecated use data-type */
  'data-industry'?: string;
};

export function PlaygroundHoverCard({
  to,
  title,
  categories,
  mediaType = 'image',
  mediaUrl,
  className = '',
  comingSoon = false,
  'data-type': dataType,
  'data-industry': dataIndustry,
}: PlaygroundHoverCardProps) {
  const de = useLocale() === 'de';
  const mediaRef = useRef<HTMLDivElement>(null);
  const hoverVideoRef = useRef<HTMLVideoElement>(null);
  const isVideo = mediaType === 'video';
  const src = useMemo(() => resolveMediaUrl(mediaUrl), [mediaUrl]);
  if (!src) return null;

  const setHovered = useCallback((on: boolean) => {
    if (comingSoon) return;
    const media = mediaRef.current;
    const video = hoverVideoRef.current;
    if (!media) return;
    media.classList.toggle('is-hovered', on);
    if (!video) return;
    if (on) {
      void video.play().catch(() => {});
    } else {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
  }, []);

  const onMove = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const media = mediaRef.current;
    if (!media) return;
    const rect = media.getBoundingClientRect();
    media.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    media.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  }, []);

  const cardClass = `works-card is-visible reveal${className ? ` ${className}` : ''}${!to ? ' is-not-linked' : ''}${comingSoon ? ' is-coming-soon' : ''}`;

  const inner = (
    <div ref={mediaRef} className="works-card-media" onMouseMove={onMove}>
      {comingSoon ? <span className="works-card-soon-badge">{de ? 'Demnächst' : 'Coming soon'}</span> : null}
      {isVideo ? (
        <video className="works-card-poster" muted playsInline preload="metadata" aria-hidden>
          <source src={src} type="video/mp4" />
        </video>
      ) : (
        <img className="works-card-poster" src={src} alt="" loading="lazy" decoding="async" />
      )}
      <div className="works-card-dim" aria-hidden />
      <div className="works-card-hover-window" aria-hidden>
        {isVideo ? (
          <video ref={hoverVideoRef} className="works-card-hover-video" muted playsInline loop preload="metadata">
            <source src={src} type="video/mp4" />
          </video>
        ) : (
          <img className="works-card-hover-still" src={src} alt="" />
        )}
        <div className="works-card-window-copy">
          <span className="works-card-window-title">{title}</span>
          {categories ? <span className="works-card-window-cats">{categories}</span> : null}
        </div>
      </div>
      <span className="works-card-cursor-label">{title}</span>
      <div className="works-card-caption">
        <h2 className="works-card-title">{title}</h2>
        {categories ? <p className="works-card-categories">{categories}</p> : null}
      </div>
    </div>
  );

  const typeAttr = dataType || dataIndustry;

  if (!to) {
    return (
      <div
        className={cardClass}
        {...(typeAttr ? { 'data-type': typeAttr, 'data-industry': typeAttr } : {})}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {inner}
      </div>
    );
  }

  return (
    <Link
      to={to}
      className={cardClass}
      {...(typeAttr ? { 'data-type': typeAttr, 'data-industry': typeAttr } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {inner}
    </Link>
  );
}

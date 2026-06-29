import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  SERVICES_GALLERY_CATEGORIES,
  normalizeServicesGalleryTiles,
  type ServicesGalleryCategory,
  type ServicesGalleryTile,
} from '@/data/servicesGalleryDefaults';
import { resolveMediaUrl } from '@/lib/mediaUrl';

const GALLERY_MOUNT_ID = 'services-gallery-mount';

type ServicesGallerySectionProps = {
  tiles: ServicesGalleryTile[];
};

function tilesForCategory(tiles: ServicesGalleryTile[], category: ServicesGalleryCategory) {
  return tiles
    .filter((t) => t.category === category)
    .sort((a, b) => a.slot - b.slot);
}

function ServicesGalleryTileView({ tile }: { tile: ServicesGalleryTile }) {
  const sizeClass = tile.tile_size === 'lg' ? 'tile-lg' : 'tile-sm';
  const imageUrl = resolveMediaUrl(tile.image_url);
  const thumbnailUrl = resolveMediaUrl(tile.thumbnail_url);
  const isImage = tile.media_type === 'image' && imageUrl;
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setLoaded(false);
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [imageUrl]);

  if (isImage) {
    const className = [
      'services-v2-visual',
      sizeClass,
      'services-v2-visual--image',
      loaded ? 'is-loaded' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className={className}>
        <div className="services-v2-visual__skeleton" aria-hidden="true" />
        {thumbnailUrl ? (
          <img
            className="services-v2-visual__thumb"
            src={thumbnailUrl}
            alt=""
            aria-hidden="true"
            decoding="async"
          />
        ) : null}
        <img
          ref={imgRef}
          className="services-v2-visual__img"
          src={imageUrl}
          alt={tile.alt_text || ''}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
        />
      </div>
    );
  }

  const style: CSSProperties | undefined = tile.gradient_css
    ? { background: tile.gradient_css }
    : undefined;

  return <div className={`services-v2-visual ${sizeClass}`} style={style} />;
}

function ServicesGalleryPanels({ tiles }: ServicesGallerySectionProps) {
  const items = normalizeServicesGalleryTiles(tiles);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('kamaan:services-rendered'));
  }, [items]);

  return (
    <>
      {SERVICES_GALLERY_CATEGORIES.map((category, index) => (
        <div
          key={category}
          className={`services-v2-visual-grid services-v2-visual-panel${index === 0 ? ' is-active' : ''}`}
          data-service-visual={category}
        >
          <div className="services-v2-gallery-track">
            {tilesForCategory(items, category).map((tile) => (
              <ServicesGalleryTileView key={`${category}-${tile.slot}`} tile={tile} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

type ServicesGalleryPortalProps = ServicesGallerySectionProps & {
  /** Re-query mount node after landing HTML is injected. */
  landingRevision: string;
};

export function ServicesGalleryPortal({ tiles, landingRevision }: ServicesGalleryPortalProps) {
  const [mount, setMount] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let frame = 0;
    const findMount = () => {
      setMount(document.getElementById(GALLERY_MOUNT_ID));
    };
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(findMount);
    });
    return () => cancelAnimationFrame(frame);
  }, [landingRevision, tiles]);

  if (!mount) return null;
  return createPortal(<ServicesGalleryPanels tiles={tiles} />, mount);
}

/** @deprecated Use ServicesGalleryPortal — panels must live inside .services-v2-frame */
export function ServicesGallerySection({ tiles }: ServicesGallerySectionProps) {
  return (
    <div className="services-v2-frame-visual">
      <ServicesGalleryPanels tiles={tiles} />
    </div>
  );
}

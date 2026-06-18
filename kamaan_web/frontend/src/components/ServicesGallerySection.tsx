import type { CSSProperties } from 'react';
import { useEffect } from 'react';
import {
  SERVICES_GALLERY_CATEGORIES,
  normalizeServicesGalleryTiles,
  type ServicesGalleryCategory,
  type ServicesGalleryTile,
} from '@/data/servicesGalleryDefaults';
import { resolveMediaUrl } from '@/lib/mediaUrl';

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
  const isImage = tile.media_type === 'image' && imageUrl;
  const className = `services-v2-visual ${sizeClass}${isImage ? ' services-v2-gif' : ''}`;

  if (isImage) {
    return (
      <div className={className}>
        <img
          src={imageUrl}
          alt={tile.alt_text || ''}
          loading="lazy"
          decoding="async"
        />
      </div>
    );
  }

  const style: CSSProperties = tile.gradient_css
    ? { background: tile.gradient_css }
    : undefined;

  return <div className={className} style={style} />;
}

export function ServicesGallerySection({ tiles }: ServicesGallerySectionProps) {
  const items = normalizeServicesGalleryTiles(tiles);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('kamaan:services-rendered'));
  }, [items]);

  return (
    <div className="services-v2-frame-visual">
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
    </div>
  );
}

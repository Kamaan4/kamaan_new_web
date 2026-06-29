export const SERVICES_GALLERY_CATEGORIES = ['design', 'develop', 'market', 'manage'] as const;

export type ServicesGalleryCategory = (typeof SERVICES_GALLERY_CATEGORIES)[number];

export type ServicesGalleryTile = {
  category: ServicesGalleryCategory;
  slot: number;
  media_type: 'image' | 'gradient';
  image_url: string;
  thumbnail_url: string;
  alt_text: string;
  gradient_css: string;
  tile_size: 'lg' | 'sm';
};

export const SERVICES_GALLERY_SLOT_COUNT = 6;

/** Default grid layout per category — media is managed from the admin dashboard. */
const TILE_SIZE_PATTERN: Record<ServicesGalleryCategory, ('lg' | 'sm')[]> = {
  design: ['lg', 'sm', 'sm', 'lg', 'sm', 'sm'],
  develop: ['lg', 'sm', 'sm', 'lg', 'sm', 'sm'],
  market: ['lg', 'sm', 'sm', 'sm', 'lg', 'sm'],
  manage: ['sm', 'sm', 'lg', 'sm', 'lg', 'sm'],
};

function buildEmptyGalleryTile(category: ServicesGalleryCategory, slot: number): ServicesGalleryTile {
  return {
    category,
    slot,
    media_type: 'image',
    image_url: '',
    thumbnail_url: '',
    alt_text: '',
    gradient_css: '',
    tile_size: TILE_SIZE_PATTERN[category][slot - 1] ?? 'sm',
  };
}

export const DEFAULT_SERVICES_GALLERY_TILES: ServicesGalleryTile[] = SERVICES_GALLERY_CATEGORIES.flatMap(
  (category) =>
    Array.from({ length: SERVICES_GALLERY_SLOT_COUNT }, (_, index) =>
      buildEmptyGalleryTile(category, index + 1),
    ),
);

/** Loose input shape (matches the API tile, where most fields are optional). */
export type ServicesGalleryTileInput = {
  category?: string;
  slot?: number;
  media_type?: string;
  image_url?: string;
  thumbnail_url?: string;
  alt_text?: string;
  gradient_css?: string;
  tile_size?: string;
};

export function normalizeServicesGalleryTiles(
  tiles: ServicesGalleryTileInput[] | undefined,
): ServicesGalleryTile[] {
  const byKey = new Map<string, ServicesGalleryTile>();
  if (Array.isArray(tiles)) {
    for (const row of tiles) {
      const category = String(row.category ?? '').trim() as ServicesGalleryCategory;
      const slot = Number(row.slot);
      if (!SERVICES_GALLERY_CATEGORIES.includes(category) || slot < 1 || slot > 6) continue;
      byKey.set(`${category}:${slot}`, {
        category,
        slot,
        media_type: row.media_type === 'gradient' ? 'gradient' : 'image',
        image_url: String(row.image_url ?? ''),
        thumbnail_url: String(row.thumbnail_url ?? ''),
        alt_text: String(row.alt_text ?? '').slice(0, 220),
        gradient_css: String(row.gradient_css ?? '').slice(0, 512),
        tile_size: row.tile_size === 'lg' ? 'lg' : 'sm',
      });
    }
  }
  return DEFAULT_SERVICES_GALLERY_TILES.map((item) => {
    const row = byKey.get(`${item.category}:${item.slot}`);
    return row ?? item;
  });
}

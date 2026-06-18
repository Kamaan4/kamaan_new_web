export const SERVICES_GALLERY_CATEGORIES = ['design', 'develop', 'market', 'manage'] as const;

export type ServicesGalleryCategory = (typeof SERVICES_GALLERY_CATEGORIES)[number];

export type ServicesGalleryTile = {
  category: ServicesGalleryCategory;
  slot: number;
  media_type: 'image' | 'gradient';
  image_url: string;
  alt_text: string;
  gradient_css: string;
  tile_size: 'lg' | 'sm';
};

export const SERVICES_GALLERY_SLOT_COUNT = 6;

export const DEFAULT_SERVICES_GALLERY_TILES: ServicesGalleryTile[] = [
  { category: 'design', slot: 1, media_type: 'image', image_url: '/media/d1%20(1).jpg', alt_text: 'Design work 1', gradient_css: '', tile_size: 'lg' },
  { category: 'design', slot: 2, media_type: 'image', image_url: '/media/d1%20(2).jpg', alt_text: 'Design work 2', gradient_css: '', tile_size: 'sm' },
  { category: 'design', slot: 3, media_type: 'image', image_url: '/media/d1%20(3).jpg', alt_text: 'Design work 3', gradient_css: '', tile_size: 'sm' },
  { category: 'design', slot: 4, media_type: 'image', image_url: '/media/d1%20(4).jpg', alt_text: 'Design work 4', gradient_css: '', tile_size: 'lg' },
  { category: 'design', slot: 5, media_type: 'image', image_url: '/media/d1%20(5).jpg', alt_text: 'Design work 5', gradient_css: '', tile_size: 'sm' },
  { category: 'design', slot: 6, media_type: 'image', image_url: '/media/d1%20(6).jpg', alt_text: 'Design work 6', gradient_css: '', tile_size: 'sm' },
  { category: 'develop', slot: 1, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-07.webp', alt_text: 'Development work, healthcare site', gradient_css: '', tile_size: 'lg' },
  { category: 'develop', slot: 2, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-10%20(1).webp', alt_text: 'Development work, services layout', gradient_css: '', tile_size: 'sm' },
  { category: 'develop', slot: 3, media_type: 'image', image_url: '/media/Maraya%20web%20kamaan-06%20(4).webp', alt_text: 'Development work, Maraya web', gradient_css: '', tile_size: 'sm' },
  { category: 'develop', slot: 4, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-08.webp', alt_text: 'Development work, services hero', gradient_css: '', tile_size: 'lg' },
  { category: 'develop', slot: 5, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-09%20(1).webp', alt_text: 'Development work, product showcase', gradient_css: '', tile_size: 'sm' },
  { category: 'develop', slot: 6, media_type: 'image', image_url: '/media/Kamaan%20ihayat%20web-11%20(1).webp', alt_text: 'Development work, Ihayat web', gradient_css: '', tile_size: 'sm' },
  { category: 'market', slot: 1, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #be123c 0%, #9f1239 100%)', tile_size: 'lg' },
  { category: 'market', slot: 2, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)', tile_size: 'sm' },
  { category: 'market', slot: 3, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)', tile_size: 'sm' },
  { category: 'market', slot: 4, media_type: 'image', image_url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMnlmNHQ0bWwxem5mM2VhM2dkOHBmcDJmM3lnc3A0YnYxNWhkMnlyeSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/26tn33aiTi1jkl6H6/giphy.gif', alt_text: 'Market campaign preview', gradient_css: '', tile_size: 'sm' },
  { category: 'market', slot: 5, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #4c1d95 0%, #5b21b6 100%)', tile_size: 'lg' },
  { category: 'market', slot: 6, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)', tile_size: 'sm' },
  { category: 'manage', slot: 1, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)', tile_size: 'sm' },
  { category: 'manage', slot: 2, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #475569 0%, #334155 100%)', tile_size: 'sm' },
  { category: 'manage', slot: 3, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)', tile_size: 'lg' },
  { category: 'manage', slot: 4, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #78716c 0%, #57534e 100%)', tile_size: 'sm' },
  { category: 'manage', slot: 5, media_type: 'image', image_url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdTl0eWhwN2h6aWg2MXN4OHNnN2x3Y2VxN2UwOW5jMGlwNmpjZWx1eSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3oKIPtjElfqwMOTbH2/giphy.gif', alt_text: 'Operations dashboard preview', gradient_css: '', tile_size: 'lg' },
  { category: 'manage', slot: 6, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #292524 0%, #44403c 100%)', tile_size: 'sm' },
];

export function normalizeServicesGalleryTiles(
  tiles: ServicesGalleryTile[] | undefined,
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

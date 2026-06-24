-- Remove seeded gallery media; tiles are managed from the admin dashboard.
UPDATE services_gallery_tiles
SET media_type = 'image',
    image_url = '',
    alt_text = '',
    gradient_css = '',
    updated_at = NOW();

INSERT INTO services_gallery_tiles (category, slot, media_type, image_url, alt_text, gradient_css, tile_size) VALUES
  ('design', 1, 'image', '', '', '', 'lg'),
  ('design', 2, 'image', '', '', '', 'sm'),
  ('design', 3, 'image', '', '', '', 'sm'),
  ('design', 4, 'image', '', '', '', 'lg'),
  ('design', 5, 'image', '', '', '', 'sm'),
  ('design', 6, 'image', '', '', '', 'sm'),
  ('develop', 1, 'image', '', '', '', 'lg'),
  ('develop', 2, 'image', '', '', '', 'sm'),
  ('develop', 3, 'image', '', '', '', 'sm'),
  ('develop', 4, 'image', '', '', '', 'lg'),
  ('develop', 5, 'image', '', '', '', 'sm'),
  ('develop', 6, 'image', '', '', '', 'sm'),
  ('market', 1, 'image', '', '', '', 'lg'),
  ('market', 2, 'image', '', '', '', 'sm'),
  ('market', 3, 'image', '', '', '', 'sm'),
  ('market', 4, 'image', '', '', '', 'sm'),
  ('market', 5, 'image', '', '', '', 'lg'),
  ('market', 6, 'image', '', '', '', 'sm'),
  ('manage', 1, 'image', '', '', '', 'sm'),
  ('manage', 2, 'image', '', '', '', 'sm'),
  ('manage', 3, 'image', '', '', '', 'lg'),
  ('manage', 4, 'image', '', '', '', 'sm'),
  ('manage', 5, 'image', '', '', '', 'lg'),
  ('manage', 6, 'image', '', '', '', 'sm')
ON CONFLICT (category, slot) DO NOTHING;

-- Services landing gallery tiles — run on Supabase if migration 011 was not applied.
CREATE TABLE IF NOT EXISTS services_gallery_tiles (
  category VARCHAR(16) NOT NULL CHECK (category IN ('design', 'develop', 'market', 'manage')),
  slot SMALLINT NOT NULL CHECK (slot BETWEEN 1 AND 6),
  media_type VARCHAR(16) NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'gradient')),
  image_url VARCHAR(1024) NOT NULL DEFAULT '',
  alt_text VARCHAR(220) NOT NULL DEFAULT '',
  gradient_css VARCHAR(512) NOT NULL DEFAULT '',
  tile_size VARCHAR(8) NOT NULL DEFAULT 'sm' CHECK (tile_size IN ('lg', 'sm')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (category, slot)
);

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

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
  ('design', 1, 'image', '/media/d1%20(1).jpg', 'Design work 1', '', 'lg'),
  ('design', 2, 'image', '/media/d1%20(2).jpg', 'Design work 2', '', 'sm'),
  ('design', 3, 'image', '/media/d1%20(3).jpg', 'Design work 3', '', 'sm'),
  ('design', 4, 'image', '/media/d1%20(4).jpg', 'Design work 4', '', 'lg'),
  ('design', 5, 'image', '/media/d1%20(5).jpg', 'Design work 5', '', 'sm'),
  ('design', 6, 'image', '/media/d1%20(6).jpg', 'Design work 6', '', 'sm'),
  ('develop', 1, 'image', '/media/Kamaan%20Dev%20section-07.webp', 'Development work, healthcare site', '', 'lg'),
  ('develop', 2, 'image', '/media/Kamaan%20Dev%20section-10%20(1).webp', 'Development work, services layout', '', 'sm'),
  ('develop', 3, 'image', '/media/Maraya%20web%20kamaan-06%20(4).webp', 'Development work, Maraya web', '', 'sm'),
  ('develop', 4, 'image', '/media/Kamaan%20Dev%20section-08.webp', 'Development work, services hero', '', 'lg'),
  ('develop', 5, 'image', '/media/Kamaan%20Dev%20section-09%20(1).webp', 'Development work, product showcase', '', 'sm'),
  ('develop', 6, 'image', '/media/Kamaan%20ihayat%20web-11%20(1).webp', 'Development work, Ihayat web', '', 'sm'),
  ('market', 1, 'gradient', '', '', 'linear-gradient(135deg, #be123c 0%, #9f1239 100%)', 'lg'),
  ('market', 2, 'gradient', '', '', 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)', 'sm'),
  ('market', 3, 'gradient', '', '', 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)', 'sm'),
  ('market', 4, 'image', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMnlmNHQ0bWwxem5mM2VhM2dkOHBmcDJmM3lnc3A0YnYxNWhkMnlyeSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/26tn33aiTi1jkl6H6/giphy.gif', 'Market campaign preview', '', 'sm'),
  ('market', 5, 'gradient', '', '', 'linear-gradient(135deg, #4c1d95 0%, #5b21b6 100%)', 'lg'),
  ('market', 6, 'gradient', '', '', 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)', 'sm'),
  ('manage', 1, 'gradient', '', '', 'linear-gradient(135deg, #334155 0%, #1e293b 100%)', 'sm'),
  ('manage', 2, 'gradient', '', '', 'linear-gradient(135deg, #475569 0%, #334155 100%)', 'sm'),
  ('manage', 3, 'gradient', '', '', 'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)', 'lg'),
  ('manage', 4, 'gradient', '', '', 'linear-gradient(135deg, #78716c 0%, #57534e 100%)', 'sm'),
  ('manage', 5, 'image', 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdTl0eWhwN2h6aWg2MXN4OHNnN2x3Y2VxN2UwOW5jMGlwNmpjZWx1eSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3oKIPtjElfqwMOTbH2/giphy.gif', 'Operations dashboard preview', '', 'lg'),
  ('manage', 6, 'gradient', '', '', 'linear-gradient(135deg, #292524 0%, #44403c 100%)', 'sm')
ON CONFLICT (category, slot) DO NOTHING;

CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE TABLE IF NOT EXISTS admin_auth_config (
  id SMALLINT PRIMARY KEY,
  recovery_code_hash CHAR(64) NOT NULL,
  recovery_hint VARCHAR(255) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE TABLE IF NOT EXISTS footer_theme_settings (
  id SMALLINT PRIMARY KEY,
  gradient_start VARCHAR(7) NOT NULL DEFAULT '#000000',
  gradient_end VARCHAR(7) NOT NULL DEFAULT '#000000',
  glow_color VARCHAR(7) NOT NULL DEFAULT '#1a1a1a',
  surface_color VARCHAR(7) NOT NULL DEFAULT '#141414',
  text_color VARCHAR(7) NOT NULL DEFAULT '#e9f1ea',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
INSERT INTO footer_theme_settings (id, gradient_start, gradient_end, glow_color, surface_color, text_color)
VALUES (1, '#000000', '#000000', '#1a1a1a', '#141414', '#e9f1ea')
ON CONFLICT (id) DO UPDATE SET
  gradient_start = EXCLUDED.gradient_start,
  gradient_end = EXCLUDED.gradient_end,
  glow_color = EXCLUDED.glow_color,
  surface_color = EXCLUDED.surface_color,
  text_color = EXCLUDED.text_color;
-- @end
CREATE TABLE IF NOT EXISTS agency_hero (
  id SMALLINT PRIMARY KEY,
  headline_lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  subheadline VARCHAR(1024) NOT NULL DEFAULT '',
  video_poster_url VARCHAR(2048) NOT NULL DEFAULT '',
  video_mp4_url VARCHAR(2048) NOT NULL DEFAULT '',
  video_webm_url VARCHAR(2048) NOT NULL DEFAULT '',
  cta_label VARCHAR(255) NOT NULL DEFAULT '',
  cta_href VARCHAR(512) NOT NULL DEFAULT '',
  background_scene_id VARCHAR(64) NOT NULL DEFAULT '',
  is_published SMALLINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
INSERT INTO agency_hero (id, headline_lines, subheadline, video_poster_url, video_mp4_url, video_webm_url, cta_label, cta_href, background_scene_id, is_published)
VALUES (
  1,
  '["Shape brands people remember", "Ship experiences that convert", "Partner from strategy to launch"]'::jsonb,
  'Strategy-led design and development for teams who care about growth — not just aesthetics.',
  '',
  'media/buisnessmeeting.mp4',
  '',
  'Start a project',
  'contact.html',
  '',
  1
)
ON CONFLICT (id) DO UPDATE SET
  headline_lines = EXCLUDED.headline_lines,
  subheadline = EXCLUDED.subheadline,
  video_mp4_url = EXCLUDED.video_mp4_url,
  cta_label = EXCLUDED.cta_label,
  cta_href = EXCLUDED.cta_href;
-- @end
CREATE TABLE IF NOT EXISTS team_intro_settings (
  id SMALLINT PRIMARY KEY,
  eyebrow VARCHAR(120) NOT NULL DEFAULT 'Built for Value',
  headline_line_1 VARCHAR(80) NOT NULL DEFAULT 'Over',
  headline_line_2 VARCHAR(80) NOT NULL DEFAULT 'Volume',
  cta_label VARCHAR(80) NOT NULL DEFAULT 'Know more about us',
  cta_href VARCHAR(255) NOT NULL DEFAULT 'services.html',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
INSERT INTO team_intro_settings (id, eyebrow, headline_line_1, headline_line_2, cta_label, cta_href)
VALUES (1, 'Built for Value', 'Over', 'Volume', 'Know more about us', 'services.html')
ON CONFLICT (id) DO NOTHING;
-- @end
CREATE TABLE IF NOT EXISTS team_intro_members (
  id SERIAL PRIMARY KEY,
  image_url VARCHAR(255) NOT NULL,
  alt_text VARCHAR(220) NOT NULL DEFAULT '',
  member_name VARCHAR(120) NOT NULL,
  member_role VARCHAR(160) NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_team_intro_members_active_sort ON team_intro_members (is_active, sort_order, id);
-- @end
CREATE TABLE IF NOT EXISTS trusted_founders_settings (
  id SMALLINT PRIMARY KEY,
  main_title VARCHAR(200) NOT NULL DEFAULT 'Trust by Founders',
  stat_line VARCHAR(200) NOT NULL DEFAULT '+40 founders',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
INSERT INTO trusted_founders_settings (id, main_title, stat_line)
VALUES (1, 'Trust by Founders', '+40 founders')
ON CONFLICT (id) DO NOTHING;
-- @end
CREATE TABLE IF NOT EXISTS trusted_founders_video_slots (
  slot SMALLINT PRIMARY KEY,
  video_url VARCHAR(512) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
INSERT INTO trusted_founders_video_slots (slot, video_url) VALUES
  (1, './media/showreel-120fps.mp4'),
  (2, './media/buisnessmeeting.mp4'),
  (3, './media/showreel-120fps.mp4'),
  (4, './media/buisnessmeeting.mp4'),
  (5, './media/showreel-120fps.mp4'),
  (6, './media/buisnessmeeting.mp4'),
  (7, './media/showreel-120fps.mp4')
ON CONFLICT (slot) DO UPDATE SET video_url = EXCLUDED.video_url;
-- @end
CREATE TABLE IF NOT EXISTS client_confessions (
  id BIGSERIAL PRIMARY KEY,
  body TEXT NOT NULL,
  attribution VARCHAR(512) NOT NULL,
  variant VARCHAR(16) NOT NULL DEFAULT 'cream' CHECK (variant IN ('cream', 'red')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_client_confessions_created ON client_confessions (created_at DESC, id DESC);
-- @end
CREATE TABLE IF NOT EXISTS blog_posts (
  id SERIAL PRIMARY KEY,
  title VARCHAR(512) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  image_url VARCHAR(512) NOT NULL DEFAULT '',
  meta_title VARCHAR(255) NOT NULL DEFAULT '',
  meta_keywords VARCHAR(512) NOT NULL DEFAULT '',
  meta_excerpt VARCHAR(512) NOT NULL DEFAULT '',
  categories VARCHAR(255) NOT NULL DEFAULT '',
  author VARCHAR(160) NOT NULL DEFAULT '',
  published_at DATE NULL,
  content_html TEXT NOT NULL,
  is_featured SMALLINT NOT NULL DEFAULT 0,
  is_published SMALLINT NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts (is_published, published_at DESC NULLS LAST, id DESC);
-- @end
CREATE INDEX IF NOT EXISTS idx_blog_posts_featured ON blog_posts (is_featured, sort_order);
-- @end
CREATE TABLE IF NOT EXISTS works_projects (
  id SERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(160) NOT NULL UNIQUE,
  industry VARCHAR(80) NOT NULL DEFAULT 'all',
  categories VARCHAR(255) NOT NULL DEFAULT '',
  summary TEXT,
  main_media_type VARCHAR(16) NOT NULL DEFAULT 'image' CHECK (main_media_type IN ('image', 'video')),
  main_media_url VARCHAR(255) NOT NULL DEFAULT '',
  is_published SMALLINT NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_works_projects_pub_sort ON works_projects (is_published, sort_order, id);
-- @end
CREATE TABLE IF NOT EXISTS works_project_blocks (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES works_projects(id) ON DELETE CASCADE,
  media_type VARCHAR(16) NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  layout_type VARCHAR(16) NOT NULL DEFAULT 'short' CHECK (layout_type IN ('long', 'short')),
  media_url VARCHAR(255) NOT NULL,
  caption VARCHAR(255) NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_works_project_blocks_sort ON works_project_blocks (project_id, sort_order, id);
-- @end
CREATE TABLE IF NOT EXISTS case_studies (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(128) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  year SMALLINT NOT NULL DEFAULT 2024,
  industry VARCHAR(128) NOT NULL DEFAULT '',
  tagline VARCHAR(512) NOT NULL DEFAULT '',
  hero_intro TEXT,
  hero_color VARCHAR(32) NOT NULL DEFAULT '#5b21b6',
  hero_initials VARCHAR(16) NOT NULL DEFAULT '',
  client_name VARCHAR(255) NOT NULL DEFAULT '',
  client_country_code VARCHAR(8) NOT NULL DEFAULT '',
  location_label VARCHAR(255) NOT NULL DEFAULT '',
  timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  book_call_url VARCHAR(512) NOT NULL DEFAULT '',
  launch_project_url VARCHAR(2048) NOT NULL DEFAULT '',
  launch_project_label VARCHAR(255) NOT NULL DEFAULT '',
  promo_kicker VARCHAR(255) NOT NULL DEFAULT '',
  promo_headline VARCHAR(255) NOT NULL DEFAULT '',
  promo_badge VARCHAR(128) NOT NULL DEFAULT '',
  promo_video_url VARCHAR(2048) NOT NULL DEFAULT '',
  promo_video_poster_url VARCHAR(2048) NOT NULL DEFAULT '',
  promo_overlay_label VARCHAR(255) NOT NULL DEFAULT '',
  case_study_video_title VARCHAR(255) NOT NULL DEFAULT '',
  case_study_video_title_color VARCHAR(32) NOT NULL DEFAULT '#ffffff',
  post_video_heading VARCHAR(255) NOT NULL DEFAULT '',
  post_video_description TEXT NOT NULL DEFAULT '',
  is_published SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_case_studies_published ON case_studies (is_published);
-- @end
CREATE TABLE IF NOT EXISTS case_study_gallery_items (
  id SERIAL PRIMARY KEY,
  case_study_id INTEGER NOT NULL REFERENCES case_studies(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  image_url VARCHAR(2048) NOT NULL,
  caption VARCHAR(1024) NOT NULL DEFAULT '',
  label VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- @end
CREATE INDEX IF NOT EXISTS idx_case_study_gallery_case ON case_study_gallery_items (case_study_id);
-- @end
INSERT INTO admin_users (username, password, is_active)
VALUES ('admin', '$2b$10$8oD9k.d.CaRRYu97bqLwOuxG.5Xls8XO2O8ufnsNVS159Ir16BR1.', 1)
ON CONFLICT (username) DO UPDATE SET is_active = EXCLUDED.is_active;
-- @end
INSERT INTO admin_auth_config (id, recovery_code_hash, recovery_hint)
VALUES (1, 'fe1af89b73e2dad5093efdd3e8fce5f4adbee1e241a7057b3130e920f76cd0ea', 'Use your secure recovery code')
ON CONFLICT (id) DO UPDATE SET
  recovery_code_hash = EXCLUDED.recovery_code_hash,
  recovery_hint = EXCLUDED.recovery_hint;
-- @end
INSERT INTO case_studies (
  slug, title, year, industry, tagline, hero_color, hero_initials,
  client_name, client_country_code, location_label, timezone, book_call_url, is_published
) VALUES
('qonnect', 'Qonnect', 2025, 'Telecom', 'Feel the True 5G Freedom, Anywhere.', '#6d28d9', 'ba', 'Brand Appart', 'FR', 'Paris, France', 'Europe/Paris', '', 1),
('helvetic-padel-series', 'Helvetic Padel Series', 2024, 'Sport', 'The premier padel league — built to compete at the top.', '#0f172a', 'hp', 'Kamaan Studio', 'CH', 'Zürich, Switzerland', 'Europe/Zurich', '', 1),
('shaal', 'Shaal', 2024, 'E-commerce', 'Luxury craft, told through an editorial shopping experience.', '#78350f', 'sh', 'Shaal', 'PK', 'Lahore, Pakistan', 'Asia/Karachi', '', 1),
('ebbnflow', 'EbbnFlow', 2024, 'SaaS', 'Analytics that feel as fluid as the data they surface.', '#134e4a', 'ef', 'EbbnFlow Inc.', 'US', 'San Francisco, USA', 'America/Los_Angeles', '', 1),
('maraya-rituals', 'Maraya Rituals', 2024, 'Beauty', 'Ritual-led beauty, calm and confident at every touchpoint.', '#4c0519', 'mr', 'Maraya', 'AE', 'Dubai, UAE', 'Asia/Dubai', '', 1),
('digital-aura', 'Digital Aura', 2023, 'SaaS', 'A B2B brand with quiet confidence and clear product story.', '#1e1b4b', 'da', 'Digital Aura', 'DE', 'Berlin, Germany', 'Europe/Berlin', '', 1),
('amena', 'Amena', 2024, 'E-commerce', 'Everyday essentials, elevated through clarity and warmth.', '#9a3412', 'am', 'Amena', 'UK', 'London, UK', 'Europe/London', '', 1),
('interior-moderna', 'Interior Moderna', 2024, 'Interior', 'Spatial branding for studios that sell vision, not just square metres.', '#292524', 'im', 'Interior Moderna', 'IT', 'Milan, Italy', 'Europe/Rome', '', 1),
('wasssl', 'Wasssl', 2023, 'Beverage', 'Launch energy for a drink brand ready to own the shelf.', '#14532d', 'ws', 'Wasssl', 'FR', 'Lyon, France', 'Europe/Paris', '', 1),
('ebbnflow-analytics', 'EbbnFlow Analytics', 2024, 'SaaS', 'Finance and AI signals, packaged for operators who decide fast.', '#0c4a6e', 'ea', 'EbbnFlow', 'US', 'New York, USA', 'America/New_York', '', 1),
('northline-capital', 'Northline Capital', 2024, 'Finance', 'Capital with conviction — decks and narrative for serious investors.', '#171717', 'nc', 'Northline', 'CA', 'Toronto, Canada', 'America/Toronto', '', 1)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  year = EXCLUDED.year,
  industry = EXCLUDED.industry,
  tagline = EXCLUDED.tagline,
  hero_color = EXCLUDED.hero_color,
  hero_initials = EXCLUDED.hero_initials,
  client_name = EXCLUDED.client_name,
  client_country_code = EXCLUDED.client_country_code,
  location_label = EXCLUDED.location_label,
  timezone = EXCLUDED.timezone,
  book_call_url = EXCLUDED.book_call_url,
  is_published = EXCLUDED.is_published;
-- @end
UPDATE case_studies SET
  promo_kicker = 'Design & Development',
  promo_headline = 'Made Great',
  promo_badge = 'Clutch 4.9 ★',
  promo_overlay_label = 'Case film',
  case_study_video_title = 'Case film',
  case_study_video_title_color = '#ffffff',
  promo_video_url = 'media/buisnessmeeting.mp4',
  post_video_heading = 'Built for outcomes',
  post_video_description = 'From fast-growing startups to experienced companies, we deliver functional design, high-quality code and well-thought strategy to increase your odds of success in the digital world.'
WHERE slug = 'qonnect';
-- @end

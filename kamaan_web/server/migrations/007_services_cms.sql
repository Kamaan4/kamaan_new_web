CREATE TABLE IF NOT EXISTS services_landing (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  html_content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- @end

CREATE TABLE IF NOT EXISTS service_offerings (
  id SERIAL PRIMARY KEY,
  category VARCHAR(32) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  title VARCHAR(200) NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  body_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  deliverables_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  page_json JSONB,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category, slug)
);

CREATE INDEX IF NOT EXISTS idx_service_offerings_category ON service_offerings (category, sort_order);

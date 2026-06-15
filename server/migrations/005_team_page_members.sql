CREATE TABLE IF NOT EXISTS team_page_members (
  id SERIAL PRIMARY KEY,
  image_url VARCHAR(512) NOT NULL,
  alt_text VARCHAR(220) NOT NULL DEFAULT '',
  member_name VARCHAR(120) NOT NULL,
  member_role VARCHAR(160) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_page_members_active_sort
  ON team_page_members (is_active, sort_order, id);

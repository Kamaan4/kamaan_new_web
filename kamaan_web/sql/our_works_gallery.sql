-- Homepage "Our works" portrait gallery — exactly 5 scroll slots (video + caption each).
-- Run on Postgres (Supabase) if migrations are not applied automatically.

CREATE TABLE IF NOT EXISTS our_works_gallery_slots (
  slot SMALLINT PRIMARY KEY CHECK (slot BETWEEN 1 AND 5),
  video_url VARCHAR(512) NOT NULL DEFAULT '',
  caption_text TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO our_works_gallery_slots (slot) VALUES (1), (2), (3), (4), (5)
ON CONFLICT (slot) DO NOTHING;

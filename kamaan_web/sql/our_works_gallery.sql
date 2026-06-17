-- Homepage "Our works" portrait gallery — run once on Supabase if admin save fails.
-- Safe to re-run (IF NOT EXISTS / ON CONFLICT DO NOTHING).

CREATE TABLE IF NOT EXISTS our_works_gallery_slots (
  slot SMALLINT PRIMARY KEY CHECK (slot BETWEEN 1 AND 5),
  video_url VARCHAR(512) NOT NULL DEFAULT '',
  caption_text TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO our_works_gallery_slots (slot) VALUES (1), (2), (3), (4), (5)
ON CONFLICT (slot) DO NOTHING;

ALTER TABLE our_works_gallery_slots
  ADD COLUMN IF NOT EXISTS client_name VARCHAR(64) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS caption_body VARCHAR(200) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hashtag_1 VARCHAR(40) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hashtag_2 VARCHAR(40) NOT NULL DEFAULT '';

UPDATE our_works_gallery_slots
SET caption_body = LEFT(TRIM(caption_text), 200)
WHERE caption_body = '' AND TRIM(caption_text) <> '';

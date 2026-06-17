-- Our works gallery: structured caption fields (client, body, hashtags).
-- Run on Postgres if migration 010 was not applied automatically.

ALTER TABLE our_works_gallery_slots
  ADD COLUMN IF NOT EXISTS client_name VARCHAR(64) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS caption_body VARCHAR(200) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hashtag_1 VARCHAR(40) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hashtag_2 VARCHAR(40) NOT NULL DEFAULT '';

UPDATE our_works_gallery_slots
SET caption_body = LEFT(TRIM(caption_text), 200)
WHERE caption_body = '' AND TRIM(caption_text) <> '';

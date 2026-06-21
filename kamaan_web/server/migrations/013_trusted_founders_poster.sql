-- Cover image (first-frame poster) per Trust by Founders video slot.
-- Lets the homepage show a lightweight image and only load the heavy video on click.
ALTER TABLE trusted_founders_video_slots
  ADD COLUMN IF NOT EXISTS poster_url VARCHAR(2048) NOT NULL DEFAULT '';

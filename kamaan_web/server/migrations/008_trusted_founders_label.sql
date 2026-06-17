-- Optional founder label per Trust by Founders video slot (lightbox caption).
ALTER TABLE trusted_founders_video_slots
  ADD COLUMN IF NOT EXISTS label VARCHAR(200) NOT NULL DEFAULT '';

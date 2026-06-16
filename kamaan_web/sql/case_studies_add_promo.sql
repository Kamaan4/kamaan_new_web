-- Run once if your table was created before promo columns existed.
-- If you see "Duplicate column", the columns are already there — skip this file.

ALTER TABLE case_studies
  ADD COLUMN promo_kicker VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Top line, e.g. Design & Development' AFTER book_call_url,
  ADD COLUMN promo_headline VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Accent line, e.g. Made Great' AFTER promo_kicker,
  ADD COLUMN promo_badge VARCHAR(128) NOT NULL DEFAULT '' COMMENT 'e.g. Clutch 4.9' AFTER promo_headline,
  ADD COLUMN promo_video_url VARCHAR(2048) NOT NULL DEFAULT '' COMMENT 'MP4 URL (Cloudflare or https)' AFTER promo_badge,
  ADD COLUMN promo_video_poster_url VARCHAR(2048) NOT NULL DEFAULT '' AFTER promo_video_url,
  ADD COLUMN promo_overlay_label VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Small label on video' AFTER promo_video_poster_url;

-- Then set URLs/copy in phpMyAdmin, or run the UPDATE block at the end of sql/case_studies.sql.

-- Post-video description text (admin textarea + public case study).
-- Safe to re-run: uses IF NOT EXISTS (MariaDB 10.3.3+, MySQL 8.0.12+).
-- If the column already exists, this does nothing.

ALTER TABLE case_studies
  ADD COLUMN IF NOT EXISTS post_video_description VARCHAR(2048) NOT NULL DEFAULT ''
  COMMENT 'Full-screen copy after hero/video scroll'
  AFTER case_study_video_title;

-- For longer text, also run: sql/case_studies_post_video_description_text.sql

-- Optional seed:
-- UPDATE case_studies SET post_video_description = '…' WHERE slug = 'qonnect';

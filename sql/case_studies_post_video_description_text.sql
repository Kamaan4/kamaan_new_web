-- Allow long "Post-video description" text in admin (was VARCHAR(2048)).
-- Run once in phpMyAdmin → SQL, against your kamaan database.

ALTER TABLE case_studies
  MODIFY COLUMN post_video_description TEXT NOT NULL;

-- Post-video section heading (admin + case study template).
-- Safe to re-run: uses IF NOT EXISTS (MariaDB 10.3.3+, MySQL 8.0.12+).
-- If you see #1060 Duplicate column without IF NOT EXISTS support, the column is already there — skip this file.

ALTER TABLE case_studies
  ADD COLUMN IF NOT EXISTS post_video_heading VARCHAR(255) NOT NULL DEFAULT ''
  COMMENT 'Heading above full-screen description block'
  AFTER case_study_video_title;

-- Optional seed (only if you use slug qonnect):
-- UPDATE case_studies SET post_video_heading = 'Built for outcomes' WHERE slug = 'qonnect';

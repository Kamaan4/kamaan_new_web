-- Headline above the hero GSAP video (per project). Run once on existing DBs.
-- If you see "Duplicate column name", skip this file.

ALTER TABLE case_studies
  ADD COLUMN case_study_video_title VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Headline above hero GSAP video' AFTER promo_overlay_label;

-- After the column exists: set text per project (example), or copy from overlay label:
-- UPDATE case_studies SET case_study_video_title = 'Case film' WHERE slug = 'qonnect';
-- UPDATE case_studies SET case_study_video_title = promo_overlay_label WHERE case_study_video_title = '' AND promo_overlay_label <> '';

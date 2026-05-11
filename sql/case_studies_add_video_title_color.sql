ALTER TABLE case_studies
  ADD COLUMN case_study_video_title_color VARCHAR(32) NOT NULL DEFAULT '#ffffff'
  COMMENT 'Color for case_study_video_title'
  AFTER case_study_video_title;

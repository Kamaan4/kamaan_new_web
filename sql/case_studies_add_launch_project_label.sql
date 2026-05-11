-- Text label for the "Launch project" button.
-- Safe to run more than once: skips if `launch_project_label` already exists.

SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'case_studies'
    AND COLUMN_NAME = 'launch_project_label'
);

SET @sql := IF(
  @col_exists = 0,
  'ALTER TABLE case_studies ADD COLUMN launch_project_label VARCHAR(255) NOT NULL DEFAULT '''' COMMENT ''Button text for Launch project CTA'' AFTER launch_project_url',
  'SELECT ''launch_project_label already present — skipped'' AS message'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

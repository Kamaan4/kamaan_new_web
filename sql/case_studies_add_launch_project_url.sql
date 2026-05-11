-- Live site URL for the "Launch project" button.
-- Safe to run more than once: skips if `launch_project_url` already exists.
-- If you already ran the old ALTER and got #1060 Duplicate column name, your DB is fine — nothing to do.

SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'case_studies'
    AND COLUMN_NAME = 'launch_project_url'
);

SET @sql := IF(
  @col_exists = 0,
  'ALTER TABLE case_studies ADD COLUMN launch_project_url VARCHAR(2048) NOT NULL DEFAULT '''' COMMENT ''Public live project URL (Launch project CTA)'' AFTER book_call_url',
  'SELECT ''launch_project_url already present — skipped'' AS message'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

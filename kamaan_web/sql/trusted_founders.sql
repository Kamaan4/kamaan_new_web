-- Trust by Founders section — headline + exactly 5 homepage fan videos (slots 1–5, center = 3).
-- Run this file on your MySQL/MariaDB database (same DB as the rest of the site).

CREATE TABLE IF NOT EXISTS trusted_founders_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  main_title VARCHAR(200) NOT NULL DEFAULT 'Trusted by Founders',
  stat_line VARCHAR(200) NOT NULL DEFAULT '40+ founders',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO trusted_founders_settings (id, main_title, stat_line)
VALUES (1, 'Trusted by Founders', '40+ founders')
ON DUPLICATE KEY UPDATE id = id;

CREATE TABLE IF NOT EXISTS trusted_founders_video_slots (
  slot TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  video_url VARCHAR(512) NOT NULL,
  label VARCHAR(200) NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed empty slots once; admin sets URLs. Do not overwrite on re-run.
INSERT IGNORE INTO trusted_founders_video_slots (slot, video_url, label) VALUES
  (1, '', ''),
  (2, '', ''),
  (3, '', ''),
  (4, '', ''),
  (5, '', '');

-- Trust by Founders section — headline + exactly 7 homepage fan videos (slots 1–7, center = 4).
-- Run this file on your MySQL/MariaDB database (same DB as the rest of the site).

CREATE TABLE IF NOT EXISTS trusted_founders_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  main_title VARCHAR(200) NOT NULL DEFAULT 'Trust by Founders',
  stat_line VARCHAR(200) NOT NULL DEFAULT '+40 founders',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO trusted_founders_settings (id, main_title, stat_line)
VALUES (1, 'Trust by Founders', '+40 founders')
ON DUPLICATE KEY UPDATE
  main_title = VALUES(main_title),
  stat_line = VALUES(stat_line);

CREATE TABLE IF NOT EXISTS trusted_founders_video_slots (
  slot TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  video_url VARCHAR(512) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO trusted_founders_video_slots (slot, video_url) VALUES
  (1, './media/showreel-120fps.mp4'),
  (2, './media/buisnessmeeting.mp4'),
  (3, './media/showreel-120fps.mp4'),
  (4, './media/buisnessmeeting.mp4'),
  (5, './media/showreel-120fps.mp4'),
  (6, './media/buisnessmeeting.mp4'),
  (7, './media/showreel-120fps.mp4')
ON DUPLICATE KEY UPDATE
  video_url = VALUES(video_url);

-- Homepage / agency hero (single row). Import after kamaan DB exists.

CREATE TABLE IF NOT EXISTS agency_hero (
  id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  headline_lines JSON NOT NULL COMMENT '["Line 1","Line 2", ...]',
  subheadline VARCHAR(1024) NOT NULL DEFAULT '',
  video_poster_url VARCHAR(2048) NOT NULL DEFAULT '',
  video_mp4_url VARCHAR(2048) NOT NULL DEFAULT '',
  video_webm_url VARCHAR(2048) NOT NULL DEFAULT '' COMMENT 'Optional',
  cta_label VARCHAR(255) NOT NULL DEFAULT '',
  cta_href VARCHAR(512) NOT NULL DEFAULT '',
  background_scene_id VARCHAR(64) NOT NULL DEFAULT '' COMMENT 'Optional scene/key for layered BGs',
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO agency_hero (
  id,
  headline_lines,
  subheadline,
  video_poster_url,
  video_mp4_url,
  cta_label,
  cta_href
) VALUES (
  1,
  '["Shape brands people remember", "Ship experiences that convert", "Partner from strategy to launch"]',
  'Strategy-led design and development for teams who care about growth — not just aesthetics.',
  '',
  'media/buisnessmeeting.mp4',
  'Start a project',
  'contact.html'
)
ON DUPLICATE KEY UPDATE
  headline_lines = VALUES(headline_lines),
  subheadline = VALUES(subheadline),
  video_mp4_url = VALUES(video_mp4_url),
  cta_label = VALUES(cta_label),
  cta_href = VALUES(cta_href);

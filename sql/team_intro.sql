CREATE TABLE IF NOT EXISTS team_intro_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  eyebrow VARCHAR(120) NOT NULL DEFAULT 'Built for Value',
  headline_line_1 VARCHAR(80) NOT NULL DEFAULT 'Over',
  headline_line_2 VARCHAR(80) NOT NULL DEFAULT 'Volume',
  cta_label VARCHAR(80) NOT NULL DEFAULT 'Know more about us',
  cta_href VARCHAR(255) NOT NULL DEFAULT 'services.html',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO team_intro_settings (id, eyebrow, headline_line_1, headline_line_2, cta_label, cta_href)
VALUES (1, 'Built for Value', 'Over', 'Volume', 'Know more about us', 'services.html')
ON DUPLICATE KEY UPDATE
  eyebrow = VALUES(eyebrow),
  headline_line_1 = VALUES(headline_line_1),
  headline_line_2 = VALUES(headline_line_2),
  cta_label = VALUES(cta_label),
  cta_href = VALUES(cta_href);

CREATE TABLE IF NOT EXISTS team_intro_members (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  image_url VARCHAR(255) NOT NULL,
  alt_text VARCHAR(220) NOT NULL DEFAULT '',
  member_name VARCHAR(120) NOT NULL,
  member_role VARCHAR(160) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_team_intro_members_active_sort (is_active, sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

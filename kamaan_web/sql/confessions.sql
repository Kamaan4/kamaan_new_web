-- Client confessions table (MySQL / MariaDB)

CREATE TABLE IF NOT EXISTS client_confessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  body TEXT NOT NULL COMMENT 'Quote / testimonial text',
  attribution VARCHAR(512) NOT NULL COMMENT 'Name, role, company (shown as cite)',
  variant ENUM('cream', 'red') NOT NULL DEFAULT 'cream',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- MySQL (phpMyAdmin / Hostinger) — client confessions for services marquee

CREATE TABLE IF NOT EXISTS client_confessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  quote_text TEXT NOT NULL,
  attribution TEXT NOT NULL,
  variant VARCHAR(16) NOT NULL DEFAULT 'cream',
  sort_order INT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_client_confessions_public_order (is_published, sort_order, id),
  CONSTRAINT chk_client_confessions_variant CHECK (variant IN ('cream', 'red'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

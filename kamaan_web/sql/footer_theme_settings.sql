CREATE TABLE IF NOT EXISTS footer_theme_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  gradient_start VARCHAR(7) NOT NULL DEFAULT '#000000',
  gradient_end VARCHAR(7) NOT NULL DEFAULT '#000000',
  glow_color VARCHAR(7) NOT NULL DEFAULT '#1a1a1a',
  surface_color VARCHAR(7) NOT NULL DEFAULT '#141414',
  text_color VARCHAR(7) NOT NULL DEFAULT '#e9f1ea',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO footer_theme_settings (id, gradient_start, gradient_end, glow_color, surface_color, text_color)
VALUES (1, '#000000', '#000000', '#1a1a1a', '#141414', '#e9f1ea')
ON DUPLICATE KEY UPDATE
  gradient_start = VALUES(gradient_start),
  gradient_end = VALUES(gradient_end),
  glow_color = VALUES(glow_color),
  surface_color = VALUES(surface_color),
  text_color = VALUES(text_color);
CREATE TABLE IF NOT EXISTS footer_theme_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  gradient_start VARCHAR(7) NOT NULL DEFAULT '#000000',
  gradient_end VARCHAR(7) NOT NULL DEFAULT '#000000',
  glow_color VARCHAR(7) NOT NULL DEFAULT '#1a1a1a',
  surface_color VARCHAR(7) NOT NULL DEFAULT '#141414',
  text_color VARCHAR(7) NOT NULL DEFAULT '#e9f1ea',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO footer_theme_settings (id, gradient_start, gradient_end, glow_color, surface_color, text_color)
VALUES (1, '#000000', '#000000', '#1a1a1a', '#141414', '#e9f1ea')
ON DUPLICATE KEY UPDATE
  gradient_start = VALUES(gradient_start),
  gradient_end = VALUES(gradient_end),
  glow_color = VALUES(glow_color),
  surface_color = VALUES(surface_color),
  text_color = VALUES(text_color);

CREATE TABLE IF NOT EXISTS footer_theme_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  gradient_start VARCHAR(7) NOT NULL DEFAULT '#0f2f2c',
  gradient_end VARCHAR(7) NOT NULL DEFAULT '#0f1720',
  glow_color VARCHAR(7) NOT NULL DEFAULT '#a8f29a',
  surface_color VARCHAR(7) NOT NULL DEFAULT '#121a20',
  text_color VARCHAR(7) NOT NULL DEFAULT '#e9f1ea',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO footer_theme_settings (id, gradient_start, gradient_end, glow_color, surface_color, text_color)
VALUES (1, '#0f2f2c', '#0f1720', '#a8f29a', '#121a20', '#e9f1ea')
ON DUPLICATE KEY UPDATE
  gradient_start = VALUES(gradient_start),
  gradient_end = VALUES(gradient_end),
  glow_color = VALUES(glow_color),
  surface_color = VALUES(surface_color),
  text_color = VALUES(text_color);
CREATE TABLE IF NOT EXISTS footer_theme_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  gradient_start VARCHAR(7) NOT NULL DEFAULT '#0f2f2c',
  gradient_end VARCHAR(7) NOT NULL DEFAULT '#0f1720',
  glow_color VARCHAR(7) NOT NULL DEFAULT '#a8f29a',
  surface_color VARCHAR(7) NOT NULL DEFAULT '#121a20',
  text_color VARCHAR(7) NOT NULL DEFAULT '#e9f1ea',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO footer_theme_settings (id, gradient_start, gradient_end, glow_color, surface_color, text_color)
VALUES (1, '#0f2f2c', '#0f1720', '#a8f29a', '#121a20', '#e9f1ea')
ON DUPLICATE KEY UPDATE
  gradient_start = VALUES(gradient_start),
  gradient_end = VALUES(gradient_end),
  glow_color = VALUES(glow_color),
  surface_color = VALUES(surface_color),
  text_color = VALUES(text_color);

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

-- Optional seed (only when table is empty; safe to re-run)
INSERT INTO client_confessions (quote_text, attribution, variant, sort_order, is_published)
SELECT * FROM (
  SELECT
    'Since launching the new site, bounce dropped and conversions improved significantly. The team blended strategy and execution perfectly.' AS quote_text,
    'Yuri Pereira — Marketing & Growth' AS attribution,
    'cream' AS variant,
    1 AS sort_order,
    1 AS is_published
  UNION ALL SELECT
    'Their creativity is not just aesthetic — it directly drives business value and momentum for our team.',
    'Jeff Mziray — CEO, DashQ',
    'red',
    2,
    1
  UNION ALL SELECT
    'Thoughtful, collaborative, and fast. They translated our direction into a digital experience that actually feels like us.',
    'Shannon Hill — Sr. Director of Marketing',
    'cream',
    3,
    1
  UNION ALL SELECT
    'We experienced a surge in client acquisition after launch — their brand and web work finally feels like us.',
    'Matan Slagter — CEO, Armadillo',
    'red',
    4,
    1
  UNION ALL SELECT
    'They combine strong design with digital execution — our deck and site finally tell one coherent story.',
    'Mike Weber — Chief Growth Officer',
    'cream',
    5,
    1
  UNION ALL SELECT
    'The team is epic to work with. Creativity that doesn''t just look good — it drives outcomes.',
    'Jeff Mziray — CEO',
    'red',
    6,
    1
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM client_confessions LIMIT 1);

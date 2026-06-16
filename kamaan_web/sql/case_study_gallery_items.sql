-- Case study gallery: unlimited images per case study (caption + label under each).
-- Run after case_studies exists. Requires InnoDB for foreign key.

CREATE TABLE IF NOT EXISTS case_study_gallery_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_study_id INT UNSIGNED NOT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  image_url VARCHAR(2048) NOT NULL COMMENT 'Relative site path or https URL',
  caption VARCHAR(1024) NOT NULL DEFAULT '' COMMENT 'Bold description under image',
  label VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Small line e.g. product / client',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_case_study_gallery_case (case_study_id),
  CONSTRAINT fk_case_study_gallery_case
    FOREIGN KEY (case_study_id) REFERENCES case_studies(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dummy rows for slug qonnect (replace image_url with your assets when ready)
INSERT INTO case_study_gallery_items (case_study_id, sort_order, image_url, caption, label)
SELECT id, 0,
  'https://picsum.photos/id/3/1200/900',
  'A prize-winning mobile experience. Designed and developed from zero to launch.',
  'Questim'
FROM case_studies WHERE slug = 'qonnect' LIMIT 1;

INSERT INTO case_study_gallery_items (case_study_id, sort_order, image_url, caption, label)
SELECT id, 1,
  'https://picsum.photos/id/48/1200/900',
  'Making public transport intuitive, fast, and actually enjoyable',
  'IDS BK'
FROM case_studies WHERE slug = 'qonnect' LIMIT 1;

INSERT INTO case_study_gallery_items (case_study_id, sort_order, image_url, caption, label)
SELECT id, 2,
  'https://picsum.photos/id/119/1200/900',
  'Brand systems that scale with the product — from discovery to handoff.',
  'Digital Aura'
FROM case_studies WHERE slug = 'qonnect' LIMIT 1;

INSERT INTO case_study_gallery_items (case_study_id, sort_order, image_url, caption, label)
SELECT id, 3,
  'https://picsum.photos/id/201/1200/900',
  'Editorial commerce with room to breathe — crafted for repeat visits.',
  'Shaal'
FROM case_studies WHERE slug = 'qonnect' LIMIT 1;

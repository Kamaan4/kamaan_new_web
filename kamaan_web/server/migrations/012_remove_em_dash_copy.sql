-- Replace em dashes in site-facing copy stored in the database.
UPDATE site_settings
SET payload = jsonb_set(
  payload,
  '{seo_default_description}',
  to_jsonb('The design partner for top-tier companies, with strategy-led design, development, and marketing.'::text)
)
WHERE id = 1
  AND payload->>'seo_default_description' = 'The design partner for top-tier companies — strategy-led design, development, and marketing.';

UPDATE agency_hero
SET subheadline = 'Strategy-led design and development for teams who care about growth, not just aesthetics.'
WHERE id = 1
  AND subheadline = 'Strategy-led design and development for teams who care about growth — not just aesthetics.';

UPDATE case_studies
SET tagline = 'The premier padel league, built to compete at the top.'
WHERE slug = 'helvetic-padel-series'
  AND tagline = 'The premier padel league — built to compete at the top.';

UPDATE case_studies
SET tagline = 'Capital with conviction: decks and narrative for serious investors.'
WHERE slug = 'northline-capital'
  AND tagline = 'Capital with conviction — decks and narrative for serious investors.';

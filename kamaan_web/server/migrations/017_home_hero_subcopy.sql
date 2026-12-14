-- Homepage hero paragraph. The H1 (home_hero_title) is left as-is.
UPDATE site_settings
SET payload = jsonb_set(
  payload,
  '{home_hero_subcopy}',
  to_jsonb('Kamaan is a full-service digital agency for brands and startups. Design, development, marketing, and management — one team from brief to shipped work.'::text)
),
updated_at = NOW()
WHERE id = 1;

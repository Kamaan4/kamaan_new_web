-- Site footer: black theme (one-time; skip if already black — migrations re-run every deploy).
UPDATE footer_theme_settings
SET
  gradient_start = '#000000',
  gradient_end = '#000000',
  glow_color = '#1a1a1a',
  surface_color = '#141414',
  text_color = '#e9f1ea',
  updated_at = NOW()
WHERE id = 1
  AND gradient_start IS DISTINCT FROM '#000000';
-- @end

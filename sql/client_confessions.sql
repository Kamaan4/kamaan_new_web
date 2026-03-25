-- PostgreSQL — database: kamaansolution (adjust name if yours differs)
-- Client confessions shown on Services page ("Client confessions" marquee)

CREATE TABLE IF NOT EXISTS client_confessions (
  id          BIGSERIAL PRIMARY KEY,
  quote_text  TEXT NOT NULL,
  attribution TEXT NOT NULL,
  variant     VARCHAR(16) NOT NULL DEFAULT 'cream'
              CHECK (variant IN ('cream', 'red')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_confessions_public_order
  ON client_confessions (is_published, sort_order, id);

COMMENT ON TABLE client_confessions IS 'Testimonials for services.html client confessions marquee';

-- Optional: keep updated_at in sync
CREATE OR REPLACE FUNCTION client_confessions_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_client_confessions_updated_at ON client_confessions;
CREATE TRIGGER tr_client_confessions_updated_at
  BEFORE UPDATE ON client_confessions
  FOR EACH ROW
  EXECUTE FUNCTION client_confessions_touch_updated_at();

-- Optional seed (only if table is empty — safe to re-run)
INSERT INTO client_confessions (quote_text, attribution, variant, sort_order, is_published)
SELECT v.quote_text, v.attribution, v.variant, v.sort_order, v.is_published
FROM (
  VALUES
    (
      'Since launching the new site, bounce dropped and conversions improved significantly. The team blended strategy and execution perfectly.',
      'Yuri Pereira — Marketing & Growth',
      'cream'::varchar(16),
      1,
      TRUE
    ),
    (
      'Their creativity is not just aesthetic — it directly drives business value and momentum for our team.',
      'Jeff Mziray — CEO, DashQ',
      'red'::varchar(16),
      2,
      TRUE
    ),
    (
      'Thoughtful, collaborative, and fast. They translated our direction into a digital experience that actually feels like us.',
      'Shannon Hill — Sr. Director of Marketing',
      'cream'::varchar(16),
      3,
      TRUE
    ),
    (
      'We experienced a surge in client acquisition after launch — their brand and web work finally feels like us.',
      'Matan Slagter — CEO, Armadillo',
      'red'::varchar(16),
      4,
      TRUE
    ),
    (
      'They combine strong design with digital execution — our deck and site finally tell one coherent story.',
      'Mike Weber — Chief Growth Officer',
      'cream'::varchar(16),
      5,
      TRUE
    ),
    (
      'The team is epic to work with. Creativity that doesn''t just look good — it drives outcomes.',
      'Jeff Mziray — CEO',
      'red'::varchar(16),
      6,
      TRUE
    )
) AS v(quote_text, attribution, variant, sort_order, is_published)
WHERE NOT EXISTS (SELECT 1 FROM client_confessions LIMIT 1);

-- If your PostgreSQL version errors on EXECUTE FUNCTION, use instead:
--   EXECUTE PROCEDURE client_confessions_touch_updated_at();

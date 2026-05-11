-- Long hero copy for case study template (beside Services column). Run once on existing DBs.

ALTER TABLE case_studies
  ADD COLUMN hero_intro TEXT NULL COMMENT 'Main hero paragraph (left column, beside services)' AFTER tagline;

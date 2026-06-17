import { pool } from './db.js';

/** Idempotent — safe on every gallery read/write (fixes DBs where startup migrations never reached 009/010). */
export async function ensureOurWorksGallerySchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS our_works_gallery_slots (
      slot SMALLINT PRIMARY KEY CHECK (slot BETWEEN 1 AND 5),
      video_url VARCHAR(512) NOT NULL DEFAULT '',
      caption_text TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE our_works_gallery_slots
      ADD COLUMN IF NOT EXISTS client_name VARCHAR(64) NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS caption_body VARCHAR(200) NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS hashtag_1 VARCHAR(40) NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS hashtag_2 VARCHAR(40) NOT NULL DEFAULT ''
  `);
  await pool.query(`
    INSERT INTO our_works_gallery_slots (slot) VALUES (1), (2), (3), (4), (5)
    ON CONFLICT (slot) DO NOTHING
  `);
}

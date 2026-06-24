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

const SERVICES_GALLERY_CATEGORIES = ['design', 'develop', 'market', 'manage'] as const;

/** Idempotent — safe on every gallery read/write. */
export async function ensureServicesGallerySchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS services_gallery_tiles (
      category VARCHAR(16) NOT NULL CHECK (category IN ('design', 'develop', 'market', 'manage')),
      slot SMALLINT NOT NULL CHECK (slot BETWEEN 1 AND 6),
      media_type VARCHAR(16) NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'gradient')),
      image_url VARCHAR(1024) NOT NULL DEFAULT '',
      alt_text VARCHAR(220) NOT NULL DEFAULT '',
      gradient_css VARCHAR(512) NOT NULL DEFAULT '',
      tile_size VARCHAR(8) NOT NULL DEFAULT 'sm' CHECK (tile_size IN ('lg', 'sm')),
      thumbnail_url VARCHAR(1024) NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (category, slot)
    )
  `);
  await pool.query(`
    ALTER TABLE services_gallery_tiles
      ADD COLUMN IF NOT EXISTS thumbnail_url VARCHAR(1024) NOT NULL DEFAULT ''
  `);
}

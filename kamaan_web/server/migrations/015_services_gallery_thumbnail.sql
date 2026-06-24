-- Blur-up preview URLs for services gallery tiles (generated on admin upload).
ALTER TABLE services_gallery_tiles
  ADD COLUMN IF NOT EXISTS thumbnail_url VARCHAR(1024) NOT NULL DEFAULT '';

-- @end

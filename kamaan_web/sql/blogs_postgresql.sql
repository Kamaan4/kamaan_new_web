-- Kamaan — blog posts (PostgreSQL — run in pgAdmin Query Tool)
-- Create database first if needed: CREATE DATABASE kamaan ENCODING 'UTF8';

CREATE TABLE IF NOT EXISTS blog_posts (
  id              SERIAL PRIMARY KEY,
  title           VARCHAR(512) NOT NULL,
  slug            VARCHAR(255) NOT NULL UNIQUE,
  image_url       VARCHAR(512) NOT NULL DEFAULT '',
  meta_title      VARCHAR(255) NOT NULL DEFAULT '',
  meta_keywords   VARCHAR(512) NOT NULL DEFAULT '',
  meta_excerpt    VARCHAR(512) NOT NULL DEFAULT '',
  categories      VARCHAR(255) NOT NULL DEFAULT '',
  author          VARCHAR(160) NOT NULL DEFAULT '',
  published_at    DATE NULL,
  content_html    TEXT NOT NULL,
  is_featured     BOOLEAN NOT NULL DEFAULT FALSE,
  is_published    BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts (is_published, published_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_blog_posts_featured ON blog_posts (is_featured, sort_order);

COMMENT ON TABLE blog_posts IS 'Kamaan marketing blog; public site reads via api/blog-posts.php (PHP stack still expects MySQL in config.local.php).';

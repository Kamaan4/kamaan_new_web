-- Kamaan — blog posts (MySQL / MariaDB for XAMPP)
-- Run in phpMyAdmin or: mysql -u root -p kamaan < sql/blogs.sql

CREATE TABLE IF NOT EXISTS blog_posts (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title           VARCHAR(512) NOT NULL,
  slug            VARCHAR(255) NOT NULL,
  image_url       VARCHAR(512) NOT NULL DEFAULT '',
  meta_title      VARCHAR(255) NOT NULL DEFAULT '',
  meta_keywords   VARCHAR(512) NOT NULL DEFAULT '',
  meta_excerpt    VARCHAR(512) NOT NULL DEFAULT '',
  categories      VARCHAR(255) NOT NULL DEFAULT '',
  author          VARCHAR(160) NOT NULL DEFAULT '',
  published_at    DATE NULL,
  content_html    MEDIUMTEXT NOT NULL,
  is_featured     TINYINT(1) NOT NULL DEFAULT 0,
  is_published    TINYINT(1) NOT NULL DEFAULT 1,
  sort_order      INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_blog_posts_slug (slug),
  KEY idx_blog_posts_published (is_published, published_at),
  KEY idx_blog_posts_featured (is_featured, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

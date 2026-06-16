-- Admin users table for dashboard login
-- Run in database: kamaan

CREATE TABLE IF NOT EXISTS admin_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(100) NOT NULL,
  password VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_auth_config (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  recovery_code_hash CHAR(64) NOT NULL,
  recovery_hint VARCHAR(255) NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed admin user (legacy plain password is auto-migrated to password_hash on first successful login)
INSERT INTO admin_users (username, password, is_active)
VALUES ('admin', 'Admin@12345', 1)
ON DUPLICATE KEY UPDATE
  password = VALUES(password),
  is_active = VALUES(is_active);

-- Default recovery code: Reset@Kamaan2026
-- Change this after setup for security.
INSERT INTO admin_auth_config (id, recovery_code_hash, recovery_hint)
VALUES (1, SHA2('Reset@Kamaan2026', 256), 'Use your secure recovery code')
ON DUPLICATE KEY UPDATE
  recovery_code_hash = VALUES(recovery_code_hash),
  recovery_hint = VALUES(recovery_hint);

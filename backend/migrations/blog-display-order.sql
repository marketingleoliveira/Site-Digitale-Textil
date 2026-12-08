CREATE TABLE IF NOT EXISTS blog_display_order (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
  ordered_ids JSON NOT NULL
) ENGINE=InnoDB;
INSERT IGNORE INTO blog_display_order (id, revision, ordered_ids) VALUES (1, 0, '[]');

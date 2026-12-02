CREATE TABLE IF NOT EXISTS restaurants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurant_name VARCHAR(120) NOT NULL,
  address VARCHAR(255) NOT NULL,
  contact VARCHAR(255) NULL,
  identity_hash BINARY(32) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY restaurants_identity_hash (identity_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS food_posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  restaurant_id BIGINT UNSIGNED NOT NULL,
  food_name VARCHAR(160) NOT NULL,
  description TEXT NULL,
  quantity DECIMAL(10, 2) NOT NULL,
  quantity_unit ENUM('servings', 'kg', 'boxes', 'items') NOT NULL,
  pickup_deadline DATETIME NOT NULL,
  freshness_deadline DATETIME NOT NULL,
  pickup_instructions VARCHAR(500) NULL,
  status ENUM('available', 'collected', 'expired') NOT NULL DEFAULT 'available',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  collected_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY food_posts_status_deadlines (status, pickup_deadline, freshness_deadline),
  KEY food_posts_restaurant_id (restaurant_id),
  CONSTRAINT food_posts_quantity_positive CHECK (quantity > 0),
  CONSTRAINT food_posts_restaurant_fk
    FOREIGN KEY (restaurant_id) REFERENCES restaurants (id)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

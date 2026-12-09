-- House of Rashid — MySQL 8+ Database Schema & Sample Catalog
-- Import into phpMyAdmin / MySQL for XAMPP deployment

CREATE DATABASE IF NOT EXISTS `house_of_rashid`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `house_of_rashid`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `phone` VARCHAR(30) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `address` TEXT NULL,
  `city` VARCHAR(80) NULL,
  `province` VARCHAR(80) NULL,
  `reset_token_hash` VARCHAR(255) NULL,
  `reset_expires_at` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_users_email` (`email`),
  INDEX `idx_users_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin', 'manager') NOT NULL DEFAULT 'super_admin',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(80) NOT NULL,
  `slug` VARCHAR(90) NOT NULL UNIQUE,
  `description` TEXT NULL,
  `banner_image` VARCHAR(255) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `slug` VARCHAR(180) NOT NULL UNIQUE,
  `brand` VARCHAR(100) NOT NULL DEFAULT 'House of Rashid',
  `sku` VARCHAR(60) NOT NULL UNIQUE,
  `price` DECIMAL(12, 2) NOT NULL,
  `old_price` DECIMAL(12, 2) NULL,
  `discount_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `stock` INT NOT NULL DEFAULT 25,
  `gender` ENUM('Men', 'Women', 'Unisex') NOT NULL DEFAULT 'Unisex',
  `sub_collection` VARCHAR(80) NULL,
  `fragrance_family` VARCHAR(60) NULL,
  `watch_style` VARCHAR(60) NULL,
  `bag_type` VARCHAR(60) NULL,
  `color` VARCHAR(60) NULL,
  `scent_notes` VARCHAR(255) NULL,
  `short_description` VARCHAR(280) NOT NULL,
  `description` TEXT NOT NULL,
  `featured` TINYINT(1) NOT NULL DEFAULT 0,
  `is_best_seller` TINYINT(1) NOT NULL DEFAULT 0,
  `is_new_arrival` TINYINT(1) NOT NULL DEFAULT 0,
  `rating_avg` DECIMAL(3, 2) NOT NULL DEFAULT 4.90,
  `review_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `is_sample` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT,
  INDEX `idx_products_category` (`category_id`),
  INDEX `idx_products_featured` (`featured`, `is_best_seller`, `is_new_arrival`),
  INDEX `idx_products_price` (`price`),
  INDEX `idx_products_gender` (`gender`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `product_images` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT UNSIGNED NOT NULL,
  `image_url` VARCHAR(255) NOT NULL,
  `is_primary` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_images_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  INDEX `idx_images_product` (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `product_reviews` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NULL,
  `reviewer_name` VARCHAR(120) NOT NULL,
  `reviewer_city` VARCHAR(80) NULL,
  `rating` TINYINT UNSIGNED NOT NULL,
  `comment` TEXT NOT NULL,
  `is_approved` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_reviews_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_reviews_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  INDEX `idx_reviews_product` (`product_id`, `is_approved`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `cart_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `session_id` VARCHAR(128) NOT NULL,
  `user_id` INT UNSIGNED NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_cart_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cart_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_cart_session` (`session_id`),
  INDEX `idx_cart_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `wishlist` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NULL,
  `session_id` VARCHAR(128) NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_wishlist_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_wishlist_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_wishlist_user` (`user_id`),
  INDEX `idx_wishlist_session` (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_number` VARCHAR(40) NOT NULL UNIQUE,
  `user_id` INT UNSIGNED NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `address` TEXT NOT NULL,
  `city` VARCHAR(80) NOT NULL,
  `province` VARCHAR(80) NOT NULL,
  `payment_method` ENUM('Cash on Delivery', 'Bank Transfer', 'JazzCash', 'Easypaisa') NOT NULL DEFAULT 'Cash on Delivery',
  `payment_status` ENUM('Pending', 'Awaiting Verification', 'Paid', 'Refunded') NOT NULL DEFAULT 'Pending',
  `order_status` ENUM('Order Placed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Order Placed',
  `subtotal` DECIMAL(12, 2) NOT NULL,
  `shipping_fee` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12, 2) NOT NULL,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  INDEX `idx_orders_lookup` (`order_number`, `phone`),
  INDEX `idx_orders_status` (`order_status`),
  INDEX `idx_orders_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `product_name` VARCHAR(160) NOT NULL,
  `unit_price` DECIMAL(12, 2) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL,
  `line_total` DECIMAL(12, 2) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_order_items_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT,
  INDEX `idx_order_items_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(30) NULL,
  `subject` VARCHAR(180) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('Unread', 'Read', 'Replied') NOT NULL DEFAULT 'Unread',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `newsletter_subscribers` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `website_settings` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `setting_key` VARCHAR(100) NOT NULL UNIQUE,
  `setting_value` TEXT NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed Categories
INSERT INTO `categories` (`id`, `name`, `slug`, `description`, `banner_image`, `display_order`) VALUES
(1, 'Perfumes', 'perfumes', 'Extrait and Eau de Parfum creations crafted around rare oud, ambergris, damask rose, and sunlit citrus.', '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM_0f10c382.jpeg', 1),
(2, 'Watches', 'watches', 'Precision dress and chronograph timepieces forged in brushed steel, rose gold PVD, and sapphire crystal.', '/assets/images/showcase-watch-banner.jpg', 2),
(3, 'Bags', 'bags', 'Structured top-handle satchels, Saffiano leather totes, and evening clutches finished with gold-plated clasps.', '/assets/images/showcase-bag-banner.jpg', 3)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- Seed Products (Only User-Provided Product Photography)
INSERT INTO `products` (`id`, `category_id`, `name`, `slug`, `brand`, `sku`, `price`, `old_price`, `discount_percent`, `stock`, `gender`, `sub_collection`, `fragrance_family`, `scent_notes`, `short_description`, `description`, `featured`, `is_best_seller`, `is_new_arrival`, `rating_avg`, `review_count`, `is_sample`) VALUES
(1, 1, 'Deep Ember', 'deep-ember', 'House of Rashid', 'HR-PRF-001', 19999.00, 24999.00, 20, 42, 'Men', 'Signature Extrait', 'Amber', 'Amber Resin · Smoked Oud · Warm Spice', 'Rich crimson-glass extrait blending smoked agarwood, spiced cardamom, and glowing amber.', 'Deep Ember opens with warm cardamom and roasted pink pepper before unfolding into smoked oud, cedarwood, and deep amber resin. Presented in our signature burgundy keepsake cylinder.', 1, 1, 1, 4.96, 124, 0),
(2, 1, 'Sharp Horizon', 'sharp-horizon', 'House of Rashid', 'HR-PRF-002', 18999.00, 22500.00, 16, 35, 'Men', 'Signature Extrait', 'Woody', 'Black Pepper · Cedarwood · Crisp Vetiver', 'Bold nocturnal obsidian-glass fragrance crafted for crisp, commanding presence.', 'Sharp Horizon pairs crisp Calabrian bergamot and cracked black pepper with dry Atlas cedar and Haitian vetiver. Presented in our gloss black cylinder.', 1, 1, 0, 4.93, 98, 0),
(3, 1, 'Roseveil', 'roseveil', 'House of Rashid', 'HR-PRF-003', 17999.00, 21000.00, 14, 28, 'Women', 'Atelier Privé', 'Floral', 'Damask Rose · Green Fig · Velvet Musk', 'Lush damask rose and crushed green botanicals veiled in soft cashmere musk.', 'Roseveil balances dew-fresh emerald fig leaf and crimson damask rose over creamy sandalwood and soft skin musk. Presented in our emerald cylinder.', 1, 1, 1, 4.91, 86, 0),
(4, 1, 'Prism Dew', 'prism-dew', 'House of Rashid', 'HR-PRF-004', 16999.00, 19999.00, 15, 50, 'Women', 'Atelier Privé', 'Fresh', 'Pink Peony · White Tea · Luminous Musk', 'Airy pink peony petals, white tea blossom, and delicate sunlit musk.', 'Prism Dew captures effortless daytime grace with radiant pink peony, white tea mist, and crystalline musk. Presented in our blush rose cylinder.', 1, 1, 1, 4.90, 72, 0),
(5, 1, 'Royal Ridge', 'royal-ridge', 'House of Rashid', 'HR-PRF-005', 19499.00, 22999.00, 15, 31, 'Unisex', 'Royal Reserve', 'Oriental', 'Kashmiri Saffron · Royal Oud · Tonka', 'Regal sapphire-blue extrait weaving saffron threads through warm oud and tonka.', 'Royal Ridge layers golden saffron and lavender over aged royal oud, roasted tonka bean, and warm ambergris. Presented in our royal navy cylinder.', 1, 1, 0, 4.95, 64, 0),
(17, 2, 'Azure Integrated Steel Watch', 'azure-integrated-steel-watch', 'House of Rashid Horology', 'HR-WTC-006', 54999.00, 64999.00, 15, 20, 'Men', 'Premium Watches', NULL, 'Sunburst Blue Dial · Integrated Steel Bracelet · Date', 'Brushed 316L integrated steel bracelet watch with deep sunburst blue dial.', 'Precision everyday luxury featuring an integrated brushed stainless steel bracelet, luminous baton indices, and a crisp date aperture at 3 o''clock.', 1, 0, 1, 4.95, 31, 0),
(18, 2, 'Sveston Pulsate Obsidian Steel', 'sveston-pulsate-obsidian-steel', 'Sveston Heritage', 'HR-WTC-007', 49999.00, 58999.00, 15, 22, 'Men', 'Premium Watches', NULL, 'Presidential Link · Cyclops Date · 50m WR', 'Silver presidential-link timepiece with obsidian black dial and cyclops date.', 'Classic architectural proportions pairing a rich jet-black dial, luminous bar markers, and a fluted bezel aesthetic on brushed presidential steel links.', 1, 0, 1, 4.94, 42, 0),
(19, 2, 'Ebony & Gold Ceramic Dress Watch', 'ebony-gold-ceramic-watch', 'House of Rashid Horology', 'HR-WTC-008', 44999.00, 52000.00, 13, 24, 'Unisex', 'Casual Watches', NULL, 'High-Gloss Black Ceramic · Gold Trim · Crystal Markers', 'Ultra-sleek black ceramic dress timepiece framed in warm gold links.', 'Sculpted in mirror-black ceramic with warm gold accents and diamond-cut quarter-hour indices for refined evening wear.', 1, 0, 1, 4.92, 28, 0),
(20, 2, 'Matte Noir Arabic Edition', 'matte-noir-arabic-watch', 'House of Rashid Horology', 'HR-WTC-009', 42999.00, NULL, 0, 26, 'Unisex', 'Casual Watches', NULL, 'Matte Octagonal Case · Eastern Arabic Numerals', 'Stealth matte-black octagonal watch featuring raised Eastern Arabic numerals.', 'Minimalist monochrome horology crafted with an octagonal matte bezel, tonal Eastern Arabic hour markers, and an integrated stealth bracelet.', 1, 0, 1, 4.97, 53, 0),
(21, 3, 'Ivory Structured Satchel', 'ivory-structured-satchel', 'House of Rashid Atelier', 'HR-BAG-006', 23999.00, 28500.00, 16, 20, 'Women', 'Handbags', NULL, 'Warm Ivory Leather · Gold Clasps · Crossbody Strap', 'Tailored ivory top-handle satchel with detachable crossbody strap and gold hardware.', 'Clean trapeze silhouette crafted in supple cream-ivory leather with rolled twin handles, reinforced stitching, and versatile shoulder carry.', 1, 0, 1, 4.94, 37, 0),
(22, 3, 'Cognac Atelier Tote & Pouch Set', 'cognac-atelier-tote-set', 'House of Rashid Atelier', 'HR-BAG-007', 26999.00, 31999.00, 16, 18, 'Women', 'Tote Bags', NULL, 'Smooth Cognac Leather · Matching Zip Pouch', 'Generous cognac leather tote accompanied by a matching zippered cosmetic pouch.', 'Designed for effortless work-to-weekend transitions with tall flat shoulder straps, structured side gussets, and a coordinated zip pouch.', 1, 0, 1, 4.93, 44, 0),
(23, 3, 'Noir Trio Leather Handbag Set', 'noir-trio-handbag-set', 'House of Rashid Atelier', 'HR-BAG-008', 32999.00, 38999.00, 15, 15, 'Women', 'Handbags', NULL, '3-Piece Pebbled Black Leather · Tote, Crossbody & Clutch', 'Coordinated 3-piece black leather collection: structured handbag, crossbody, and clutch.', 'A complete wardrobe ensemble in fine-grain obsidian leather featuring a roomy top-handle tote, zip crossbody bag, and slim envelope clutch.', 1, 0, 1, 4.96, 58, 0),
(24, 3, 'Espresso Pleated Bucket Bag', 'espresso-pleated-bucket-bag', 'House of Rashid Atelier', 'HR-BAG-009', 25499.00, 29999.00, 15, 22, 'Women', 'Shoulder Bags', NULL, 'Deep Espresso Calfskin · Pleated Silhouette · Gold Grommets', 'Sculpted deep espresso bucket bag with soft pleats and brushed gold hardware.', 'Artisanal pleated folds gather effortlessly around polished gold grommets, completed with a short shoulder handle and adjustable crossbody strap.', 1, 0, 1, 4.91, 29, 0)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

UPDATE `products` SET `watch_style` = 'Dress', `color` = 'Blue' WHERE `id` = 17;
UPDATE `products` SET `watch_style` = 'Automatic', `color` = 'Silver' WHERE `id` = 18;
UPDATE `products` SET `watch_style` = 'Dress', `color` = 'Black Gold' WHERE `id` = 19;
UPDATE `products` SET `watch_style` = 'Minimalist', `color` = 'Matte Black' WHERE `id` = 20;
UPDATE `products` SET `bag_type` = 'Handbags', `color` = 'Cream' WHERE `id` = 21;
UPDATE `products` SET `bag_type` = 'Tote Bags', `color` = 'Cognac' WHERE `id` = 22;
UPDATE `products` SET `bag_type` = 'Handbags', `color` = 'Black' WHERE `id` = 23;
UPDATE `products` SET `bag_type` = 'Shoulder Bags', `color` = 'Espresso' WHERE `id` = 24;

-- Seed Product Images
INSERT INTO `product_images` (`product_id`, `image_url`, `is_primary`, `sort_order`) VALUES
(1, '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM__1__cff3bc6e.jpeg', 1, 1),
(1, '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM_0f10c382.jpeg', 0, 2),
(2, '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM_0f10c382.jpeg', 1, 1),
(3, '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.16_PM__1__22b25d38.jpeg', 1, 1),
(4, '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.16_PM__2__095c3990.jpeg', 1, 1),
(5, '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.16_PM_30258c7b.jpeg', 1, 1),
(17, '/assets/aistudio/image_8f37d043.png', 1, 1),
(18, '/assets/aistudio/image_cddb0e95.png', 1, 1),
(19, '/assets/aistudio/image_672af5d2.png', 1, 1),
(20, '/assets/aistudio/image_ba302107.png', 1, 1),
(21, '/assets/aistudio/image_965e6cba.png', 1, 1),
(22, '/assets/aistudio/image_445a9ec5.png', 1, 1),
(23, '/assets/aistudio/image_2c6e1fe5.png', 1, 1),
(24, '/assets/aistudio/image_506c7f77.png', 1, 1);

-- Seed Sample Reviews
INSERT INTO `product_reviews` (`product_id`, `reviewer_name`, `reviewer_city`, `rating`, `comment`, `is_approved`) VALUES
(1, 'Ayesha Khan', 'Lahore', 5, 'Absolutely loved the quality! Fast delivery and a deeply memorable oud signature.', 1),
(1, 'Hamza Tariq', 'Islamabad', 5, 'Lasts easily over 10 hours on fabric. Packaging feels genuinely royal.', 1),
(17, 'Zainab Raza', 'Karachi', 5, 'Gifted the Azure Integrated Steel Watch to my husband — the sunburst dial is exquisite.', 1),
(21, 'Mehreen Siddiqui', 'Lahore', 5, 'The Ivory Structured Satchel leather finish and gold clasps look even richer in person.', 1);

-- Seed Configurable Website Settings (Editable via Admin Panel)
INSERT INTO `website_settings` (`setting_key`, `setting_value`) VALUES
('site_name', 'House of Rashid'),
('announcement_text', 'Free Shipping Across Pakistan | Easy Returns Within 7 Days'),
('hero_headline', 'Discover the Art of Fragrance'),
('hero_subtitle', 'Premium Perfumes. Timeless Elegance.'),
('contact_phone', 'Set store phone in Admin Settings'),
('contact_whatsapp', 'Set WhatsApp number in Admin Settings'),
('contact_email', 'concierge@houseofrashid.example'),
('contact_address', 'Flagship Boutique Address (Editable in Admin Panel)'),
('social_instagram', 'https://instagram.com'),
('social_facebook', 'https://facebook.com'),
('social_tiktok', 'https://tiktok.com'),
('shipping_fee_pkr', '0'),
('free_shipping_threshold_pkr', '0'),
('bank_transfer_instructions', 'Configure Bank IBAN, JazzCash, and Easypaisa account details in Admin Settings before enabling manual transfers.')
ON DUPLICATE KEY UPDATE `setting_value` = VALUES(`setting_value`);

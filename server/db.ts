import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve('data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'house_of_rashid.db'));
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      address TEXT DEFAULT '',
      city TEXT DEFAULT '',
      province TEXT DEFAULT '',
      reset_token_hash TEXT,
      reset_expires_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'super_admin',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      banner_image TEXT DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL DEFAULT 'House of Rashid',
      sku TEXT NOT NULL UNIQUE,
      price REAL NOT NULL,
      old_price REAL,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 25,
      gender TEXT NOT NULL DEFAULT 'Unisex',
      sub_collection TEXT DEFAULT '',
      fragrance_family TEXT DEFAULT '',
      watch_style TEXT DEFAULT '',
      bag_type TEXT DEFAULT '',
      color TEXT DEFAULT '',
      scent_notes TEXT DEFAULT '',
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      is_best_seller INTEGER NOT NULL DEFAULT 0,
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      rating_avg REAL NOT NULL DEFAULT 4.9,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 1,
      video_url TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewer_name TEXT NOT NULL,
      reviewer_city TEXT DEFAULT 'Lahore',
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      is_approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      province TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
      payment_status TEXT NOT NULL DEFAULT 'Pending',
      order_status TEXT NOT NULL DEFAULT 'Order Placed',
      subtotal REAL NOT NULL,
      shipping_fee REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Unread',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS website_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      setting_key TEXT NOT NULL UNIQUE,
      setting_value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      subject_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  const productCols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  if (!productCols.some((c) => c.name === 'video_url')) {
    db.exec("ALTER TABLE products ADD COLUMN video_url TEXT DEFAULT ''");
  }

  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number };
  if (catCount.c === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (id, name, slug, description, banner_image, display_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertCat.run(1, 'Perfumes', 'perfumes', 'Extrait and Eau de Parfum creations crafted around rare oud, ambergris, damask rose, and sunlit citrus.', '/assets/perfumes/sharp-horizon-set.jpg', 1);
    insertCat.run(2, 'Watches', 'watches', 'Precision dress and chronograph timepieces forged in brushed steel, rose gold PVD, and sapphire crystal.', '/assets/images/showcase-watch-banner.jpg', 2);
    insertCat.run(3, 'Bags', 'bags', 'Structured leather totes, knotted-handle crossbody bags, and tasseled satchels crafted for everyday elegance.', '/assets/bags/knot-handle-navy-bag.jpg', 3);
    insertCat.run(4, 'Decor', 'decor', 'Bespoke architectural signage, House of Rashid brass & walnut wall boards, marble bakhoor burners, and handcrafted interior accents.', '/assets/decor/rashid-board.jpg', 4);
  }
  db.prepare(
    `INSERT OR IGNORE INTO categories (id, name, slug, description, banner_image, display_order)
     VALUES (4, 'Decor', 'decor', 'Bespoke architectural signage, House of Rashid brass & walnut wall boards, marble bakhoor burners, and handcrafted interior accents.', '/assets/decor/rashid-board.jpg', 4)`
  ).run();

  const prodCount = db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number };
  if (prodCount.c === 0) {
    const insertProd = db.prepare(`
      INSERT INTO products (
        id, category_id, name, slug, brand, sku, price, old_price, discount_percent,
        stock, gender, sub_collection, fragrance_family, watch_style, bag_type, color,
        scent_notes, short_description, description, featured, is_best_seller, is_new_arrival,
        rating_avg, review_count, is_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertImg = db.prepare(
      'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
    );

    const seedProducts: Array<[
      number, number, string, string, string, string, number, number | null, number,
      number, string, string, string, string, string, string,
      string, string, string, number, number, number, number, number, number, string[]
    ]> = [
      [1, 1, 'Deep Ember', 'deep-ember', 'House of Rashid', 'HR-PRF-001', 4399, 5499, 20, 42, 'Men', 'Signature Extrait', 'Amber', '', '', 'Mahogany Brown', 'Amber Resin · Smoked Oud · Warm Spice', 'Rich mahogany-glass extrait blending smoked agarwood, spiced cardamom, and glowing amber.', 'Deep Ember opens with warm cardamom and roasted pink pepper before unfolding into smoked oud, cedarwood, and deep amber resin. Presented in our signature mahogany keepsake cylinder.', 1, 1, 1, 4.96, 124, 0, ['/assets/perfumes/deep-ember-bottle.jpg', '/assets/perfumes/deep-ember-box.jpg', '/assets/perfumes/deep-ember-set.jpg']],
      [2, 1, 'Sharp Horizon', 'sharp-horizon', 'House of Rashid', 'HR-PRF-002', 4799, 5999, 20, 35, 'Men', 'Signature Extrait', 'Woody', '', '', 'Cobalt Blue', 'Black Pepper · Cedarwood · Crisp Vetiver', 'Bold cobalt-blue fragrance crafted for crisp, commanding presence.', 'Sharp Horizon pairs crisp Calabrian bergamot and cracked black pepper with dry Atlas cedar and Haitian vetiver. Presented in our royal cobalt cylinder.', 1, 1, 0, 4.93, 98, 0, ['/assets/perfumes/sharp-horizon-bottle-v2.jpg', '/assets/perfumes/sharp-horizon-box-v2.jpg', '/assets/perfumes/sharp-horizon-set-v2.jpg']],
      [3, 1, 'Roseveil', 'roseveil', 'House of Rashid', 'HR-PRF-003', 3999, 4999, 20, 28, 'Women', 'Atelier Privé', 'Floral', '', '', 'Crimson', 'Damask Rose · Green Fig · Velvet Musk', 'Lush crimson-glass damask rose and soft botanicals veiled in cashmere musk.', 'Roseveil balances dew-fresh botanicals and velvety damask rose over creamy sandalwood and soft skin musk. Presented in our crimson velvet cylinder.', 1, 1, 1, 4.91, 86, 0, ['/assets/perfumes/roseveil-bottle.jpg', '/assets/perfumes/roseveil-box.jpg', '/assets/perfumes/roseveil-set.jpg']],
      [4, 1, 'Prism Dew', 'prism-dew', 'House of Rashid', 'HR-PRF-004', 3599, 4499, 20, 50, 'Women', 'Atelier Privé', 'Fresh', '', '', 'Emerald Teal', 'Pink Peony · White Tea · Luminous Musk', 'Luminous emerald-glass fragrance of fresh white tea blossom, crisp green dew, and musk.', 'Prism Dew captures effortless daytime grace with radiant botanical dew, white tea mist, and crystalline musk. Presented in our emerald-teal cylinder.', 1, 1, 1, 4.90, 72, 0, ['/assets/perfumes/prism-dew-bottle.jpg', '/assets/perfumes/prism-dew-box.jpg', '/assets/perfumes/prism-dew-set.jpg']],
      [5, 1, 'Royal Ridge', 'royal-ridge', 'House of Rashid', 'HR-PRF-005', 4159, 5199, 20, 31, 'Unisex', 'Royal Reserve', 'Oriental', '', '', 'Charcoal Obsidian', 'Kashmiri Saffron · Royal Oud · Tonka', 'Regal obsidian-matte extrait weaving saffron threads through warm oud and tonka.', 'Royal Ridge layers golden saffron and lavender over aged royal oud, roasted tonka bean, and warm ambergris. Presented in our slate-charcoal cylinder.', 1, 1, 0, 4.95, 64, 0, ['/assets/perfumes/royal-ridge-bottle.jpg', '/assets/perfumes/royal-ridge-box.jpg', '/assets/perfumes/royal-ridge-set.jpg']],
      [17, 2, 'Azure Integrated Steel Watch', 'azure-integrated-steel-watch', 'House of Rashid Horology', 'HR-WTC-006', 14999, 17650, 15, 20, 'Men', 'Premium Watches', '', 'Dress', '', 'Blue', 'Sunburst Blue Dial · Integrated Steel Bracelet · Date', 'Brushed 316L integrated steel bracelet watch with deep sunburst blue dial.', 'Precision everyday luxury featuring an integrated brushed stainless steel bracelet, luminous baton indices, and a crisp date aperture at 3 o’clock.', 0, 0, 1, 4.95, 31, 0, ['/assets/aistudio/image_8f37d043.png']],
      [48, 3, 'Knot-Handle Gold Chain Bag', 'knot-handle-gold-chain-bag', 'House of Rashid Atelier', 'HR-BAG-010', 3999, null, 0, 24, 'Women', 'Handbags', '', '', 'Handbags', 'Navy', 'Knotted Top Handle · Gold Chain Strap · Navy, Ivory & Olive', 'Supple knotted-handle mini handbag with double top zip and detachable gold chain strap.', 'Compact architectural silhouette crafted in supple pebble-grain leather featuring a sculptural knotted top handle, dual gold zippers, and chunky gold chain crossbody strap. Shown in Navy Blue, Ivory Cream, and Olive Green finishes.', 1, 1, 1, 4.95, 42, 0, ['/assets/bags/knot-handle-navy-bag.jpg', '/assets/bags/knot-handle-navy-model-1.jpg', '/assets/bags/knot-handle-navy-model-2.jpg', '/assets/bags/knot-handle-navy-model-3.jpg', '/assets/bags/knot-handle-ivory-bag.jpg', '/assets/bags/knot-handle-ivory-model.jpg', '/assets/bags/knot-handle-olive-bag.jpg']],
      [49, 3, 'Espresso Winged Pebble Tote', 'espresso-winged-pebble-tote', 'House of Rashid Atelier', 'HR-BAG-011', 9999, null, 0, 18, 'Women', 'Tote Bags', '', '', 'Tote Bags', 'Espresso', 'Pebbled Espresso Leather · Organized Interior · Dual Handles', 'Spacious espresso-brown pebbled leather winged tote with structured interior pockets.', 'Architectural winged tote cut from rich espresso pebbled leather with contrast saddle stitching, dual shoulder handles, belted side ties, and a suede-lined interior organized for notebooks, phones, and daily essentials.', 1, 1, 1, 4.97, 51, 0, ['/assets/bags/espresso-winged-tote-bag.jpg', '/assets/bags/espresso-winged-tote-model-1.jpg', '/assets/bags/espresso-winged-tote-interior.jpg', '/assets/bags/espresso-winged-tote-model-2.jpg']],
      [50, 3, 'Taupe Twin-Bar Structured Satchel', 'taupe-twin-bar-satchel', 'House of Rashid Atelier', 'HR-BAG-012', 4999, null, 0, 22, 'Women', 'Handbags', '', '', 'Handbags', 'Taupe', 'Warm Taupe Leather · Gunmetal Bar Clasps · Crossbody Strap', 'Tailored taupe top-handle satchel accented with dark metallic bar hardware and crossbody strap.', 'Clean trapeze silhouette in warm camel-taupe leather detailed with twin vertical gunmetal bar clasps, rolled twin handles, multi-compartment top zips, and an adjustable shoulder strap.', 1, 0, 1, 4.94, 36, 0, ['/assets/bags/taupe-satchel-bag.jpg', '/assets/bags/taupe-satchel-model.jpg', '/assets/bags/taupe-satchel-top.jpg']],
      [51, 3, 'Burgundy Tassel Belted Tote', 'burgundy-tassel-belted-tote', 'House of Rashid Atelier', 'HR-BAG-013', 5999, null, 0, 20, 'Women', 'Shoulder Bags', '', '', 'Shoulder Bags', 'Burgundy', 'Deep Burgundy Leather · Gold Tassel Charms · Crossbody Strap', 'Deep wine-burgundy structured handbag with belted gold clasp and twin leather tassels.', 'Rich oxblood-burgundy leather silhouette featuring a central belted tongue clasp, brushed gold-beaded double tassels, rolled top handles, and a detachable strap for effortless shoulder or wrist wear.', 1, 1, 1, 4.96, 45, 0, ['/assets/bags/burgundy-tassel-bag.jpg', '/assets/bags/burgundy-tassel-model-1.jpg', '/assets/bags/burgundy-tassel-model-2.jpg', '/assets/bags/burgundy-tassel-angle.jpg']],
      [52, 3, 'Noir Classic Top-Zip Leather Tote', 'noir-classic-zip-tote', 'House of Rashid Atelier', 'HR-BAG-014', 4999, null, 0, 25, 'Women', 'Tote Bags', '', '', 'Tote Bags', 'Black', 'Matte Black Leather · Elongated Handle Tabs · Secure Top Zip', 'Minimalist black structured work tote with elongated strap tabs and full top-zip closure.', 'Sleek obsidian-black tall tote designed for workdays and city travel, finished with subtle front seam tailoring, elongated leather handle tabs, flat reinforced base, and a full zip-top closure.', 1, 0, 1, 4.93, 39, 0, ['/assets/bags/noir-zip-tote-bag.jpg', '/assets/bags/noir-zip-tote-model-1.jpg', '/assets/bags/noir-zip-tote-flat.jpg', '/assets/bags/noir-zip-tote-model-2.jpg']],
      [25, 2, 'Rolex Datejust Champagne Diamond Two-Tone', 'rolex-datejust-champagne-diamond-two-tone', 'Rolex', 'HR-WTC-010', 8500, 10000, 15, 18, 'Men', 'Premium Watches', '', 'Automatic', '', 'Champagne Gold', 'Champagne Sunburst Dial · Diamond-Cut Markers · Two-Tone Bracelet', 'Two-tone Oyster-style Datejust featuring a warm champagne dial and diamond-cut hour markers.', 'Polished gold smooth bezel over brushed stainless steel case, paired with a sunburst champagne dial, cyclops date lens, and classic two-tone link bracelet.', 0, 1, 1, 4.96, 38, 0, ['/assets/aistudio/Remove_watch_from_showcase_abb8f1c2_6d8c47af.jpg', '/assets/aistudio/Creating_product_showcase_images_e6718129_752ba772.jpg']],
      [26, 2, 'Rolex Day-Date Silver Roman Fluted Two-Tone', 'rolex-day-date-silver-roman-two-tone', 'Rolex', 'HR-WTC-011', 7200, 8000, 10, 16, 'Men', 'Premium Watches', '', 'Automatic', '', 'Silver Gold', 'Silver Sunburst Roman Dial · Fluted Gold Bezel · Day-Date Display', 'Fluted gold bezel Day-Date with crisp silver Roman numeral dial and two-tone President links.', 'Timeless architectural styling pairing raised gold Roman numerals, an upper day-of-week arc, cyclops date window, and a two-tone jubilee-president bracelet.', 0, 1, 1, 4.97, 51, 0, ['/assets/aistudio/Change_watch_and_remove_hand_948b7eb5_9533c274.jpg', '/assets/aistudio/Change_watch_from_showcase_383d5e84_619850e8.jpg', '/assets/aistudio/Create_different_product_images_29b0d997_acce4eb0.jpg', '/assets/aistudio/Create_different_product_showcas__46b0f5d8_07713f1e.jpg']],
      [27, 2, 'Fitron Ceramic Square Black & Gold', 'fitron-ceramic-square-black-gold', 'Fitron', 'HR-WTC-012', 12500, 15060, 17, 25, 'Men', 'Casual Watches', '', 'Dress', '', 'Black Gold', 'High-Gloss Black Ceramic · Gold Frame · Crystal Indices & Date', 'Rectangular Fitron Ceramic watch with obsidian dial, crystal hour markers, and gold trim.', 'Sleek rectangular mirror-finished black ceramic link bracelet framed with polished gold rails, luminous golden hands, and a 6 o’clock date window.', 0, 0, 1, 4.93, 34, 0, ['/assets/aistudio/Change_watch_background_color_02675994_bdbeb08d.jpg', '/assets/aistudio/Create_different_product_images_0b99441f_7158050a.jpg', '/assets/aistudio/Create_different_product_images_24938ffa_14e4b430.jpg']],
      [28, 2, 'Rado Quartz Oval Gold Honeycomb', 'rado-quartz-oval-gold-honeycomb', 'Rado', 'HR-WTC-013', 5500, 6470, 15, 19, 'Men', 'Premium Watches', '', 'Dress', '', 'Gold', 'Oval Gold Case · Honeycomb Bracelet · Vertical Day-Date Window', 'Signature Rado oval gold bezel paired with a sculpted honeycomb bracelet and vertical date.', 'Distinctive retro-modern Rado Quartz silhouette showcasing a faceted oval bezel, crystal-accented champagne dial, vertical day-date aperture, and supple honeycomb links.', 0, 0, 1, 4.94, 29, 0, ['/assets/aistudio/Change_watch_background_color_b6b529fe_26f12f59.jpg', '/assets/aistudio/Create_different_product_showcas__7d979a04_996673f6.jpg']],
      [29, 2, 'Rado Quartz White Wave Crystal Two-Tone', 'rado-quartz-white-wave-crystal-two-tone', 'Rado', 'HR-WTC-014', 6000, 7140, 16, 21, 'Men', 'Premium Watches', '', 'Dress', '', 'White Gold', 'White Wave Textured Dial · Crystal Bezel · Two-Tone Stone Bracelet', 'Rado Quartz dress timepiece with sculpted white wave dial and crystal-set two-tone bezel.', 'Refined white wave guilloche dial highlighted by crystal hour dots, date magnifier, and paved gold center links framed in brushed stainless steel.', 0, 1, 1, 4.95, 43, 0, ['/assets/aistudio/Change_watch_background_color_ce48b355_de7c855c.jpg', '/assets/aistudio/Create_different_product_showcas__0de7fed1_0912a931.jpg', '/assets/aistudio/Create_different_product_showcas__eee7a251_441619fd.jpg']],
      [30, 2, 'Universe Point Navy Silicone Edition', 'universe-point-navy-silicone-edition', 'Universe Point', 'HR-WTC-015', 5000, 5880, 15, 30, 'Men', 'Casual Watches', '', 'Minimalist', '', 'Navy Blue', 'Deep Blue Sunburst Dial · Sky-Blue Chapter Ring · Silicone Strap', 'Sport-casual Universe Point watch with navy sunburst dial and soft-touch silicone strap.', 'Lightweight everyday reliability featuring a rich navy-blue dial, crisp sky-blue minute track, baton hour markers, and an ergonomic grooved silicone strap.', 0, 0, 1, 4.89, 22, 0, ['/assets/aistudio/Change_watch_from_showcase_7af5f1a8_cb48db54.jpg']],
      [31, 2, 'Rolex Day-Date Blue Baton Two-Tone', 'rolex-day-date-blue-baton-two-tone', 'Rolex', 'HR-WTC-016', 5500, 6250, 12, 18, 'Men', 'Premium Watches', '', 'Automatic', '', 'Blue Gold', 'Midnight Blue Sunburst Dial · Gold Baton Markers · Two-Tone Steel', 'Two-tone Rolex watch with deep midnight-blue sunburst dial and gold baton indices.', 'Clean contemporary contrast pairing a rich azure-navy sunburst face, raised gold bar markers, smooth gold bezel, and two-tone steel link bracelet.', 0, 0, 1, 4.96, 47, 0, ['/assets/aistudio/Change_watch_from_showcase_692bc69d_4aa15681.jpg', '/assets/aistudio/Change_watch_remove_hand_4f977c5c_f4086483.jpg', '/assets/aistudio/Create_different_product_images_e3e8585a_16caab62.jpg', '/assets/aistudio/Create_product_showcase_images_a3ca0b79_480f0f65.jpg']],
      [32, 2, 'Rolex Datejust Royal Blue Diamond Two-Tone', 'rolex-datejust-royal-blue-diamond-two-tone', 'Rolex', 'HR-WTC-017', 8500, 10000, 15, 17, 'Men', 'Premium Watches', '', 'Automatic', '', 'Blue Gold', 'Royal Blue Dial · Diamond-Cut Hour Dots · Smooth Gold Bezel', 'Royal blue Rolex Datejust highlighted by sparkling diamond-cut hour markers and gold center links.', 'Luminous royal-blue gradient dial with square-set crystal markers, cyclops date lens at 3 o’clock, and polished two-tone Oyster-style bracelet.', 0, 0, 1, 4.95, 33, 0, ['/assets/aistudio/Change_watch_remove_hand_d1556df8_82f635d5.jpg', '/assets/aistudio/Create_product_showcase_images_a7cbfc75_8b28f0b9.jpg']],
      [33, 2, 'Rolex Day-Date Black Diamond Steel', 'rolex-day-date-black-diamond-steel', 'Rolex', 'HR-WTC-018', 6000, 7060, 15, 20, 'Men', 'Premium Watches', '', 'Automatic', '', 'Black Silver', 'Gloss Obsidian Dial · Diamond-Dot Markers · Brushed Steel Bracelet', 'All-steel Oyster dress timepiece with mirror-black dial and warm gold-toned hands.', 'Understated evening monochrome combining a deep piano-black dial, bright crystal hour markers, crisp date window, and brushed 316L steel links.', 0, 0, 1, 4.94, 36, 0, ['/assets/aistudio/Change_watch_from_showcase_24425d6f_50bada44.jpg', '/assets/aistudio/Create_different_product_showcas__afc91f3a_decffa4c.jpg']],
      [34, 2, 'Rolex Day-Date Classic All-Gold', 'rolex-day-date-classic-all-gold', 'Rolex', 'HR-WTC-019', 7000, 8330, 16, 14, 'Men', 'Premium Watches', '', 'Automatic', '', 'Gold', 'Full Gold PVD President Case · Champagne Dial · Full Day Window', 'Iconic full-gold Rolex Day-Date featuring a sun-brushed champagne stick dial and President links.', 'Warm 18K gold-tone plating throughout the case, smooth bezel, and articulated three-piece link bracelet with full weekday arc and magnified date.', 0, 1, 1, 4.98, 49, 0, ['/assets/aistudio/Change_watch_from_showcase_2662409f_8de28ef8.jpg', '/assets/aistudio/Create_different_product_showcas__bf5b642c_81be6fa7.jpg']],
      [35, 2, 'Rolex Datejust Cream Tapestry Steel', 'rolex-datejust-cream-tapestry-steel', 'Rolex', 'HR-WTC-020', 5500, 6250, 12, 22, 'Unisex', 'Casual Watches', '', 'Minimalist', '', 'Cream Silver', 'Cream Grid-Textured Dial · Brushed Steel Case · Cyclops Date', 'Vintage-inspired steel Datejust featuring an ivory-cream micro-grid tapestry dial.', 'Refined everyday dress proportions with a warm ivory textured dial, gunmetal baton hour indices, date magnifier, and brushed steel bracelet.', 0, 0, 1, 4.93, 27, 0, ['/assets/aistudio/Change_watch_from_showcase_d61881a4_9c9e2ca8.jpg', '/assets/aistudio/Change_watch_in_showcase_c120057f_d3f41e40.jpg', '/assets/aistudio/Create_different_product_images_778f560d_3b3deb89.jpg']],
      [36, 2, 'Lookworld Quartz Gold Mosaic Tank', 'lookworld-quartz-gold-mosaic-tank', 'Lookworld', 'HR-WTC-021', 8000, 9520, 16, 24, 'Unisex', 'Casual Watches', '', 'Dress', '', 'Gold White', 'Rectangular Gold Case · Relief Mosaic Dial · Hexagonal Link Bracelet', 'Architectural Lookworld rectangular tank timepiece with embossed white geometric dial.', 'Distinctive stepped rectangular gold case paired with a sculpted mosaic dial, round date window at 6 o’clock, and interlocking gold honeycomb bracelet.', 0, 0, 1, 4.91, 25, 0, ['/assets/aistudio/Change_watch_in_showcase_ae542d9b_60544527.jpg', '/assets/aistudio/Create_different_product_images_9354f325_972bb9dd.jpg']],
      [37, 2, 'Universe Point Champagne Tan Strap', 'universe-point-champagne-tan-strap', 'Universe Point', 'HR-WTC-022', 5000, 5880, 15, 28, 'Men', 'Casual Watches', '', 'Minimalist', '', 'Tan Champagne', 'Brushed Champagne Dial · Ice-Blue Chapter Ring · Tan Silicone Strap', 'Warm champagne-dial Universe Point timepiece accented by a sky-blue chapter ring and tan strap.', 'Effortless smart-casual horology pairing a vertical-brushed champagne face, crisp stainless bezel, date window, and durable caramel-tan silicone strap.', 0, 0, 1, 4.90, 31, 0, ['/assets/aistudio/Change_watch_in_showcase_baa94540_a114ebf4.jpg', '/assets/aistudio/Change_watch_remove_hand_4d96b38f_627c6068.jpg', '/assets/aistudio/Create_different_product_images_20795855_cfad4381.jpg']],
      [38, 2, 'Victoria Royal Dual-Crystal Two-Tone', 'victoria-royal-dual-crystal-two-tone', 'Victoria Royal', 'HR-WTC-023', 9000, 10980, 18, 20, 'Men', 'Casual Watches', '', 'Dress', '', 'Silver Gold', 'Twin Vertical Crystal Strips · Gold-Trim Bezel · Cyclops Date', 'Statement Victoria Royal watch featuring vertical dual crystal tracks across a silver sunburst dial.', 'Faceted two-tone bezel and polished gold-and-steel links framing a distinctive pearl-silver dial accented with twin crystal columns and square hour markers.', 1, 0, 1, 4.92, 30, 0, ['/assets/aistudio/Change_watch_in_showcase_e1cb74a8_5f702ddb.jpg', '/assets/aistudio/Create_different_product_images_9bca8ad0_4ec8986e.jpg', '/assets/aistudio/Create_different_product_images_c10a5992_6de78de9.jpg']],
      [39, 2, 'Golden Mesh Mother-of-Pearl Ladies Watch', 'golden-mesh-mother-of-pearl-ladies', 'House of Rashid Horology', 'HR-WTC-024', 6000, 6980, 14, 22, 'Women', 'Premium Watches', '', 'Dress', '', 'Gold Pearl', 'Woven Gold Mesh Strap · Mother-of-Pearl Dial · Crystal Hour Dots', 'Delicate ladies gold woven-mesh timepiece crafted with an iridescent mother-of-pearl face.', 'Jewelry-inspired feminine silhouette blending a shimmering mother-of-pearl dial, crystal-set hour dots, sculpted lugs, and a supple braided gold mesh bracelet.', 1, 0, 1, 4.96, 44, 0, ['/assets/aistudio/Change_watch_in_showcase_ec070827_222718d8.jpg', '/assets/aistudio/Create_different_product_showcas__7efd1c23_cbaad3b5.jpg']],
      [40, 2, 'Rolex Champagne Diamond-Bezel Two-Tone', 'rolex-champagne-diamond-bezel-two-tone', 'Rolex', 'HR-WTC-025', 8500, 10000, 15, 15, 'Men', 'Premium Watches', '', 'Automatic', '', 'Champagne Gold', 'Crystal-Set Bezel & Pave Lugs · Champagne Diamond Dial · Two-Tone', 'Luxe diamond-bezel Rolex featuring full crystal-paved lugs and champagne diamond dial.', 'Show-stopping evening edition combining a sparkling crystal bezel, pave-set steel lugs, diamond hour markers, and warm two-tone presidential bracelet links.', 0, 0, 1, 4.97, 39, 0, ['/assets/aistudio/Change_watch_remove_hand_1f7a3f28_97a167d6.jpg', '/assets/aistudio/Create_different_product_images_c5f25fc1_aa9b8bb1.jpg', '/assets/aistudio/Create_different_product_showcas__28de2871_0651e3ff.jpg']],
      [41, 2, 'Rado Quartz Full Pave Ruby-Marker Two-Tone', 'rado-quartz-full-pave-ruby-two-tone', 'Rado', 'HR-WTC-026', 6500, 7470, 13, 16, 'Men', 'Premium Watches', '', 'Dress', '', 'Gold Crystal', 'Full Pave Crystal Dial · Ruby-Toned Markers · Pave Link Bracelet', 'Ceremonial Rado Quartz edition covered in micro-cut crystals with crimson ruby hour markers.', 'Designed for weddings and formal occasions with an all-over pave crystal dial, contrasting ruby-red indices, cyclops date, and crystal-inlaid two-tone links.', 0, 0, 1, 4.95, 35, 0, ['/assets/aistudio/Change_watch_remove_hand_cadbd593_89f1e51b.jpg', '/assets/aistudio/Create_different_product_showcas__70d86eb1_52a1e726.jpg', '/assets/aistudio/Create_different_product_showcas__715eb1b4_6d6d7b7c.jpg']],
      [42, 2, 'Rolex Datejust Emerald Green Diamond Two-Tone', 'rolex-datejust-emerald-green-two-tone', 'Rolex', 'HR-WTC-027', 5500, 6250, 12, 17, 'Men', 'Premium Watches', '', 'Automatic', '', 'Emerald Gold', 'Emerald Green Sunburst Dial · Fluted Gold Bezel · Diamond Dots', 'Signature Rolex Datejust featuring a vivid emerald-green sunburst dial and fluted gold bezel.', 'Radiant emerald face set with diamond-cut hour markers, magnified date aperture at 3 o’clock, sculpted fluted gold bezel, and two-tone bracelet.', 1, 1, 1, 4.98, 56, 0, ['/assets/aistudio/Create_different_product_showcas__86048fd1_3a21dcc0.jpg', '/assets/aistudio/Create_product_showcase_images_17ba1744_814e41b5.jpg', '/assets/aistudio/only_change_watch_e73c3723_d2a9b326.jpg']],
      [43, 2, 'Rolex Day-Date Gold Honeycomb Baguette-Bezel', 'rolex-day-date-gold-honeycomb-baguette', 'Rolex', 'HR-WTC-028', 11000, 13750, 20, 14, 'Men', 'Premium Watches', '', 'Automatic', '', 'Gold', 'Honeycomb Texture Dial (6 & 9) · Baguette Crystal Bezel · Gold Jubilee', 'All-gold Rolex Day-Date crafted with a geometric honeycomb dial and baguette-cut bezel.', 'Bold signature release pairing an engraved golden honeycomb dial with open 6 and 9 numerals, baguette-crystal bezel, full weekday window, and Jubilee bracelet.', 1, 1, 1, 4.99, 45, 0, ['/assets/aistudio/Create_different_product_showcas__cf4616c3_3e6abf9f.jpg', '/assets/aistudio/Modify_watch_remove_hand_971cbe1b_c1b5741a.jpg']],
      [44, 4, 'House of Rashid Signature Brass Board', 'house-of-rashid-signature-brass-board', 'House of Rashid Decor', 'HR-DEC-001', 24999, 29999, 17, 10, 'Unisex', 'Wall Boards & Plaques', '', '', '', 'Walnut Brass', 'Brushed Brass Letters · Walnut Slat Backing · Warm Backlight', 'Custom architectural House of Rashid signature wall board on fluted walnut paneling (placeholder).', 'Showcase centerpiece inspired by our flagship boutique board—crafted with laser-cut brushed brass lettering, warm architectural halo lighting, and solid walnut backing. Placeholder specs ready for your final measurements.', 1, 1, 1, 4.98, 28, 0, ['/assets/decor/rashid-board.jpg', '/assets/decor/wall-plaque.jpg']],
      [45, 4, 'Hammered Brass & Travertine Vanity Tray', 'hammered-brass-travertine-vanity-tray', 'House of Rashid Decor', 'HR-DEC-002', 7999, 9499, 16, 18, 'Unisex', 'Tabletop & Trays', '', '', '', 'Antique Brass', 'Hand-Hammered Brass · Velvet Base · Vanity Display', 'Sculpted brushed-brass tray styled for perfume flacons, watches, and console tables (placeholder).', 'Hand-finished brass serving and vanity tray sized to organize signature fragrances, timepieces, and keys on marble consoles or dressers.', 1, 0, 1, 4.94, 19, 0, ['/assets/decor/brass-tray.jpg']],
      [46, 4, 'Emerald Marble & Gold Bakhoor Burner', 'emerald-marble-gold-bakhoor-burner', 'House of Rashid Decor', 'HR-DEC-003', 9499, 11200, 15, 16, 'Unisex', 'Bakhoor & Marble', '', '', '', 'Emerald Gold', 'Polished Green Marble · Brass Lid · Charcoal Dish', 'Faceted emerald-green marble incense and oud burner with brushed brass lattice cover (placeholder).', 'Turned emerald marble vessel topped with a perforated brushed-gold lid engineered for traditional oud chips and bakhoor rituals.', 1, 0, 1, 4.96, 24, 0, ['/assets/decor/marble-burner.jpg']],
      [47, 4, 'Walnut & Brushed Brass Architectural Plaque', 'walnut-brushed-brass-architectural-plaque', 'House of Rashid Decor', 'HR-DEC-004', 16499, 19999, 18, 12, 'Unisex', 'Wall Boards & Plaques', '', '', '', 'Walnut Gold', 'Geometric Brass Relief · Solid Walnut Frame · Ready to Mount', 'Framed walnut and gold architectural geometric relief plaque for living rooms and entryways.', 'Layered walnut timber panel inlaid with brushed brass geometric borders for boutique lounges, reception walls, and modern interiors.', 1, 0, 1, 4.95, 17, 0, ['/assets/decor/wall-plaque.jpg']],
      [53, 4, 'Alif Laam Meem Raa 3D Acrylic Round Wall Art', 'alif-lam-mim-ra-3d-acrylic-wall-art', 'House of Rashid Decor', 'HR-DEC-005', 3600, 4500, 20, 20, 'Unisex', '3D Acrylic Wall Art', '', '', '', 'Silver Black', 'Size: 1 × 2 ft (Round) · Mirror Silver Acrylic · Stainless Standoffs', 'Round 1 × 2 ft 3D black & brushed silver acrylic Alif Laam Meem Raa Islamic wall art with floral rim.', 'Handcrafted 3D layered black glossy acrylic calligraphy piece featuring Alif Laam Meem Raa (المر) raised in brushed mirror silver with ornate side filigree, four stainless steel standoffs, and a soft backlit wall halo. Standard round size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 1, 1, 4.98, 41, 0, ['/assets/decor/alif-lam-mim-ra-silver-round.jpg']],
      [54, 4, 'Loh-e-Qurani 3D Gold Acrylic Wall Art', 'loh-e-qurani-3d-gold-acrylic-wall-art', 'House of Rashid Decor', 'HR-DEC-006', 3600, 4500, 20, 18, 'Unisex', '3D Acrylic Wall Art', '', '', '', 'Gold Black', 'Size: 1 × 2 ft (Round) · Mirror Gold Acrylic · Warm LED Halo', 'Round 1 × 2 ft 3D black & mirror gold Loh-e-Qurani (لوحِ قرآنی) illuminated acrylic wall medallion.', 'Intricate 3D laser-cut mirror gold acrylic Loh-e-Qurani table featuring Huroof-e-Muqattaat alongside Allah and Muhammad (PBUH) calligraphy set on glossy black acrylic with warm ambient backlighting. Standard round size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 1, 1, 4.99, 54, 0, ['/assets/decor/loh-e-qurani-gold-round.jpg']],
      [55, 4, 'Durood-e-Ibrahimi 3D Acrylic Signboard', 'durood-e-ibrahimi-3d-acrylic-signboard', 'House of Rashid Decor', 'HR-DEC-007', 7200, 9000, 20, 16, 'Unisex', '3D Acrylic Signboards', '', '', '', 'Gold Black', 'Size: 2 × 3 ft · Mirror Gold Arabic Script · Warm Backlight', '2 × 3 ft handcrafted 3D mirror gold & glossy black acrylic Durood-e-Ibrahimi signboard with warm halo.', 'Luxury rounded-pill 3D acrylic wall signboard bearing complete Durood-e-Ibrahimi calligraphy in raised mirror gold with matching arabesque side motifs and warm backlit aura. Standard size: 2 × 3 ft (custom sizes & colors available on WhatsApp).', 1, 1, 1, 4.99, 62, 0, ['/assets/decor/durood-ibrahimi-gold-board.jpg']],
      [56, 4, 'Royal Roman 3D Acrylic Wall Clock', 'royal-roman-3d-acrylic-wall-clock', 'House of Rashid Decor', 'HR-DEC-008', 6000, 7500, 20, 22, 'Unisex', '3D Acrylic Clocks', '', '', '', 'Gold Black', 'Size: 1 × 2 ft (Round) · Silent Sweep Clock · Warm Backlit Halo', 'Round 1 × 2 ft 3D black & mirror gold Roman numeral wall clock with arabesque center medallion.', 'Architectural round 3D acrylic wall clock crafted with raised mirror gold Roman numerals, filigree centerpiece, silent sweep quartz hands, and warm rear ambient glow. Standard round size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 0, 1, 4.97, 37, 0, ['/assets/decor/roman-numeral-acrylic-clock.jpg']],
      [57, 4, 'House of Rashid Custom Business Signboard', 'house-of-rashid-custom-business-signboard', 'House of Rashid Decor', 'HR-DEC-009', 4800, 6000, 20, 15, 'Unisex', '3D Acrylic Signboards', '', '', '', 'Gold Black', 'Size: 1 × 2 ft · Custom Brand Name & Logo · Warm LED Halo', '1 × 2 ft custom 3D mirror gold & black acrylic business signboard personalized with your logo, website, and contacts.', 'Executive rounded-rectangle 3D acrylic office, salon, and boutique signboard tailored with your custom brand crest, tagline, social handles, and WhatsApp number in mirror gold with warm ambient LED halo. Standard size: 1 × 2 ft (any custom dimension crafted to order).', 1, 0, 1, 4.98, 29, 0, ['/assets/decor/house-of-rashid-business-board.jpg']],
      [58, 4, 'Durood-o-Salaam 3D Acrylic Signboard', 'durood-o-salaam-3d-acrylic-signboard', 'House of Rashid Decor', 'HR-DEC-010', 4800, 6000, 20, 18, 'Unisex', '3D Acrylic Signboards', '', '', '', 'Gold Black', 'Size: 1 × 2 ft · Mirror Gold Calligraphy · Warm LED Halo', '1 × 2 ft 3D mirror gold & black acrylic Durood-o-Salaam wall signboard with ornate side borders.', 'Refined 3D acrylic entrance and living-room signboard displaying Ya Rasool Allah / Ya Habib Allah Durood-o-Salaam calligraphy in mirror gold acrylic with brass-toned mounting pins and soft warm backlighting. Standard size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 1, 1, 4.99, 48, 0, ['/assets/decor/durood-o-salaam-gold-board.jpg']],
      [59, 1, 'Rashid Gold', 'rashid-gold', 'House of Rashid', 'HR-PRF-006', 5199, 6499, 20, 30, 'Unisex', 'Signature Extrait', 'Oriental', '', '', 'Emerald Teal', '50 ml / 1.7 fl oz · Natural Spray · Oriental Notes', 'Signature House of Rashid release presented in an emerald-teal gold-lined keepsake cylinder.', 'Rashid Gold (50 ml | 1.7 fl oz) is a signature release from House of Rashid, bottled in sapphire-blue glass with a black-and-gold cap and presented inside our emerald-teal keepsake cylinder.', 1, 1, 1, 5.0, 12, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.37_PM__1__8ec9496a.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.37_PM_0b6f6ea0.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.36_PM_2c120c8b.jpeg']],
      [60, 1, 'OUD', 'oud', 'House of Rashid', 'HR-PRF-007', 4399, 5499, 20, 30, 'Unisex', 'Royal Reserve', 'Woody', '', '', 'Charcoal Obsidian', '50 ml / 1.7 fl oz · Natural Spray · Woody Oud Notes', 'Signature House of Rashid Oud edition presented in a matte charcoal gold-lined keepsake cylinder.', 'OUD (50 ml | 1.7 fl oz) is a signature release from House of Rashid, housed in deep obsidian-plum glass with a sculpted black cap and our signature charcoal keepsake cylinder.', 1, 1, 1, 5.0, 9, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM_27f8d2d5.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.47_PM_7bf2fbf7.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM__1__d1b348e2.jpeg']],
    ];

    for (const p of seedProducts) {
      const imgs = p[25];
      insertProd.run(
        p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8],
        p[9], p[10], p[11], p[12], p[13], p[14], p[15],
        p[16], p[17], p[18], p[19], p[20], p[21], p[22], p[23], p[24]
      );
      imgs.forEach((url, idx) => {
        insertImg.run(p[0], url, idx === 0 ? 1 : 0, idx + 1);
      });
    }

    const insertRev = db.prepare(
      'INSERT INTO product_reviews (product_id, reviewer_name, reviewer_city, rating, comment, is_approved) VALUES (?, ?, ?, ?, ?, 1)'
    );
    insertRev.run(1, 'Ayesha Khan', 'Lahore', 5, 'Absolutely loved the quality! Fast delivery and a deeply memorable oud signature.');
    insertRev.run(1, 'Hamza Tariq', 'Islamabad', 5, 'Lasts easily over 10 hours on fabric. Packaging feels genuinely royal.');
    insertRev.run(42, 'Zainab Raza', 'Karachi', 5, 'Gifted the Emerald Green Datejust to my husband — the dial catches every bit of light.');
    insertRev.run(49, 'Mehreen Siddiqui', 'Lahore', 5, 'The Espresso Winged Pebble Tote holds everything neatly — the interior pockets and leather grain are gorgeous.');
  }

  // Upgrade existing sample perfume rows (ids 1..5) cleanly
  const legacyCheck = db.prepare("SELECT id FROM products WHERE id = 1 AND slug = 'rashid-noir'").get();
  if (legacyCheck) {
    const sampleUpdates: Array<[number, string, string, string, string, string, string, string, string]> = [
      [1, 'Deep Ember', 'deep-ember', 'Amber', 'Men', 'Amber Resin · Smoked Oud · Warm Spice', 'Rich mahogany-glass extrait blending smoked agarwood, spiced cardamom, and glowing amber.', 'Deep Ember opens with warm cardamom and roasted pink pepper before unfolding into smoked oud, cedarwood, and deep amber resin.', '/assets/perfumes/deep-ember-bottle.jpg'],
      [2, 'Sharp Horizon', 'sharp-horizon', 'Woody', 'Men', 'Black Pepper · Cedarwood · Crisp Vetiver', 'Bold cobalt-blue fragrance crafted for crisp, commanding presence.', 'Sharp Horizon pairs crisp Calabrian bergamot and cracked black pepper with dry Atlas cedar and Haitian vetiver.', '/assets/perfumes/sharp-horizon-bottle-v2.jpg'],
      [3, 'Roseveil', 'roseveil', 'Floral', 'Women', 'Damask Rose · Green Fig · Velvet Musk', 'Lush crimson-glass damask rose and soft botanicals veiled in cashmere musk.', 'Roseveil balances dew-fresh botanicals and velvety damask rose over creamy sandalwood and soft skin musk.', '/assets/perfumes/roseveil-bottle.jpg'],
      [4, 'Prism Dew', 'prism-dew', 'Fresh', 'Women', 'Pink Peony · White Tea · Luminous Musk', 'Luminous emerald-glass fragrance of fresh white tea blossom, crisp green dew, and musk.', 'Prism Dew captures effortless daytime grace with radiant botanical dew, white tea mist, and crystalline musk.', '/assets/perfumes/prism-dew-bottle.jpg'],
      [5, 'Royal Ridge', 'royal-ridge', 'Oriental', 'Unisex', 'Kashmiri Saffron · Royal Oud · Tonka', 'Regal obsidian-matte extrait weaving saffron threads through warm oud and tonka.', 'Royal Ridge layers golden saffron and lavender over aged royal oud, roasted tonka bean, and warm ambergris.', '/assets/perfumes/royal-ridge-bottle.jpg'],
    ];
    const updP = db.prepare('UPDATE products SET name = ?, slug = ?, fragrance_family = ?, gender = ?, scent_notes = ?, short_description = ?, description = ?, is_sample = 0 WHERE id = ?');
    const delImg = db.prepare('DELETE FROM product_images WHERE product_id = ?');
    const insImg = db.prepare('INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, 1, 1)');
    for (const [id, name, slug, fam, gen, notes, shortDesc, desc, img] of sampleUpdates) {
      updP.run(name, slug, fam, gen, notes, shortDesc, desc, id);
      delImg.run(id);
      insImg.run(id, img);
    }
  }

  // Upgrade earlier WhatsApp / studio perfume images (ids 1..5) in existing SQLite DBs:
  // 1st: bottle only, 2nd: box only (hover swap), 3rd: box + bottle set
  const perfumeBottleUpdates: Array<[number, string[]]> = [
    [1, ['/assets/perfumes/deep-ember-bottle.jpg', '/assets/perfumes/deep-ember-box.jpg', '/assets/perfumes/deep-ember-set.jpg']],
    [2, ['/assets/perfumes/sharp-horizon-bottle-v2.jpg', '/assets/perfumes/sharp-horizon-box-v2.jpg', '/assets/perfumes/sharp-horizon-set-v2.jpg']],
    [3, ['/assets/perfumes/roseveil-bottle.jpg', '/assets/perfumes/roseveil-box.jpg', '/assets/perfumes/roseveil-set.jpg']],
    [4, ['/assets/perfumes/prism-dew-bottle.jpg', '/assets/perfumes/prism-dew-box.jpg', '/assets/perfumes/prism-dew-set.jpg']],
    [5, ['/assets/perfumes/royal-ridge-bottle.jpg', '/assets/perfumes/royal-ridge-box.jpg', '/assets/perfumes/royal-ridge-set.jpg']],
  ];
  const outdatedPerfumeMarkers = [
    'WhatsApp_Image_2026-12-07',
    'WhatsApp_Image_2026-12-10',
    'Add_brown_logo_2a740327',
    'Applying_blue_sticker_on_bottle_c77fae1a',
    'Modify_box_logo_and_bottle_30bbc25c',
    'image_8f55f7f1',
    'image_1e31980a',
    'image_1f519055',
    'Modify_box_logo_and_bottle_ff9d2069',
    'image_4db1c896',
    'Apply_sticker_and_change_background_14f14cd5',
    'sharp-horizon-bottle.jpg',
    'sharp-horizon-bottle-zoom.jpg',
    'sharp-horizon-box.jpg',
    'sharp-horizon-set.jpg',
  ];
  const priorDefaultPerfumePrimaryUrls = new Set([
    '/assets/aistudio/image_8f55f7f1.png',
    '/assets/aistudio/image_1e31980a.png',
    '/assets/aistudio/Modify_box_logo_and_bottle_ff9d2069_d7189d78.jpg',
    '/assets/aistudio/image_4db1c896.png',
    '/assets/aistudio/Apply_sticker_and_change_background_14f14cd5_7a3aae47.jpg',
    '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.01_PM_543357fd.jpeg',
    '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM__1__28e86391.jpeg',
    '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.02_PM_ec6d673c.jpeg',
    '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.01_PM__1__9221c67c.jpeg',
    '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM_452e6cc2.jpeg',
    '/assets/perfumes/sharp-horizon-bottle.jpg',
    '/assets/perfumes/sharp-horizon-bottle-zoom.jpg',
  ]);
  const getPerfImgs = db.prepare(
    'SELECT image_url FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC'
  );
  const delPerfImg = db.prepare('DELETE FROM product_images WHERE product_id = ?');
  const insPerfImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
  );
  for (const [pid, newImgs] of perfumeBottleUpdates) {
    const existingRows = getPerfImgs.all(pid) as Array<{ image_url: string }>;
    const existingUrls = existingRows.map((r) => r.image_url);
    const hasOutdated = existingUrls.some((url) =>
      outdatedPerfumeMarkers.some((marker) => url.includes(marker))
    );
    const usesPriorDefaultPrimary =
      existingUrls.length > 0 && priorDefaultPerfumePrimaryUrls.has(existingUrls[0]);
    const hasNewMain = existingUrls[0] === newImgs[0];
    if (!hasNewMain && (existingUrls.length === 0 || hasOutdated || usesPriorDefaultPrimary)) {
      const keptExisting = existingUrls.filter(
        (url) => !outdatedPerfumeMarkers.some((marker) => url.includes(marker))
      );
      const mergedImgs = Array.from(new Set([...newImgs, ...keptExisting]));
      delPerfImg.run(pid);
      mergedImgs.forEach((imgUrl, idx) => {
        insPerfImg.run(pid, imgUrl, idx === 0 ? 1 : 0, idx + 1);
      });
    }
  }
  db.prepare(
    `UPDATE categories SET banner_image = '/assets/perfumes/sharp-horizon-set.jpg'
     WHERE slug = 'perfumes' AND (
       banner_image LIKE '%WhatsApp_Image_2026-12-07%' OR
       banner_image LIKE '%WhatsApp_Image_2026-12-10%' OR
       banner_image LIKE '%Applying_blue_sticker_on_bottle_c77fae1a%' OR
       banner_image = '/assets/aistudio/image_1e31980a.png'
     )`
  ).run();

  db.prepare(
    `UPDATE categories SET banner_image = '/assets/bags/knot-handle-navy-bag.jpg'
     WHERE slug = 'bags' AND banner_image = '/assets/images/showcase-bag-banner.jpg'`
  ).run();

  // Incrementally ensure newly added Watches (17, 25..43) and Bags (48..52) exist in persisted SQLite databases
  const newAdditions: Array<[
    number, number, string, string, string, string, number, number | null, number,
    number, string, string, string, string, string, string,
    string, string, string, number, number, number, number, number, number, string[]
  ]> = [
    [17, 2, 'Azure Integrated Steel Watch', 'azure-integrated-steel-watch', 'House of Rashid Horology', 'HR-WTC-006', 14999, 17650, 15, 20, 'Men', 'Premium Watches', '', 'Dress', '', 'Blue', 'Sunburst Blue Dial · Integrated Steel Bracelet · Date', 'Brushed 316L integrated steel bracelet watch with deep sunburst blue dial.', 'Precision everyday luxury featuring an integrated brushed stainless steel bracelet, luminous baton indices, and a crisp date aperture at 3 o’clock.', 0, 0, 1, 4.95, 31, 0, ['/assets/aistudio/image_8f37d043.png']],
    [48, 3, 'Knot-Handle Gold Chain Bag', 'knot-handle-gold-chain-bag', 'House of Rashid Atelier', 'HR-BAG-010', 3999, null, 0, 24, 'Women', 'Handbags', '', '', 'Handbags', 'Navy', 'Knotted Top Handle · Gold Chain Strap · Navy, Ivory & Olive', 'Supple knotted-handle mini handbag with double top zip and detachable gold chain strap.', 'Compact architectural silhouette crafted in supple pebble-grain leather featuring a sculptural knotted top handle, dual gold zippers, and chunky gold chain crossbody strap. Shown in Navy Blue, Ivory Cream, and Olive Green finishes.', 1, 1, 1, 4.95, 42, 0, ['/assets/bags/knot-handle-navy-bag.jpg', '/assets/bags/knot-handle-navy-model-1.jpg', '/assets/bags/knot-handle-navy-model-2.jpg', '/assets/bags/knot-handle-navy-model-3.jpg', '/assets/bags/knot-handle-ivory-bag.jpg', '/assets/bags/knot-handle-ivory-model.jpg', '/assets/bags/knot-handle-olive-bag.jpg']],
    [49, 3, 'Espresso Winged Pebble Tote', 'espresso-winged-pebble-tote', 'House of Rashid Atelier', 'HR-BAG-011', 9999, null, 0, 18, 'Women', 'Tote Bags', '', '', 'Tote Bags', 'Espresso', 'Pebbled Espresso Leather · Organized Interior · Dual Handles', 'Spacious espresso-brown pebbled leather winged tote with structured interior pockets.', 'Architectural winged tote cut from rich espresso pebbled leather with contrast saddle stitching, dual shoulder handles, belted side ties, and a suede-lined interior organized for notebooks, phones, and daily essentials.', 1, 1, 1, 4.97, 51, 0, ['/assets/bags/espresso-winged-tote-bag.jpg', '/assets/bags/espresso-winged-tote-model-1.jpg', '/assets/bags/espresso-winged-tote-interior.jpg', '/assets/bags/espresso-winged-tote-model-2.jpg']],
    [50, 3, 'Taupe Twin-Bar Structured Satchel', 'taupe-twin-bar-satchel', 'House of Rashid Atelier', 'HR-BAG-012', 4999, null, 0, 22, 'Women', 'Handbags', '', '', 'Handbags', 'Taupe', 'Warm Taupe Leather · Gunmetal Bar Clasps · Crossbody Strap', 'Tailored taupe top-handle satchel accented with dark metallic bar hardware and crossbody strap.', 'Clean trapeze silhouette in warm camel-taupe leather detailed with twin vertical gunmetal bar clasps, rolled twin handles, multi-compartment top zips, and an adjustable shoulder strap.', 1, 0, 1, 4.94, 36, 0, ['/assets/bags/taupe-satchel-bag.jpg', '/assets/bags/taupe-satchel-model.jpg', '/assets/bags/taupe-satchel-top.jpg']],
    [51, 3, 'Burgundy Tassel Belted Tote', 'burgundy-tassel-belted-tote', 'House of Rashid Atelier', 'HR-BAG-013', 5999, null, 0, 20, 'Women', 'Shoulder Bags', '', '', 'Shoulder Bags', 'Burgundy', 'Deep Burgundy Leather · Gold Tassel Charms · Crossbody Strap', 'Deep wine-burgundy structured handbag with belted gold clasp and twin leather tassels.', 'Rich oxblood-burgundy leather silhouette featuring a central belted tongue clasp, brushed gold-beaded double tassels, rolled top handles, and a detachable strap for effortless shoulder or wrist wear.', 1, 1, 1, 4.96, 45, 0, ['/assets/bags/burgundy-tassel-bag.jpg', '/assets/bags/burgundy-tassel-model-1.jpg', '/assets/bags/burgundy-tassel-model-2.jpg', '/assets/bags/burgundy-tassel-angle.jpg']],
    [52, 3, 'Noir Classic Top-Zip Leather Tote', 'noir-classic-zip-tote', 'House of Rashid Atelier', 'HR-BAG-014', 4999, null, 0, 25, 'Women', 'Tote Bags', '', '', 'Tote Bags', 'Black', 'Matte Black Leather · Elongated Handle Tabs · Secure Top Zip', 'Minimalist black structured work tote with elongated strap tabs and full top-zip closure.', 'Sleek obsidian-black tall tote designed for workdays and city travel, finished with subtle front seam tailoring, elongated leather handle tabs, flat reinforced base, and a full zip-top closure.', 1, 0, 1, 4.93, 39, 0, ['/assets/bags/noir-zip-tote-bag.jpg', '/assets/bags/noir-zip-tote-model-1.jpg', '/assets/bags/noir-zip-tote-flat.jpg', '/assets/bags/noir-zip-tote-model-2.jpg']],
    [25, 2, 'Rolex Datejust Champagne Diamond Two-Tone', 'rolex-datejust-champagne-diamond-two-tone', 'Rolex', 'HR-WTC-010', 8500, 10000, 15, 18, 'Men', 'Premium Watches', '', 'Automatic', '', 'Champagne Gold', 'Champagne Sunburst Dial · Diamond-Cut Markers · Two-Tone Bracelet', 'Two-tone Oyster-style Datejust featuring a warm champagne dial and diamond-cut hour markers.', 'Polished gold smooth bezel over brushed stainless steel case, paired with a sunburst champagne dial, cyclops date lens, and classic two-tone link bracelet.', 0, 1, 1, 4.96, 38, 0, ['/assets/aistudio/Remove_watch_from_showcase_abb8f1c2_6d8c47af.jpg', '/assets/aistudio/Creating_product_showcase_images_e6718129_752ba772.jpg']],
    [26, 2, 'Rolex Day-Date Silver Roman Fluted Two-Tone', 'rolex-day-date-silver-roman-two-tone', 'Rolex', 'HR-WTC-011', 7200, 8000, 10, 16, 'Men', 'Premium Watches', '', 'Automatic', '', 'Silver Gold', 'Silver Sunburst Roman Dial · Fluted Gold Bezel · Day-Date Display', 'Fluted gold bezel Day-Date with crisp silver Roman numeral dial and two-tone President links.', 'Timeless architectural styling pairing raised gold Roman numerals, an upper day-of-week arc, cyclops date window, and a two-tone jubilee-president bracelet.', 0, 1, 1, 4.97, 51, 0, ['/assets/aistudio/Change_watch_and_remove_hand_948b7eb5_9533c274.jpg', '/assets/aistudio/Change_watch_from_showcase_383d5e84_619850e8.jpg', '/assets/aistudio/Create_different_product_images_29b0d997_acce4eb0.jpg', '/assets/aistudio/Create_different_product_showcas__46b0f5d8_07713f1e.jpg']],
    [27, 2, 'Fitron Ceramic Square Black & Gold', 'fitron-ceramic-square-black-gold', 'Fitron', 'HR-WTC-012', 12500, 15060, 17, 25, 'Men', 'Casual Watches', '', 'Dress', '', 'Black Gold', 'High-Gloss Black Ceramic · Gold Frame · Crystal Indices & Date', 'Rectangular Fitron Ceramic watch with obsidian dial, crystal hour markers, and gold trim.', 'Sleek rectangular mirror-finished black ceramic link bracelet framed with polished gold rails, luminous golden hands, and a 6 o’clock date window.', 0, 0, 1, 4.93, 34, 0, ['/assets/aistudio/Change_watch_background_color_02675994_bdbeb08d.jpg', '/assets/aistudio/Create_different_product_images_0b99441f_7158050a.jpg', '/assets/aistudio/Create_different_product_images_24938ffa_14e4b430.jpg']],
    [28, 2, 'Rado Quartz Oval Gold Honeycomb', 'rado-quartz-oval-gold-honeycomb', 'Rado', 'HR-WTC-013', 5500, 6470, 15, 19, 'Men', 'Premium Watches', '', 'Dress', '', 'Gold', 'Oval Gold Case · Honeycomb Bracelet · Vertical Day-Date Window', 'Signature Rado oval gold bezel paired with a sculpted honeycomb bracelet and vertical date.', 'Distinctive retro-modern Rado Quartz silhouette showcasing a faceted oval bezel, crystal-accented champagne dial, vertical day-date aperture, and supple honeycomb links.', 0, 0, 1, 4.94, 29, 0, ['/assets/aistudio/Change_watch_background_color_b6b529fe_26f12f59.jpg', '/assets/aistudio/Create_different_product_showcas__7d979a04_996673f6.jpg']],
    [29, 2, 'Rado Quartz White Wave Crystal Two-Tone', 'rado-quartz-white-wave-crystal-two-tone', 'Rado', 'HR-WTC-014', 6000, 7140, 16, 21, 'Men', 'Premium Watches', '', 'Dress', '', 'White Gold', 'White Wave Textured Dial · Crystal Bezel · Two-Tone Stone Bracelet', 'Rado Quartz dress timepiece with sculpted white wave dial and crystal-set two-tone bezel.', 'Refined white wave guilloche dial highlighted by crystal hour dots, date magnifier, and paved gold center links framed in brushed stainless steel.', 0, 1, 1, 4.95, 43, 0, ['/assets/aistudio/Change_watch_background_color_ce48b355_de7c855c.jpg', '/assets/aistudio/Create_different_product_showcas__0de7fed1_0912a931.jpg', '/assets/aistudio/Create_different_product_showcas__eee7a251_441619fd.jpg']],
    [30, 2, 'Universe Point Navy Silicone Edition', 'universe-point-navy-silicone-edition', 'Universe Point', 'HR-WTC-015', 5000, 5880, 15, 30, 'Men', 'Casual Watches', '', 'Minimalist', '', 'Navy Blue', 'Deep Blue Sunburst Dial · Sky-Blue Chapter Ring · Silicone Strap', 'Sport-casual Universe Point watch with navy sunburst dial and soft-touch silicone strap.', 'Lightweight everyday reliability featuring a rich navy-blue dial, crisp sky-blue minute track, baton hour markers, and an ergonomic grooved silicone strap.', 0, 0, 1, 4.89, 22, 0, ['/assets/aistudio/Change_watch_from_showcase_7af5f1a8_cb48db54.jpg']],
    [31, 2, 'Rolex Day-Date Blue Baton Two-Tone', 'rolex-day-date-blue-baton-two-tone', 'Rolex', 'HR-WTC-016', 5500, 6250, 12, 18, 'Men', 'Premium Watches', '', 'Automatic', '', 'Blue Gold', 'Midnight Blue Sunburst Dial · Gold Baton Markers · Two-Tone Steel', 'Two-tone Rolex watch with deep midnight-blue sunburst dial and gold baton indices.', 'Clean contemporary contrast pairing a rich azure-navy sunburst face, raised gold bar markers, smooth gold bezel, and two-tone steel link bracelet.', 0, 0, 1, 4.96, 47, 0, ['/assets/aistudio/Change_watch_from_showcase_692bc69d_4aa15681.jpg', '/assets/aistudio/Change_watch_remove_hand_4f977c5c_f4086483.jpg', '/assets/aistudio/Create_different_product_images_e3e8585a_16caab62.jpg', '/assets/aistudio/Create_product_showcase_images_a3ca0b79_480f0f65.jpg']],
    [32, 2, 'Rolex Datejust Royal Blue Diamond Two-Tone', 'rolex-datejust-royal-blue-diamond-two-tone', 'Rolex', 'HR-WTC-017', 8500, 10000, 15, 17, 'Men', 'Premium Watches', '', 'Automatic', '', 'Blue Gold', 'Royal Blue Dial · Diamond-Cut Hour Dots · Smooth Gold Bezel', 'Royal blue Rolex Datejust highlighted by sparkling diamond-cut hour markers and gold center links.', 'Luminous royal-blue gradient dial with square-set crystal markers, cyclops date lens at 3 o’clock, and polished two-tone Oyster-style bracelet.', 0, 0, 1, 4.95, 33, 0, ['/assets/aistudio/Change_watch_remove_hand_d1556df8_82f635d5.jpg', '/assets/aistudio/Create_product_showcase_images_a7cbfc75_8b28f0b9.jpg']],
    [33, 2, 'Rolex Day-Date Black Diamond Steel', 'rolex-day-date-black-diamond-steel', 'Rolex', 'HR-WTC-018', 6000, 7060, 15, 20, 'Men', 'Premium Watches', '', 'Automatic', '', 'Black Silver', 'Gloss Obsidian Dial · Diamond-Dot Markers · Brushed Steel Bracelet', 'All-steel Oyster dress timepiece with mirror-black dial and warm gold-toned hands.', 'Understated evening monochrome combining a deep piano-black dial, bright crystal hour markers, crisp date window, and brushed 316L steel links.', 0, 0, 1, 4.94, 36, 0, ['/assets/aistudio/Change_watch_from_showcase_24425d6f_50bada44.jpg', '/assets/aistudio/Create_different_product_showcas__afc91f3a_decffa4c.jpg']],
    [34, 2, 'Rolex Day-Date Classic All-Gold', 'rolex-day-date-classic-all-gold', 'Rolex', 'HR-WTC-019', 7000, 8330, 16, 14, 'Men', 'Premium Watches', '', 'Automatic', '', 'Gold', 'Full Gold PVD President Case · Champagne Dial · Full Day Window', 'Iconic full-gold Rolex Day-Date featuring a sun-brushed champagne stick dial and President links.', 'Warm 18K gold-tone plating throughout the case, smooth bezel, and articulated three-piece link bracelet with full weekday arc and magnified date.', 0, 1, 1, 4.98, 49, 0, ['/assets/aistudio/Change_watch_from_showcase_2662409f_8de28ef8.jpg', '/assets/aistudio/Create_different_product_showcas__bf5b642c_81be6fa7.jpg']],
    [35, 2, 'Rolex Datejust Cream Tapestry Steel', 'rolex-datejust-cream-tapestry-steel', 'Rolex', 'HR-WTC-020', 5500, 6250, 12, 22, 'Unisex', 'Casual Watches', '', 'Minimalist', '', 'Cream Silver', 'Cream Grid-Textured Dial · Brushed Steel Case · Cyclops Date', 'Vintage-inspired steel Datejust featuring an ivory-cream micro-grid tapestry dial.', 'Refined everyday dress proportions with a warm ivory textured dial, gunmetal baton hour indices, date magnifier, and brushed steel bracelet.', 0, 0, 1, 4.93, 27, 0, ['/assets/aistudio/Change_watch_from_showcase_d61881a4_9c9e2ca8.jpg', '/assets/aistudio/Change_watch_in_showcase_c120057f_d3f41e40.jpg', '/assets/aistudio/Create_different_product_images_778f560d_3b3deb89.jpg']],
    [36, 2, 'Lookworld Quartz Gold Mosaic Tank', 'lookworld-quartz-gold-mosaic-tank', 'Lookworld', 'HR-WTC-021', 8000, 9520, 16, 24, 'Unisex', 'Casual Watches', '', 'Dress', '', 'Gold White', 'Rectangular Gold Case · Relief Mosaic Dial · Hexagonal Link Bracelet', 'Architectural Lookworld rectangular tank timepiece with embossed white geometric dial.', 'Distinctive stepped rectangular gold case paired with a sculpted mosaic dial, round date window at 6 o’clock, and interlocking gold honeycomb bracelet.', 0, 0, 1, 4.91, 25, 0, ['/assets/aistudio/Change_watch_in_showcase_ae542d9b_60544527.jpg', '/assets/aistudio/Create_different_product_images_9354f325_972bb9dd.jpg']],
    [37, 2, 'Universe Point Champagne Tan Strap', 'universe-point-champagne-tan-strap', 'Universe Point', 'HR-WTC-022', 5000, 5880, 15, 28, 'Men', 'Casual Watches', '', 'Minimalist', '', 'Tan Champagne', 'Brushed Champagne Dial · Ice-Blue Chapter Ring · Tan Silicone Strap', 'Warm champagne-dial Universe Point timepiece accented by a sky-blue chapter ring and tan strap.', 'Effortless smart-casual horology pairing a vertical-brushed champagne face, crisp stainless bezel, date window, and durable caramel-tan silicone strap.', 0, 0, 1, 4.90, 31, 0, ['/assets/aistudio/Change_watch_in_showcase_baa94540_a114ebf4.jpg', '/assets/aistudio/Change_watch_remove_hand_4d96b38f_627c6068.jpg', '/assets/aistudio/Create_different_product_images_20795855_cfad4381.jpg']],
    [38, 2, 'Victoria Royal Dual-Crystal Two-Tone', 'victoria-royal-dual-crystal-two-tone', 'Victoria Royal', 'HR-WTC-023', 9000, 10980, 18, 20, 'Men', 'Casual Watches', '', 'Dress', '', 'Silver Gold', 'Twin Vertical Crystal Strips · Gold-Trim Bezel · Cyclops Date', 'Statement Victoria Royal watch featuring vertical dual crystal tracks across a silver sunburst dial.', 'Faceted two-tone bezel and polished gold-and-steel links framing a distinctive pearl-silver dial accented with twin crystal columns and square hour markers.', 1, 0, 1, 4.92, 30, 0, ['/assets/aistudio/Change_watch_in_showcase_e1cb74a8_5f702ddb.jpg', '/assets/aistudio/Create_different_product_images_9bca8ad0_4ec8986e.jpg', '/assets/aistudio/Create_different_product_images_c10a5992_6de78de9.jpg']],
    [39, 2, 'Golden Mesh Mother-of-Pearl Ladies Watch', 'golden-mesh-mother-of-pearl-ladies', 'House of Rashid Horology', 'HR-WTC-024', 6000, 6980, 14, 22, 'Women', 'Premium Watches', '', 'Dress', '', 'Gold Pearl', 'Woven Gold Mesh Strap · Mother-of-Pearl Dial · Crystal Hour Dots', 'Delicate ladies gold woven-mesh timepiece crafted with an iridescent mother-of-pearl face.', 'Jewelry-inspired feminine silhouette blending a shimmering mother-of-pearl dial, crystal-set hour dots, sculpted lugs, and a supple braided gold mesh bracelet.', 1, 0, 1, 4.96, 44, 0, ['/assets/aistudio/Change_watch_in_showcase_ec070827_222718d8.jpg', '/assets/aistudio/Create_different_product_showcas__7efd1c23_cbaad3b5.jpg']],
    [40, 2, 'Rolex Champagne Diamond-Bezel Two-Tone', 'rolex-champagne-diamond-bezel-two-tone', 'Rolex', 'HR-WTC-025', 8500, 10000, 15, 15, 'Men', 'Premium Watches', '', 'Automatic', '', 'Champagne Gold', 'Crystal-Set Bezel & Pave Lugs · Champagne Diamond Dial · Two-Tone', 'Luxe diamond-bezel Rolex featuring full crystal-paved lugs and champagne diamond dial.', 'Show-stopping evening edition combining a sparkling crystal bezel, pave-set steel lugs, diamond hour markers, and warm two-tone presidential bracelet links.', 0, 0, 1, 4.97, 39, 0, ['/assets/aistudio/Change_watch_remove_hand_1f7a3f28_97a167d6.jpg', '/assets/aistudio/Create_different_product_images_c5f25fc1_aa9b8bb1.jpg', '/assets/aistudio/Create_different_product_showcas__28de2871_0651e3ff.jpg']],
    [41, 2, 'Rado Quartz Full Pave Ruby-Marker Two-Tone', 'rado-quartz-full-pave-ruby-two-tone', 'Rado', 'HR-WTC-026', 6500, 7470, 13, 16, 'Men', 'Premium Watches', '', 'Dress', '', 'Gold Crystal', 'Full Pave Crystal Dial · Ruby-Toned Markers · Pave Link Bracelet', 'Ceremonial Rado Quartz edition covered in micro-cut crystals with crimson ruby hour markers.', 'Designed for weddings and formal occasions with an all-over pave crystal dial, contrasting ruby-red indices, cyclops date, and crystal-inlaid two-tone links.', 0, 0, 1, 4.95, 35, 0, ['/assets/aistudio/Change_watch_remove_hand_cadbd593_89f1e51b.jpg', '/assets/aistudio/Create_different_product_showcas__70d86eb1_52a1e726.jpg', '/assets/aistudio/Create_different_product_showcas__715eb1b4_6d6d7b7c.jpg']],
    [42, 2, 'Rolex Datejust Emerald Green Diamond Two-Tone', 'rolex-datejust-emerald-green-two-tone', 'Rolex', 'HR-WTC-027', 5500, 6250, 12, 17, 'Men', 'Premium Watches', '', 'Automatic', '', 'Emerald Gold', 'Emerald Green Sunburst Dial · Fluted Gold Bezel · Diamond Dots', 'Signature Rolex Datejust featuring a vivid emerald-green sunburst dial and fluted gold bezel.', 'Radiant emerald face set with diamond-cut hour markers, magnified date aperture at 3 o’clock, sculpted fluted gold bezel, and two-tone bracelet.', 1, 1, 1, 4.98, 56, 0, ['/assets/aistudio/Create_different_product_showcas__86048fd1_3a21dcc0.jpg', '/assets/aistudio/Create_product_showcase_images_17ba1744_814e41b5.jpg', '/assets/aistudio/only_change_watch_e73c3723_d2a9b326.jpg']],
    [43, 2, 'Rolex Day-Date Gold Honeycomb Baguette-Bezel', 'rolex-day-date-gold-honeycomb-baguette', 'Rolex', 'HR-WTC-028', 11000, 13750, 20, 14, 'Men', 'Premium Watches', '', 'Automatic', '', 'Gold', 'Honeycomb Texture Dial (6 & 9) · Baguette Crystal Bezel · Gold Jubilee', 'All-gold Rolex Day-Date crafted with a geometric honeycomb dial and baguette-cut bezel.', 'Bold signature release pairing an engraved golden honeycomb dial with open 6 and 9 numerals, baguette-crystal bezel, full weekday window, and Jubilee bracelet.', 1, 1, 1, 4.99, 45, 0, ['/assets/aistudio/Create_different_product_showcas__cf4616c3_3e6abf9f.jpg', '/assets/aistudio/Modify_watch_remove_hand_971cbe1b_c1b5741a.jpg']],
    [44, 4, 'House of Rashid Signature Brass Board', 'house-of-rashid-signature-brass-board', 'House of Rashid Decor', 'HR-DEC-001', 24999, 29999, 17, 10, 'Unisex', 'Wall Boards & Plaques', '', '', '', 'Walnut Brass', 'Brushed Brass Letters · Walnut Slat Backing · Warm Backlight', 'Custom architectural House of Rashid signature wall board on fluted walnut paneling (placeholder).', 'Showcase centerpiece inspired by our flagship boutique board—crafted with laser-cut brushed brass lettering, warm architectural halo lighting, and solid walnut backing. Placeholder specs ready for your final measurements.', 1, 1, 1, 4.98, 28, 0, ['/assets/decor/rashid-board.jpg', '/assets/decor/wall-plaque.jpg']],
    [45, 4, 'Hammered Brass & Travertine Vanity Tray', 'hammered-brass-travertine-vanity-tray', 'House of Rashid Decor', 'HR-DEC-002', 7999, 9499, 16, 18, 'Unisex', 'Tabletop & Trays', '', '', '', 'Antique Brass', 'Hand-Hammered Brass · Velvet Base · Vanity Display', 'Sculpted brushed-brass tray styled for perfume flacons, watches, and console tables (placeholder).', 'Hand-finished brass serving and vanity tray sized to organize signature fragrances, timepieces, and keys on marble consoles or dressers.', 1, 0, 1, 4.94, 19, 0, ['/assets/decor/brass-tray.jpg']],
    [46, 4, 'Emerald Marble & Gold Bakhoor Burner', 'emerald-marble-gold-bakhoor-burner', 'House of Rashid Decor', 'HR-DEC-003', 9499, 11200, 15, 16, 'Unisex', 'Bakhoor & Marble', '', '', '', 'Emerald Gold', 'Polished Green Marble · Brass Lid · Charcoal Dish', 'Faceted emerald-green marble incense and oud burner with brushed brass lattice cover (placeholder).', 'Turned emerald marble vessel topped with a perforated brushed-gold lid engineered for traditional oud chips and bakhoor rituals.', 1, 0, 1, 4.96, 24, 0, ['/assets/decor/marble-burner.jpg']],
    [47, 4, 'Walnut & Brushed Brass Architectural Plaque', 'walnut-brushed-brass-architectural-plaque', 'House of Rashid Decor', 'HR-DEC-004', 16499, 19999, 18, 12, 'Unisex', 'Wall Boards & Plaques', '', '', '', 'Walnut Gold', 'Geometric Brass Relief · Solid Walnut Frame · Ready to Mount', 'Framed walnut and gold architectural geometric relief plaque for living rooms and entryways.', 'Layered walnut timber panel inlaid with brushed brass geometric borders for boutique lounges, reception walls, and modern interiors.', 1, 0, 1, 4.95, 17, 0, ['/assets/decor/wall-plaque.jpg']],
    [53, 4, 'Alif Laam Meem Raa 3D Acrylic Round Wall Art', 'alif-lam-mim-ra-3d-acrylic-wall-art', 'House of Rashid Decor', 'HR-DEC-005', 3600, 4500, 20, 20, 'Unisex', '3D Acrylic Wall Art', '', '', '', 'Silver Black', 'Size: 1 × 2 ft (Round) · Mirror Silver Acrylic · Stainless Standoffs', 'Round 1 × 2 ft 3D black & brushed silver acrylic Alif Laam Meem Raa Islamic wall art with floral rim.', 'Handcrafted 3D layered black glossy acrylic calligraphy piece featuring Alif Laam Meem Raa (المر) raised in brushed mirror silver with ornate side filigree, four stainless steel standoffs, and a soft backlit wall halo. Standard round size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 1, 1, 4.98, 41, 0, ['/assets/decor/alif-lam-mim-ra-silver-round.jpg']],
    [54, 4, 'Loh-e-Qurani 3D Gold Acrylic Wall Art', 'loh-e-qurani-3d-gold-acrylic-wall-art', 'House of Rashid Decor', 'HR-DEC-006', 3600, 4500, 20, 18, 'Unisex', '3D Acrylic Wall Art', '', '', '', 'Gold Black', 'Size: 1 × 2 ft (Round) · Mirror Gold Acrylic · Warm LED Halo', 'Round 1 × 2 ft 3D black & mirror gold Loh-e-Qurani (لوحِ قرآنی) illuminated acrylic wall medallion.', 'Intricate 3D laser-cut mirror gold acrylic Loh-e-Qurani table featuring Huroof-e-Muqattaat alongside Allah and Muhammad (PBUH) calligraphy set on glossy black acrylic with warm ambient backlighting. Standard round size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 1, 1, 4.99, 54, 0, ['/assets/decor/loh-e-qurani-gold-round.jpg']],
    [55, 4, 'Durood-e-Ibrahimi 3D Acrylic Signboard', 'durood-e-ibrahimi-3d-acrylic-signboard', 'House of Rashid Decor', 'HR-DEC-007', 7200, 9000, 20, 16, 'Unisex', '3D Acrylic Signboards', '', '', '', 'Gold Black', 'Size: 2 × 3 ft · Mirror Gold Arabic Script · Warm Backlight', '2 × 3 ft handcrafted 3D mirror gold & glossy black acrylic Durood-e-Ibrahimi signboard with warm halo.', 'Luxury rounded-pill 3D acrylic wall signboard bearing complete Durood-e-Ibrahimi calligraphy in raised mirror gold with matching arabesque side motifs and warm backlit aura. Standard size: 2 × 3 ft (custom sizes & colors available on WhatsApp).', 1, 1, 1, 4.99, 62, 0, ['/assets/decor/durood-ibrahimi-gold-board.jpg']],
    [56, 4, 'Royal Roman 3D Acrylic Wall Clock', 'royal-roman-3d-acrylic-wall-clock', 'House of Rashid Decor', 'HR-DEC-008', 6000, 7500, 20, 22, 'Unisex', '3D Acrylic Clocks', '', '', '', 'Gold Black', 'Size: 1 × 2 ft (Round) · Silent Sweep Clock · Warm Backlit Halo', 'Round 1 × 2 ft 3D black & mirror gold Roman numeral wall clock with arabesque center medallion.', 'Architectural round 3D acrylic wall clock crafted with raised mirror gold Roman numerals, filigree centerpiece, silent sweep quartz hands, and warm rear ambient glow. Standard round size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 0, 1, 4.97, 37, 0, ['/assets/decor/roman-numeral-acrylic-clock.jpg']],
    [57, 4, 'House of Rashid Custom Business Signboard', 'house-of-rashid-custom-business-signboard', 'House of Rashid Decor', 'HR-DEC-009', 4800, 6000, 20, 15, 'Unisex', '3D Acrylic Signboards', '', '', '', 'Gold Black', 'Size: 1 × 2 ft · Custom Brand Name & Logo · Warm LED Halo', '1 × 2 ft custom 3D mirror gold & black acrylic business signboard personalized with your logo, website, and contacts.', 'Executive rounded-rectangle 3D acrylic office, salon, and boutique signboard tailored with your custom brand crest, tagline, social handles, and WhatsApp number in mirror gold with warm ambient LED halo. Standard size: 1 × 2 ft (any custom dimension crafted to order).', 1, 0, 1, 4.98, 29, 0, ['/assets/decor/house-of-rashid-business-board.jpg']],
    [58, 4, 'Durood-o-Salaam 3D Acrylic Signboard', 'durood-o-salaam-3d-acrylic-signboard', 'House of Rashid Decor', 'HR-DEC-010', 4800, 6000, 20, 18, 'Unisex', '3D Acrylic Signboards', '', '', '', 'Gold Black', 'Size: 1 × 2 ft · Mirror Gold Calligraphy · Warm LED Halo', '1 × 2 ft 3D mirror gold & black acrylic Durood-o-Salaam wall signboard with ornate side borders.', 'Refined 3D acrylic entrance and living-room signboard displaying Ya Rasool Allah / Ya Habib Allah Durood-o-Salaam calligraphy in mirror gold acrylic with brass-toned mounting pins and soft warm backlighting. Standard size: 1 × 2 ft (custom sizes available on WhatsApp).', 1, 1, 1, 4.99, 48, 0, ['/assets/decor/durood-o-salaam-gold-board.jpg']],
    [59, 1, 'Rashid Gold', 'rashid-gold', 'House of Rashid', 'HR-PRF-006', 5199, 6499, 20, 30, 'Unisex', 'Signature Extrait', 'Oriental', '', '', 'Emerald Teal', '50 ml / 1.7 fl oz · Natural Spray · Oriental Notes', 'Signature House of Rashid release presented in an emerald-teal gold-lined keepsake cylinder.', 'Rashid Gold (50 ml | 1.7 fl oz) is a signature release from House of Rashid, bottled in sapphire-blue glass with a black-and-gold cap and presented inside our emerald-teal keepsake cylinder.', 1, 1, 1, 5.0, 12, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.37_PM__1__8ec9496a.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.37_PM_0b6f6ea0.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.36_PM_2c120c8b.jpeg']],
    [60, 1, 'OUD', 'oud', 'House of Rashid', 'HR-PRF-007', 4399, 5499, 20, 30, 'Unisex', 'Royal Reserve', 'Woody', '', '', 'Charcoal Obsidian', '50 ml / 1.7 fl oz · Natural Spray · Woody Oud Notes', 'Signature House of Rashid Oud edition presented in a matte charcoal gold-lined keepsake cylinder.', 'OUD (50 ml | 1.7 fl oz) is a signature release from House of Rashid, housed in deep obsidian-plum glass with a sculpted black cap and our signature charcoal keepsake cylinder.', 1, 1, 1, 5.0, 9, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM_27f8d2d5.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.47_PM_7bf2fbf7.jpeg', '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM__1__d1b348e2.jpeg']],
  ];

  const checkExistingProd = db.prepare('SELECT id, price, discount_percent FROM products WHERE id = ? OR slug = ?');
  const countImgsForProd = db.prepare('SELECT COUNT(*) as c FROM product_images WHERE product_id = ?');
  const insertExtraProd = db.prepare(`
    INSERT INTO products (
      id, category_id, name, slug, brand, sku, price, old_price, discount_percent,
      stock, gender, sub_collection, fragrance_family, watch_style, bag_type, color,
      scent_notes, short_description, description, featured, is_best_seller, is_new_arrival,
      rating_avg, review_count, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertExtraImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
  );
  const legacyWatchMigration: Record<number, { legacyPrices: number[]; legacyDiscount?: number }> = {
    17: { legacyPrices: [14999], legacyDiscount: 19 },
    25: { legacyPrices: [17999, 18999] },
    26: { legacyPrices: [18499, 18999] },
    27: { legacyPrices: [11999] },
    28: { legacyPrices: [15499] },
    29: { legacyPrices: [16499] },
    30: { legacyPrices: [8499] },
    31: { legacyPrices: [17499] },
    32: { legacyPrices: [17999] },
    33: { legacyPrices: [16999] },
    34: { legacyPrices: [18999] },
    35: { legacyPrices: [15999] },
    36: { legacyPrices: [10999] },
    37: { legacyPrices: [8999] },
    38: { legacyPrices: [12999] },
    39: { legacyPrices: [11499] },
    40: { legacyPrices: [18999] },
    41: { legacyPrices: [17499] },
    42: { legacyPrices: [18499] },
    43: { legacyPrices: [19499] },
  };
  const syncLegacyWatchStmt = db.prepare(
    'UPDATE products SET price = ?, old_price = ?, discount_percent = ? WHERE id = ?'
  );
  for (const p of newAdditions) {
    const exists = checkExistingProd.get(p[0], p[3]) as
      | { id: number; price: number; discount_percent: number }
      | undefined;
    if (!exists) {
      insertExtraProd.run(
        p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8],
        p[9], p[10], p[11], p[12], p[13], p[14], p[15],
        p[16], p[17], p[18], p[19], p[20], p[21], p[22], p[23], p[24]
      );
      p[25].forEach((url, idx) => {
        insertExtraImg.run(p[0], url, idx === 0 ? 1 : 0, idx + 1);
      });
    } else {
      const legacyMeta = legacyWatchMigration[p[0]];
      if (p[1] === 2 && legacyMeta) {
        const matchesLegacyPrice =
          exists.price >= 20000 || legacyMeta.legacyPrices.includes(Number(exists.price));
        const matchesLegacyDiscount =
          legacyMeta.legacyDiscount === undefined ||
          Number(exists.discount_percent) === legacyMeta.legacyDiscount;
        if (matchesLegacyPrice && matchesLegacyDiscount) {
          syncLegacyWatchStmt.run(p[6], p[7], p[8], exists.id);
        }
      }
      const imgCount = countImgsForProd.get(exists.id) as { c: number };
      if (imgCount.c === 0) {
        p[25].forEach((url, idx) => {
          insertExtraImg.run(exists.id, url, idx === 0 ? 1 : 0, idx + 1);
        });
      }
    }
  }

  // Upgrade legacy perfume prices (ids 1..5) in existing SQLite DBs to true 20% off retail without clobbering custom edits
  const legacyPerfumeMigrations: Array<{
    id: number;
    legacyPrices: number[];
    newPrice: number;
    newOldPrice: number;
    newDiscount: number;
  }> = [
    { id: 1, legacyPrices: [19999, 5499], newPrice: 4399, newOldPrice: 5499, newDiscount: 20 },
    { id: 2, legacyPrices: [18999, 5999], newPrice: 4799, newOldPrice: 5999, newDiscount: 20 },
    { id: 3, legacyPrices: [17999, 4999], newPrice: 3999, newOldPrice: 4999, newDiscount: 20 },
    { id: 4, legacyPrices: [16999, 4499], newPrice: 3599, newOldPrice: 4499, newDiscount: 20 },
    { id: 5, legacyPrices: [19499, 5199], newPrice: 4159, newOldPrice: 5199, newDiscount: 20 },
  ];
  const syncLegacyPerfumeStmt = db.prepare(
    'UPDATE products SET price = ?, old_price = ?, discount_percent = ? WHERE id = ? AND price = ?'
  );
  for (const pm of legacyPerfumeMigrations) {
    for (const lp of pm.legacyPrices) {
      syncLegacyPerfumeStmt.run(pm.newPrice, pm.newOldPrice, pm.newDiscount, pm.id, lp);
    }
  }

  // Promote Rashid Gold (59) & OUD (60) out of Coming Soon if previously saved in SQLite
  db.prepare(
    "UPDATE products SET sub_collection = 'Signature Extrait', stock = CASE WHEN stock <= 0 THEN 30 ELSE stock END, price = 5199, old_price = 6499, discount_percent = 20, is_best_seller = 1, featured = 1, scent_notes = '50 ml / 1.7 fl oz · Natural Spray · Oriental Notes', short_description = 'Signature House of Rashid release presented in an emerald-teal gold-lined keepsake cylinder.', description = 'Rashid Gold (50 ml | 1.7 fl oz) is a signature release from House of Rashid, bottled in sapphire-blue glass with a black-and-gold cap and presented inside our emerald-teal keepsake cylinder.' WHERE id = 59 AND sub_collection = 'Coming Soon'"
  ).run();
  db.prepare(
    "UPDATE products SET sub_collection = 'Royal Reserve', stock = CASE WHEN stock <= 0 THEN 30 ELSE stock END, price = 4399, old_price = 5499, discount_percent = 20, is_best_seller = 1, featured = 1, scent_notes = '50 ml / 1.7 fl oz · Natural Spray · Woody Oud Notes', short_description = 'Signature House of Rashid Oud edition presented in a matte charcoal gold-lined keepsake cylinder.', description = 'OUD (50 ml | 1.7 fl oz) is a signature release from House of Rashid, housed in deep obsidian-plum glass with a sculpted black cap and our signature charcoal keepsake cylinder.' WHERE id = 60 AND sub_collection = 'Coming Soon'"
  ).run();

  // Reorder Rashid Gold (59) & OUD (60) images in existing SQLite DBs to match earlier perfumes:
  // 1st: single bottle only, 2nd: box only (hover swap), 3rd: box + bottle set
  const newPerfumeImageOrder: Array<[number, string, string[]]> = [
    [
      59,
      '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.36_PM_2c120c8b.jpeg',
      [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.37_PM__1__8ec9496a.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.37_PM_0b6f6ea0.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.36_PM_2c120c8b.jpeg',
      ],
    ],
    [
      60,
      '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM__1__d1b348e2.jpeg',
      [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM_27f8d2d5.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.47_PM_7bf2fbf7.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_6.15.48_PM__1__d1b348e2.jpeg',
      ],
    ],
  ];
  for (const [pid, oldPrimarySetUrl, orderedImgs] of newPerfumeImageOrder) {
    const currentImgs = getPerfImgs.all(pid) as Array<{ image_url: string }>;
    if (currentImgs.length > 0 && currentImgs[0].image_url === oldPrimarySetUrl) {
      const extraImgs = currentImgs
        .map((r) => r.image_url)
        .filter((u) => !orderedImgs.includes(u));
      const finalImgs = [...orderedImgs, ...extraImgs];
      delPerfImg.run(pid);
      finalImgs.forEach((imgUrl, idx) => {
        insPerfImg.run(pid, imgUrl, idx === 0 ? 1 : 0, idx + 1);
      });
    }
  }

  // Upgrade previously seeded 3D acrylic decor prices/sizes (ids 53..58) in existing SQLite DBs to exact 20% off rates & dimensions
  const syncLegacyDecorStmt = db.prepare(
    'UPDATE products SET price = ?, old_price = ?, discount_percent = ?, scent_notes = ?, short_description = ?, description = ? WHERE id = ? AND price = ?'
  );
  const legacyDecorPriceMap: Record<number, number> = {
    53: 6999,
    54: 8999,
    55: 9999,
    56: 7499,
    57: 11999,
    58: 9499,
  };
  for (const p of newAdditions) {
    const prevPrice = legacyDecorPriceMap[p[0]];
    if (prevPrice !== undefined) {
      syncLegacyDecorStmt.run(p[6], p[7], p[8], p[16], p[17], p[18], p[0], prevPrice);
    }
  }

  // Remove previously seeded placeholder/retired products (IDs 6..16, 18..20, and retired sample bags 21..24) from existing SQLite DBs
  const removedSampleIds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24];
  const countOrdersRef = db.prepare('SELECT COUNT(*) as c FROM order_items WHERE product_id = ?');
  const remCart = db.prepare('DELETE FROM cart_items WHERE product_id = ?');
  const remWish = db.prepare('DELETE FROM wishlist WHERE product_id = ?');
  const remRev = db.prepare('DELETE FROM product_reviews WHERE product_id = ?');
  const remImgs = db.prepare('DELETE FROM product_images WHERE product_id = ?');
  const remProd = db.prepare('DELETE FROM products WHERE id = ?');
  for (const rid of removedSampleIds) {
    const existingRow = db.prepare('SELECT id FROM products WHERE id = ?').get(rid);
    if (!existingRow) continue;
    remCart.run(rid);
    remWish.run(rid);
    remRev.run(rid);
    const orderRef = countOrdersRef.get(rid) as { c: number };
    if (orderRef.c === 0) {
      remImgs.run(rid);
      remProd.run(rid);
    }
  }

  // Strip "(Sample)" suffix from the 5 user-image perfumes in existing SQLite DBs
  db.prepare("UPDATE products SET name = REPLACE(name, ' (Sample)', ''), is_sample = 0 WHERE id IN (1, 2, 3, 4, 5)").run();

  const settingsCount = db.prepare('SELECT COUNT(*) as c FROM website_settings').get() as { c: number };
  if (settingsCount.c === 0) {
    const insertSet = db.prepare('INSERT INTO website_settings (setting_key, setting_value) VALUES (?, ?)');
    const defaults: Array<[string, string]> = [
      ['site_name', 'House of Rashid'],
      ['announcement_text', 'Free Shipping Across Pakistan | Easy Returns Within 7 Days'],
      ['hero_headline', 'Discover the Art of Fragrance'],
      ['hero_subtitle', 'Premium Perfumes. Timeless Elegance.'],
      ['contact_phone', '+92 300 4105863'],
      ['contact_whatsapp', '+92 300 4105863'],
      ['contact_email', 'concierge@houseofrashid.example'],
      ['contact_address', 'Flagship Boutique Address (Editable in Admin Panel)'],
      ['social_instagram', 'https://instagram.com'],
      ['social_facebook', 'https://facebook.com'],
      ['social_tiktok', 'https://tiktok.com'],
      ['shipping_fee_pkr', '0'],
      ['bank_transfer_instructions', 'Configure Bank IBAN, JazzCash, and Easypaisa details in Admin Settings before enabling manual transfers.'],
      ['hero_video_url', ''],
      ['campaign_video_url', '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4']
    ];
    for (const [k, v] of defaults) {
      insertSet.run(k, v);
    }
  } else {
    db.prepare("UPDATE website_settings SET setting_value = '+92 300 4105863' WHERE setting_key = 'contact_phone' AND setting_value = 'Set store phone in Admin Settings'").run();
    db.prepare("UPDATE website_settings SET setting_value = '+92 300 4105863' WHERE setting_key = 'contact_whatsapp' AND setting_value IN ('Set WhatsApp number in Admin Settings', '0300 4105863')").run();
    db.prepare("INSERT OR IGNORE INTO website_settings (setting_key, setting_value) VALUES ('hero_video_url', '')").run();
    db.prepare("INSERT OR IGNORE INTO website_settings (setting_key, setting_value) VALUES ('campaign_video_url', '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4')").run();
    db.prepare("UPDATE website_settings SET setting_value = '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4' WHERE setting_key = 'campaign_video_url' AND (setting_value IS NULL OR setting_value = '')").run();
    db.prepare("UPDATE website_settings SET setting_value = replace(setting_value, '/assets/aistudio/1796659589322626_35f34a26.mp4', '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4') WHERE setting_key = 'campaign_video_url' AND setting_value LIKE '%1796659589322626_35f34a26%'").run();
    db.prepare("UPDATE website_settings SET setting_value = replace(setting_value, '/assets/aistudio/1796802781306369_9e705fe4.mp4', '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4') WHERE setting_key = 'campaign_video_url' AND setting_value LIKE '%1796802781306369_9e705fe4%'").run();
  }
}

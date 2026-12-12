import type { Category, Product, Review } from '../types';

export const DEFAULT_SETTINGS: Record<string, string> = {
  site_name: 'House of Rashid',
  announcement_text: 'Free Shipping Across Pakistan | Easy Returns Within 7 Days',
  hero_headline: 'Discover the Art of Fragrance',
  hero_subtitle: 'Premium Perfumes. Timeless Elegance.',
  contact_phone: 'Set store phone in Admin Settings',
  contact_whatsapp: 'Set WhatsApp number in Admin Settings',
  contact_email: 'concierge@houseofrashid.example',
  contact_address: 'Flagship Boutique Address (Editable in Admin Panel)',
  social_instagram: 'https://instagram.com',
  social_facebook: 'https://facebook.com',
  social_tiktok: 'https://tiktok.com',
  shipping_fee_pkr: '0',
  bank_transfer_instructions:
    'Configure Bank IBAN, JazzCash, and Easypaisa details in Admin Settings before enabling manual transfers.',
  hero_video_url: '',
  campaign_video_url: '/assets/aistudio/1796802781306369_9e705fe4.mp4',
};

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 1,
    name: 'Perfumes',
    slug: 'perfumes',
    description:
      'Extrait and Eau de Parfum creations crafted around rare oud, ambergris, damask rose, and sunlit citrus.',
    banner_image: '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM__1__28e86391.jpeg',
    display_order: 1,
  },
  {
    id: 2,
    name: 'Watches',
    slug: 'watches',
    description:
      'Precision dress and chronograph timepieces forged in brushed steel, rose gold PVD, and sapphire crystal.',
    banner_image: '/assets/images/showcase-watch-banner.jpg',
    display_order: 2,
  },
  {
    id: 3,
    name: 'Bags',
    slug: 'bags',
    description:
      'Structured top-handle satchels, Saffiano leather totes, and evening clutches finished with gold-plated clasps.',
    banner_image: '/assets/images/showcase-bag-banner.jpg',
    display_order: 3,
  },
  {
    id: 4,
    name: 'Decor',
    slug: 'decor',
    description:
      'Bespoke architectural signage, House of Rashid brass & walnut wall boards, marble bakhoor burners, and handcrafted interior accents.',
    banner_image: '/assets/decor/rashid-board.jpg',
    display_order: 4,
  },
];

type SeedTuple = [
  id: number,
  category_id: number,
  name: string,
  slug: string,
  brand: string,
  sku: string,
  price: number,
  old_price: number | null,
  discount_percent: number,
  stock: number,
  gender: 'Men' | 'Women' | 'Unisex',
  sub_collection: string,
  fragrance_family: string,
  watch_style: string,
  bag_type: string,
  color: string,
  scent_notes: string,
  short_description: string,
  description: string,
  featured: number,
  is_best_seller: number,
  is_new_arrival: number,
  rating_avg: number,
  review_count: number,
  is_sample: number,
  images: string[],
];

const RAW_PRODUCTS: SeedTuple[] = [
  [1, 1, 'Deep Ember', 'deep-ember', 'House of Rashid', 'HR-PRF-001', 5499, 6874, 20, 42, 'Men', 'Signature Extrait', 'Amber', '', '', 'Mahogany Brown', 'Amber Resin · Smoked Oud · Warm Spice', 'Rich mahogany-glass extrait blending smoked agarwood, spiced cardamom, and glowing amber.', 'Deep Ember opens with warm cardamom and roasted pink pepper before unfolding into smoked oud, cedarwood, and deep amber resin. Presented in our signature mahogany keepsake cylinder.', 1, 1, 1, 4.96, 124, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.01_PM_543357fd.jpeg', '/assets/aistudio/image_8f55f7f1.png']],
  [2, 1, 'Sharp Horizon', 'sharp-horizon', 'House of Rashid', 'HR-PRF-002', 5999, 7499, 20, 35, 'Men', 'Signature Extrait', 'Woody', '', '', 'Cobalt Blue', 'Black Pepper · Cedarwood · Crisp Vetiver', 'Bold cobalt-blue fragrance crafted for crisp, commanding presence.', 'Sharp Horizon pairs crisp Calabrian bergamot and cracked black pepper with dry Atlas cedar and Haitian vetiver. Presented in our royal cobalt cylinder.', 1, 1, 0, 4.93, 98, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM__1__28e86391.jpeg', '/assets/aistudio/image_1e31980a.png', '/assets/aistudio/image_1f519055.png']],
  [3, 1, 'Roseveil', 'roseveil', 'House of Rashid', 'HR-PRF-003', 4999, 6023, 17, 28, 'Women', 'Atelier Privé', 'Floral', '', '', 'Crimson', 'Damask Rose · Green Fig · Velvet Musk', 'Lush crimson-glass damask rose and soft botanicals veiled in cashmere musk.', 'Roseveil balances dew-fresh botanicals and velvety damask rose over creamy sandalwood and soft skin musk. Presented in our crimson velvet cylinder.', 1, 1, 1, 4.91, 86, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.02_PM_ec6d673c.jpeg', '/assets/aistudio/Modify_box_logo_and_bottle_ff9d2069_d7189d78.jpg']],
  [4, 1, 'Prism Dew', 'prism-dew', 'House of Rashid', 'HR-PRF-004', 4499, 5293, 15, 50, 'Women', 'Atelier Privé', 'Fresh', '', '', 'Emerald Teal', 'Pink Peony · White Tea · Luminous Musk', 'Luminous emerald-glass fragrance of fresh white tea blossom, crisp green dew, and musk.', 'Prism Dew captures effortless daytime grace with radiant botanical dew, white tea mist, and crystalline musk. Presented in our emerald-teal cylinder.', 1, 1, 1, 4.90, 72, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.01_PM__1__9221c67c.jpeg', '/assets/aistudio/image_4db1c896.png']],
  [5, 1, 'Royal Ridge', 'royal-ridge', 'House of Rashid', 'HR-PRF-005', 5199, 6264, 17, 31, 'Unisex', 'Royal Reserve', 'Oriental', '', '', 'Charcoal Obsidian', 'Kashmiri Saffron · Royal Oud · Tonka', 'Regal obsidian-matte extrait weaving saffron threads through warm oud and tonka.', 'Royal Ridge layers golden saffron and lavender over aged royal oud, roasted tonka bean, and warm ambergris. Presented in our slate-charcoal cylinder.', 1, 1, 0, 4.95, 64, 0, ['/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM_452e6cc2.jpeg', '/assets/aistudio/Apply_sticker_and_change_background_14f14cd5_7a3aae47.jpg']],
  [17, 2, 'Azure Integrated Steel Watch', 'azure-integrated-steel-watch', 'House of Rashid Horology', 'HR-WTC-006', 14999, 17650, 15, 20, 'Men', 'Premium Watches', '', 'Dress', '', 'Blue', 'Sunburst Blue Dial · Integrated Steel Bracelet · Date', 'Brushed 316L integrated steel bracelet watch with deep sunburst blue dial.', 'Precision everyday luxury featuring an integrated brushed stainless steel bracelet, luminous baton indices, and a crisp date aperture at 3 o’clock.', 0, 0, 1, 4.95, 31, 0, ['/assets/aistudio/image_8f37d043.png']],
  [21, 3, 'Ivory Structured Satchel', 'ivory-structured-satchel', 'House of Rashid Atelier', 'HR-BAG-006', 23999, 28500, 16, 20, 'Women', 'Handbags', '', '', 'Handbags', 'Cream', 'Warm Ivory Leather · Gold Clasps · Crossbody Strap', 'Tailored ivory top-handle satchel with detachable crossbody strap and gold hardware.', 'Clean trapeze silhouette crafted in supple cream-ivory leather with rolled twin handles, reinforced stitching, and versatile shoulder carry.', 1, 0, 1, 4.94, 37, 0, ['/assets/aistudio/image_965e6cba.png']],
  [22, 3, 'Cognac Atelier Tote & Pouch Set', 'cognac-atelier-tote-set', 'House of Rashid Atelier', 'HR-BAG-007', 26999, 31999, 16, 18, 'Women', 'Tote Bags', '', '', 'Tote Bags', 'Cognac', 'Smooth Cognac Leather · Matching Zip Pouch', 'Generous cognac leather tote accompanied by a matching zippered cosmetic pouch.', 'Designed for effortless work-to-weekend transitions with tall flat shoulder straps, structured side gussets, and a coordinated zip pouch.', 1, 0, 1, 4.93, 44, 0, ['/assets/aistudio/image_445a9ec5.png']],
  [23, 3, 'Noir Trio Leather Handbag Set', 'noir-trio-handbag-set', 'House of Rashid Atelier', 'HR-BAG-008', 32999, 38999, 15, 15, 'Women', 'Handbags', '', '', 'Handbags', 'Black', '3-Piece Pebbled Black Leather · Tote, Crossbody & Clutch', 'Coordinated 3-piece black leather collection: structured handbag, crossbody, and clutch.', 'A complete wardrobe ensemble in fine-grain obsidian leather featuring a roomy top-handle tote, zip crossbody bag, and slim envelope clutch.', 1, 0, 1, 4.96, 58, 0, ['/assets/aistudio/image_2c6e1fe5.png']],
  [24, 3, 'Espresso Pleated Bucket Bag', 'espresso-pleated-bucket-bag', 'House of Rashid Atelier', 'HR-BAG-009', 25499, 29999, 15, 22, 'Women', 'Shoulder Bags', '', '', 'Shoulder Bags', 'Espresso', 'Deep Espresso Calfskin · Pleated Silhouette · Gold Grommets', 'Sculpted deep espresso bucket bag with soft pleats and brushed gold hardware.', 'Artisanal pleated folds gather effortlessly around polished gold grommets, completed with a short shoulder handle and adjustable crossbody strap.', 1, 0, 1, 4.91, 29, 0, ['/assets/aistudio/image_506c7f77.png']],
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
  [47, 4, 'Walnut & Brushed Brass Architectural Plaque', 'walnut-brushed-brass-architectural-plaque', 'House of Rashid Decor', 'HR-DEC-004', 16499, 19999, 18, 12, 'Unisex', 'Wall Boards & Plaques', '', '', '', 'Walnut Gold', 'Geometric Brass Relief · Solid Walnut Frame · Ready to Mount', 'Framed walnut and gold architectural geometric relief plaque for living rooms and entryways (placeholder).', 'Layered walnut timber panel inlaid with brushed brass geometric borders for boutique lounges, reception walls, and modern interiors.', 1, 0, 1, 4.95, 17, 0, ['/assets/decor/wall-plaque.jpg']],
];

const CAT_BY_ID: Record<number, { name: string; slug: string }> = {
  1: { name: 'Perfumes', slug: 'perfumes' },
  2: { name: 'Watches', slug: 'watches' },
  3: { name: 'Bags', slug: 'bags' },
  4: { name: 'Decor', slug: 'decor' },
};

export const DEFAULT_PRODUCTS: Product[] = RAW_PRODUCTS.map((p) => {
  const cat = CAT_BY_ID[p[1]] || { name: 'Perfumes', slug: 'perfumes' };
  const imgs = p[25];
  return {
    id: p[0],
    category_id: p[1],
    category_name: cat.name,
    category_slug: cat.slug,
    name: p[2],
    slug: p[3],
    brand: p[4],
    sku: p[5],
    price: p[6],
    old_price: p[7],
    discount_percent: p[8],
    stock: p[9],
    gender: p[10],
    sub_collection: p[11],
    fragrance_family: p[12],
    watch_style: p[13],
    bag_type: p[14],
    color: p[15],
    scent_notes: p[16],
    short_description: p[17],
    description: p[18],
    featured: p[19],
    is_best_seller: p[20],
    is_new_arrival: p[21],
    rating_avg: p[22],
    review_count: p[23],
    is_sample: p[24],
    primary_image: imgs[0],
    video_url: '',
    images: imgs.map((url, idx) => ({
      id: p[0] * 10 + idx + 1,
      image_url: url,
      is_primary: idx === 0 ? 1 : 0,
      sort_order: idx + 1,
    })),
  };
});

export const DEFAULT_REVIEWS: Review[] = [
  {
    id: 1,
    product_id: 1,
    product_name: 'Deep Ember',
    reviewer_name: 'Ayesha Khan',
    reviewer_city: 'Lahore',
    rating: 5,
    comment: 'Absolutely loved the quality! Fast delivery and a deeply memorable oud signature.',
    created_at: '2026-12-01',
  },
  {
    id: 2,
    product_id: 1,
    product_name: 'Deep Ember',
    reviewer_name: 'Hamza Tariq',
    reviewer_city: 'Islamabad',
    rating: 5,
    comment: 'Lasts easily over 10 hours on fabric. Packaging feels genuinely royal.',
    created_at: '2026-12-02',
  },
  {
    id: 3,
    product_id: 42,
    product_name: 'Rolex Datejust Emerald Green Diamond Two-Tone',
    reviewer_name: 'Zainab Raza',
    reviewer_city: 'Karachi',
    rating: 5,
    comment: 'Gifted the Emerald Green Datejust to my husband — the dial catches every bit of light.',
    created_at: '2026-12-03',
  },
  {
    id: 4,
    product_id: 21,
    product_name: 'Ivory Structured Satchel',
    reviewer_name: 'Mehreen Siddiqui',
    reviewer_city: 'Lahore',
    rating: 5,
    comment: 'The Ivory Structured Satchel leather finish and gold clasps look even richer in person.',
    created_at: '2026-12-04',
  },
];

export function queryStaticCatalog(filters?: {
  category?: string;
  q?: string;
  gender?: string;
  brand?: string;
  fragrance_family?: string;
  watch_style?: string;
  bag_type?: string;
  color?: string;
  min_price?: number;
  max_price?: number;
  sort?: string;
}): Product[] {
  let list = [...DEFAULT_PRODUCTS];
  if (filters?.category) {
    list = list.filter((p) => p.category_slug === filters.category);
  }
  if (filters?.gender) {
    list = list.filter((p) => p.gender === filters.gender);
  }
  if (filters?.brand) {
    list = list.filter((p) => p.brand === filters.brand);
  }
  if (filters?.fragrance_family) {
    list = list.filter((p) => p.fragrance_family === filters.fragrance_family);
  }
  if (filters?.watch_style) {
    list = list.filter((p) => p.watch_style === filters.watch_style);
  }
  if (filters?.bag_type) {
    list = list.filter((p) => p.bag_type === filters.bag_type);
  }
  if (filters?.color) {
    list = list.filter((p) => p.color === filters.color);
  }
  if (filters?.q) {
    const needle = filters.q.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.brand.toLowerCase().includes(needle) ||
        p.short_description.toLowerCase().includes(needle) ||
        p.scent_notes.toLowerCase().includes(needle)
    );
  }
  if (typeof filters?.min_price === 'number' && filters.min_price > 0) {
    list = list.filter((p) => p.price >= filters.min_price!);
  }
  if (typeof filters?.max_price === 'number' && filters.max_price > 0) {
    list = list.filter((p) => p.price <= filters.max_price!);
  }

  if (filters?.sort === 'price_asc') {
    list.sort((a, b) => a.price - b.price);
  } else if (filters?.sort === 'price_desc') {
    list.sort((a, b) => b.price - a.price);
  } else if (filters?.sort === 'newest') {
    list.sort((a, b) => b.is_new_arrival - a.is_new_arrival || b.id - a.id);
  } else {
    list.sort((a, b) => b.is_best_seller - a.is_best_seller || b.review_count - a.review_count || a.id - b.id);
  }

  return list;
}

export function getStaticProductDetail(slug: string): {
  product: Product | null;
  reviews: Review[];
  related: Product[];
} {
  const clean = slug.trim().toLowerCase();
  const product = DEFAULT_PRODUCTS.find((p) => p.slug === clean) || null;
  if (!product) return { product: null, reviews: [], related: [] };
  const reviews = DEFAULT_REVIEWS.filter((r) => r.product_id === product.id);
  const related = DEFAULT_PRODUCTS.filter(
    (p) => p.category_slug === product.category_slug && p.slug !== product.slug
  ).slice(0, 4);
  return { product, reviews, related };
}

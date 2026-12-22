import type { Category, Product, Review } from '../types';

export const DEFAULT_SETTINGS: Record<string, string> = {
  site_name: 'House of Rashid',
  announcement_text: 'Free Shipping Across Pakistan | Easy Returns Within 7 Days',
  hero_headline: 'Discover the Art of Fragrance',
  hero_subtitle: 'Premium Perfumes. Timeless Elegance.',
  contact_phone: '+92 300 4105863',
  contact_whatsapp: '+92 300 4105863',
  contact_email: 'concierge@houseofrashid.example',
  contact_address: 'Flagship Boutique Address (Editable in Admin Panel)',
  social_instagram: 'https://instagram.com',
  social_facebook: 'https://facebook.com',
  social_tiktok: 'https://tiktok.com',
  shipping_fee_pkr: '300',
  bank_transfer_instructions:
    'Configure Bank IBAN, JazzCash, and Easypaisa details in Admin Settings before enabling manual transfers.',
  hero_video_url: '',
  campaign_video_url: '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4',
};

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 1,
    name: 'Perfumes',
    slug: 'perfumes',
    description:
      'Extrait and Eau de Parfum creations crafted around rare oud, ambergris, damask rose, and sunlit citrus.',
    banner_image: '/assets/perfumes/sharp-horizon-set.jpg',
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
      'Structured leather totes, knotted-handle crossbody bags, and tasseled satchels crafted for everyday elegance.',
    banner_image: '/assets/bags/knot-handle-navy-bag.jpg',
    display_order: 3,
  },
  {
    id: 4,
    name: 'Decor',
    slug: 'decor',
    description:
      'Handcrafted 3D acrylic Islamic wall art, Durood & business signboards, Roman numeral clocks, and custom architectural pieces.',
    banner_image: '/assets/decor/durood-ibrahimi-gold-board.jpg',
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

export function isComingSoonProduct(product?: Pick<Product, 'is_coming_soon' | 'sub_collection'> | null): boolean {
  if (!product) return false;
  return Boolean(product.is_coming_soon || /coming\s*soon/i.test(product.sub_collection || ''));
}

const CAT_BY_ID: Record<number, { name: string; slug: string }> = {
  1: { name: 'Perfumes', slug: 'perfumes' },
  2: { name: 'Watches', slug: 'watches' },
  3: { name: 'Bags', slug: 'bags' },
  4: { name: 'Decor', slug: 'decor' },
};

export const DEFAULT_PRODUCTS: Product[] = RAW_PRODUCTS.map((p) => {
  const cat = CAT_BY_ID[p[1]] || { name: 'Perfumes', slug: 'perfumes' };
  const imgs = p[25];
  const subCollection = p[11];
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
    sub_collection: subCollection,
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
    is_coming_soon: /coming\s*soon/i.test(subCollection),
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
    product_id: 49,
    product_name: 'Espresso Winged Pebble Tote',
    reviewer_name: 'Mehreen Siddiqui',
    reviewer_city: 'Lahore',
    rating: 5,
    comment: 'The Espresso Winged Pebble Tote holds everything neatly — the interior pockets and leather grain are gorgeous.',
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

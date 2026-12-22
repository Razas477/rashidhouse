import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import {
  db,
  FIRESTORE_OFFLINE_MESSAGE,
  functions,
  handleFirestoreError,
  isAdminEmail,
  isFirestoreOfflineError,
  OperationType,
} from '../firebase';
import type {
  CartItem,
  CartState,
  Category,
  Order,
  OrderItem,
  Product,
  Review,
  UserProfile,
} from '../types';

export interface ContactMessageRecord {
  id: string;
  userId: string;
  full_name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'Unread' | 'Read' | 'Resolved';
  created_at: string;
}

export interface SubscriberRecord {
  id: string;
  userId: string;
  email: string;
  created_at: string;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function toSafeSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

function toSafeSku(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || `HR-${Date.now()}`;
}

function formatTs(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string' && ts) return ts;
  return new Date().toISOString();
}

const REMOVED_SAMPLE_SLUGS = new Set([
  'deep-ember-reserve',
  'sovereign-chronograph',
  'heritage-automatic',
  'lahore-grand-tourbillon',
  'lumina-nacre-ladies',
  'obsidian-minimalist',
  'saffiano-structured-tote',
  'imperial-burgundy-handbag',
  'velvet-noir-shoulder-bag',
  'royal-envelope-clutch',
  'heritage-taupe-tote',
  'sveston-pulsate-obsidian-steel',
  'ebony-gold-ceramic-watch',
  'matte-noir-arabic-watch',
  'ivory-structured-satchel',
  'cognac-atelier-tote-set',
  'noir-trio-handbag-set',
  'espresso-pleated-bucket-bag',
]);

const UPDATED_PERFUME_IMAGES: Record<string, string[]> = {
  'deep-ember': [
    '/assets/perfumes/deep-ember-bottle.jpg',
    '/assets/perfumes/deep-ember-box.jpg',
    '/assets/perfumes/deep-ember-set.jpg',
  ],
  'sharp-horizon': [
    '/assets/perfumes/sharp-horizon-bottle-v2.jpg',
    '/assets/perfumes/sharp-horizon-box-v2.jpg',
    '/assets/perfumes/sharp-horizon-set-v2.jpg',
  ],
  roseveil: [
    '/assets/perfumes/roseveil-bottle.jpg',
    '/assets/perfumes/roseveil-box.jpg',
    '/assets/perfumes/roseveil-set.jpg',
  ],
  'prism-dew': [
    '/assets/perfumes/prism-dew-bottle.jpg',
    '/assets/perfumes/prism-dew-box.jpg',
    '/assets/perfumes/prism-dew-set.jpg',
  ],
  'royal-ridge': [
    '/assets/perfumes/royal-ridge-bottle.jpg',
    '/assets/perfumes/royal-ridge-box.jpg',
    '/assets/perfumes/royal-ridge-set.jpg',
  ],
};

const OUTDATED_PERFUME_MARKERS = [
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

const PRIOR_PRIMARY_PERFUME_IMAGES = new Set([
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

const LEGACY_CATALOG_PRICE_UPGRADES: Record<
  string,
  {
    legacyPrices: number[];
    legacyDiscount?: number;
    capAbove20k?: boolean;
    price: number;
    old_price: number;
    discount_percent: number;
    scent_notes?: string;
    short_description?: string;
    description?: string;
  }
> = {
  'deep-ember': { legacyPrices: [19999, 5499], capAbove20k: false, price: 4399, old_price: 5499, discount_percent: 20 },
  'sharp-horizon': { legacyPrices: [18999, 5999], capAbove20k: false, price: 4799, old_price: 5999, discount_percent: 20 },
  roseveil: { legacyPrices: [17999, 4999], capAbove20k: false, price: 3999, old_price: 4999, discount_percent: 20 },
  'prism-dew': { legacyPrices: [16999, 4499], capAbove20k: false, price: 3599, old_price: 4499, discount_percent: 20 },
  'royal-ridge': { legacyPrices: [19499, 5199], capAbove20k: false, price: 4159, old_price: 5199, discount_percent: 20 },
  'azure-integrated-steel-watch': { legacyPrices: [14999], legacyDiscount: 19, capAbove20k: true, price: 14999, old_price: 17650, discount_percent: 15 },
  'rolex-datejust-champagne-diamond-two-tone': { legacyPrices: [17999, 18999], capAbove20k: true, price: 8500, old_price: 10000, discount_percent: 15 },
  'rolex-day-date-silver-roman-two-tone': { legacyPrices: [18499, 18999], capAbove20k: true, price: 7200, old_price: 8000, discount_percent: 10 },
  'fitron-ceramic-square-black-gold': { legacyPrices: [11999], capAbove20k: true, price: 12500, old_price: 15060, discount_percent: 17 },
  'rado-quartz-oval-gold-honeycomb': { legacyPrices: [15499], capAbove20k: true, price: 5500, old_price: 6470, discount_percent: 15 },
  'rado-quartz-white-wave-crystal-two-tone': { legacyPrices: [16499], capAbove20k: true, price: 6000, old_price: 7140, discount_percent: 16 },
  'universe-point-navy-silicone-edition': { legacyPrices: [8499], capAbove20k: true, price: 5000, old_price: 5880, discount_percent: 15 },
  'rolex-day-date-blue-baton-two-tone': { legacyPrices: [17499], capAbove20k: true, price: 5500, old_price: 6250, discount_percent: 12 },
  'rolex-datejust-royal-blue-diamond-two-tone': { legacyPrices: [17999], capAbove20k: true, price: 8500, old_price: 10000, discount_percent: 15 },
  'rolex-day-date-black-diamond-steel': { legacyPrices: [16999], capAbove20k: true, price: 6000, old_price: 7060, discount_percent: 15 },
  'rolex-day-date-classic-all-gold': { legacyPrices: [18999], capAbove20k: true, price: 7000, old_price: 8330, discount_percent: 16 },
  'rolex-datejust-cream-tapestry-steel': { legacyPrices: [15999], capAbove20k: true, price: 5500, old_price: 6250, discount_percent: 12 },
  'lookworld-quartz-gold-mosaic-tank': { legacyPrices: [10999], capAbove20k: true, price: 8000, old_price: 9520, discount_percent: 16 },
  'universe-point-champagne-tan-strap': { legacyPrices: [8999], capAbove20k: true, price: 5000, old_price: 5880, discount_percent: 15 },
  'victoria-royal-dual-crystal-two-tone': { legacyPrices: [12999], capAbove20k: true, price: 9000, old_price: 10980, discount_percent: 18 },
  'golden-mesh-mother-of-pearl-ladies': { legacyPrices: [11499], capAbove20k: true, price: 6000, old_price: 6980, discount_percent: 14 },
  'rolex-champagne-diamond-bezel-two-tone': { legacyPrices: [18999], capAbove20k: true, price: 8500, old_price: 10000, discount_percent: 15 },
  'rado-quartz-full-pave-ruby-two-tone': { legacyPrices: [17499], capAbove20k: true, price: 6500, old_price: 7470, discount_percent: 13 },
  'rolex-datejust-emerald-green-two-tone': { legacyPrices: [18499], capAbove20k: true, price: 5500, old_price: 6250, discount_percent: 12 },
  'rolex-day-date-gold-honeycomb-baguette': { legacyPrices: [19499], capAbove20k: true, price: 11000, old_price: 13750, discount_percent: 20 },
  'alif-lam-mim-ra-3d-acrylic-wall-art': {
    legacyPrices: [6999, 4500],
    price: 3600,
    old_price: 4500,
    discount_percent: 20,
  },
  'loh-e-qurani-3d-gold-acrylic-wall-art': {
    legacyPrices: [8999, 4500],
    price: 3600,
    old_price: 4500,
    discount_percent: 20,
  },
  'durood-e-ibrahimi-3d-acrylic-signboard': {
    legacyPrices: [9999, 9000],
    price: 7200,
    old_price: 9000,
    discount_percent: 20,
    scent_notes: 'Size: 2 × 3 ft · Mirror Gold Arabic Script · Warm Backlight',
    short_description: '2 × 3 ft handcrafted 3D mirror gold & glossy black acrylic Durood-e-Ibrahimi signboard with warm halo.',
    description: 'Luxury rounded-pill 3D acrylic wall signboard bearing complete Durood-e-Ibrahimi calligraphy in raised mirror gold with matching arabesque side motifs and warm backlit aura. Standard size: 2 × 3 ft (custom sizes & colors available on WhatsApp).',
  },
  'royal-roman-3d-acrylic-wall-clock': {
    legacyPrices: [7499, 7500],
    price: 6000,
    old_price: 7500,
    discount_percent: 20,
  },
  'house-of-rashid-custom-business-signboard': {
    legacyPrices: [11999, 6000],
    price: 4800,
    old_price: 6000,
    discount_percent: 20,
    scent_notes: 'Size: 1 × 2 ft · Custom Brand Name & Logo · Warm LED Halo',
    short_description: '1 × 2 ft custom 3D mirror gold & black acrylic business signboard personalized with your logo, website, and contacts.',
    description: 'Executive rounded-rectangle 3D acrylic office, salon, and boutique signboard tailored with your custom brand crest, tagline, social handles, and WhatsApp number in mirror gold with warm ambient LED halo. Standard size: 1 × 2 ft (any custom dimension crafted to order).',
  },
  'durood-o-salaam-3d-acrylic-signboard': {
    legacyPrices: [9499, 6000],
    price: 4800,
    old_price: 6000,
    discount_percent: 20,
    scent_notes: 'Size: 1 × 2 ft · Mirror Gold Calligraphy · Warm LED Halo',
    short_description: '1 × 2 ft 3D mirror gold & black acrylic Durood-o-Salaam wall signboard with ornate side borders.',
    description: 'Refined 3D acrylic entrance and living-room signboard displaying Ya Rasool Allah / Ya Habib Allah Durood-o-Salaam calligraphy in mirror gold acrylic with brass-toned mounting pins and soft warm backlighting. Standard size: 1 × 2 ft (custom sizes available on WhatsApp).',
  },
};

function matchesLegacyCatalogPricing(
  slug: string,
  rawPrice: number,
  rawDiscount: number
): (typeof LEGACY_CATALOG_PRICE_UPGRADES)[string] | null {
  const upgrade = LEGACY_CATALOG_PRICE_UPGRADES[slug];
  if (!upgrade) return null;
  const priceMatch =
    (upgrade.capAbove20k && rawPrice >= 20000) || upgrade.legacyPrices.includes(rawPrice);
  const discountMatch =
    upgrade.legacyDiscount === undefined || rawDiscount === upgrade.legacyDiscount;
  return priceMatch && discountMatch ? upgrade : null;
}

function mapDocToProduct(docId: string, data: Record<string, unknown>): Product {
  const slug = String(data.slug || docId);
  const upgradedGallery = UPDATED_PERFUME_IMAGES[slug];
  const rawImageUrls = Array.isArray(data.imageUrls)
    ? data.imageUrls.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : [];
  const rawPrimary =
    typeof data.primary_image === 'string' && data.primary_image
      ? data.primary_image
      : rawImageUrls[0] || '/assets/perfumes/deep-ember-bottle.jpg';

  const hasLegacyPerfumeUrl =
    OUTDATED_PERFUME_MARKERS.some((m) => rawPrimary.includes(m)) ||
    rawImageUrls.some((u) => OUTDATED_PERFUME_MARKERS.some((m) => u.includes(m)));
  const usesPriorPrimary =
    Boolean(upgradedGallery) &&
    rawPrimary !== upgradedGallery![0] &&
    (hasLegacyPerfumeUrl || PRIOR_PRIMARY_PERFUME_IMAGES.has(rawPrimary));

  const keptExistingUrls = rawImageUrls.filter(
    (u) => !OUTDATED_PERFUME_MARKERS.some((m) => u.includes(m))
  );
  const imageUrls = usesPriorPrimary
    ? Array.from(new Set([...upgradedGallery!, ...keptExistingUrls]))
    : rawImageUrls;
  const primary = usesPriorPrimary ? upgradedGallery![0] : rawPrimary;

  const rawPrice = Number(data.price) || 0;
  const rawDiscount = Number(data.discount_percent) || 0;
  const pricingUpgrade = matchesLegacyCatalogPricing(slug, rawPrice, rawDiscount);

  return {
    id: Number(data.numericId) || 1,
    docId,
    category_id: Number(data.category_id) || 1,
    category_name: String(data.category_name || 'Perfumes'),
    category_slug: String(data.category_slug || 'perfumes'),
    name: String(data.name || ''),
    slug,
    brand: String(data.brand || 'House of Rashid'),
    sku: String(data.sku || 'HR-ITEM'),
    price: pricingUpgrade ? pricingUpgrade.price : rawPrice,
    old_price: pricingUpgrade
      ? pricingUpgrade.old_price
      : data.old_price == null
        ? null
        : Number(data.old_price),
    discount_percent: pricingUpgrade ? pricingUpgrade.discount_percent : rawDiscount,
    stock: Number(data.stock) || 0,
    gender: (data.gender as 'Men' | 'Women' | 'Unisex') || 'Unisex',
    sub_collection: String(data.sub_collection || ''),
    fragrance_family: String(data.fragrance_family || ''),
    watch_style: String(data.watch_style || ''),
    bag_type: String(data.bag_type || ''),
    color: String(data.color || ''),
    scent_notes: pricingUpgrade?.scent_notes || String(data.scent_notes || ''),
    short_description: pricingUpgrade?.short_description || String(data.short_description || ''),
    description: pricingUpgrade?.description || String(data.description || ''),
    featured: Number(data.featured) || 0,
    is_best_seller: Number(data.is_best_seller) || 0,
    is_new_arrival: Number(data.is_new_arrival) || 0,
    rating_avg: Number(data.rating_avg) || 5,
    review_count: Number(data.review_count) || 0,
    is_sample: Number(data.is_sample) || 0,
    primary_image: primary,
    video_url: clampStr(data.video_url || '', 500),
    images: (imageUrls.length > 0 ? imageUrls : [primary]).map((url, idx) => ({
      id: idx + 1,
      image_url: url,
      is_primary: idx === 0 ? 1 : 0,
      sort_order: idx + 1,
    })),
  };
}

export async function checkIsFirebaseAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isAdminEmail(user.email)) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchStorefrontFromFirestore(): Promise<{
  seeded: boolean;
  offline?: boolean;
  settings: Record<string, string>;
  categories: Category[];
  products: Product[];
  reviews: Review[];
}> {
  let settings: Record<string, string> = {};
  let settingsExists = false;
  const settingsPath = 'websiteSettings/storefront';
  try {
    const settingsSnap = await getDoc(doc(db, 'websiteSettings', 'storefront'));
    if (settingsSnap.exists()) {
      settingsExists = true;
      const raw = settingsSnap.data();
      for (const [k, v] of Object.entries(raw)) {
        if (typeof v === 'string') settings[k] = v;
      }
      if (settings.campaign_video_url) {
        settings.campaign_video_url = settings.campaign_video_url
          .replaceAll(
            '/assets/aistudio/1796659589322626_35f34a26.mp4',
            '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
          )
          .replaceAll(
            '/assets/aistudio/1796802781306369_9e705fe4.mp4',
            '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
          );
      }
    }
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return {
        seeded: false,
        offline: true,
        settings: {},
        categories: [],
        products: [],
        reviews: [],
      };
    }
    handleFirestoreError(error, OperationType.GET, settingsPath);
  }

  let categories: Category[] = [];
  const categoriesPath = 'categories';
  try {
    const catSnap = await getDocs(
      query(collection(db, 'categories'), where('isActive', '==', true), limit(10))
    );
    categories = catSnap.docs
      .map((d) => {
        const data = d.data();
        const catSlug = String(data.slug || d.id);
        let bannerImg = String(data.banner_image || '');
        if (
          catSlug === 'perfumes' &&
          bannerImg !== '/assets/perfumes/sharp-horizon-set.jpg' &&
          OUTDATED_PERFUME_MARKERS.some((m) => bannerImg.includes(m))
        ) {
          bannerImg = '/assets/perfumes/sharp-horizon-set.jpg';
        }
        if (catSlug === 'bags' && bannerImg.includes('showcase-bag-banner')) {
          bannerImg = '/assets/bags/knot-handle-navy-bag.jpg';
        }
        return {
          id: Number(data.numericId) || 1,
          docId: d.id,
          name: String(data.name || ''),
          slug: catSlug,
          description: String(data.description || ''),
          banner_image: bannerImg,
          display_order: Number(data.display_order) || 1,
        };
      })
      .sort((a, b) => a.display_order - b.display_order);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return {
        seeded: false,
        offline: true,
        settings,
        categories: [],
        products: [],
        reviews: [],
      };
    }
    handleFirestoreError(error, OperationType.LIST, categoriesPath);
  }

  let products: Product[] = [];
  const productsPath = 'products';
  try {
    const prodSnap = await getDocs(
      query(collection(db, 'products'), where('isActive', '==', true), limit(100))
    );
    products = prodSnap.docs
      .filter((d) => !REMOVED_SAMPLE_SLUGS.has(d.id))
      .map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.id - b.id);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return {
        seeded: false,
        offline: true,
        settings,
        categories,
        products: [],
        reviews: [],
      };
    }
    handleFirestoreError(error, OperationType.LIST, productsPath);
  }

  let reviews: Review[] = [];
  const reviewsPath = 'reviews';
  try {
    const revSnap = await getDocs(
      query(collection(db, 'reviews'), where('isApproved', '==', true), limit(30))
    );
    reviews = revSnap.docs.map((d, idx) => {
      const data = d.data();
      return {
        id: idx + 1,
        docId: d.id,
        product_id: Number(data.product_id) || 1,
        productDocId: String(data.productId || ''),
        product_name: String(data.product_name || ''),
        reviewer_name: String(data.reviewer_name || 'Patron'),
        reviewer_city: String(data.reviewer_city || 'Pakistan'),
        rating: Number(data.rating) || 5,
        comment: String(data.comment || ''),
        is_approved: data.isApproved ? 1 : 0,
        created_at: formatTs(data.createdAt),
      };
    });
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return {
        seeded: settingsExists && products.length > 0,
        offline: true,
        settings,
        categories,
        products,
        reviews: [],
      };
    }
    handleFirestoreError(error, OperationType.LIST, reviewsPath);
  }

  return {
    seeded: settingsExists && products.length > 0,
    settings,
    categories,
    products,
    reviews,
  };
}

export async function fetchProductsFromFirestore(filters?: {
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
}): Promise<Product[]> {
  const path = 'products';
  let all: Product[] = [];
  try {
    const qRef = filters?.category
      ? query(
          collection(db, 'products'),
          where('isActive', '==', true),
          where('category_slug', '==', filters.category),
          limit(100)
        )
      : query(collection(db, 'products'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(qRef);
    all = snap.docs
      .filter((d) => !REMOVED_SAMPLE_SLUGS.has(d.id))
      .map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }

  let filtered = all;
  if (filters?.q) {
    const needle = filters.q.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.brand.toLowerCase().includes(needle) ||
        p.short_description.toLowerCase().includes(needle) ||
        p.scent_notes.toLowerCase().includes(needle)
    );
  }
  if (filters?.gender) filtered = filtered.filter((p) => p.gender === filters.gender);
  if (filters?.brand) filtered = filtered.filter((p) => p.brand === filters.brand);
  if (filters?.fragrance_family)
    filtered = filtered.filter((p) => p.fragrance_family === filters.fragrance_family);
  if (filters?.watch_style)
    filtered = filtered.filter((p) => p.watch_style === filters.watch_style);
  if (filters?.bag_type) filtered = filtered.filter((p) => p.bag_type === filters.bag_type);
  if (filters?.color) filtered = filtered.filter((p) => p.color === filters.color);
  if (typeof filters?.min_price === 'number')
    filtered = filtered.filter((p) => p.price >= filters.min_price!);
  if (typeof filters?.max_price === 'number')
    filtered = filtered.filter((p) => p.price <= filters.max_price!);

  if (filters?.sort === 'price_asc') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (filters?.sort === 'price_desc') {
    filtered.sort((a, b) => b.price - a.price);
  } else if (filters?.sort === 'newest') {
    filtered.sort((a, b) => b.is_new_arrival - a.is_new_arrival || b.id - a.id);
  } else {
    filtered.sort((a, b) => b.is_best_seller - a.is_best_seller || b.rating_avg - a.rating_avg);
  }

  return filtered;
}

export async function fetchProductDetailFromFirestore(slug: string): Promise<{
  product: Product | null;
  reviews: Review[];
  related: Product[];
}> {
  const cleanSlug = toSafeSlug(slug);
  if (REMOVED_SAMPLE_SLUGS.has(cleanSlug)) {
    return { product: null, reviews: [], related: [] };
  }
  const path = `products/${cleanSlug}`;
  let product: Product | null = null;
  try {
    const snap = await getDoc(doc(db, 'products', cleanSlug));
    if (snap.exists()) {
      product = mapDocToProduct(snap.id, snap.data() as Record<string, unknown>);
    }
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return { product: null, reviews: [], related: [] };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!product) {
    return { product: null, reviews: [], related: [] };
  }

  let reviews: Review[] = [];
  const revPath = 'reviews';
  try {
    const revSnap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('isApproved', '==', true),
        where('productId', '==', cleanSlug),
        limit(25)
      )
    );
    reviews = revSnap.docs.map((d, idx) => {
      const data = d.data();
      return {
        id: idx + 1,
        docId: d.id,
        product_id: Number(data.product_id) || product!.id,
        productDocId: cleanSlug,
        product_name: String(data.product_name || product!.name),
        reviewer_name: String(data.reviewer_name || 'Patron'),
        reviewer_city: String(data.reviewer_city || 'Pakistan'),
        rating: Number(data.rating) || 5,
        comment: String(data.comment || ''),
        is_approved: 1,
        created_at: formatTs(data.createdAt),
      };
    });
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return { product, reviews: [], related: [] };
    }
    handleFirestoreError(error, OperationType.LIST, revPath);
  }

  let related: Product[] = [];
  try {
    const sameCategory = await fetchProductsFromFirestore({ category: product.category_slug });
    related = sameCategory.filter((p) => p.slug !== product!.slug).slice(0, 4);
  } catch {
    related = [];
  }

  return { product, reviews, related };
}

const LOCAL_PROFILE_PREFIX = 'hr_local_profile_v1_';

function readLocalProfile(uid: string): Partial<UserProfile> | null {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PROFILE_PREFIX}${uid}`);
    return raw ? (JSON.parse(raw) as Partial<UserProfile>) : null;
  } catch {
    return null;
  }
}

function writeLocalProfile(uid: string, profile: Partial<UserProfile>): void {
  try {
    window.localStorage.setItem(`${LOCAL_PROFILE_PREFIX}${uid}`, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export async function ensureUserPrivateProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}/private/profile`;
  const ref = doc(db, 'users', user.uid, 'private', 'profile');
  const buildFallback = (): UserProfile => {
    const cached = readLocalProfile(user.uid);
    return {
      id: 1,
      uid: user.uid,
      full_name: String(
        cached?.full_name || user.displayName || user.email?.split('@')[0] || 'House of Rashid Patron'
      ),
      email: String(cached?.email || user.email || ''),
      phone: String(cached?.phone || ''),
      address: String(cached?.address || ''),
      city: String(cached?.city || ''),
      province: String(cached?.province || 'Punjab'),
      created_at: cached?.created_at,
    };
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const profile: UserProfile = {
        id: 1,
        uid: user.uid,
        full_name: String(d.full_name || user.displayName || 'Patron'),
        email: String(d.email || user.email || ''),
        phone: String(d.phone || ''),
        address: String(d.address || ''),
        city: String(d.city || ''),
        province: String(d.province || 'Punjab'),
        created_at: formatTs(d.createdAt),
      };
      writeLocalProfile(user.uid, profile);
      return profile;
    }

    const payload = {
      userId: user.uid,
      full_name: clampStr(user.displayName || user.email?.split('@')[0] || 'House of Rashid Patron', 120),
      email: clampStr(user.email || 'patron@houseofrashid.example', 160),
      phone: '',
      address: '',
      city: '',
      province: 'Punjab',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created: UserProfile = {
      id: 1,
      uid: user.uid,
      full_name: payload.full_name,
      email: payload.email,
      phone: '',
      address: '',
      city: '',
      province: 'Punjab',
    };
    writeLocalProfile(user.uid, created);
    return created;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return buildFallback();
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPrivateProfile(
  uid: string,
  updates: { full_name: string; phone: string; address: string; city: string; province: string }
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  const existingLocal = readLocalProfile(uid);
  const nextLocal: Partial<UserProfile> = {
    ...existingLocal,
    uid,
    full_name: clampStr(updates.full_name, 120),
    phone: clampStr(updates.phone, 40),
    address: clampStr(updates.address, 300),
    city: clampStr(updates.city, 80),
    province: clampStr(updates.province || 'Punjab', 80),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        full_name: clampStr(updates.full_name || 'House of Rashid Patron', 120),
        email: clampStr(existingLocal?.email || 'patron@houseofrashid.example', 160),
        phone: clampStr(updates.phone, 40),
        address: clampStr(updates.address, 300),
        city: clampStr(updates.city, 80),
        province: clampStr(updates.province || 'Punjab', 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeLocalProfile(uid, nextLocal);
      return;
    }
    await updateDoc(ref, {
      full_name: clampStr(updates.full_name, 120),
      phone: clampStr(updates.phone, 40),
      address: clampStr(updates.address, 300),
      city: clampStr(updates.city, 80),
      province: clampStr(updates.province, 80),
      updatedAt: serverTimestamp(),
    });
    writeLocalProfile(uid, nextLocal);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      writeLocalProfile(uid, nextLocal);
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchFirestoreCart(uid: string, shippingFee = 0): Promise<CartState> {
  const path = `users/${uid}/cart`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'cart'), limit(40)));
    const items: CartItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: Number(data.product_id) || 1,
        docId: d.id,
        product_id: Number(data.product_id) || 1,
        productDocId: String(data.productId || d.id),
        quantity: Number(data.quantity) || 1,
        name: String(data.name || ''),
        slug: String(data.slug || d.id),
        price: Number(data.price) || 0,
        old_price: data.old_price == null ? null : Number(data.old_price),
        stock: Number(data.stock) || 0,
        category_name: String(data.category_name || ''),
        image_url: String(data.image_url || ''),
      };
    });
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const effectiveShipping = items.length > 0 ? shippingFee : 0;
    return {
      items,
      subtotal,
      shipping_fee: effectiveShipping,
      total: subtotal + effectiveShipping,
      count,
    };
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return { items: [], subtotal: 0, shipping_fee: 0, total: 0, count: 0 };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertFirestoreCartItem(
  uid: string,
  product: Product,
  quantityDeltaOrExact: number,
  mode: 'add' | 'set' = 'add',
  shippingFee = 0
): Promise<CartState> {
  const productDocId = product.docId || product.slug;
  const path = `users/${uid}/cart/${productDocId}`;
  const itemRef = doc(db, 'users', uid, 'cart', productDocId);

  try {
    const existingSnap = await getDoc(itemRef);
    const currentQty = existingSnap.exists() ? Number(existingSnap.data().quantity) || 0 : 0;
    const targetQty = mode === 'add' ? currentQty + quantityDeltaOrExact : quantityDeltaOrExact;

    if (targetQty <= 0) {
      if (existingSnap.exists()) {
        await deleteDoc(itemRef);
      }
      return fetchFirestoreCart(uid, shippingFee);
    }

    const clampedQty = Math.max(1, Math.min(20, Math.min(product.stock || 20, targetQty)));
    if (existingSnap.exists()) {
      await updateDoc(itemRef, {
        quantity: clampedQty,
        price: Number(product.price),
        old_price: product.old_price ?? null,
        stock: Number(product.stock),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(itemRef, {
        userId: uid,
        productId: productDocId,
        product_id: product.id,
        quantity: clampedQty,
        name: clampStr(product.name, 140),
        slug: clampStr(product.slug, 140),
        price: Number(product.price),
        old_price: product.old_price ?? null,
        stock: Number(product.stock),
        category_name: clampStr(product.category_name, 60),
        image_url: clampStr(product.primary_image, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return fetchFirestoreCart(uid, shippingFee);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeFirestoreCartItem(
  uid: string,
  productDocId: string,
  shippingFee = 0
): Promise<CartState> {
  const path = `users/${uid}/cart/${productDocId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cart', productDocId));
    return fetchFirestoreCart(uid, shippingFee);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchFirestoreWishlist(uid: string): Promise<{
  productIds: number[];
  productDocIds: string[];
}> {
  const path = `users/${uid}/wishlist`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'wishlist'), limit(50)));
    const productIds: number[] = [];
    const productDocIds: string[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      productIds.push(Number(data.product_id) || 0);
      productDocIds.push(d.id);
    }
    return { productIds, productDocIds };
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return { productIds: [], productDocIds: [] };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFirestoreWishlistItem(
  uid: string,
  product: Product
): Promise<number[]> {
  const productDocId = product.docId || product.slug;
  const path = `users/${uid}/wishlist/${productDocId}`;
  const ref = doc(db, 'users', uid, 'wishlist', productDocId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        userId: uid,
        productId: productDocId,
        product_id: product.id,
        createdAt: serverTimestamp(),
      });
    }
    const updated = await fetchFirestoreWishlist(uid);
    return updated.productIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function placeFirestoreOrder(params: {
  uid: string;
  cart: CartState;
  full_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  province: string;
  payment_method: string;
  notes: string;
}): Promise<{ order: Order; items: OrderItem[] }> {
  const { uid, cart } = params;
  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const rand4 = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `HR-${new Date().getFullYear()}-${rand4}`;
  const digits = params.phone.replace(/\D/g, '');
  const phoneLast4 = digits.slice(-4).padStart(4, '0');
  const paymentStatus =
    params.payment_method === 'Cash on Delivery' ? 'Pending' : 'Awaiting Verification';

  const summaryParts = cart.items.map((i) => `${i.name} x${i.quantity}`).join(', ');
  const itemSummary = clampStr(summaryParts || 'House of Rashid Signature Order', 600);

  const batch = writeBatch(db);
  batch.set(orderRef, {
    userId: uid,
    order_number: orderNumber,
    full_name: clampStr(params.full_name, 120),
    phone: clampStr(params.phone, 30),
    phone_last4: phoneLast4,
    email: clampStr(params.email, 160),
    address: clampStr(params.address, 300),
    city: clampStr(params.city, 80),
    province: clampStr(params.province, 80),
    payment_method: params.payment_method,
    payment_status: paymentStatus,
    order_status: 'Order Placed',
    subtotal: Number(cart.subtotal),
    shipping_fee: Number(cart.shipping_fee),
    total_amount: Number(cart.total),
    notes: clampStr(params.notes, 400),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const createdItems: OrderItem[] = [];
  cart.items.forEach((item, idx) => {
    const productDocId = item.productDocId || item.slug;
    const itemDocId = `item_${idx + 1}_${productDocId}`.slice(0, 120);
    const lineTotal = item.price * item.quantity;
    batch.set(doc(db, 'orders', orderId, 'items', itemDocId), {
      orderId,
      productId: productDocId,
      product_id: item.product_id,
      product_name: clampStr(item.name, 140),
      unit_price: Number(item.price),
      quantity: Number(item.quantity),
      line_total: Number(lineTotal),
    });
    createdItems.push({
      id: idx + 1,
      docId: itemDocId,
      product_id: item.product_id,
      productDocId,
      product_name: item.name,
      unit_price: item.price,
      quantity: item.quantity,
      line_total: lineTotal,
    });
  });

  batch.set(doc(db, 'orderTracking', orderNumber), {
    userId: uid,
    orderId,
    order_number: orderNumber,
    phone_last4: phoneLast4,
    city: clampStr(params.city, 80),
    province: clampStr(params.province, 80),
    order_status: 'Order Placed',
    payment_status: paymentStatus,
    total_amount: Number(cart.total),
    item_summary: itemSummary,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const item of cart.items) {
    const cartDocId = item.docId || item.productDocId || item.slug;
    batch.delete(doc(db, 'users', uid, 'cart', cartDocId));
  }

  try {
    await batch.commit();
    return {
      order: {
        id: Date.now(),
        docId: orderId,
        order_number: orderNumber,
        full_name: params.full_name,
        phone: params.phone,
        email: params.email,
        address: params.address,
        city: params.city,
        province: params.province,
        payment_method: params.payment_method,
        payment_status: paymentStatus,
        order_status: 'Order Placed',
        subtotal: cart.subtotal,
        shipping_fee: cart.shipping_fee,
        total_amount: cart.total,
        notes: params.notes,
        created_at: new Date().toISOString(),
        items: createdItems,
      },
      items: createdItems,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function fetchUserOrdersFromFirestore(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(50))
    );
    const orders = await Promise.all(
      snap.docs.map(async (d, idx): Promise<Order> => {
        const data = d.data();
        let items: OrderItem[] = [];
        try {
          const itemSnap = await getDocs(collection(db, 'orders', d.id, 'items'));
          items = itemSnap.docs.map((itemDoc, itemIdx) => {
            const idata = itemDoc.data();
            return {
              id: itemIdx + 1,
              docId: itemDoc.id,
              product_id: Number(idata.product_id) || itemIdx + 1,
              productDocId: idata.productId ? String(idata.productId) : undefined,
              product_name: String(idata.product_name || 'Item'),
              unit_price: Number(idata.unit_price) || 0,
              quantity: Number(idata.quantity) || 1,
              line_total: Number(idata.line_total) || 0,
            };
          });
        } catch {
          items = [];
        }
        return {
          id: idx + 1,
          docId: d.id,
          order_number: String(data.order_number || ''),
          full_name: String(data.full_name || ''),
          phone: String(data.phone || ''),
          email: String(data.email || ''),
          address: String(data.address || ''),
          city: String(data.city || ''),
          province: String(data.province || ''),
          payment_method: String(data.payment_method || ''),
          payment_status: String(data.payment_status || ''),
          order_status: String(data.order_status || 'Order Placed'),
          subtotal: Number(data.subtotal) || 0,
          shipping_fee: Number(data.shipping_fee) || 0,
          total_amount: Number(data.total_amount) || 0,
          notes: String(data.notes || ''),
          created_at: formatTs(data.createdAt),
          items,
          tcs_tracking_number: data.tcs_tracking_number ? String(data.tcs_tracking_number) : null,
          tcs_booking_status: data.tcs_booking_status ? String(data.tcs_booking_status) : null,
          tcs_booked_at: data.tcs_booked_at ? formatTs(data.tcs_booked_at) : null,
          tcs_destination_city: data.tcs_destination_city ? String(data.tcs_destination_city) : null,
          tcs_courier: data.tcs_courier ? String(data.tcs_courier) : null,
          tcs_booking_message: data.tcs_booking_message ? String(data.tcs_booking_message) : null,
          tcs_last_error: data.tcs_last_error ? String(data.tcs_last_error) : null,
          shopify_order_id: data.shopify_order_id ? String(data.shopify_order_id) : null,
          shopify_fulfillment_status: data.shopify_fulfillment_status
            ? String(data.shopify_fulfillment_status)
            : null,
          shopify_tracking_url: data.shopify_tracking_url
            ? String(data.shopify_tracking_url)
            : null,
        };
      })
    );
    return orders.sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function requestShopifyCheckoutClaim(firebaseUser: User): Promise<string | null> {
  const rawBaseUrl = String(import.meta.env.VITE_ORDER_CLAIM_WORKER_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (!rawBaseUrl || !/^https:\/\//i.test(rawBaseUrl)) {
    return null;
  }
  try {
    const idToken = await firebaseUser.getIdToken();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(`${rawBaseUrl}/checkout-claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({}),
        signal: controller.signal,
      });
      if (!resp.ok) {
        console.warn('[Checkout Claim] Unable to issue checkout claim:', resp.status);
        return null;
      }
      const data = (await resp.json().catch(() => null)) as { claimId?: unknown } | null;
      return typeof data?.claimId === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(data.claimId)
        ? data.claimId
        : null;
    } finally {
      window.clearTimeout(timeout);
    }
  } catch (err) {
    console.warn(
      '[Checkout Claim] Skipping claim attribution:',
      err instanceof Error ? err.message : 'Network error'
    );
    return null;
  }
}

export async function trackFirestoreOrder(
  orderNumberRaw: string,
  phoneRaw: string
): Promise<{ order: Order; items: OrderItem[] } | null> {
  const orderNumber = orderNumberRaw.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  if (!orderNumber) return null;
  const path = `orderTracking/${orderNumber}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', orderNumber));
    if (!snap.exists()) return null;
    const data = snap.data();
    const digits = phoneRaw.replace(/\D/g, '');
    const phoneLast4 = digits.slice(-4).padStart(4, '0');
    if (String(data.phone_last4) !== phoneLast4) {
      throw new Error('Phone number does not match our dispatch record for this order.');
    }
    const order: Order = {
      id: 1,
      docId: String(data.orderId || orderNumber),
      order_number: String(data.order_number || orderNumber),
      full_name: 'Verified Patron',
      phone: `****${phoneLast4}`,
      email: '',
      address: '',
      city: String(data.city || ''),
      province: String(data.province || ''),
      payment_method: 'Verified Dispatch',
      payment_status: String(data.payment_status || 'Pending'),
      order_status: String(data.order_status || 'Order Placed'),
      subtotal: Number(data.total_amount) || 0,
      shipping_fee: 0,
      total_amount: Number(data.total_amount) || 0,
      notes: '',
      created_at: formatTs(data.createdAt),
      tcs_tracking_number: data.tcs_tracking_number ? String(data.tcs_tracking_number) : null,
      tcs_courier: data.courier_name ? String(data.courier_name) : null,
    };
    const items: OrderItem[] = String(data.item_summary || '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part, idx) => {
        const match = part.match(/^(.*)\s+x(\d+)$/);
        return {
          id: idx + 1,
          product_id: idx + 1,
          product_name: match ? match[1] : part,
          unit_price: 0,
          quantity: match ? Number(match[2]) : 1,
          line_total: idx === 0 ? order.total_amount : 0,
        };
      });
    return { order, items };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Phone number does not match')) {
      throw error;
    }
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitReviewToFirestore(params: {
  uid: string;
  product: Product;
  reviewer_name: string;
  reviewer_city: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const revRef = doc(collection(db, 'reviews'));
  const path = `reviews/${revRef.id}`;
  try {
    await setDoc(revRef, {
      userId: params.uid,
      productId: params.product.docId || params.product.slug,
      product_id: params.product.id,
      product_name: clampStr(params.product.name, 140),
      reviewer_name: clampStr(params.reviewer_name, 100),
      reviewer_city: clampStr(params.reviewer_city || 'Pakistan', 60),
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      comment: clampStr(params.comment, 1000),
      isApproved: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitContactToFirestore(params: {
  uid: string;
  full_name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}): Promise<void> {
  const ref = doc(collection(db, 'contactMessages'));
  const path = `contactMessages/${ref.id}`;
  try {
    await setDoc(ref, {
      userId: params.uid,
      full_name: clampStr(params.full_name, 120),
      email: clampStr(params.email, 160),
      phone: clampStr(params.phone, 40),
      subject: clampStr(params.subject, 160),
      message: clampStr(params.message, 2000),
      status: 'Unread',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function subscribeNewsletterInFirestore(uid: string, email: string): Promise<void> {
  const ref = doc(collection(db, 'newsletterSubscribers'));
  const path = `newsletterSubscribers/${ref.id}`;
  try {
    await setDoc(ref, {
      userId: uid,
      email: clampStr(email, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================================
// ADMIN FIRESTORE OPERATIONS
// =========================================================================

export async function fetchAdminDashboardFromFirestore(): Promise<{
  seeded: boolean;
  offline?: boolean;
  metrics: {
    total_revenue: number;
    total_orders: number;
    pending_orders: number;
    total_customers: number;
    total_products: number;
  };
  orders: Order[];
  products: Product[];
  categories: Category[];
  reviews: Review[];
  messages: ContactMessageRecord[];
  subscribers: SubscriberRecord[];
  settings: Record<string, string>;
}> {
  const base = await fetchStorefrontFromFirestore();
  if (base.offline) {
    return {
      seeded: false,
      offline: true,
      metrics: {
        total_revenue: 0,
        total_orders: 0,
        pending_orders: 0,
        total_customers: 0,
        total_products: 0,
      },
      orders: [],
      products: [],
      categories: [],
      reviews: [],
      messages: [],
      subscribers: [],
      settings: {},
    };
  }

  let anyOffline = Boolean(base.offline);
  let orders: Order[] = [];
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
    );
    orders = await Promise.all(
      snap.docs.map(async (d, idx) => {
        const data = d.data();
        const itemsSnap = await getDocs(
          query(collection(db, 'orders', d.id, 'items'), limit(30))
        );
        const items: OrderItem[] = itemsSnap.docs.map((it, itemIdx) => {
          const itemData = it.data();
          return {
            id: itemIdx + 1,
            docId: it.id,
            product_id: Number(itemData.product_id) || 1,
            productDocId: String(itemData.productId || ''),
            product_name: String(itemData.product_name || ''),
            unit_price: Number(itemData.unit_price) || 0,
            quantity: Number(itemData.quantity) || 1,
            line_total: Number(itemData.line_total) || 0,
          };
        });
        return {
          id: idx + 1,
          docId: d.id,
          order_number: String(data.order_number || ''),
          full_name: String(data.full_name || ''),
          phone: String(data.phone || ''),
          email: String(data.email || ''),
          address: String(data.address || ''),
          city: String(data.city || ''),
          province: String(data.province || ''),
          payment_method: String(data.payment_method || ''),
          payment_status: String(data.payment_status || ''),
          order_status: String(data.order_status || 'Order Placed'),
          subtotal: Number(data.subtotal) || 0,
          shipping_fee: Number(data.shipping_fee) || 0,
          total_amount: Number(data.total_amount) || 0,
          notes: String(data.notes || ''),
          created_at: formatTs(data.createdAt),
          items,
          tcs_tracking_number: data.tcs_tracking_number ? String(data.tcs_tracking_number) : null,
          tcs_booking_status: data.tcs_booking_status ? String(data.tcs_booking_status) : null,
          tcs_booked_at: data.tcs_booked_at ? formatTs(data.tcs_booked_at) : null,
          tcs_destination_city: data.tcs_destination_city ? String(data.tcs_destination_city) : null,
          tcs_courier: data.tcs_courier ? String(data.tcs_courier) : null,
          tcs_booking_message: data.tcs_booking_message ? String(data.tcs_booking_message) : null,
          tcs_last_error: data.tcs_last_error ? String(data.tcs_last_error) : null,
        };
      })
    );
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      anyOffline = true;
    } else {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  }

  let messages: ContactMessageRecord[] = [];
  try {
    const snap = await getDocs(
      query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc'), limit(50))
    );
    messages = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        full_name: String(data.full_name || ''),
        email: String(data.email || ''),
        phone: String(data.phone || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        status: (data.status as 'Unread' | 'Read' | 'Resolved') || 'Unread',
        created_at: formatTs(data.createdAt),
      };
    });
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      anyOffline = true;
    } else {
      handleFirestoreError(error, OperationType.LIST, 'contactMessages');
    }
  }

  let subscribers: SubscriberRecord[] = [];
  try {
    const snap = await getDocs(
      query(collection(db, 'newsletterSubscribers'), orderBy('createdAt', 'desc'), limit(50))
    );
    subscribers = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        email: String(data.email || ''),
        created_at: formatTs(data.createdAt),
      };
    });
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      anyOffline = true;
    } else {
      handleFirestoreError(error, OperationType.LIST, 'newsletterSubscribers');
    }
  }

  const uniqueCustomers = new Set(orders.map((o) => o.email.toLowerCase()).filter(Boolean));
  const totalRevenue = orders
    .filter((o) => o.order_status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total_amount, 0);
  const pendingOrders = orders.filter((o) =>
    ['Order Placed', 'Processing', 'Shipped', 'Out for Delivery'].includes(o.order_status)
  ).length;

  return {
    seeded: base.seeded,
    offline: anyOffline,
    metrics: {
      total_revenue: totalRevenue,
      total_orders: orders.length,
      pending_orders: pendingOrders,
      total_customers: uniqueCustomers.size,
      total_products: base.products.length,
    },
    orders,
    products: base.products,
    categories: base.categories,
    reviews: base.reviews,
    messages,
    subscribers,
    settings: base.settings,
  };
}

export async function seedCatalogToFirestore(payload: {
  uid: string;
  settings: Record<string, string>;
  categories: Category[];
  products: Product[];
  reviews: Review[];
}): Promise<void> {
  const batch = writeBatch(db);

  batch.set(doc(db, 'websiteSettings', 'storefront'), {
    site_name: clampStr(payload.settings.site_name || 'House of Rashid', 100),
    announcement_text: clampStr(
      payload.settings.announcement_text ||
        'Free Shipping Across Pakistan | Easy Returns Within 7 Days',
      240
    ),
    hero_headline: clampStr(
      payload.settings.hero_headline || 'Discover the Art of Fragrance',
      160
    ),
    hero_subtitle: clampStr(
      payload.settings.hero_subtitle || 'Premium Perfumes. Timeless Elegance.',
      240
    ),
    contact_phone: clampStr(payload.settings.contact_phone || '+92 300 4105863', 60),
    contact_whatsapp: clampStr(payload.settings.contact_whatsapp || '+92 300 4105863', 60),
    contact_email: clampStr(
      payload.settings.contact_email || 'concierge@houseofrashid.shop',
      160
    ),
    contact_address: clampStr(
      payload.settings.contact_address || 'Gulberg III Flagship Salon, Lahore, Pakistan',
      240
    ),
    social_instagram: clampStr(payload.settings.social_instagram || 'https://instagram.com', 240),
    social_facebook: clampStr(payload.settings.social_facebook || 'https://facebook.com', 240),
    social_tiktok: clampStr(payload.settings.social_tiktok || 'https://tiktok.com', 240),
    shipping_fee_pkr: clampStr(payload.settings.shipping_fee_pkr || '0', 20),
    bank_transfer_instructions: clampStr(
      payload.settings.bank_transfer_instructions ||
        'Transfer to House of Rashid PK00MEZN0000000000000000 and share receipt on WhatsApp.',
      600
    ),
    hero_video_url: clampStr(payload.settings.hero_video_url || '', 500),
    campaign_video_url: clampStr(
      (
        payload.settings.campaign_video_url ||
        '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
      )
        .replaceAll(
          '/assets/aistudio/1796659589322626_35f34a26.mp4',
          '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
        )
        .replaceAll(
          '/assets/aistudio/1796802781306369_9e705fe4.mp4',
          '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
        ),
      4000
    ),
    updatedAt: serverTimestamp(),
  });

  const cats =
    payload.categories.length > 0
      ? payload.categories
      : [
          {
            id: 1,
            name: 'Perfumes',
            slug: 'perfumes',
            description: 'Extrait and Eau de Parfum creations crafted around rare oud and damask rose.',
            banner_image: '/assets/perfumes/sharp-horizon-set.jpg',
            display_order: 1,
          },
          {
            id: 2,
            name: 'Watches',
            slug: 'watches',
            description: 'Precision dress and chronograph timepieces forged in sapphire crystal.',
            banner_image: '/assets/images/showcase-watch-banner.jpg',
            display_order: 2,
          },
          {
            id: 3,
            name: 'Bags',
            slug: 'bags',
            description: 'Structured leather totes, knotted-handle crossbody bags, and tasseled satchels.',
            banner_image: '/assets/bags/knot-handle-navy-bag.jpg',
            display_order: 3,
          },
          {
            id: 4,
            name: 'Decor',
            slug: 'decor',
            description: 'Handcrafted 3D acrylic Islamic wall art, Durood & business signboards, and Roman numeral clocks.',
            banner_image: '/assets/decor/durood-ibrahimi-gold-board.jpg',
            display_order: 4,
          },
        ];

  for (const cat of cats) {
    const catSlug = toSafeSlug(cat.slug);
    batch.set(doc(db, 'categories', catSlug), {
      numericId: cat.id,
      name: clampStr(cat.name, 60),
      slug: catSlug,
      description: clampStr(cat.description, 500),
      banner_image: clampStr(cat.banner_image, 300),
      display_order: Number(cat.display_order) || 1,
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  }

  let existingProdSnap;
  try {
    existingProdSnap = await getDocs(query(collection(db, 'products'), limit(100)));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
  const existingProdMap = new Map(existingProdSnap.docs.map((d) => [d.id, d.data()]));

  for (const oldSlug of REMOVED_SAMPLE_SLUGS) {
    if (existingProdMap.has(oldSlug)) {
      batch.delete(doc(db, 'products', oldSlug));
      existingProdMap.delete(oldSlug);
    }
  }

  for (const prod of payload.products) {
    const prodSlug = toSafeSlug(prod.slug);
    if (REMOVED_SAMPLE_SLUGS.has(prodSlug)) continue;
    const urls =
      prod.images?.length > 0
        ? prod.images.map((i) => clampStr(i.image_url, 500)).slice(0, 8)
        : [clampStr(prod.primary_image, 500)];
    const existingData = existingProdMap.get(prodSlug);
    if (existingData) {
      const existingPrimary = String(existingData.primary_image || '');
      const existingUrls = Array.isArray(existingData.imageUrls)
        ? existingData.imageUrls.filter((u): u is string => typeof u === 'string' && u.length > 0)
        : [];
      const needsPerfumePhotoUpgrade =
        Boolean(UPDATED_PERFUME_IMAGES[prodSlug]) &&
        existingPrimary !== urls[0] &&
        (OUTDATED_PERFUME_MARKERS.some((m) => existingPrimary.includes(m)) ||
          existingUrls.some((u) => OUTDATED_PERFUME_MARKERS.some((m) => u.includes(m))) ||
          PRIOR_PRIMARY_PERFUME_IMAGES.has(existingPrimary));
      const catalogPricingUpgrade = matchesLegacyCatalogPricing(
        prodSlug,
        Number(existingData.price) || 0,
        Number(existingData.discount_percent) || 0
      );
      if (needsPerfumePhotoUpgrade || catalogPricingUpgrade) {
        const patch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (needsPerfumePhotoUpgrade) {
          const keptUrls = existingUrls.filter(
            (u) => !OUTDATED_PERFUME_MARKERS.some((m) => u.includes(m))
          );
          const mergedUrls = Array.from(new Set([...urls, ...keptUrls])).slice(0, 8);
          patch.primary_image = clampStr(prod.primary_image || mergedUrls[0], 500);
          patch.imageUrls = mergedUrls;
        }
        if (catalogPricingUpgrade) {
          patch.price = Number(prod.price);
          patch.old_price = prod.old_price ?? null;
          patch.discount_percent = Number(prod.discount_percent) || 0;
        }
        batch.update(doc(db, 'products', prodSlug), patch);
      }
      continue;
    }
    batch.set(doc(db, 'products', prodSlug), {
      numericId: Number(prod.id) || 1,
      category_id: Number(prod.category_id) || 1,
      category_name: clampStr(prod.category_name, 60),
      category_slug: toSafeSlug(prod.category_slug),
      name: clampStr(prod.name, 140),
      slug: prodSlug,
      brand: clampStr(prod.brand, 100),
      sku: toSafeSku(prod.sku),
      price: Number(prod.price),
      old_price: prod.old_price ?? null,
      discount_percent: Number(prod.discount_percent) || 0,
      stock: Number(prod.stock) || 0,
      gender: prod.gender || 'Unisex',
      sub_collection: clampStr(prod.sub_collection || '', 80),
      fragrance_family: clampStr(prod.fragrance_family || '', 60),
      watch_style: clampStr(prod.watch_style || '', 60),
      bag_type: clampStr(prod.bag_type || '', 60),
      color: clampStr(prod.color || '', 60),
      scent_notes: clampStr(prod.scent_notes || '', 240),
      short_description: clampStr(prod.short_description || prod.name, 360),
      description: clampStr(prod.description || prod.short_description || prod.name, 2000),
      featured: prod.featured ? 1 : 0,
      is_best_seller: prod.is_best_seller ? 1 : 0,
      is_new_arrival: prod.is_new_arrival ? 1 : 0,
      rating_avg: Number(prod.rating_avg) || 5,
      review_count: Number(prod.review_count) || 0,
      is_sample: prod.is_sample ? 1 : 0,
      primary_image: clampStr(prod.primary_image || urls[0], 500),
      video_url: clampStr(prod.video_url || '', 500),
      imageUrls: urls,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }

  let existingRevSnap;
  try {
    existingRevSnap = await getDocs(query(collection(db, 'reviews'), limit(50)));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
  const existingRevIds = new Set(existingRevSnap.docs.map((d) => d.id));
  const reviewsBatch = writeBatch(db);
  let hasReviewsToWrite = false;

  for (const rev of payload.reviews.slice(0, 6)) {
    const revDocId = `seed_review_${rev.id}`;
    if (existingRevIds.has(revDocId)) continue;
    const matched = payload.products.find((p) => p.id === rev.product_id);
    const productSlug = matched ? toSafeSlug(matched.slug) : 'deep-ember';
    reviewsBatch.set(doc(db, 'reviews', revDocId), {
      userId: payload.uid,
      productId: productSlug,
      product_id: rev.product_id,
      product_name: clampStr(matched?.name || rev.product_name || 'Deep Ember', 140),
      reviewer_name: clampStr(rev.reviewer_name, 100),
      reviewer_city: clampStr(rev.reviewer_city || 'Pakistan', 60),
      rating: Math.max(1, Math.min(5, Number(rev.rating) || 5)),
      comment: clampStr(rev.comment, 1000),
      isApproved: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    hasReviewsToWrite = true;
  }

  if (hasReviewsToWrite) {
    try {
      await reviewsBatch.commit();
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        throw new Error(FIRESTORE_OFFLINE_MESSAGE);
      }
      handleFirestoreError(error, OperationType.WRITE, 'reviews');
    }
  }
}

export async function saveProductInFirestore(params: {
  existingDocId?: string | null;
  numericId?: number;
  sku?: string;
  rating_avg?: number;
  review_count?: number;
  is_sample?: number;
  category: Category;
  name: string;
  brand: string;
  price: number;
  old_price: number | null;
  discount_percent: number;
  stock: number;
  gender: 'Men' | 'Women' | 'Unisex';
  sub_collection?: string;
  fragrance_family: string;
  watch_style?: string;
  bag_type?: string;
  color?: string;
  scent_notes: string;
  short_description: string;
  description: string;
  featured: boolean;
  is_best_seller?: boolean;
  is_new_arrival?: boolean;
  images: string[];
  video_url?: string;
}): Promise<string> {
  const cleanName = clampStr(params.name.trim() || 'House of Rashid Piece', 140);
  let slug = params.existingDocId ? toSafeSlug(params.existingDocId) : toSafeSlug(cleanName);
  const urls =
    params.images.length > 0
      ? params.images.map((u) => clampStr(u, 500)).filter(Boolean).slice(0, 8)
      : ['/assets/perfumes/deep-ember-bottle.jpg'];
  const cleanVideoUrl = clampStr(params.video_url || '', 500);
  const cleanPrice = Math.max(1, Math.min(50000000, Math.round(Number(params.price) || 1)));
  const cleanOldPrice =
    params.old_price !== null && Number.isFinite(params.old_price) && params.old_price >= 0
      ? Math.round(params.old_price)
      : null;
  const cleanDiscount = Math.max(0, Math.min(95, Math.round(Number(params.discount_percent) || 0)));
  const cleanStock = Math.max(0, Math.min(100000, Math.round(Number(params.stock) || 0)));
  const cleanBrand = clampStr(params.brand.trim() || 'House of Rashid', 100);
  const cleanShort = clampStr(params.short_description.trim() || cleanName, 360);
  const cleanDesc = clampStr(params.description.trim() || cleanShort || cleanName, 2000);

  try {
    const docRef = doc(db, 'products', slug);
    if (params.existingDocId) {
      const path = `products/${slug}`;
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        try {
          await updateDoc(docRef, {
            category_id: Number(params.category.id) || 1,
            category_name: clampStr(params.category.name || 'Perfumes', 60),
            category_slug: toSafeSlug(params.category.slug || 'perfumes'),
            name: cleanName,
            slug,
            brand: cleanBrand,
            price: cleanPrice,
            old_price: cleanOldPrice,
            discount_percent: cleanDiscount,
            stock: cleanStock,
            gender: params.gender,
            sub_collection: clampStr(params.sub_collection || '', 80),
            fragrance_family: clampStr(params.fragrance_family || '', 60),
            watch_style: clampStr(params.watch_style || '', 60),
            bag_type: clampStr(params.bag_type || '', 60),
            color: clampStr(params.color || '', 60),
            scent_notes: clampStr(params.scent_notes || '', 240),
            short_description: cleanShort,
            description: cleanDesc,
            featured: params.featured ? 1 : 0,
            is_best_seller: params.is_best_seller ? 1 : 0,
            is_new_arrival: params.is_new_arrival ? 1 : 0,
            primary_image: urls[0],
            video_url: cleanVideoUrl,
            imageUrls: urls,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        try {
          await setDoc(docRef, {
            numericId: Math.max(1, Number(params.numericId) || Date.now()),
            category_id: Number(params.category.id) || 1,
            category_name: clampStr(params.category.name || 'Perfumes', 60),
            category_slug: toSafeSlug(params.category.slug || 'perfumes'),
            name: cleanName,
            slug,
            brand: cleanBrand,
            sku: toSafeSku(params.sku || `HR-${Date.now().toString().slice(-6)}`),
            price: cleanPrice,
            old_price: cleanOldPrice,
            discount_percent: cleanDiscount,
            stock: cleanStock,
            gender: params.gender,
            sub_collection: clampStr(params.sub_collection || '', 80),
            fragrance_family: clampStr(params.fragrance_family || '', 60),
            watch_style: clampStr(params.watch_style || '', 60),
            bag_type: clampStr(params.bag_type || '', 60),
            color: clampStr(params.color || '', 60),
            scent_notes: clampStr(params.scent_notes || '', 240),
            short_description: cleanShort,
            description: cleanDesc,
            featured: params.featured ? 1 : 0,
            is_best_seller: params.is_best_seller ? 1 : 0,
            is_new_arrival: params.is_new_arrival ? 1 : 0,
            rating_avg: Math.max(0, Math.min(5, Number(params.rating_avg) || 5)),
            review_count: Math.max(0, Number(params.review_count) || 0),
            is_sample: params.is_sample ? 1 : 0,
            primary_image: urls[0],
            video_url: cleanVideoUrl,
            imageUrls: urls,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      return slug;
    } else {
      const existingCheck = await getDoc(docRef);
      if (existingCheck.exists()) {
        slug = `${slug.slice(0, 120)}-${Date.now().toString().slice(-4)}`;
      }
      const path = `products/${slug}`;
      try {
        await setDoc(doc(db, 'products', slug), {
          numericId: Math.max(1, Number(params.numericId) || Date.now()),
          category_id: Number(params.category.id) || 1,
          category_name: clampStr(params.category.name || 'Perfumes', 60),
          category_slug: toSafeSlug(params.category.slug || 'perfumes'),
          name: cleanName,
          slug,
          brand: cleanBrand,
          sku: toSafeSku(params.sku || `HR-${Date.now().toString().slice(-6)}`),
          price: cleanPrice,
          old_price: cleanOldPrice,
          discount_percent: cleanDiscount,
          stock: cleanStock,
          gender: params.gender,
          sub_collection: clampStr(params.sub_collection || '', 80),
          fragrance_family: clampStr(params.fragrance_family || '', 60),
          watch_style: clampStr(params.watch_style || '', 60),
          bag_type: clampStr(params.bag_type || '', 60),
          color: clampStr(params.color || '', 60),
          scent_notes: clampStr(params.scent_notes || '', 240),
          short_description: cleanShort,
          description: cleanDesc,
          featured: params.featured ? 1 : 0,
          is_best_seller: params.is_best_seller ? 1 : 0,
          is_new_arrival: params.is_new_arrival ? 1 : 0,
          rating_avg: 5,
          review_count: 0,
          is_sample: 0,
          primary_image: urls[0],
          video_url: cleanVideoUrl,
          imageUrls: urls,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      return slug;
    }
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.WRITE, `products/${slug}`);
  }
}

export async function updateProductPriceInFirestore(
  product: Product,
  price: number,
  oldPrice: number | null,
  discountPercent: number
): Promise<void> {
  const slug = toSafeSlug(product.docId || product.slug || product.name);
  const path = `products/${slug}`;
  const docRef = doc(db, 'products', slug);
  const cleanPrice = Math.max(1, Math.min(50000000, Math.round(price)));
  const cleanOldPrice =
    oldPrice !== null && Number.isFinite(oldPrice) && oldPrice >= 0 ? Math.round(oldPrice) : null;
  const cleanDiscount = Math.max(0, Math.min(95, Math.round(discountPercent)));

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        price: cleanPrice,
        old_price: cleanOldPrice,
        discount_percent: cleanDiscount,
        updatedAt: serverTimestamp(),
      });
    } else {
      const imageUrls =
        product.images && product.images.length > 0
          ? product.images.map((i) => clampStr(i.image_url, 500)).filter(Boolean).slice(0, 8)
          : [clampStr(product.primary_image || '/assets/perfumes/deep-ember-bottle.jpg', 500)];
      await setDoc(docRef, {
        numericId: Math.max(1, Number(product.id) || Date.now()),
        category_id: Number(product.category_id) || 1,
        category_name: clampStr(product.category_name || 'Perfumes', 60),
        category_slug: toSafeSlug(product.category_slug || 'perfumes'),
        name: clampStr(product.name, 140),
        slug,
        brand: clampStr(product.brand || 'House of Rashid', 100),
        sku: toSafeSku(product.sku || `HR-${product.id || Date.now().toString().slice(-6)}`),
        price: cleanPrice,
        old_price: cleanOldPrice,
        discount_percent: cleanDiscount,
        stock: Math.max(0, Number(product.stock) || 0),
        gender: product.gender || 'Unisex',
        sub_collection: clampStr(product.sub_collection || '', 80),
        fragrance_family: clampStr(product.fragrance_family || '', 60),
        watch_style: clampStr(product.watch_style || '', 60),
        bag_type: clampStr(product.bag_type || '', 60),
        color: clampStr(product.color || '', 60),
        scent_notes: clampStr(product.scent_notes || '', 240),
        short_description: clampStr(product.short_description || product.name, 360),
        description: clampStr(product.description || product.short_description || product.name, 2000),
        featured: product.featured ? 1 : 0,
        is_best_seller: product.is_best_seller ? 1 : 0,
        is_new_arrival: product.is_new_arrival ? 1 : 0,
        rating_avg: Math.max(0, Math.min(5, Number(product.rating_avg) || 5)),
        review_count: Math.max(0, Number(product.review_count) || 0),
        is_sample: product.is_sample ? 1 : 0,
        primary_image: imageUrls[0],
        video_url: clampStr(product.video_url || '', 500),
        imageUrls,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductVideoInFirestore(
  product: Product,
  videoUrl: string
): Promise<string> {
  const slug = toSafeSlug(product.docId || product.slug || product.name);
  const cleanVideoUrl = clampStr(videoUrl, 500);
  const path = `products/${slug}`;
  const docRef = doc(db, 'products', slug);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        video_url: cleanVideoUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      const imageUrls =
        product.images && product.images.length > 0
          ? product.images.map((i) => clampStr(i.image_url, 500)).filter(Boolean).slice(0, 8)
          : [clampStr(product.primary_image || '/assets/perfumes/deep-ember-bottle.jpg', 500)];
      await setDoc(docRef, {
        numericId: Number(product.id) || Date.now(),
        category_id: Number(product.category_id) || 1,
        category_name: clampStr(product.category_name || 'Perfumes', 60),
        category_slug: toSafeSlug(product.category_slug || 'perfumes'),
        name: clampStr(product.name, 140),
        slug,
        brand: clampStr(product.brand || 'House of Rashid', 100),
        sku: toSafeSku(product.sku || `HR-${product.id || Date.now().toString().slice(-6)}`),
        price: Math.max(1, Number(product.price) || 1),
        old_price: product.old_price ?? null,
        discount_percent: Number(product.discount_percent) || 0,
        stock: Number(product.stock) || 0,
        gender: product.gender || 'Unisex',
        sub_collection: clampStr(product.sub_collection || '', 80),
        fragrance_family: clampStr(product.fragrance_family || '', 60),
        watch_style: clampStr(product.watch_style || '', 60),
        bag_type: clampStr(product.bag_type || '', 60),
        color: clampStr(product.color || '', 60),
        scent_notes: clampStr(product.scent_notes || '', 240),
        short_description: clampStr(product.short_description || product.name, 360),
        description: clampStr(product.description || product.short_description || product.name, 2000),
        featured: product.featured ? 1 : 0,
        is_best_seller: product.is_best_seller ? 1 : 0,
        is_new_arrival: product.is_new_arrival ? 1 : 0,
        rating_avg: Number(product.rating_avg) || 5,
        review_count: Number(product.review_count) || 0,
        is_sample: product.is_sample ? 1 : 0,
        primary_image: imageUrls[0],
        video_url: cleanVideoUrl,
        imageUrls,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return cleanVideoUrl;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductInFirestore(docId: string): Promise<void> {
  const path = `products/${docId}`;
  try {
    await deleteDoc(doc(db, 'products', docId));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderDocId: string,
  orderNumber: string,
  order_status: string,
  payment_status: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', orderDocId), {
    order_status,
    payment_status,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'orderTracking', orderNumber), {
    order_status,
    payment_status,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderDocId}`);
  }
}

export interface TcsBookingResult {
  trackingNumber: string;
  bookingStatus: string;
  destinationCity: string;
  orderStatus: string;
  message: string;
}

export async function bookTcsShipmentInFirebase(orderDocId: string): Promise<TcsBookingResult> {
  const callable = httpsCallable<{ orderId: string }, TcsBookingResult>(
    functions,
    'bookTcsShipment',
    { timeout: 30000 }
  );
  try {
    const result = await callable({ orderId: orderDocId });
    return result.data;
  } catch (err) {
    const raw = err as { code?: string; message?: string; details?: unknown };
    const code = typeof raw?.code === 'string' ? raw.code : '';
    const msg = typeof raw?.message === 'string' ? raw.message.replace(/^Firebase:\s*/i, '') : '';
    if (code === 'functions/unauthenticated') {
      throw new Error(msg || 'Please sign in with an authorized administrator Google account.');
    }
    if (code === 'functions/permission-denied') {
      throw new Error(msg || 'Only verified administrators may book shipments with TCS.');
    }
    if (code === 'functions/deadline-exceeded') {
      throw new Error(msg || 'TCS Courier API timed out. Please try again.');
    }
    if (code === 'functions/not-found') {
      throw new Error(
        msg || 'Order or Cloud Function was not found. Ensure Cloud Functions are deployed on Blaze.'
      );
    }
    throw new Error(msg || 'Unable to book shipment with TCS Courier.');
  }
}

export interface ShopifyCodOrderPayload {
  idempotencyKey: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  city: string;
  address: string;
  apartment?: string;
  postalCode?: string;
  notes?: string;
  items: Array<{ variantId: string; quantity: number }>;
}

export interface ShopifyCodOrderConfirmation {
  shopifyOrderId: string;
  orderNumber: string;
  financialStatus: string;
  customerName: string;
  city: string;
  country: string;
  addressSummary: string;
  paymentMethod: string;
  shippingMethod: string;
  deliveryEstimate: string;
  currencyCode: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  items: Array<{
    variantId: string;
    productId: string;
    title: string;
    variantTitle: string | null;
    sku: string | null;
    imageUrl: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  createdAt: string;
}

export async function createShopifyCodOrderInFirebase(
  payload: ShopifyCodOrderPayload
): Promise<ShopifyCodOrderConfirmation> {
  const callable = httpsCallable<ShopifyCodOrderPayload, ShopifyCodOrderConfirmation>(
    functions,
    'createShopifyCodOrder',
    { timeout: 30000 }
  );
  try {
    const result = await callable(payload);
    return result.data;
  } catch (err) {
    const raw = err as { code?: string; message?: string };
    const code = typeof raw?.code === 'string' ? raw.code : '';
    const msg = typeof raw?.message === 'string' ? raw.message.replace(/^Firebase:\s*/i, '').trim() : '';
    if (code === 'functions/not-found') {
      throw new Error(
        'The Shopify COD checkout backend function (createShopifyCodOrder) is not deployed yet. Deploy Firebase Cloud Functions with SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN configured.'
      );
    }
    if (code === 'functions/failed-precondition') {
      throw new Error(msg || 'Shopify COD checkout is temporarily unavailable. Please verify store configuration.');
    }
    if (code === 'functions/deadline-exceeded') {
      throw new Error(msg || 'Order request timed out. Please check before placing the order again.');
    }
    if (code === 'functions/aborted') {
      throw new Error(msg || 'Your order is already being processed. Please wait a moment.');
    }
    if (code === 'functions/internal' && !msg) {
      throw new Error('Unable to reach the checkout server. Please try again in a moment.');
    }
    throw new Error(msg || 'Unable to place your Cash on Delivery order in Shopify.');
  }
}

export async function deleteReviewInFirestore(docId: string): Promise<void> {
  const path = `reviews/${docId}`;
  try {
    await deleteDoc(doc(db, 'reviews', docId));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSettingsInFirestore(draft: Record<string, string>): Promise<void> {
  const path = 'websiteSettings/storefront';
  try {
    await setDoc(doc(db, 'websiteSettings', 'storefront'), {
      site_name: clampStr(draft.site_name || 'House of Rashid', 100),
      announcement_text: clampStr(draft.announcement_text || '', 240),
      hero_headline: clampStr(draft.hero_headline || 'Discover the Art of Fragrance', 160),
      hero_subtitle: clampStr(
        draft.hero_subtitle || 'Premium Perfumes. Timeless Elegance.',
        240
      ),
      contact_phone: clampStr(draft.contact_phone || '', 60),
      contact_whatsapp: clampStr(draft.contact_whatsapp || '', 60),
      contact_email: clampStr(draft.contact_email || '', 160),
      contact_address: clampStr(draft.contact_address || '', 240),
      social_instagram: clampStr(draft.social_instagram || '', 240),
      social_facebook: clampStr(draft.social_facebook || '', 240),
      social_tiktok: clampStr(draft.social_tiktok || '', 240),
      shipping_fee_pkr: clampStr(draft.shipping_fee_pkr || '0', 20),
      bank_transfer_instructions: clampStr(draft.bank_transfer_instructions || '', 600),
      hero_video_url: clampStr(draft.hero_video_url || '', 500),
      campaign_video_url: clampStr(draft.campaign_video_url || '', 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      throw new Error(FIRESTORE_OFFLINE_MESSAGE);
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

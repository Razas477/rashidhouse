import type { AppRoute } from '../types';

/**
 * Rearrange home page sections simply by changing the order of this array.
 */
export type HomeSectionId =
  | 'hero-slider'
  | 'category-circles'
  | 'best-sellers'
  | 'editorial-banners'
  | 'campaign-video'
  | 'featured-collections'
  | 'story-reviews';

export const HOME_SECTION_ORDER: HomeSectionId[] = [
  'hero-slider',
  'category-circles',
  'best-sellers',
  'editorial-banners',
  'campaign-video',
  'featured-collections',
  'story-reviews',
];

/**
 * Hero slider category progression order: Perfumes -> Watches -> Bags -> Decor.
 */
export type SliderCategorySlug = 'perfumes' | 'watches' | 'bags' | 'decor';

export const SLIDER_CATEGORY_ORDER: SliderCategorySlug[] = [
  'perfumes',
  'watches',
  'bags',
  'decor',
];

export const SLIDER_CATEGORY_LABELS: Record<SliderCategorySlug, string> = {
  perfumes: 'Perfumes',
  watches: 'Watches',
  bags: 'Bags',
  decor: 'Decor',
};

/**
 * Primary top navigation bar links (strict order: Perfumes, Watches, Bags).
 */
export const PRIMARY_NAV_ITEMS: Array<{
  label: string;
  route: AppRoute;
  activeKey: 'perfumes' | 'watches' | 'bags';
}> = [
  { label: 'Perfumes', route: { page: 'perfumes' }, activeKey: 'perfumes' },
  { label: 'Watches', route: { page: 'watches' }, activeKey: 'watches' },
  { label: 'Bags', route: { page: 'bags' }, activeKey: 'bags' },
];

/**
 * Four circular category icons displayed on the Home page.
 * Swap `image` URLs here whenever new final photography is supplied.
 */
export interface CategoryCircleConfig {
  slug: SliderCategorySlug;
  label: string;
  subtitle: string;
  image: string;
  route: AppRoute;
}

export const CATEGORY_CIRCLES: CategoryCircleConfig[] = [
  {
    slug: 'perfumes',
    label: 'Perfumes',
    subtitle: 'Signature Extraits',
    image: '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.01_PM_543357fd.jpeg',
    route: { page: 'perfumes' },
  },
  {
    slug: 'watches',
    label: 'Watches',
    subtitle: 'Precision Horology',
    image: '/assets/aistudio/Create_different_product_showcas__cf4616c3_3e6abf9f.jpg',
    route: { page: 'watches' },
  },
  {
    slug: 'bags',
    label: 'Bags',
    subtitle: 'Leather Atelier',
    image: '/assets/aistudio/image_965e6cba.png',
    route: { page: 'bags' },
  },
  {
    slug: 'decor',
    label: 'Decor',
    subtitle: 'House of Rashid Board',
    image: '/assets/decor/rashid-board.jpg',
    route: { page: 'decor' },
  },
];

export const DECOR_BOARD_SLIDE = {
  id: 'decor-house-of-rashid-board',
  categorySlug: 'decor' as const,
  title: 'House of Rashid Board',
  categoryLabel: 'Bespoke Decor · Architectural Craft',
  tagline: 'Custom illuminated brass & walnut signage and interior accent pieces',
  image: '/assets/decor/rashid-board.jpg',
  alt: 'House of Rashid illuminated brushed brass signature board mounted on dark walnut architectural wall paneling',
  route: { page: 'decor' } as AppRoute,
  ctaLabel: 'Explore Decor',
};

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AppRoute, Product } from '../types';
import { formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import {
  DECOR_BOARD_SLIDE,
  SLIDER_CATEGORY_LABELS,
  SLIDER_CATEGORY_ORDER,
  type SliderCategorySlug,
} from '../data/storefrontLayout';
import { isComingSoonProduct } from '../data/catalog';
import royalRidgeBanner from '../assets/images/hero_banner_royal_ridge_1796905537916.jpg';
import roseveilBanner from '../assets/images/hero_banner_roseveil_1796905538784.jpg';
import deepEmberBanner from '../assets/images/hero_banner_deep_ember_1796905537890.jpg';
import sharpHorizonBanner from '../assets/images/hero_banner_sharp_horizon_1796905538475.jpg';
import prismDewBanner from '../assets/images/hero_banner_prism_dew_1796905538569.jpg';

export interface HeroSlide {
  id: string;
  categorySlug: SliderCategorySlug;
  title: string;
  categoryLabel: string;
  tagline: string;
  priceLabel?: string;
  route: AppRoute;
  ctaLabel: string;
  image: string;
  alt: string;
  isComingSoon?: boolean;
  isStudioShot?: boolean;
}

const FLAGSHIP_PERFUME_SLIDES: HeroSlide[] = [
  {
    id: 'perfume-hero-royal-ridge',
    categorySlug: 'perfumes',
    title: 'Royal Ridge',
    categoryLabel: 'Perfumes · Men · Eau de Parfum',
    tagline: 'The Essence of Royalty',
    priceLabel: 'Rs. 4,159',
    route: { page: 'product', slug: 'royal-ridge' },
    ctaLabel: 'Shop Now',
    image: royalRidgeBanner,
    alt: 'House of Rashid Royal Ridge Men Eau de Parfum bottle on black marble',
  },
  {
    id: 'perfume-hero-roseveil',
    categorySlug: 'perfumes',
    title: 'Roseveil',
    categoryLabel: 'Perfumes · Women · Eau de Parfum',
    tagline: 'An Expression of Elegance',
    priceLabel: 'Rs. 3,999',
    route: { page: 'product', slug: 'roseveil' },
    ctaLabel: 'Shop Now',
    image: roseveilBanner,
    alt: 'House of Rashid Roseveil frosted crimson perfume bottle with rose petals',
  },
  {
    id: 'perfume-hero-deep-ember',
    categorySlug: 'perfumes',
    title: 'Deep Ember',
    categoryLabel: 'Perfumes · Men · Extrait de Parfum',
    tagline: 'Elegance That Leaves a Lasting Impression',
    priceLabel: 'Rs. 4,399',
    route: { page: 'product', slug: 'deep-ember' },
    ctaLabel: 'Shop Now',
    image: deepEmberBanner,
    alt: 'House of Rashid Deep Ember rose glass perfume bottle and gift cylinder',
  },
  {
    id: 'perfume-hero-sharp-horizon',
    categorySlug: 'perfumes',
    title: 'Sharp Horizon',
    categoryLabel: 'Perfumes · Men · Eau de Parfum',
    tagline: 'Define Your Signature',
    priceLabel: 'Rs. 4,799',
    route: { page: 'product', slug: 'sharp-horizon' },
    ctaLabel: 'Shop Now',
    image: sharpHorizonBanner,
    alt: 'House of Rashid Sharp Horizon midnight cobalt perfume bottle',
  },
  {
    id: 'perfume-hero-prism-dew',
    categorySlug: 'perfumes',
    title: 'Prism Dew',
    categoryLabel: 'Perfumes · Women · Eau de Parfum',
    tagline: 'Discover Your Natural Elegance',
    priceLabel: 'Rs. 3,599',
    route: { page: 'product', slug: 'prism-dew' },
    ctaLabel: 'Shop Now',
    image: prismDewBanner,
    alt: 'House of Rashid Prism Dew emerald frosted perfume bottle with botanical leaves',
  },
];

interface HeroBannerSliderProps {
  products: Product[];
  navigate: (route: AppRoute) => void;
}

export function HeroBannerSlider({ products, navigate }: HeroBannerSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const pointerStartX = useRef<number | null>(null);
  const pointerStartY = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const swipeMovedRef = useRef(false);

  const slides = useMemo<HeroSlide[]>(() => {
    const byCategory: Record<SliderCategorySlug, HeroSlide[]> = {
      perfumes: [...FLAGSHIP_PERFUME_SLIDES],
      watches: [],
      bags: [],
      decor: [DECOR_BOARD_SLIDE],
    };

    const seenUrlsByCat: Record<SliderCategorySlug, Set<string>> = {
      perfumes: new Set(FLAGSHIP_PERFUME_SLIDES.map((s) => s.image)),
      watches: new Set(),
      bags: new Set(),
      decor: new Set([DECOR_BOARD_SLIDE.image]),
    };

    const priorityPerfumeSlugs = new Set(['rashid-gold', 'oud']);
    const featuredNewPerfumeSlides: HeroSlide[] = [];
    const regularByCategory: Record<SliderCategorySlug, HeroSlide[]> = {
      perfumes: [],
      watches: [],
      bags: [],
      decor: [],
    };

    for (const product of products) {
      const cat = product.category_slug as SliderCategorySlug;
      if (!SLIDER_CATEGORY_ORDER.includes(cat)) continue;

      const isComingSoon = isComingSoonProduct(product);
      const isStudioShot = isComingSoon || priorityPerfumeSlugs.has(product.slug.toLowerCase());
      const urls =
        product.images && product.images.length > 0
          ? product.images.map((img) => img.image_url).filter(Boolean)
          : [product.primary_image].filter(Boolean);

      urls.forEach((imgUrl, imgIdx) => {
        if (seenUrlsByCat[cat].has(imgUrl)) return;
        seenUrlsByCat[cat].add(imgUrl);

        const slide: HeroSlide = {
          id: `${cat}-${product.id}-${imgIdx}`,
          categorySlug: cat,
          title: product.name,
          categoryLabel: `${SLIDER_CATEGORY_LABELS[cat]} · ${product.brand || 'House of Rashid'}`,
          tagline: product.short_description,
          priceLabel: isComingSoon
            ? `Coming Soon · ${formatPKR(product.price)}${
                product.discount_percent > 0 ? ` (-${product.discount_percent}%)` : ''
              }`
            : formatPKR(product.price),
          route: { page: 'product', slug: product.slug },
          ctaLabel: isComingSoon ? 'Coming Soon' : 'View Piece',
          image: imgUrl,
          alt: `${product.name} — ${SLIDER_CATEGORY_LABELS[cat]} photo ${imgIdx + 1}`,
          isComingSoon,
          isStudioShot,
        };

        if (cat === 'perfumes' && isStudioShot && imgIdx === 0) {
          featuredNewPerfumeSlides.push(slide);
        } else {
          regularByCategory[cat].push(slide);
        }
      });
    }

    byCategory.perfumes.push(...featuredNewPerfumeSlides, ...regularByCategory.perfumes);
    byCategory.watches.push(...regularByCategory.watches);
    byCategory.bags.push(...regularByCategory.bags);
    byCategory.decor.push(...regularByCategory.decor);

    return SLIDER_CATEGORY_ORDER.flatMap((slug) => byCategory[slug]);
  }, [products]);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;

  useEffect(() => {
    if (paused || isDragging || slides.length <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, isDragging, slides.length]);

  function handlePrev() {
    if (slides.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function handleNext() {
    if (slides.length === 0) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }

  function jumpToCategory(slug: SliderCategorySlug) {
    const idx = slides.findIndex((s) => s.categorySlug === slug);
    if (idx >= 0) setActiveIndex(idx);
  }

  const categoryStartIndices = useMemo(() => {
    const map: Partial<Record<SliderCategorySlug, number>> = {};
    SLIDER_CATEGORY_ORDER.forEach((slug) => {
      const idx = slides.findIndex((s) => s.categorySlug === slug);
      if (idx >= 0) map[slug] = idx;
    });
    return map;
  }, [slides]);

  const activeSlide = slides[safeIndex] || FLAGSHIP_PERFUME_SLIDES[0];

  function beginDrag(clientX: number, clientY: number, pointerId?: number) {
    pointerStartX.current = clientX;
    pointerStartY.current = clientY;
    pointerIdRef.current = pointerId ?? null;
    swipeMovedRef.current = false;
    setIsDragging(true);
    setDragOffset(0);
  }

  function moveDrag(clientX: number, clientY: number) {
    if (pointerStartX.current === null || pointerStartY.current === null) return;
    const dx = clientX - pointerStartX.current;
    const dy = clientY - pointerStartY.current;
    if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
      swipeMovedRef.current = true;
      setDragOffset(Math.max(-180, Math.min(180, dx)));
    }
  }

  function endDrag(clientX?: number) {
    if (pointerStartX.current === null) {
      setIsDragging(false);
      setDragOffset(0);
      return;
    }
    const finalDelta =
      typeof clientX === 'number' ? clientX - pointerStartX.current : dragOffset;
    pointerStartX.current = null;
    pointerStartY.current = null;
    pointerIdRef.current = null;
    setIsDragging(false);
    setDragOffset(0);

    if (Math.abs(finalDelta) >= 40) {
      if (finalDelta > 0) handlePrev();
      else handleNext();
    }
    window.setTimeout(() => {
      swipeMovedRef.current = false;
    }, 60);
  }

  return (
    <section
      aria-label="Product showcase slider across Perfumes, Watches, Bags, and Decor"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        if (isDragging) endDrag();
      }}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNext();
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('a, button')) return;
        beginDrag(e.clientX, e.clientY, e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!isDragging || (pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current)) return;
        moveDrag(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (!isDragging) return;
        endDrag(e.clientX);
      }}
      onPointerCancel={() => {
        if (isDragging) endDrag();
      }}
      className="relative w-full h-[460px] sm:h-[540px] md:h-[600px] lg:h-[660px] bg-[#090605] border-b border-[#C49A59]/30 overflow-hidden group select-none touch-pan-y cursor-grab active:cursor-grabbing"
    >
      {/* Background Photo Track (All Product Photos Ordered: Perfumes -> Watches -> Bags -> Decor) */}
      <div
        className={`flex h-full ${isDragging ? '' : 'transition-transform duration-500 ease-out'}`}
        style={{
          transform: `translate3d(calc(-${safeIndex * 100}% + ${dragOffset}px), 0, 0)`,
        }}
      >
        {slides.map((slide, idx) => {
          const nearActive =
            Math.abs(idx - safeIndex) <= 2 ||
            (safeIndex === 0 && idx === slides.length - 1) ||
            (safeIndex === slides.length - 1 && idx === 0);
          return (
            <div
              key={slide.id}
              className={`w-full h-full shrink-0 relative ${
                slide.isStudioShot ? 'bg-white' : 'bg-[#090605]'
              }`}
            >
              <img
                src={slide.image}
                alt={slide.alt}
                width={1600}
                height={900}
                draggable={false}
                loading={idx === 0 || nearActive ? 'eager' : 'lazy'}
                decoding={idx === 0 ? 'sync' : 'async'}
                fetchPriority={idx === 0 ? 'high' : 'low'}
                referrerPolicy="no-referrer"
                className={`w-full h-full ${
                  slide.isStudioShot
                    ? 'object-contain object-center p-6 sm:p-10 md:p-12 pb-20 sm:pb-24'
                    : `object-cover ${
                        slide.categorySlug === 'bags'
                          ? 'object-[50%_20%] sm:object-[65%_22%]'
                          : 'object-center sm:object-[68%_center]'
                      }`
                }`}
              />
              {slide.isComingSoon && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[#090605]/55 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center"
                >
                  <span className="px-6 py-2.5 border border-[#C49A59]/80 bg-[#090605]/80 text-[#DFBA7C] font-serif text-lg sm:text-2xl tracking-[0.26em] uppercase">
                    Coming Soon
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle Gradient Scrims for Legibility Without Dimming Photography */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#090605]/75 via-[#090605]/25 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#090605]/45 via-transparent to-[#090605]/75"
      />

      {/* Minimal Luxury Front-Layer Lockup */}
      <div className="absolute inset-0 z-10 flex items-end pointer-events-none">
        <div className="w-full max-w-[1360px] mx-auto px-12 sm:px-16 lg:px-20 pb-16 sm:pb-20 pt-24">
          <div className="max-w-md space-y-2 sm:space-y-3 pointer-events-auto">
            <p className="font-sans text-[10px] sm:text-[11px] font-medium tracking-[0.26em] uppercase text-[#C49A59]">
              {SLIDER_CATEGORY_LABELS[activeSlide.categorySlug]}
              {activeSlide.priceLabel ? ` · ${activeSlide.priceLabel}` : ''}
            </p>

            <h1
              style={{ textWrap: 'balance' }}
              className="font-serif text-2xl sm:text-4xl lg:text-[44px] font-medium tracking-tight text-[#F7F0E6] leading-[1.12] line-clamp-2"
            >
              {activeSlide.title}
            </h1>

            <div className="pt-1.5 sm:pt-2">
              <a
                href={routeToPath(activeSlide.route)}
                onClick={(e) => {
                  if (swipeMovedRef.current) {
                    e.preventDefault();
                    return;
                  }
                  handleLinkClick(e, activeSlide.route, navigate);
                }}
                className={`px-5 sm:px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7F0E6] ${
                  activeSlide.isComingSoon
                    ? 'bg-[#130D0A] border border-[#C49A59] text-[#DFBA7C] hover:bg-[#4A1019]'
                    : 'bg-[#C49A59] hover:bg-[#DFBA7C] text-[#130D0A]'
                }`}
              >
                <span>{activeSlide.isComingSoon ? 'Coming Soon' : 'Shop Now'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Previous / Next Controls */}
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous slide"
        className="absolute left-2.5 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 bg-[#130D0A]/55 hover:bg-[#4A1019] border border-[#C49A59]/40 text-[#F7F0E6] flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A59]"
      >
        <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
      </button>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Next slide"
        className="absolute right-2.5 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 bg-[#130D0A]/55 hover:bg-[#4A1019] border border-[#C49A59]/40 text-[#F7F0E6] flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A59]"
      >
        <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
      </button>

      {/* Minimal Bottom Ordered Category Switcher: Perfumes · Watches · Bags · Decor */}
      <div className="absolute inset-x-0 bottom-3 sm:bottom-5 z-20 flex items-center justify-center px-3 pointer-events-none">
        <div
          role="tablist"
          aria-label="Slider categories"
          className="pointer-events-auto flex items-center gap-1 sm:gap-2 bg-[#090605]/70 backdrop-blur-sm border border-[#C49A59]/30 px-2.5 sm:px-3.5 py-1.5 overflow-x-auto max-w-full"
        >
          {SLIDER_CATEGORY_ORDER.map((slug) => {
            const isCatActive = activeSlide.categorySlug === slug;
            const hasSlides = categoryStartIndices[slug] !== undefined;
            if (!hasSlides) return null;
            return (
              <button
                key={slug}
                type="button"
                role="tab"
                aria-selected={isCatActive}
                onClick={() => jumpToCategory(slug)}
                className={`px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-medium tracking-[0.16em] uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isCatActive
                    ? 'bg-[#C49A59] text-[#130D0A] font-semibold'
                    : 'text-[#F7F0E6]/75 hover:text-[#DFBA7C]'
                }`}
              >
                {SLIDER_CATEGORY_LABELS[slug]}
              </button>
            );
          })}

          <span
            aria-live="polite"
            className="hidden sm:inline-block pl-2 ml-1 border-l border-[#C49A59]/30 text-[10px] text-[#DFBA7C] tabular-nums whitespace-nowrap shrink-0"
          >
            {safeIndex + 1} / {slides.length}
          </span>
        </div>
      </div>
    </section>
  );
}

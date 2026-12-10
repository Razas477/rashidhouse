import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AppRoute } from '../types';
import royalRidgeBanner from '../assets/images/hero_banner_royal_ridge_1796905537916.jpg';
import roseveilBanner from '../assets/images/hero_banner_roseveil_1796905538784.jpg';
import deepEmberBanner from '../assets/images/hero_banner_deep_ember_1796905537890.jpg';
import sharpHorizonBanner from '../assets/images/hero_banner_sharp_horizon_1796905538475.jpg';
import prismDewBanner from '../assets/images/hero_banner_prism_dew_1796905538569.jpg';

export interface HeroSlide {
  id: string;
  title: string;
  categoryLabel: string;
  tagline: string;
  slug: string;
  image: string;
  alt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'royal-ridge',
    title: 'Royal Ridge',
    categoryLabel: 'Men · Eau de Parfum',
    tagline: 'The Essence of Royalty',
    slug: 'royal-ridge',
    image: royalRidgeBanner,
    alt: 'House of Rashid Royal Ridge Men Eau de Parfum bottle on black marble',
  },
  {
    id: 'roseveil',
    title: 'Roseveil',
    categoryLabel: 'Women · Eau de Parfum',
    tagline: 'An Expression of Elegance',
    slug: 'roseveil',
    image: roseveilBanner,
    alt: 'House of Rashid Roseveil frosted crimson perfume bottle with rose petals',
  },
  {
    id: 'deep-ember',
    title: 'Deep Ember',
    categoryLabel: 'Unisex · Extrait de Parfum',
    tagline: 'Elegance That Leaves a Lasting Impression',
    slug: 'deep-ember',
    image: deepEmberBanner,
    alt: 'House of Rashid Deep Ember rose glass perfume bottle and gift cylinder',
  },
  {
    id: 'sharp-horizon',
    title: 'Sharp Horizon',
    categoryLabel: 'Unisex · Eau de Parfum',
    tagline: 'Define Your Signature',
    slug: 'sharp-horizon',
    image: sharpHorizonBanner,
    alt: 'House of Rashid Sharp Horizon midnight cobalt perfume bottle',
  },
  {
    id: 'prism-dew',
    title: 'Prism Dew',
    categoryLabel: 'Unisex · Eau de Parfum',
    tagline: 'Discover Your Natural Elegance',
    slug: 'prism-dew',
    image: prismDewBanner,
    alt: 'House of Rashid Prism Dew emerald frosted perfume bottle with botanical leaves',
  },
];

interface HeroBannerSliderProps {
  navigate: (route: AppRoute) => void;
}

export function HeroBannerSlider({ navigate }: HeroBannerSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused]);

  function handlePrev() {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }

  function handleNext() {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  }

  const activeSlide = HERO_SLIDES[activeIndex] || HERO_SLIDES[0];

  return (
    <section
      aria-label="Signature fragrance slider"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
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
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) < 40) return;
        if (delta > 0) handlePrev();
        else handleNext();
      }}
      className="relative w-full h-[470px] sm:h-[540px] md:h-[600px] lg:h-[680px] xl:h-[740px] bg-[#090605] border-b border-[#C49A59]/30 overflow-hidden group select-none"
    >
      {/* Clean Background Images Track (No Baked-In Left Text) */}
      <div
        className="flex h-full transition-transform duration-700 ease-out"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={slide.id}
            className="w-full h-full shrink-0 relative bg-[#090605]"
          >
            <img
              src={slide.image}
              alt={slide.alt}
              loading={idx === 0 ? 'eager' : 'lazy'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[74%_center] sm:object-center"
            />
          </div>
        ))}
      </div>

      {/* Measured Gradient Scrim for Left Typography + Transparent Top Navbar Readability */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#090605]/80 via-[#090605]/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#090605]/45 via-transparent to-[#090605]/55"
      />

      {/* Consistent Uniform Front-Layer Typography & Interactive Shop Now Button */}
      <div className="absolute inset-0 z-10 flex items-center pointer-events-none">
        <div className="w-full max-w-[1360px] mx-auto px-6 sm:px-10 lg:px-14 pt-20 sm:pt-24 pb-16 sm:pb-20">
          <div className="max-w-md sm:max-w-lg space-y-2.5 sm:space-y-4 pointer-events-auto">
            <p className="font-sans text-[11px] sm:text-xs font-medium tracking-[0.28em] uppercase text-[#C49A59]">
              House of Rashid
            </p>

            <h1
              style={{ textWrap: 'balance' }}
              className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#F7F0E6] leading-[1.06]"
            >
              {activeSlide.title}
            </h1>

            <p className="font-sans text-xs sm:text-sm font-medium tracking-[0.22em] uppercase text-[#F7F0E6]/85">
              {activeSlide.categoryLabel}
            </p>

            <p className="font-serif italic text-base sm:text-xl text-[#DFBA7C] leading-snug max-w-md pt-0.5">
              {activeSlide.tagline}
            </p>

            <div className="pt-2 sm:pt-3">
              <button
                type="button"
                onClick={() => navigate({ page: 'product', slug: activeSlide.slug })}
                className="px-6 sm:px-8 py-3 bg-[#C49A59] hover:bg-[#DFBA7C] text-[#130D0A] text-xs font-semibold uppercase tracking-[0.2em] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7F0E6]"
              >
                <span>Shop Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Previous / Next Controls */}
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous fragrance banner"
        className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 bg-[#130D0A]/65 hover:bg-[#4A1019] border border-[#C49A59]/45 text-[#F7F0E6] flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A59]"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Next fragrance banner"
        className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 bg-[#130D0A]/65 hover:bg-[#4A1019] border border-[#C49A59]/45 text-[#F7F0E6] flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A59]"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Bottom Slide Switcher */}
      <div className="absolute inset-x-0 bottom-3 sm:bottom-5 z-20 flex items-center justify-center px-4 pointer-events-none">
        <div
          role="tablist"
          aria-label="Choose fragrance slide"
          className="pointer-events-auto flex items-center gap-2 sm:gap-3 bg-[#090605]/70 backdrop-blur-sm border border-[#C49A59]/30 px-3 py-2"
        >
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`View ${slide.title}`}
                onClick={() => setActiveIndex(idx)}
                className="group/dot flex items-center gap-2 py-1 px-1 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C49A59]"
              >
                <span
                  className={`block h-1 transition-all duration-300 ${
                    isActive
                      ? 'w-7 sm:w-8 bg-[#C49A59]'
                      : 'w-3 sm:w-4 bg-[#F7F0E6]/40 group-hover/dot:bg-[#F7F0E6]/75'
                  }`}
                />
                <span
                  className={`hidden md:inline text-[11px] font-medium tracking-[0.14em] uppercase transition-colors ${
                    isActive
                      ? 'text-[#C49A59]'
                      : 'text-[#F7F0E6]/70 group-hover/dot:text-[#F7F0E6]'
                  }`}
                >
                  {slide.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Star } from 'lucide-react';
import type { AppRoute, Product, Review } from '../types';
import { ProductCard } from '../components/ProductCard';
import { CinematicCampaign } from '../components/CinematicCampaign';

interface HomePageProps {
  settings: Record<string, string>;
  bestSellers: Product[];
  featuredProducts: Product[];
  reviews: Review[];
  wishlistedIds: number[];
  onToggleWishlist: (id: number) => void;
  onAddToCart: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

export function HomePage({
  settings,
  bestSellers,
  featuredProducts,
  reviews,
  wishlistedIds,
  onToggleWishlist,
  onAddToCart,
  navigate,
}: HomePageProps) {
  const [reviewIdx, setReviewIdx] = useState(0);
  const [runwayPaused, setRunwayPaused] = useState(false);
  const [bannersVisible, setBannersVisible] = useState(false);
  const bannersRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = bannersRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setBannersVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setBannersVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const featuredPerfumes = featuredProducts.filter((p) => p.category_slug === 'perfumes').slice(0, 3);
  const featuredWatches = featuredProducts
    .filter((p) => p.category_slug === 'watches')
    .sort((a, b) => b.id - a.id)
    .slice(0, 4);
  const featuredBags = featuredProducts
    .filter((p) => p.category_slug === 'bags')
    .sort((a, b) => b.id - a.id)
    .slice(0, 4);

  const activeReview = reviews[reviewIdx] || reviews[0];
  const runwayItems = bestSellers.length > 0 ? [...bestSellers, ...bestSellers] : [];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative bg-[#130D0A] text-[#F7F0E6] overflow-hidden border-b border-[#C49A59]/25">
        <img
          src="/assets/images/showcase-hero.jpg"
          alt="House of Rashid luxury perfume campaign"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-black/30 bg-gradient-to-r from-[#090605]/95 via-[#090605]/75 to-[#090605]/45" />

        <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs tracking-[0.24em] uppercase text-[#C49A59]">
              House of Rashid · Signature Atelier
            </p>
            <h1 className="font-['Playfair_Display',serif] text-4xl sm:text-5xl lg:text-6xl font-bold italic no-underline leading-[1.08] text-[#F7F0E6] [text-wrap:balance]">
              {settings.hero_headline || 'Discover the Art of Fragrance'}
            </h1>
            <p className="text-base sm:text-lg text-[#F7F0E6]/85 leading-relaxed max-w-xl">
              {settings.hero_subtitle || 'Premium Perfumes. Timeless Elegance.'}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => navigate({ page: 'perfumes' })}
                className="px-7 py-3.5 bg-[#9d7439] text-[#130D0A] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#DFBA7C] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span className="font-['Arial',sans-serif] font-bold">Shop Perfumes</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'watches' })}
                className="px-7 py-3.5 border border-[#F7F0E6]/40 text-[#F7F0E6] text-xs font-semibold uppercase tracking-[0.16em] hover:border-[#C49A59] hover:text-[#C49A59] transition-colors whitespace-nowrap"
              >
                Discover Our Collection
              </button>
            </div>
          </div>

          {/* Right Foreground Bottle Showcase featuring real House of Rashid flacons */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <button
              type="button"
              onClick={() => navigate({ page: 'product', slug: 'deep-ember' })}
              className="group relative w-full max-w-md aspect-[4/3] border border-[#C49A59]/40 bg-[#130D0A] overflow-hidden shadow-2xl text-left"
            >
              <img
                src="/assets/aistudio/image_8f55f7f1.png"
                alt="Deep Ember by House of Rashid"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 pointer-events-none bg-black/25 bg-gradient-to-t from-black/85 via-black/20 to-black/20" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090605] via-[#090605]/75 to-transparent p-4 flex items-end justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#C49A59]">
                    Flagship Release
                  </p>
                  <p className="font-serif text-lg text-[#F7F0E6]">Deep Ember Extrait</p>
                </div>
                <span className="text-xs text-[#C49A59] group-hover:translate-x-1 transition-transform">
                  Explore →
                </span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Our Best Sellers (Continuous Left-to-Right Product Runway) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="flex-1 flex items-center justify-center sm:justify-start gap-5">
            <div>
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#4A1019] mb-1">
                Signature Fragrances · Left-to-Right Runway
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#130D0A]">
                Our Best Sellers
              </h2>
            </div>
            <span className="hidden md:block h-px flex-1 max-w-[200px] bg-gradient-to-r from-[#C49A59]/70 to-transparent" />
          </div>

          <button
            type="button"
            onClick={() => setRunwayPaused((p) => !p)}
            className="self-center sm:self-auto px-4 py-2 border border-[#130D0A]/20 bg-white text-xs font-medium uppercase tracking-wider text-[#130D0A] hover:border-[#4A1019] hover:text-[#4A1019] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {runwayPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{runwayPaused ? 'Resume Runway' : 'Pause Runway'}</span>
          </button>
        </div>

        <div className="product-ltr-viewport py-2">
          <div className={`product-ltr-track ${runwayPaused ? 'is-paused' : ''}`}>
            {runwayItems.map((product, idx) => (
              <div key={`${product.id}-${idx}`} className="w-[252px] sm:w-[264px] shrink-0">
                <ProductCard
                  product={product}
                  isWishlisted={wishlistedIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  navigate={navigate}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Category Banners (Perfumes, Timeless Watches, Elegant Bags) */}
      <section
        ref={bannersRef}
        className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6 overflow-x-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div
            className={`relative h-72 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-left ${
              bannersVisible ? 'is-visible' : ''
            }`}
          >
            <img
              src="/assets/images/showcase-watch-banner.jpg"
              alt="Timeless Watches"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/25 bg-gradient-to-r from-[#090605]/95 via-[#090605]/75 to-black/20" />
            <div className="absolute inset-0 p-7 flex flex-col justify-center items-start text-[#F7F0E6]">
              <h3 className="font-serif text-3xl font-semibold mb-1">Timeless Watches</h3>
              <p className="text-sm text-[#F7F0E6]/80 mb-5">For Every Moment</p>
              <button
                type="button"
                onClick={() => navigate({ page: 'watches' })}
                className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] inline-flex items-center gap-1.5"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className={`relative h-72 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-right ${
              bannersVisible ? 'is-visible' : ''
            }`}
          >
            <img
              src="/assets/images/showcase-bag-banner.jpg"
              alt="Elegant Bags"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/25 bg-gradient-to-r from-[#090605]/95 via-[#090605]/75 to-black/20" />
            <div className="absolute inset-0 p-7 flex flex-col justify-center items-start text-[#F7F0E6]">
              <h3 className="font-serif text-3xl font-semibold mb-1">Elegant Bags</h3>
              <p className="text-sm text-[#F7F0E6]/80 mb-5">Carry Your Style</p>
              <button
                type="button"
                onClick={() => navigate({ page: 'bags' })}
                className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] inline-flex items-center gap-1.5"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div
          className={`relative h-56 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-fade ${
            bannersVisible ? 'is-visible' : ''
          }`}
        >
          <img
            src="/assets/aistudio/image_1e31980a.png"
            alt="Signature Perfumes"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-70 transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-black/30 bg-gradient-to-r from-[#090605]/95 via-[#090605]/80 to-black/25" />
          <div className="absolute inset-0 p-7 sm:p-10 flex flex-col justify-center items-start text-[#F7F0E6]">
            <p className="text-xs tracking-[0.2em] uppercase text-[#C49A59] mb-1">
              Eau de Parfum Collection
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-semibold mb-4">
              Deep Ember · Sharp Horizon · Roseveil · Prism Dew · Royal Ridge
            </h3>
            <button
              type="button"
              onClick={() => navigate({ page: 'perfumes' })}
              className="px-6 py-2.5 bg-[#4A1019] border border-[#C49A59]/50 text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#C49A59] hover:text-[#130D0A] transition-colors inline-flex items-center gap-1.5"
            >
              <span>Explore Perfumes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 16:9 Black Video Showcase Placeholder */}
      <CinematicCampaign videoUrl={settings.campaign_video_url} />

      {/* Featured Perfumes, Watches & Bags */}
      <section className="bg-white/60 border-b border-[#130D0A]/10 py-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div>
            <div className="flex items-end justify-between mb-7">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">Maison Highlights</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Featured Perfumes</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'perfumes' })}
                className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline"
              >
                View All Perfumes
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {featuredPerfumes.map((p, idx) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishlistedIds.includes(p.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  navigate={navigate}
                  animateIndex={idx}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between mb-7">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">Horology New Arrivals</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Timeless Watches</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'watches' })}
                className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline"
              >
                View All Watches
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredWatches.map((p, idx) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishlistedIds.includes(p.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  navigate={navigate}
                  animateIndex={idx}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between mb-7">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">Leather Atelier</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Elegant Bags</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'bags' })}
                className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline"
              >
                View All Bags
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredBags.map((p, idx) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishlistedIds.includes(p.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  navigate={navigate}
                  animateIndex={idx}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Brand Story & What Our Customers Say */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-white border border-[#130D0A]/10 grid grid-cols-1 sm:grid-cols-2 overflow-hidden">
            <div className="p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.2em] uppercase text-[#4A1019]">Our Story</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#130D0A]">
                  A Legacy of Luxury Since Day One
                </h2>
                <p className="text-sm text-[#130D0A]/75 leading-relaxed">
                  At House of Rashid, we believe in more than just products — we believe in a lifestyle of elegance, confidence, and enduring craftsmanship.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'about' })}
                  className="px-6 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] transition-colors inline-flex items-center gap-2"
                >
                  <span>Learn More</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="min-h-[260px]">
              <img
                src="/assets/images/showcase-story.jpg"
                alt="House of Rashid flagship boutique"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#130D0A]/10 p-8 flex flex-col justify-between text-center">
            <div className="space-y-4">
              <p className="text-xs tracking-[0.2em] uppercase text-[#4A1019]">
                Patron Reflections
              </p>
              <h2 className="font-serif text-2xl font-semibold">What Our Customers Say</h2>

              {activeReview && (
                <div className="py-4 space-y-4">
                  <p className="text-sm sm:text-base text-[#130D0A]/80 italic leading-relaxed">
                    “{activeReview.comment}”
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    {activeReview.reviewer_name.toLowerCase().includes('ayesha') ? (
                      <img
                        src="/assets/images/showcase-avatar.jpg"
                        alt={activeReview.reviewer_name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-[#C49A59]"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#4A1019] text-[#F7F0E6] font-serif font-semibold flex items-center justify-center">
                        {activeReview.reviewer_name.charAt(0)}
                      </div>
                    )}
                    <div className="text-left">
                      <p className="text-sm font-semibold text-[#130D0A]">
                        {activeReview.reviewer_name}
                      </p>
                      <p className="text-xs text-[#130D0A]/60">{activeReview.reviewer_city}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    {Array.from({ length: activeReview.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#C49A59] text-[#C49A59]" />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#130D0A]/10 flex items-center justify-between text-xs text-[#130D0A]/65">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous review"
                  onClick={() =>
                    setReviewIdx((i) => (reviews.length ? (i - 1 + reviews.length) % reviews.length : 0))
                  }
                  className="p-1.5 border border-[#130D0A]/15 hover:border-[#4A1019]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next review"
                  onClick={() =>
                    setReviewIdx((i) => (reviews.length ? (i + 1) % reviews.length : 0))
                  }
                  className="p-1.5 border border-[#130D0A]/15 hover:border-[#4A1019]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'track' })}
                className="text-[#4A1019] font-semibold hover:underline"
              >
                Track Your Order
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

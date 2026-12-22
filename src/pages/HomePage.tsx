import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Star } from 'lucide-react';
import type { AppRoute, Product, Review } from '../types';
import { ProductCard } from '../components/ProductCard';
import { CustomDecorBanner } from '../components/CustomDecorBanner';
import { CinematicCampaign } from '../components/CinematicCampaign';
import { HeroBannerSlider } from '../components/HeroBannerSlider';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { CATEGORY_CIRCLES, HOME_SECTION_ORDER, type HomeSectionId } from '../data/storefrontLayout';
import { isComingSoonProduct } from '../data/catalog';

interface HomePageProps {
  settings: Record<string, string>;
  allProducts: Product[];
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
  allProducts,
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

  const featuredPerfumes = featuredProducts
    .filter((p) => p.category_slug === 'perfumes')
    .slice(0, 8);
  const featuredWatches = featuredProducts
    .filter((p) => p.category_slug === 'watches')
    .sort((a, b) => b.id - a.id)
    .slice(0, 4);
  const featuredBags = featuredProducts
    .filter((p) => p.category_slug === 'bags')
    .sort((a, b) => b.id - a.id)
    .slice(0, 4);
  const featuredDecor = allProducts
    .filter((p) => p.category_slug === 'decor')
    .sort((a, b) => b.id - a.id)
    .slice(0, 6);

  const activeReview = reviews[reviewIdx] || reviews[0];
  const comingSoonPerfumes = allProducts.filter(
    (p) => p.category_slug === 'perfumes' && isComingSoonProduct(p)
  );
  const runwayBase = [
    ...bestSellers,
    ...comingSoonPerfumes.filter((cs) => !bestSellers.some((b) => b.id === cs.id)),
  ];
  const runwayItems = runwayBase.length > 0 ? [...runwayBase, ...runwayBase] : [];

  function renderSection(sectionId: HomeSectionId) {
    switch (sectionId) {
      case 'hero-slider':
        return <HeroBannerSlider key="hero-slider" products={allProducts} navigate={navigate} />;

      case 'category-circles':
        return (
          <section
            key="category-circles"
            aria-label="Shop by category"
            className="bg-white/75 border-b border-[#130D0A]/10 py-8 sm:py-11"
          >
            <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
              <div className="text-center mb-6 sm:mb-8">
                <p className="text-[11px] tracking-[0.22em] uppercase text-[#4A1019] mb-1">
                  Explore Collections
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#130D0A]">
                  Shop by Category
                </h2>
              </div>

              <div className="grid grid-cols-4 gap-3 sm:gap-8 max-w-4xl mx-auto">
                {CATEGORY_CIRCLES.map((cat) => (
                  <a
                    key={cat.slug}
                    href={routeToPath(cat.route)}
                    onClick={(e) => handleLinkClick(e, cat.route, navigate)}
                    className="group flex flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A1019]"
                  >
                    <div className="w-[68px] h-[68px] sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full overflow-hidden border-2 border-[#C49A59]/55 ring-4 ring-[#FAF5EE] bg-[#130D0A] shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:border-[#4A1019]">
                      <img
                        src={cat.image}
                        alt={cat.label}
                        width={200}
                        height={200}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="mt-2.5 sm:mt-3 font-serif text-xs sm:text-base font-semibold text-[#130D0A] group-hover:text-[#4A1019] transition-colors whitespace-nowrap">
                      {cat.label}
                    </span>
                    <span className="hidden sm:block text-[11px] text-[#130D0A]/60 mt-0.5">
                      {cat.subtitle}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        );

      case 'best-sellers':
        return (
          <section key="best-sellers" className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
              <div className="flex-1 flex items-center justify-center sm:justify-start gap-5">
                <div>
                  <p className="text-[11px] tracking-[0.22em] uppercase text-[#4A1019] mb-1">
                    Signature Fragrances · Left-to-Right Runway
                  </p>
                  <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#130D0A]">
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
                  <div key={`${product.id}-${idx}`} className="w-[215px] sm:w-[264px] shrink-0">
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
        );

      case 'editorial-banners':
        return (
          <section
            key="editorial-banners"
            ref={bannersRef}
            className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 space-y-5 sm:space-y-6 overflow-x-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
              <div
                className={`relative h-64 sm:h-72 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-left ${
                  bannersVisible ? 'is-visible' : ''
                }`}
              >
                <img
                  src="/assets/images/showcase-watch-banner.jpg"
                  alt="Timeless Watches"
                  loading="lazy"
                  decoding="async"
                  width={800}
                  height={450}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/25 bg-gradient-to-r from-[#090605]/95 via-[#090605]/75 to-black/20" />
                <div className="absolute inset-0 p-6 sm:p-7 flex flex-col justify-center items-start text-[#F7F0E6]">
                  <h3 className="font-serif text-2xl sm:text-3xl font-semibold mb-1">Timeless Watches</h3>
                  <p className="text-sm text-[#F7F0E6]/80 mb-5">For Every Moment</p>
                  <a
                    href={routeToPath({ page: 'watches' })}
                    onClick={(e) => handleLinkClick(e, { page: 'watches' }, navigate)}
                    className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] inline-flex items-center gap-1.5"
                  >
                    <span>Explore Collection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div
                className={`relative h-64 sm:h-72 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-right ${
                  bannersVisible ? 'is-visible' : ''
                }`}
              >
                <img
                  src="/assets/bags/knot-handle-navy-bag.jpg"
                  alt="Elegant Bags"
                  loading="lazy"
                  decoding="async"
                  width={800}
                  height={450}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/25 bg-gradient-to-r from-[#090605]/95 via-[#090605]/75 to-black/20" />
                <div className="absolute inset-0 p-6 sm:p-7 flex flex-col justify-center items-start text-[#F7F0E6]">
                  <h3 className="font-serif text-2xl sm:text-3xl font-semibold mb-1">Elegant Bags</h3>
                  <p className="text-sm text-[#F7F0E6]/80 mb-5">Carry Your Style</p>
                  <a
                    href={routeToPath({ page: 'bags' })}
                    onClick={(e) => handleLinkClick(e, { page: 'bags' }, navigate)}
                    className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] inline-flex items-center gap-1.5"
                  >
                    <span>Explore Collection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
              <div
                className={`relative h-56 sm:h-64 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-fade ${
                  bannersVisible ? 'is-visible' : ''
                }`}
              >
                <img
                  src="/assets/perfumes/sharp-horizon-set.jpg"
                  alt="Signature Perfumes"
                  loading="lazy"
                  decoding="async"
                  width={1200}
                  height={400}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-70 transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/30 bg-gradient-to-r from-[#090605]/95 via-[#090605]/80 to-black/25" />
                <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-center items-start text-[#F7F0E6]">
                  <p className="text-xs tracking-[0.2em] uppercase text-[#C49A59] mb-1">
                    Eau de Parfum Collection
                  </p>
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold mb-4">
                    Deep Ember · Sharp Horizon · Roseveil · Prism Dew · Royal Ridge
                  </h3>
                  <a
                    href={routeToPath({ page: 'perfumes' })}
                    onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
                    className="px-5 py-2.5 bg-[#4A1019] border border-[#C49A59]/50 text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#C49A59] hover:text-[#130D0A] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>Explore Perfumes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div
                className={`relative h-56 sm:h-64 bg-[#130D0A] overflow-hidden border border-[#C49A59]/25 group banner-reveal-fade ${
                  bannersVisible ? 'is-visible' : ''
                }`}
              >
                <img
                  src="/assets/decor/rashid-board.jpg"
                  alt="House of Rashid Signature Decor Board"
                  loading="lazy"
                  decoding="async"
                  width={1200}
                  height={675}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/30 bg-gradient-to-r from-[#090605]/95 via-[#090605]/75 to-black/20" />
                <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-center items-start text-[#F7F0E6]">
                  <p className="text-xs tracking-[0.2em] uppercase text-[#C49A59] mb-1">
                    Bespoke Decor Showcase
                  </p>
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold mb-4">
                    3D Acrylic Wall Art, Signboards &amp; Bespoke Clocks
                  </h3>
                  <a
                    href={routeToPath({ page: 'decor' })}
                    onClick={(e) => handleLinkClick(e, { page: 'decor' }, navigate)}
                    className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>Explore Decor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </section>
        );

      case 'campaign-video':
        return <CinematicCampaign key="campaign-video" videoUrl={settings.campaign_video_url} />;

      case 'featured-collections':
        return (
          <section key="featured-collections" className="bg-white/60 border-b border-[#130D0A]/10 py-12 sm:py-16">
            <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-14">
              <div>
                <div className="flex items-end justify-between mb-5 sm:mb-7">
                  <div>
                    <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">Maison Highlights</p>
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Featured Perfumes</h2>
                  </div>
                  <a
                    href={routeToPath({ page: 'perfumes' })}
                    onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
                    className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline whitespace-nowrap"
                  >
                    View All Perfumes
                  </a>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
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
                <div className="flex items-end justify-between mb-5 sm:mb-7">
                  <div>
                    <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">Horology New Arrivals</p>
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Timeless Watches</h2>
                  </div>
                  <a
                    href={routeToPath({ page: 'watches' })}
                    onClick={(e) => handleLinkClick(e, { page: 'watches' }, navigate)}
                    className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline whitespace-nowrap"
                  >
                    View All Watches
                  </a>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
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
                <div className="flex items-end justify-between mb-5 sm:mb-7">
                  <div>
                    <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">Leather Atelier</p>
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Elegant Bags</h2>
                  </div>
                  <a
                    href={routeToPath({ page: 'bags' })}
                    onClick={(e) => handleLinkClick(e, { page: 'bags' }, navigate)}
                    className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline whitespace-nowrap"
                  >
                    View All Bags
                  </a>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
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

              {featuredDecor.length > 0 && (
                <div>
                  <div className="flex items-end justify-between mb-5 sm:mb-7">
                    <div>
                      <p className="text-xs tracking-[0.18em] uppercase text-[#4A1019]">
                        3D Acrylic Wall Art, Signboards &amp; Clocks
                      </p>
                      <h2 className="font-serif text-2xl sm:text-3xl font-semibold">Bespoke Decor</h2>
                    </div>
                    <a
                      href={routeToPath({ page: 'decor' })}
                      onClick={(e) => handleLinkClick(e, { page: 'decor' }, navigate)}
                      className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline whitespace-nowrap"
                    >
                      View All Decor
                    </a>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6">
                    {featuredDecor.map((p, idx) => (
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
                  <div className="mt-6 sm:mt-8">
                    <CustomDecorBanner contactWhatsapp={settings.contact_whatsapp} compact />
                  </div>
                </div>
              )}
            </div>
          </section>
        );

      case 'story-reviews':
        return (
          <section key="story-reviews" className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 bg-white border border-[#130D0A]/10 grid grid-cols-1 sm:grid-cols-2 overflow-hidden">
                <div className="p-7 sm:p-8 flex flex-col justify-between gap-6">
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
                    <a
                      href={routeToPath({ page: 'about' })}
                      onClick={(e) => handleLinkClick(e, { page: 'about' }, navigate)}
                      className="px-6 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] transition-colors inline-flex items-center gap-2"
                    >
                      <span>Learn More</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <div className="min-h-[240px]">
                  <img
                    src="/assets/images/showcase-story.jpg"
                    alt="House of Rashid flagship boutique"
                    loading="lazy"
                    decoding="async"
                    width={600}
                    height={450}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-[#130D0A]/10 p-7 sm:p-8 flex flex-col justify-between text-center">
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
                            loading="lazy"
                            decoding="async"
                            width={44}
                            height={44}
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
                        setReviewIdx((i) =>
                          reviews.length ? (i - 1 + reviews.length) % reviews.length : 0
                        )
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
                  <a
                    href={routeToPath({ page: 'track' })}
                    onClick={(e) => handleLinkClick(e, { page: 'track' }, navigate)}
                    className="text-[#4A1019] font-semibold hover:underline"
                  >
                    Track Your Order
                  </a>
                </div>
              </div>
            </div>
          </section>
        );
    }
  }

  return <div>{HOME_SECTION_ORDER.map((id) => renderSection(id))}</div>;
}

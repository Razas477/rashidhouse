import { useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { AppRoute, Product } from '../types';
import { apiFetch } from '../lib/api';
import { fetchProductsFromFirestore } from '../lib/firebaseStore';
import { queryStaticCatalog } from '../data/catalog';
import { CATEGORY_CIRCLES, type SliderCategorySlug } from '../data/storefrontLayout';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { ProductCard } from '../components/ProductCard';
import { CustomDecorBanner } from '../components/CustomDecorBanner';

interface CollectionPageProps {
  categorySlug: SliderCategorySlug;
  firestoreSeeded?: boolean;
  shopifyActive?: boolean;
  shopifyProducts?: Product[];
  contactWhatsapp?: string;
  wishlistedIds: number[];
  onToggleWishlist: (id: number) => void;
  onAddToCart: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

const CATEGORY_META: Record<
  SliderCategorySlug,
  {
    title: string;
    subtitle: string;
    banner: string;
    subCollections: string[];
  }
> = {
  perfumes: {
    title: 'Perfume Collection',
    subtitle: 'Find Your Signature Scent — Men’s, Women’s & Unisex Extraits',
    banner: '/assets/perfumes/sharp-horizon-set.jpg',
    subCollections: ['All', 'Men', 'Women', 'Unisex', 'Best Sellers', 'New Arrivals'],
  },
  watches: {
    title: 'Watches Collection',
    subtitle: 'Precision in Every Detail — Dress, Automatic & Chronograph Editions',
    banner: '/assets/images/showcase-watch-banner.jpg',
    subCollections: ['All', 'Men', 'Women', 'Premium Watches', 'Casual Watches'],
  },
  bags: {
    title: 'Bags Collection',
    subtitle: 'Carry Your Elegance — Handbags, Totes & Shoulder Bags',
    banner: '/assets/bags/knot-handle-navy-bag.jpg',
    subCollections: ['All', 'Handbags', 'Tote Bags', 'Shoulder Bags'],
  },
  decor: {
    title: 'Decor Showcase',
    subtitle: 'Handcrafted 3D Acrylic Islamic Wall Art, Signboards & Clocks (1 × 2 ft & 2 × 3 ft)',
    banner: '/assets/decor/durood-ibrahimi-gold-board.jpg',
    subCollections: [
      'All',
      '3D Acrylic Wall Art',
      '3D Acrylic Signboards',
      '3D Acrylic Clocks',
      'Wall Boards & Plaques',
      'Tabletop & Trays',
      'Bakhoor & Marble',
    ],
  },
};

export function CollectionPage({
  categorySlug,
  firestoreSeeded,
  shopifyActive,
  shopifyProducts,
  contactWhatsapp,
  wishlistedIds,
  onToggleWishlist,
  onAddToCart,
  navigate,
}: CollectionPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [activeTab, setActiveTab] = useState('All');
  const [gender, setGender] = useState('');
  const [brand, setBrand] = useState('');
  const [family, setFamily] = useState('');
  const [watchStyle, setWatchStyle] = useState('');
  const [bagType, setBagType] = useState('');
  const [color, setColor] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [sort, setSort] = useState('popular');

  useEffect(() => {
    setActiveTab('All');
    setGender('');
    setBrand('');
    setFamily('');
    setWatchStyle('');
    setBagType('');
    setColor('');
    setPriceRange('');
    setSort('popular');
    setMobileFiltersOpen(false);
  }, [categorySlug]);

  useEffect(() => {
    let ignore = false;
    async function load() {
      setLoading(true);
      let loadedProducts: Product[] = [];

      const filterOpts = {
        category: categorySlug,
        gender: gender || undefined,
        brand: brand || undefined,
        fragrance_family: family || undefined,
        watch_style: watchStyle || undefined,
        bag_type: bagType || undefined,
        color: color || undefined,
        min_price: priceRange === 'mid' ? 10000 : priceRange === 'high' ? 20000 : undefined,
        max_price: priceRange === 'low' ? 10000 : priceRange === 'mid' ? 20000 : undefined,
        sort,
      };

      if (shopifyActive && shopifyProducts && shopifyProducts.length > 0) {
        loadedProducts = shopifyProducts.filter((p) => {
          const inCategory =
            p.category_slug === categorySlug ||
            (p.shopify_collections || []).includes(categorySlug);
          if (!inCategory) return false;
          if (gender && p.gender !== gender) return false;
          if (brand && p.brand !== brand) return false;
          if (family && p.fragrance_family !== family) return false;
          if (watchStyle && p.watch_style !== watchStyle) return false;
          if (bagType && p.bag_type !== bagType) return false;
          if (color && p.color !== color) return false;
          if (priceRange === 'low' && p.price > 10000) return false;
          if (priceRange === 'mid' && (p.price < 10000 || p.price > 20000)) return false;
          if (priceRange === 'high' && p.price < 20000) return false;
          return true;
        });
        if (sort === 'price_asc') {
          loadedProducts.sort((a, b) => a.price - b.price);
        } else if (sort === 'price_desc') {
          loadedProducts.sort((a, b) => b.price - a.price);
        } else if (sort === 'newest') {
          loadedProducts.sort((a, b) => b.is_new_arrival - a.is_new_arrival || b.id - a.id);
        } else {
          loadedProducts.sort(
            (a, b) => b.is_best_seller - a.is_best_seller || b.rating_avg - a.rating_avg || a.id - b.id
          );
        }
      } else if (firestoreSeeded) {
        try {
          loadedProducts = await fetchProductsFromFirestore(filterOpts);
        } catch {
          loadedProducts = [];
        }

        const existingSlugs = new Set(loadedProducts.map((p) => p.slug));
        let extraProducts: Product[] = [];
        try {
          const params = new URLSearchParams({ category: categorySlug, sort });
          if (gender) params.set('gender', gender);
          if (brand) params.set('brand', brand);
          if (family) params.set('fragrance_family', family);
          if (watchStyle) params.set('watch_style', watchStyle);
          if (bagType) params.set('bag_type', bagType);
          if (color) params.set('color', color);
          if (priceRange === 'low') params.set('max_price', '10000');
          if (priceRange === 'mid') {
            params.set('min_price', '10000');
            params.set('max_price', '20000');
          }
          if (priceRange === 'high') params.set('min_price', '20000');

          const apiData = await apiFetch<{ products: Product[] }>(`/api/products?${params.toString()}`);
          extraProducts = apiData.products;
        } catch {
          extraProducts = queryStaticCatalog(filterOpts);
        }

        const unseededNew = extraProducts.filter(
          (p) => p.id >= 17 && !existingSlugs.has(p.slug)
        );
        if (unseededNew.length > 0) {
          loadedProducts = [...loadedProducts, ...unseededNew];
        }
        if (sort === 'price_asc') {
          loadedProducts.sort((a, b) => a.price - b.price);
        } else if (sort === 'price_desc') {
          loadedProducts.sort((a, b) => b.price - a.price);
        } else if (sort === 'newest') {
          loadedProducts.sort((a, b) => b.is_new_arrival - a.is_new_arrival || b.id - a.id);
        } else {
          loadedProducts.sort(
            (a, b) => b.is_best_seller - a.is_best_seller || b.rating_avg - a.rating_avg || a.id - b.id
          );
        }
      } else {
        try {
          const params = new URLSearchParams({ category: categorySlug, sort });
          if (gender) params.set('gender', gender);
          if (brand) params.set('brand', brand);
          if (family) params.set('fragrance_family', family);
          if (watchStyle) params.set('watch_style', watchStyle);
          if (bagType) params.set('bag_type', bagType);
          if (color) params.set('color', color);
          if (priceRange === 'low') params.set('max_price', '10000');
          if (priceRange === 'mid') {
            params.set('min_price', '10000');
            params.set('max_price', '20000');
          }
          if (priceRange === 'high') params.set('min_price', '20000');

          const data = await apiFetch<{ products: Product[] }>(`/api/products?${params.toString()}`);
          loadedProducts = data.products;
        } catch {
          loadedProducts = queryStaticCatalog(filterOpts);
        }
      }

      if (!ignore) {
        let filtered = loadedProducts;
        if (activeTab === 'Men' || activeTab === 'Women' || activeTab === 'Unisex') {
          filtered = filtered.filter((p) => p.gender === activeTab);
        } else if (activeTab === 'Best Sellers') {
          filtered = filtered.filter((p) => p.is_best_seller === 1);
        } else if (activeTab === 'New Arrivals') {
          filtered = filtered.filter((p) => p.is_new_arrival === 1);
        } else if (activeTab !== 'All') {
          filtered = filtered.filter(
            (p) => p.sub_collection === activeTab || p.bag_type === activeTab
          );
        }
        setProducts(filtered);
        setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [categorySlug, shopifyActive, shopifyProducts, firestoreSeeded, activeTab, gender, brand, family, watchStyle, bagType, color, priceRange, sort]);

  const meta = CATEGORY_META[categorySlug];

  const activeFilterCount =
    (gender ? 1 : 0) +
    (brand ? 1 : 0) +
    (family ? 1 : 0) +
    (watchStyle ? 1 : 0) +
    (bagType ? 1 : 0) +
    (color ? 1 : 0) +
    (priceRange ? 1 : 0);

  function resetFilters() {
    setGender('');
    setBrand('');
    setFamily('');
    setWatchStyle('');
    setBagType('');
    setColor('');
    setPriceRange('');
    setActiveTab('All');
  }

  function renderFilterControls() {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold">Filter By</h2>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-[#4A1019] hover:underline"
          >
            Clear All
          </button>
        </div>

        {categorySlug !== 'bags' && categorySlug !== 'decor' && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
              Gender
            </p>
            {['', 'Men', 'Women', 'Unisex'].map((g) => (
              <label key={g || 'all'} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="gender"
                  checked={gender === g}
                  onChange={() => setGender(g)}
                  className="accent-[#4A1019]"
                />
                <span>{g || 'All'}</span>
              </label>
            ))}
          </div>
        )}

        <div className="space-y-2 pt-3 border-t border-[#130D0A]/10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
            Price Range (PKR)
          </p>
          {[
            { val: '', label: 'All Prices' },
            { val: 'low', label: 'Under Rs. 10,000' },
            { val: 'mid', label: 'Rs. 10,000 – 20,000' },
            { val: 'high', label: 'Rs. 20,000+' },
          ].map((opt) => (
            <label key={opt.val || 'all'} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="price"
                checked={priceRange === opt.val}
                onChange={() => setPriceRange(opt.val)}
                className="accent-[#4A1019]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        {categorySlug === 'perfumes' && (
          <div className="space-y-2 pt-3 border-t border-[#130D0A]/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
              Fragrance Family
            </p>
            {['', 'Amber', 'Woody', 'Floral', 'Fresh', 'Oriental'].map((f) => (
              <label key={f || 'all'} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="family"
                  checked={family === f}
                  onChange={() => setFamily(f)}
                  className="accent-[#4A1019]"
                />
                <span>{f || 'All Families'}</span>
              </label>
            ))}
          </div>
        )}

        {categorySlug === 'watches' && (
          <div className="space-y-2 pt-3 border-t border-[#130D0A]/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
              Watch Style
            </p>
            {['', 'Dress', 'Automatic', 'Minimalist'].map((s) => (
              <label key={s || 'all'} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="watch_style"
                  checked={watchStyle === s}
                  onChange={() => setWatchStyle(s)}
                  className="accent-[#4A1019]"
                />
                <span>{s || 'All Styles'}</span>
              </label>
            ))}
          </div>
        )}

        {categorySlug === 'bags' && (
          <>
            <div className="space-y-2 pt-3 border-t border-[#130D0A]/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
                Bag Type
              </p>
              {['', 'Handbags', 'Tote Bags', 'Shoulder Bags'].map((bt) => (
                <label key={bt || 'all'} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="bag_type"
                    checked={bagType === bt}
                    onChange={() => setBagType(bt)}
                    className="accent-[#4A1019]"
                  />
                  <span>{bt || 'All Bags'}</span>
                </label>
              ))}
            </div>
            <div className="space-y-2 pt-3 border-t border-[#130D0A]/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
                Color
              </p>
              {['', 'Navy', 'Espresso', 'Taupe', 'Burgundy', 'Black'].map((c) => (
                <label key={c || 'all'} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="color"
                    checked={color === c}
                    onChange={() => setColor(c)}
                    className="accent-[#4A1019]"
                  />
                  <span>{c || 'All Colors'}</span>
                </label>
              ))}
            </div>
          </>
        )}

        <div className="space-y-2 pt-3 border-t border-[#130D0A]/10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/70">
            Brand
          </p>
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            aria-label="Filter by brand"
            className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm bg-[#F7F0E6]"
          >
            <option value="">All Brands</option>
            <option value="Rolex">Rolex</option>
            <option value="Rado">Rado</option>
            <option value="Fitron">Fitron</option>
            <option value="Universe Point">Universe Point</option>
            <option value="Lookworld">Lookworld</option>
            <option value="Victoria Royal">Victoria Royal</option>
            <option value="House of Rashid">House of Rashid</option>
            <option value="House of Rashid Horology">House of Rashid Horology</option>
            <option value="House of Rashid Atelier">House of Rashid Atelier</option>
            <option value="House of Rashid Decor">House of Rashid Decor</option>
          </select>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Compact Category Hero */}
      <section className="relative bg-[#130D0A] text-[#F7F0E6] overflow-hidden border-b border-[#C49A59]/25">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 relative z-10">
          <nav
            aria-label="Breadcrumb"
            className="text-[11px] sm:text-xs tracking-[0.2em] uppercase text-[#C49A59] mb-1.5 flex items-center gap-2"
          >
            <a
              href={routeToPath({ page: 'home' })}
              onClick={(e) => handleLinkClick(e, { page: 'home' }, navigate)}
              className="hover:underline"
            >
              Home
            </a>
            <span aria-hidden="true">·</span>
            <span>{categorySlug}</span>
          </nav>
          <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-semibold mb-1.5 sm:mb-2">
            {meta.title}
          </h1>
          <p className="text-xs sm:text-base text-[#F7F0E6]/80 max-w-2xl">{meta.subtitle}</p>
        </div>
        <img
          src={meta.banner}
          alt={meta.title}
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
      </section>

      {/* Quick Category Switcher Strip (Bilal Mart Style) */}
      <div className="bg-white border-b border-[#130D0A]/10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
          {CATEGORY_CIRCLES.map((cat) => {
            const isCurrent = cat.slug === categorySlug;
            return (
              <a
                key={cat.slug}
                href={routeToPath(cat.route)}
                onClick={(e) => handleLinkClick(e, cat.route, navigate)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isCurrent
                    ? 'bg-[#130D0A] text-[#F7F0E6] border-[#130D0A]'
                    : 'bg-[#FAF5EE] text-[#130D0A] border-[#130D0A]/15 hover:border-[#4A1019]'
                }`}
              >
                <img
                  src={cat.image}
                  alt=""
                  width={20}
                  height={20}
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
                <span>{cat.label}</span>
              </a>
            );
          })}
        </div>
      </div>

      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8">
        {/* Scrollable Sub-Collections + Bilal Mart Compact Mobile Filter/Sort Utility Bar */}
        <div className="space-y-3 pb-4 sm:pb-6 border-b border-[#130D0A]/10">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {meta.subCollections.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-medium tracking-wider uppercase border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab
                    ? 'bg-[#4A1019] text-[#F7F0E6] border-[#4A1019]'
                    : 'bg-white text-[#130D0A] border-[#130D0A]/15 hover:border-[#4A1019]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#130D0A]/20 text-xs font-medium text-[#130D0A] whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#4A1019]" />
                <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>
              <span className="text-xs text-[#130D0A]/65 tabular-nums whitespace-nowrap">
                {products.length} {products.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort products"
              className="bg-white border border-[#130D0A]/20 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium focus:outline-none focus:border-[#4A1019]"
            >
              <option value="popular">Sort: Popularity</option>
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Desktop Sidebar + 2-Per-Row Mobile Grid */}
        <div className="mt-5 sm:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <aside className="hidden lg:block lg:col-span-3 bg-white p-6 border border-[#130D0A]/10 h-fit">
            {renderFilterControls()}
          </aside>

          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-72 sm:h-96 bg-white/60 border border-[#130D0A]/10 animate-pulse" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white border border-[#130D0A]/10 p-10 sm:p-12 text-center space-y-3">
                <p className="font-serif text-xl">No matching pieces found</p>
                <p className="text-sm text-[#130D0A]/65">
                  Adjust or reset your selected filters to browse our full {categorySlug} catalog.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-2 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6">
                {products.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistedIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    onAddToCart={onAddToCart}
                    navigate={navigate}
                    animateIndex={idx}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {categorySlug === 'decor' && (
          <div className="mt-8 sm:mt-10">
            <CustomDecorBanner contactWhatsapp={contactWhatsapp} />
          </div>
        )}
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5 shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#130D0A]/10">
                <span className="font-serif text-base font-semibold">Refine {meta.title}</span>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="p-1.5 text-[#130D0A]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderFilterControls()}
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
            >
              Show {products.length} Results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

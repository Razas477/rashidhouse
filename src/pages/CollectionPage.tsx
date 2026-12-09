import { useEffect, useState } from 'react';
import type { AppRoute, Product } from '../types';
import { apiFetch } from '../lib/api';
import { fetchProductsFromFirestore } from '../lib/firebaseStore';
import { DEFAULT_PRODUCTS, queryStaticCatalog } from '../data/catalog';
import { ProductCard } from '../components/ProductCard';

interface CollectionPageProps {
  categorySlug: 'perfumes' | 'watches' | 'bags';
  firestoreSeeded?: boolean;
  wishlistedIds: number[];
  onToggleWishlist: (id: number) => void;
  onAddToCart: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

const CATEGORY_META = {
  perfumes: {
    title: 'Perfume Collection',
    subtitle: 'Find Your Signature Scent — Men’s, Women’s & Unisex Extraits',
    banner: '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM_0f10c382.jpeg',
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
    banner: '/assets/images/showcase-bag-banner.jpg',
    subCollections: ['All', 'Handbags', 'Tote Bags', 'Shoulder Bags'],
  },
};

export function CollectionPage({
  categorySlug,
  firestoreSeeded,
  wishlistedIds,
  onToggleWishlist,
  onAddToCart,
  navigate,
}: CollectionPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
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
        min_price: priceRange === 'mid' ? 20000 : priceRange === 'high' ? 60000 : undefined,
        max_price: priceRange === 'low' ? 20000 : priceRange === 'mid' ? 60000 : undefined,
        sort,
      };

      if (firestoreSeeded) {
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
          if (priceRange === 'low') params.set('max_price', '20000');
          if (priceRange === 'mid') {
            params.set('min_price', '20000');
            params.set('max_price', '60000');
          }
          if (priceRange === 'high') params.set('min_price', '60000');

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
        const bySlug = new Map(DEFAULT_PRODUCTS.map((p) => [p.slug, p]));
        loadedProducts = loadedProducts.map((p) => {
          if (p.category_slug === 'watches' && p.price >= 20000) {
            const bundled = bySlug.get(p.slug);
            return bundled
              ? { ...p, price: bundled.price, old_price: bundled.old_price, discount_percent: bundled.discount_percent }
              : { ...p, price: 18999 };
          }
          return p;
        });
        if (sort === 'price_asc') {
          loadedProducts.sort((a, b) => a.price - b.price);
        } else if (sort === 'price_desc') {
          loadedProducts.sort((a, b) => b.price - a.price);
        } else if (sort === 'newest') {
          loadedProducts.sort((a, b) => b.is_new_arrival - a.is_new_arrival || b.id - a.id);
        } else {
          loadedProducts.sort((a, b) => b.is_best_seller - a.is_best_seller || b.rating_avg - a.rating_avg || a.id - b.id);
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
          if (priceRange === 'low') params.set('max_price', '20000');
          if (priceRange === 'mid') {
            params.set('min_price', '20000');
            params.set('max_price', '60000');
          }
          if (priceRange === 'high') params.set('min_price', '60000');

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
  }, [categorySlug, firestoreSeeded, activeTab, gender, brand, family, watchStyle, bagType, color, priceRange, sort]);

  const meta = CATEGORY_META[categorySlug];

  return (
    <div>
      {/* Category Banner */}
      <section className="relative bg-[#130D0A] text-[#F7F0E6] overflow-hidden border-b border-[#C49A59]/25">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 relative z-10">
          <p className="text-xs tracking-[0.2em] uppercase text-[#C49A59] mb-2">
            Home · {categorySlug}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold mb-3">{meta.title}</h1>
          <p className="text-sm sm:text-base text-[#F7F0E6]/80 max-w-2xl">{meta.subtitle}</p>
        </div>
        <img
          src={meta.banner}
          alt={meta.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
      </section>

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Curated Tabs + Sort */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#130D0A]/10">
          <div className="flex flex-wrap items-center gap-2">
            {meta.subCollections.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-xs font-medium tracking-wider uppercase border transition-colors whitespace-nowrap ${
                  activeTab === tab
                    ? 'bg-[#4A1019] text-[#F7F0E6] border-[#4A1019]'
                    : 'bg-white text-[#130D0A] border-[#130D0A]/15 hover:border-[#4A1019]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[#130D0A]/65 tabular-nums">
              Showing {products.length} items
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort products"
              className="bg-white border border-[#130D0A]/20 px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#4A1019]"
            >
              <option value="popular">Sort: Popularity</option>
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Sidebar + Grid */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <aside className="lg:col-span-3 space-y-6 bg-white p-6 border border-[#130D0A]/10 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold">Filter By</h2>
              <button
                type="button"
                onClick={() => {
                  setGender('');
                  setBrand('');
                  setFamily('');
                  setWatchStyle('');
                  setBagType('');
                  setColor('');
                  setPriceRange('');
                  setActiveTab('All');
                }}
                className="text-xs text-[#4A1019] hover:underline"
              >
                Clear All
              </button>
            </div>

            {categorySlug !== 'bags' && (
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
                { val: 'low', label: 'Under Rs. 20,000' },
                { val: 'mid', label: 'Rs. 20,000 – 60,000' },
                { val: 'high', label: 'Rs. 60,000+' },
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
                  {['', 'Black', 'Cognac', 'Cream', 'Espresso'].map((c) => (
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
                <option value="Sveston Heritage">Sveston Heritage</option>
                <option value="House of Rashid">House of Rashid</option>
                <option value="House of Rashid Horology">House of Rashid Horology</option>
                <option value="House of Rashid Atelier">House of Rashid Atelier</option>
              </select>
            </div>
          </aside>

          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-96 bg-white/60 border border-[#130D0A]/10 animate-pulse" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white border border-[#130D0A]/10 p-12 text-center space-y-3">
                <p className="font-serif text-xl">No matching pieces found</p>
                <p className="text-sm text-[#130D0A]/65">
                  Adjust or reset your selected filters to browse our full {categorySlug} catalog.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
      </div>
    </div>
  );
}

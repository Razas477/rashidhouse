import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Search, User, Heart, ShoppingBag, Menu, X, ShieldCheck, Package } from 'lucide-react';
import type { AppRoute, Product } from '../types';
import { apiFetch, formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { PRIMARY_NAV_ITEMS } from '../data/storefrontLayout';
import { BrandLogo } from './BrandLogo';
import { searchShopifyProducts } from '../lib/shopify';

interface NavbarProps {
  currentRoute: AppRoute;
  navigate: (route: AppRoute) => void;
  announcement: string;
  cartCount: number;
  wishlistCount: number;
  isLoggedIn: boolean;
  isAdmin?: boolean;
  firestoreSeeded?: boolean;
  shopifyActive?: boolean;
  allProducts?: Product[];
  onOpenCart: () => void;
}

export function Navbar({
  currentRoute,
  navigate,
  announcement,
  cartCount,
  wishlistCount,
  isLoggedIn,
  isAdmin = false,
  firestoreSeeded,
  shopifyActive,
  allProducts,
  onOpenCart,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const isHome = currentRoute.page === 'home';

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 36);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const isTransparent = isHome && !scrolled && !mobileOpen && !searchOpen && !accountMenuOpen;

  const navItems = PRIMARY_NAV_ITEMS;

  const mobileNavItems: Array<{ label: string; route: AppRoute; activeKey: string }> = [
    { label: 'Home', route: { page: 'home' }, activeKey: 'home' },
    { label: 'Perfumes', route: { page: 'perfumes' }, activeKey: 'perfumes' },
    { label: 'Watches', route: { page: 'watches' }, activeKey: 'watches' },
    { label: 'Bags', route: { page: 'bags' }, activeKey: 'bags' },
    { label: 'Decor', route: { page: 'decor' }, activeKey: 'decor' },
    { label: 'About Us', route: { page: 'about' }, activeKey: 'about' },
    { label: 'Contact', route: { page: 'contact' }, activeKey: 'contact' },
  ];

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    const needle = query.trim().toLowerCase();
    if (!needle) return;
    setSearching(true);
    try {
      if (shopifyActive) {
        const remote = await searchShopifyProducts(query.trim(), allProducts || []);
        if (remote.length > 0) {
          setResults(remote);
          return;
        }
      }
      if ((shopifyActive || firestoreSeeded) && allProducts && allProducts.length > 0) {
        setResults(
          allProducts.filter(
            (p) =>
              p.name.toLowerCase().includes(needle) ||
              p.brand.toLowerCase().includes(needle) ||
              p.scent_notes.toLowerCase().includes(needle) ||
              p.short_description.toLowerCase().includes(needle)
          )
        );
        return;
      }
      const data = await apiFetch<{ products: Product[] }>(`/api/products?q=${encodeURIComponent(query.trim())}`);
      setResults(data.products);
    } finally {
      setSearching(false);
    }
  }

  return (
    <header
      className={`z-40 text-[#F7F0E6] transition-colors duration-300 ${
        isHome ? 'fixed top-0 inset-x-0' : 'sticky top-0'
      } ${
        isTransparent
          ? 'bg-transparent border-b border-white/10'
          : 'bg-[#130D0A]/92 backdrop-blur-md border-b border-[#C49A59]/25'
      }`}
    >
      <div
        className={`text-[#F7F0E6]/95 text-xs tracking-wide py-1.5 px-4 text-center transition-colors duration-300 ${
          isTransparent ? 'bg-transparent border-b border-white/10' : 'bg-[#4A1019]'
        }`}
      >
        <span>{announcement || 'Free Shipping Across Pakistan | Easy Returns Within 7 Days'}</span>
      </div>

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-[#F7F0E6] hover:text-[#C49A59] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <a
            href={routeToPath({ page: 'home' })}
            onClick={(e) => handleLinkClick(e, { page: 'home' }, navigate)}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A59]"
          >
            <BrandLogo size="sm" titleClassName="font-['Plus_Jakarta_Sans',sans-serif]" />
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-8" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = currentRoute.page === item.activeKey;
            return (
              <a
                key={item.activeKey}
                href={routeToPath(item.route)}
                onClick={(e) => handleLinkClick(e, item.route, navigate)}
                className={`text-sm tracking-wide whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
                  isActive
                    ? 'text-[#C49A59] border-[#C49A59]'
                    : 'text-[#F7F0E6]/85 border-transparent hover:text-[#C49A59]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search catalog"
            className="p-2 text-[#F7F0E6]/90 hover:text-[#C49A59] transition-colors"
          >
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {isAdmin && (
            <a
              href={routeToPath({ page: 'admin' })}
              onClick={(e) => handleLinkClick(e, { page: 'admin' }, navigate)}
              aria-label="Open Admin Panel"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider border transition-colors whitespace-nowrap ${
                currentRoute.page === 'admin'
                  ? 'bg-[#C49A59] text-[#130D0A] border-[#C49A59]'
                  : 'border-[#C49A59]/70 text-[#C49A59] hover:bg-[#C49A59] hover:text-[#130D0A]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Admin Panel</span>
            </a>
          )}

          <div className="relative" ref={accountMenuRef}>
            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-label="Account and My Orders"
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className="p-2 text-[#F7F0E6]/90 hover:text-[#C49A59] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden xl:inline text-xs tracking-wide whitespace-nowrap">
                {isLoggedIn ? 'Account' : 'Sign In'}
              </span>
            </button>
            {accountMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 bg-[#130D0A] border border-[#C49A59]/35 text-[#F7F0E6] shadow-2xl py-2 z-50"
              >
                <a
                  role="menuitem"
                  href={routeToPath(isLoggedIn ? { page: 'account' } : { page: 'login' })}
                  onClick={(e) =>
                    handleLinkClick(
                      e,
                      isLoggedIn ? { page: 'account' } : { page: 'login' },
                      navigate,
                      () => setAccountMenuOpen(false)
                    )
                  }
                  className="flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider hover:bg-[#1E1410] hover:text-[#C49A59] transition-colors"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{isLoggedIn ? 'My Account' : 'Account / Sign In'}</span>
                </a>
                <a
                  role="menuitem"
                  href={routeToPath({ page: 'account' })}
                  onClick={(e) =>
                    handleLinkClick(e, { page: 'account' }, navigate, () =>
                      setAccountMenuOpen(false)
                    )
                  }
                  className="flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider hover:bg-[#1E1410] hover:text-[#C49A59] transition-colors"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>My Orders</span>
                </a>
                <a
                  role="menuitem"
                  href={routeToPath({ page: 'track' })}
                  onClick={(e) =>
                    handleLinkClick(e, { page: 'track' }, navigate, () =>
                      setAccountMenuOpen(false)
                    )
                  }
                  className="block px-4 py-2.5 text-xs uppercase tracking-wider text-[#F7F0E6]/85 hover:bg-[#1E1410] hover:text-[#C49A59] transition-colors"
                >
                  Track Order
                </a>
                {isAdmin && (
                  <>
                    <div className="my-1.5 border-t border-[#C49A59]/20" />
                    <a
                      role="menuitem"
                      href={routeToPath({ page: 'admin' })}
                      onClick={(e) =>
                        handleLinkClick(e, { page: 'admin' }, navigate, () =>
                          setAccountMenuOpen(false)
                        )
                      }
                      className="flex items-center gap-2 px-4 py-2 text-[11px] uppercase tracking-wider text-[#C49A59] hover:bg-[#1E1410] transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Admin Panel</span>
                    </a>
                  </>
                )}
              </div>
            )}
          </div>

          <a
            href={routeToPath({ page: 'wishlist' })}
            onClick={(e) => handleLinkClick(e, { page: 'wishlist' }, navigate)}
            aria-label="Wishlist"
            className="relative p-2 text-[#F7F0E6]/90 hover:text-[#C49A59] transition-colors"
          >
            <Heart className="w-4 h-4 sm:w-5 sm:h-5" />
            {wishlistCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-[#C49A59] text-[#130D0A] text-[10px] font-bold flex items-center justify-center rounded-full tabular-nums">
                {wishlistCount}
              </span>
            )}
          </a>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Shopping cart"
            className="relative p-2 text-[#F7F0E6]/90 hover:text-[#C49A59] transition-colors"
          >
            <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
            {cartCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-[#4A1019] border border-[#C49A59] text-[#F7F0E6] text-[10px] font-bold flex items-center justify-center rounded-full tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-[#130D0A] border-t border-[#C49A59]/20 px-4 py-4 space-y-1.5">
          {mobileNavItems.map((item) => (
            <a
              key={item.activeKey}
              href={routeToPath(item.route)}
              onClick={(e) => handleLinkClick(e, item.route, navigate, () => setMobileOpen(false))}
              className="block w-full text-left py-2 px-2 text-sm text-[#F7F0E6] hover:text-[#C49A59]"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2 border-t border-[#C49A59]/20 flex flex-wrap items-center gap-4">
            <a
              href={routeToPath(isLoggedIn ? { page: 'account' } : { page: 'login' })}
              onClick={(e) =>
                handleLinkClick(
                  e,
                  isLoggedIn ? { page: 'account' } : { page: 'login' },
                  navigate,
                  () => setMobileOpen(false)
                )
              }
              className="text-xs text-[#F7F0E6] hover:text-[#C49A59] py-1 inline-flex items-center gap-1"
            >
              <User className="w-3.5 h-3.5" />
              <span>{isLoggedIn ? 'Account' : 'Account / Sign In'}</span>
            </a>
            <a
              href={routeToPath({ page: 'account' })}
              onClick={(e) =>
                handleLinkClick(e, { page: 'account' }, navigate, () => setMobileOpen(false))
              }
              className="text-xs text-[#F7F0E6] hover:text-[#C49A59] py-1 inline-flex items-center gap-1"
            >
              <Package className="w-3.5 h-3.5" />
              <span>My Orders</span>
            </a>
            <a
              href={routeToPath({ page: 'track' })}
              onClick={(e) =>
                handleLinkClick(e, { page: 'track' }, navigate, () => setMobileOpen(false))
              }
              className="text-xs text-[#C49A59] py-1"
            >
              Track Order
            </a>
            <a
              href={routeToPath({ page: 'sitemap' })}
              onClick={(e) =>
                handleLinkClick(e, { page: 'sitemap' }, navigate, () => setMobileOpen(false))
              }
              className="text-xs text-[#F7F0E6]/75 py-1"
            >
              Sitemap
            </a>
            <a
              href={routeToPath({ page: 'admin' })}
              onClick={(e) =>
                handleLinkClick(e, { page: 'admin' }, navigate, () => setMobileOpen(false))
              }
              className={`text-xs py-1 inline-flex items-center gap-1 ${
                isAdmin ? 'text-[#C49A59] font-semibold' : 'text-[#F7F0E6]/85'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Panel</span>
            </a>
          </div>
        </div>
      )}

      {searchOpen && (
        <div className="bg-[#FAF5EE] text-[#130D0A] border-b border-[#130D0A]/15 px-4 py-5">
          <div className="max-w-3xl mx-auto">
            <form onSubmit={handleSearch} className="flex gap-3">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search perfumes, oud, chronographs, leather bags..."
                className="flex-1 bg-white border border-[#130D0A]/20 px-4 py-2.5 text-sm focus:outline-none focus:border-[#4A1019]"
              />
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-sm font-medium hover:bg-[#350A11] transition-colors whitespace-nowrap"
              >
                {searching ? 'Searching...' : 'Search'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setResults([]);
                }}
                className="px-3 py-2.5 text-sm text-[#130D0A]/70 hover:text-[#130D0A]"
              >
                Close
              </button>
            </form>
            {results.length > 0 && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto">
                {results.map((p) => (
                  <a
                    key={p.id}
                    href={routeToPath({ page: 'product', slug: p.slug })}
                    onClick={(e) =>
                      handleLinkClick(e, { page: 'product', slug: p.slug }, navigate, () =>
                        setSearchOpen(false)
                      )
                    }
                    className="flex items-center gap-3 p-2.5 bg-white border border-[#130D0A]/10 hover:border-[#C49A59] text-left transition-colors"
                  >
                    <img
                      src={p.primary_image}
                      alt={p.name}
                      loading="lazy"
                      decoding="async"
                      width={56}
                      height={48}
                      className="w-14 h-12 object-cover bg-[#F7F0E6]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#130D0A] truncate">{p.name}</div>
                      <div className="text-xs text-[#4A1019] tabular-nums">{formatPKR(p.price)}</div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

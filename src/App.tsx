import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { AppRoute, CartState, Category, Product, Review, UserProfile } from './types';
import { apiFetch, setUserToken } from './lib/api';
import { auth } from './firebase';
import {
  ensureUserPrivateProfile,
  fetchFirestoreCart,
  fetchFirestoreWishlist,
  fetchStorefrontFromFirestore,
  removeFirestoreCartItem,
  toggleFirestoreWishlistItem,
  upsertFirestoreCartItem,
} from './lib/firebaseStore';
import { Navbar } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { CollectionPage } from './pages/CollectionPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage, CheckoutPage } from './pages/CartAndCheckoutPages';
import { AuthPages, AccountPage, WishlistPage, TrackOrderPage } from './pages/AccountAndTrackingPages';
import { AboutPage, ContactPage } from './pages/AboutAndContactPages';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export default function App() {
  const [route, setRoute] = useState<AppRoute>({ page: 'home' });
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [firestoreSeeded, setFirestoreSeeded] = useState(false);

  const [cart, setCart] = useState<CartState>({
    items: [],
    subtotal: 0,
    shipping_fee: 0,
    total: 0,
    count: 0,
  });
  const [wishlistedIds, setWishlistedIds] = useState<number[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState('');

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  }

  function navigate(next: AppRoute) {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function refreshBootstrap() {
    const fsData = await fetchStorefrontFromFirestore();
    if (fsData.seeded && fsData.products.length > 0) {
      let mergedProducts = fsData.products;
      try {
        const apiProdRes = await apiFetch<{ products: Product[] }>('/api/products');
        const existingSlugs = new Set(fsData.products.map((p) => p.slug));
        const unseededNewItems = apiProdRes.products.filter(
          (p) => p.id >= 17 && !existingSlugs.has(p.slug)
        );
        if (unseededNewItems.length > 0) {
          mergedProducts = [...fsData.products, ...unseededNewItems];
        }
      } catch {
        // Ignore fallback merge failure if server catalog endpoint is unavailable
      }
      setFirestoreSeeded(true);
      setSettings(fsData.settings);
      setCategories(fsData.categories);
      setAllProducts(mergedProducts);
      setBestSellers(mergedProducts.filter((p) => p.is_best_seller === 1).slice(0, 6));
      setFeaturedProducts(mergedProducts.filter((p) => p.featured === 1));
      setReviews(fsData.reviews);
      return;
    }

    setFirestoreSeeded(false);
    const [data, prodRes] = await Promise.all([
      apiFetch<{
        settings: Record<string, string>;
        categories?: Category[];
        bestSellers: Product[];
        featuredProducts: Product[];
        reviews: Review[];
      }>('/api/storefront/bootstrap'),
      apiFetch<{ products: Product[] }>('/api/products'),
    ]);
    setSettings({ ...data.settings, ...fsData.settings });
    if (data.categories) setCategories(data.categories);
    setAllProducts(prodRes.products);
    setBestSellers(data.bestSellers);
    setFeaturedProducts(data.featuredProducts);
    setReviews(data.reviews);
  }

  async function refreshCart(activeUser = firebaseUser, isSeeded = firestoreSeeded, fee = Number(settings.shipping_fee_pkr || 0)) {
    if (activeUser && activeUser.emailVerified && isSeeded) {
      const fsCart = await fetchFirestoreCart(activeUser.uid, fee);
      setCart(fsCart);
      return;
    }
    const data = await apiFetch<CartState>('/api/cart');
    setCart(data);
  }

  async function refreshWishlist(activeUser = firebaseUser, isSeeded = firestoreSeeded) {
    if (activeUser && activeUser.emailVerified && isSeeded) {
      const fsWish = await fetchFirestoreWishlist(activeUser.uid);
      setWishlistedIds(fsWish.productIds);
      return;
    }
    const data = await apiFetch<{ items: Product[] }>('/api/wishlist');
    setWishlistedIds(data.items.map((p) => p.id));
  }

  useEffect(() => {
    refreshBootstrap();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser && fbUser.emailVerified) {
        const profile = await ensureUserPrivateProfile(fbUser);
        setUser(profile);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const fee = Number(settings.shipping_fee_pkr || 0);
    refreshCart(firebaseUser, firestoreSeeded, fee);
    refreshWishlist(firebaseUser, firestoreSeeded);
  }, [authReady, firebaseUser, firestoreSeeded, settings.shipping_fee_pkr]);

  async function handleAddToCart(productId: number, quantity = 1) {
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const prod = allProducts.find((p) => p.id === productId);
      if (prod?.docId) {
        const fee = Number(settings.shipping_fee_pkr || 0);
        const updated = await upsertFirestoreCartItem(firebaseUser.uid, prod, quantity, 'add', fee);
        setCart(updated);
        setCartOpen(true);
        showToast('Added to your shopping bag.');
        return;
      }
    }
    const updated = await apiFetch<CartState>('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, quantity }),
    });
    setCart(updated);
    setCartOpen(true);
    showToast('Added to your shopping bag.');
  }

  async function handleUpdateCartQty(id: number, quantity: number) {
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const item = cart.items.find((i) => i.id === id);
      const prod = allProducts.find((p) => p.id === (item?.product_id || id));
      if (prod?.docId) {
        const fee = Number(settings.shipping_fee_pkr || 0);
        const updated = await upsertFirestoreCartItem(firebaseUser.uid, prod, quantity, 'set', fee);
        setCart(updated);
        return;
      }
    }
    const updated = await apiFetch<CartState>(`/api/cart/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    });
    setCart(updated);
  }

  async function handleRemoveCart(id: number) {
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const item = cart.items.find((i) => i.id === id);
      const docKey = item?.docId || item?.productDocId || item?.slug;
      if (docKey) {
        const fee = Number(settings.shipping_fee_pkr || 0);
        const updated = await removeFirestoreCartItem(firebaseUser.uid, docKey, fee);
        setCart(updated);
        return;
      }
    }
    const updated = await apiFetch<CartState>(`/api/cart/${id}`, { method: 'DELETE' });
    setCart(updated);
  }

  async function handleToggleWishlist(productId: number) {
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const prod = allProducts.find((p) => p.id === productId);
      if (prod?.docId) {
        const nextIds = await toggleFirestoreWishlistItem(firebaseUser.uid, prod);
        setWishlistedIds(nextIds);
        showToast(nextIds.includes(productId) ? 'Saved to wishlist.' : 'Removed from wishlist.');
        return;
      }
    }
    const res = await apiFetch<{ wishlistedIds: number[] }>('/api/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId }),
    });
    setWishlistedIds(res.wishlistedIds);
    showToast(
      res.wishlistedIds.includes(productId) ? 'Saved to wishlist.' : 'Removed from wishlist.'
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E6] text-[#130D0A]">
      <Navbar
        currentRoute={route}
        navigate={navigate}
        announcement={settings.announcement_text || ''}
        cartCount={cart.count}
        wishlistCount={wishlistedIds.length}
        isLoggedIn={Boolean(user || firebaseUser)}
        firestoreSeeded={firestoreSeeded}
        allProducts={allProducts}
        onOpenCart={() => setCartOpen(true)}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#130D0A] text-[#F7F0E6] border border-[#C49A59]/50 px-5 py-3 text-xs tracking-wider uppercase shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1">
        {route.page === 'home' && (
          <HomePage
            settings={settings}
            bestSellers={bestSellers}
            featuredProducts={featuredProducts}
            reviews={reviews}
            wishlistedIds={wishlistedIds}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(id) => handleAddToCart(id, 1)}
            navigate={navigate}
          />
        )}
        {(route.page === 'perfumes' || route.page === 'watches' || route.page === 'bags') && (
          <CollectionPage
            categorySlug={route.page}
            firestoreSeeded={firestoreSeeded}
            wishlistedIds={wishlistedIds}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(id) => handleAddToCart(id, 1)}
            navigate={navigate}
          />
        )}
        {route.page === 'product' && (
          <ProductDetailPage
            slug={route.slug}
            firestoreSeeded={firestoreSeeded}
            firebaseUser={firebaseUser}
            wishlistedIds={wishlistedIds}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            navigate={navigate}
          />
        )}
        {route.page === 'cart' && (
          <CartPage
            cart={cart}
            onUpdateQty={handleUpdateCartQty}
            onRemove={handleRemoveCart}
            navigate={navigate}
          />
        )}
        {route.page === 'checkout' && (
          <CheckoutPage
            cart={cart}
            user={user}
            firebaseUser={firebaseUser}
            firestoreSeeded={firestoreSeeded}
            settings={settings}
            onOrderComplete={() => refreshCart(firebaseUser, firestoreSeeded, Number(settings.shipping_fee_pkr || 0))}
            navigate={navigate}
          />
        )}
        {(route.page === 'login' || route.page === 'register') && (
          <AuthPages
            mode={route.page}
            onAuthSuccess={(u, token) => {
              if (token) setUserToken(token);
              setUser(u);
            }}
            navigate={navigate}
          />
        )}
        {route.page === 'account' && (
          <AccountPage
            user={user}
            firebaseUser={firebaseUser}
            firestoreSeeded={firestoreSeeded}
            onUserUpdated={setUser}
            navigate={navigate}
          />
        )}
        {route.page === 'wishlist' && (
          <WishlistPage
            wishlistedIds={wishlistedIds}
            allProducts={allProducts}
            firestoreSeeded={firestoreSeeded}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(id) => handleAddToCart(id, 1)}
            navigate={navigate}
          />
        )}
        {route.page === 'track' && <TrackOrderPage firestoreSeeded={firestoreSeeded} />}
        {route.page === 'about' && <AboutPage navigate={navigate} />}
        {route.page === 'contact' && (
          <ContactPage settings={settings} firebaseUser={firebaseUser} />
        )}
        {route.page === 'admin' && (
          <AdminDashboardPage
            firebaseUser={firebaseUser}
            fallbackSettings={settings}
            fallbackCategories={categories}
            fallbackProducts={allProducts}
            fallbackReviews={reviews}
            onSettingsChanged={refreshBootstrap}
          />
        )}
      </main>

      <Footer navigate={navigate} settings={settings} firebaseUser={firebaseUser} />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCart}
        navigate={navigate}
      />
    </div>
  );
}

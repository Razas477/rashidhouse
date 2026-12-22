import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { AppRoute, CartState, Category, Product, Review, UserProfile } from './types';
import { apiFetch, setUserToken } from './lib/api';
import { auth, signInWithGoogle } from './firebase';
import {
  checkIsFirebaseAdmin,
  ensureUserPrivateProfile,
  fetchFirestoreCart,
  fetchFirestoreWishlist,
  fetchStorefrontFromFirestore,
  removeFirestoreCartItem,
  requestShopifyCheckoutClaim,
  toggleFirestoreWishlistItem,
  upsertFirestoreCartItem,
} from './lib/firebaseStore';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
  isComingSoonProduct,
} from './data/catalog';
import { pathToRoute, routeToPath } from './lib/routing';
import { applyClientSeo } from './lib/seo';
import {
  addShopifyCartLine,
  applyShopifyDiscountCodes,
  clearShopifyCartClaimAttribute,
  fetchShopifyCart,
  fetchShopifyCollections,
  fetchShopifyProducts,
  getOrCreateShopifyCheckoutUrl,
  isShopifyStorefrontConfigured,
  removeShopifyCartLine,
  updateShopifyCartLine,
} from './lib/shopify';
import { Navbar } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { WhatsAppHelpButton } from './components/WhatsAppHelpButton';
import { HomePage } from './pages/HomePage';

const CollectionPage = lazy(() =>
  import('./pages/CollectionPage').then((m) => ({ default: m.CollectionPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CartPage = lazy(() =>
  import('./pages/CartAndCheckoutPages').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/CartAndCheckoutPages').then((m) => ({ default: m.CheckoutPage }))
);
const AuthPages = lazy(() =>
  import('./pages/AccountAndTrackingPages').then((m) => ({ default: m.AuthPages }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountAndTrackingPages').then((m) => ({ default: m.AccountPage }))
);
const WishlistPage = lazy(() =>
  import('./pages/AccountAndTrackingPages').then((m) => ({ default: m.WishlistPage }))
);
const TrackOrderPage = lazy(() =>
  import('./pages/AccountAndTrackingPages').then((m) => ({ default: m.TrackOrderPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutAndContactPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/AboutAndContactPages').then((m) => ({ default: m.ContactPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const SitemapPage = lazy(() =>
  import('./pages/SitemapPage').then((m) => ({ default: m.SitemapPage }))
);

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? pathToRoute(window.location.pathname) : { page: 'home' }
  );
  const [settings, setSettings] = useState<Record<string, string>>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [allProducts, setAllProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [bestSellers, setBestSellers] = useState<Product[]>(() =>
    DEFAULT_PRODUCTS.filter((p) => p.is_best_seller === 1).slice(0, 8)
  );
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>(() =>
    DEFAULT_PRODUCTS.filter((p) => p.featured === 1)
  );
  const [reviews, setReviews] = useState<Review[]>(DEFAULT_REVIEWS);
  const [firestoreSeeded, setFirestoreSeeded] = useState(false);
  const [shopifyActive, setShopifyActive] = useState(false);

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
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState('');
  const prevUidRef = useRef<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  }

  function navigate(next: AppRoute) {
    if (next.page === 'checkout') {
      setCartOpen(false);
    }
    setRoute(next);
    if (typeof window !== 'undefined') {
      const nextPath = routeToPath(next);
      if (window.location.pathname !== nextPath) {
        window.history.pushState(next, '', nextPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  useEffect(() => {
    function onPopState() {
      setRoute(pathToRoute(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    applyClientSeo(route, allProducts);
  }, [route, allProducts]);

  function readLocalCart(fee = Number(settings.shipping_fee_pkr || 0)): CartState {
    try {
      const raw = window.localStorage.getItem('hr_local_cart_v1');
      const entries = raw ? (JSON.parse(raw) as Array<{ product_id: number; quantity: number }>) : [];
      const catalog = allProducts.length > 0 ? allProducts : DEFAULT_PRODUCTS;
      const items = entries
        .map((e) => {
          const prod = catalog.find((p) => p.id === e.product_id);
          if (!prod) return null;
          return {
            id: prod.id,
            product_id: prod.id,
            quantity: Math.max(1, Math.min(20, Number(e.quantity) || 1)),
            name: prod.name,
            slug: prod.slug,
            price: prod.price,
            old_price: prod.old_price,
            stock: prod.stock,
            category_name: prod.category_name,
            image_url: prod.primary_image,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const count = items.reduce((s, i) => s + i.quantity, 0);
      const effectiveShipping = items.length > 0 ? fee : 0;
      return { items, subtotal, shipping_fee: effectiveShipping, total: subtotal + effectiveShipping, count };
    } catch {
      return { items: [], subtotal: 0, shipping_fee: 0, total: 0, count: 0 };
    }
  }

  function writeLocalCart(entries: Array<{ product_id: number; quantity: number }>, fee = Number(settings.shipping_fee_pkr || 0)): CartState {
    try {
      window.localStorage.setItem('hr_local_cart_v1', JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors
    }
    return readLocalCart(fee);
  }

  function readLocalWishlist(): number[] {
    try {
      const raw = window.localStorage.getItem('hr_local_wishlist_v1');
      const ids = raw ? (JSON.parse(raw) as number[]) : [];
      return Array.isArray(ids) ? ids.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  }

  async function refreshBootstrap() {
    const emptyFs: Awaited<ReturnType<typeof fetchStorefrontFromFirestore>> = {
      seeded: false,
      settings: {},
      categories: [],
      products: [],
      reviews: [],
    };

    const [fsData, apiProdRes, bootstrapRes] = await Promise.all([
      withTimeout(fetchStorefrontFromFirestore(), 2500, emptyFs),
      withTimeout(
        apiFetch<{ products: Product[] }>('/api/products').catch(() => ({ products: [] })),
        2000,
        { products: [] }
      ),
      withTimeout(
        apiFetch<{
          settings: Record<string, string>;
          categories?: Category[];
          bestSellers: Product[];
          featuredProducts: Product[];
          reviews: Review[];
        } | null>('/api/storefront/bootstrap').catch(() => null),
        2000,
        null
      ),
    ]);

    const apiProducts = Array.isArray(apiProdRes.products) ? apiProdRes.products : [];
    const authoritativeProducts = apiProducts.length > 0 ? apiProducts : DEFAULT_PRODUCTS;

    // Headless Shopify Storefront API overlay (keeps exact House of Rashid design/galleries)
    if (isShopifyStorefrontConfigured()) {
      const [shopifyProducts, shopifyCollections] = await Promise.all([
        withTimeout(fetchShopifyProducts(authoritativeProducts), 10000, null),
        withTimeout(fetchShopifyCollections(DEFAULT_CATEGORIES), 7000, null),
      ]);
      if (shopifyProducts && shopifyProducts.length > 0) {
        const shopifySlugs = new Set(shopifyProducts.map((p) => p.slug.toLowerCase()));
        const extraCatalogSlugs = new Set(['rashid-gold', 'oud']);
        const extraLocalPerfumes = DEFAULT_PRODUCTS.filter(
          (p) =>
            (isComingSoonProduct(p) || extraCatalogSlugs.has(p.slug.toLowerCase())) &&
            !shopifySlugs.has(p.slug.toLowerCase())
        );
        const combinedShopifyProducts =
          extraLocalPerfumes.length > 0
            ? [...shopifyProducts, ...extraLocalPerfumes]
            : shopifyProducts;
        setShopifyActive(true);
        setSettings({ ...DEFAULT_SETTINGS, ...fsData.settings, ...(bootstrapRes?.settings || {}) });
        setCategories(
          shopifyCollections && shopifyCollections.length > 0
            ? shopifyCollections
            : DEFAULT_CATEGORIES
        );
        setAllProducts(combinedShopifyProducts);
        setBestSellers(combinedShopifyProducts.filter((p) => p.is_best_seller === 1).slice(0, 8));
        setFeaturedProducts(combinedShopifyProducts.filter((p) => p.featured === 1));
        setReviews(
          fsData.reviews.length > 0
            ? fsData.reviews
            : bootstrapRes?.reviews && bootstrapRes.reviews.length > 0
              ? bootstrapRes.reviews
              : DEFAULT_REVIEWS
        );
        return;
      }
    }

    if (fsData.seeded && fsData.products.length > 0) {
      const existingSlugs = new Set(fsData.products.map((p) => p.slug));
      const unseededNewItems = authoritativeProducts.filter(
        (p) => p.id >= 17 && !existingSlugs.has(p.slug)
      );
      const mergedProducts =
        unseededNewItems.length > 0 ? [...fsData.products, ...unseededNewItems] : fsData.products;
      setFirestoreSeeded(true);
      setSettings({ ...DEFAULT_SETTINGS, ...fsData.settings });
      setCategories(fsData.categories.length > 0 ? fsData.categories : DEFAULT_CATEGORIES);
      setAllProducts(mergedProducts);
      setBestSellers(mergedProducts.filter((p) => p.is_best_seller === 1).slice(0, 8));
      setFeaturedProducts(mergedProducts.filter((p) => p.featured === 1));
      setReviews(fsData.reviews.length > 0 ? fsData.reviews : DEFAULT_REVIEWS);
      return;
    }

    setFirestoreSeeded(fsData.products.length > 0);
    const fsBySlug = new Map(fsData.products.map((p) => [p.slug, p]));
    const overlaidAuth = authoritativeProducts.map((p) => fsBySlug.get(p.slug) || p);
    const authSlugSet = new Set(overlaidAuth.map((p) => p.slug));
    const extraFsProducts = fsData.products.filter((p) => !authSlugSet.has(p.slug));
    const mergedFallbackProducts = [...overlaidAuth, ...extraFsProducts];

    if (bootstrapRes) {
      setSettings({ ...DEFAULT_SETTINGS, ...bootstrapRes.settings, ...fsData.settings });
      setCategories(
        bootstrapRes.categories && bootstrapRes.categories.length > 0
          ? bootstrapRes.categories
          : DEFAULT_CATEGORIES
      );
      setAllProducts(mergedFallbackProducts);
      setBestSellers(
        mergedFallbackProducts.filter((p) => p.is_best_seller === 1).length > 0
          ? mergedFallbackProducts.filter((p) => p.is_best_seller === 1).slice(0, 8)
          : bootstrapRes.bestSellers
      );
      setFeaturedProducts(
        mergedFallbackProducts.filter((p) => p.featured === 1).length > 0
          ? mergedFallbackProducts.filter((p) => p.featured === 1)
          : bootstrapRes.featuredProducts
      );
      setReviews(bootstrapRes.reviews.length > 0 ? bootstrapRes.reviews : DEFAULT_REVIEWS);
    } else {
      setSettings({ ...DEFAULT_SETTINGS, ...fsData.settings });
      setCategories(DEFAULT_CATEGORIES);
      setAllProducts(mergedFallbackProducts);
      setBestSellers(mergedFallbackProducts.filter((p) => p.is_best_seller === 1).slice(0, 8));
      setFeaturedProducts(mergedFallbackProducts.filter((p) => p.featured === 1));
      setReviews(DEFAULT_REVIEWS);
    }
  }

  const getDefaultShippingFee = () => {
    const raw = Number(settings.shipping_fee_pkr);
    return Number.isFinite(raw) && raw > 0 ? raw : 300;
  };

  async function refreshCart(activeUser = firebaseUser, isSeeded = firestoreSeeded, fee = getDefaultShippingFee()) {
    if (shopifyActive && isShopifyStorefrontConfigured()) {
      const shpCart = await fetchShopifyCart(allProducts, fee);
      if (shpCart) {
        setCart(shpCart);
        return;
      }
    }
    if (activeUser && activeUser.emailVerified && isSeeded) {
      const fsCart = await fetchFirestoreCart(activeUser.uid, fee);
      setCart(fsCart);
      return;
    }
    try {
      const data = await apiFetch<CartState>('/api/cart');
      setCart(data);
    } catch {
      setCart(readLocalCart(fee));
    }
  }

  async function refreshWishlist(activeUser = firebaseUser, isSeeded = firestoreSeeded) {
    if (activeUser && activeUser.emailVerified && isSeeded) {
      const fsWish = await fetchFirestoreWishlist(activeUser.uid);
      setWishlistedIds(fsWish.productIds);
      return;
    }
    try {
      const data = await apiFetch<{ items: Product[] }>('/api/wishlist');
      setWishlistedIds(data.items.map((p) => p.id));
    } catch {
      setWishlistedIds(readLocalWishlist());
    }
  }

  useEffect(() => {
    refreshBootstrap();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      const nextUid = fbUser?.uid || null;
      if (prevUidRef.current && prevUidRef.current !== nextUid) {
        clearShopifyCartClaimAttribute().catch(() => {});
      }
      prevUidRef.current = nextUid;
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser && fbUser.emailVerified) {
        const [profile, adminStatus] = await Promise.all([
          ensureUserPrivateProfile(fbUser).catch(() => ({
            id: 1,
            uid: fbUser.uid,
            full_name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Patron',
            email: fbUser.email || '',
            phone: '',
            address: '',
            city: '',
            province: 'Punjab',
          })),
          checkIsFirebaseAdmin(fbUser).catch(() => false),
        ]);
        setUser(profile);
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const fee = getDefaultShippingFee();
    refreshCart(firebaseUser, firestoreSeeded, fee);
    refreshWishlist(firebaseUser, firestoreSeeded);
  }, [authReady, firebaseUser, firestoreSeeded, shopifyActive, settings.shipping_fee_pkr]);

  async function handleAddToCart(
    productId: number,
    quantity = 1,
    variantIdOverride?: string,
    options: { openDrawer?: boolean } = { openDrawer: true }
  ): Promise<CartState | null> {
    const shouldOpen = options.openDrawer !== false;
    if (shopifyActive && isShopifyStorefrontConfigured()) {
      const prod = allProducts.find((p) => p.id === productId);
      const chosenVariantId = variantIdOverride || prod?.shopify_variant_id;
      if (chosenVariantId) {
        try {
          const fee = getDefaultShippingFee();
          const updated = await addShopifyCartLine(
            chosenVariantId,
            quantity,
            allProducts,
            fee
          );
          setCart(updated);
          if (shouldOpen) {
            setCartOpen(true);
            showToast('Added to your shopping bag.');
          }
          return updated;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to add item to Shopify cart.');
          return null;
        }
      }
    }
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const prod = allProducts.find((p) => p.id === productId);
      if (prod?.docId) {
        const fee = getDefaultShippingFee();
        const updated = await upsertFirestoreCartItem(firebaseUser.uid, prod, quantity, 'add', fee);
        setCart(updated);
        if (shouldOpen) {
          setCartOpen(true);
          showToast('Added to your shopping bag.');
        }
        return updated;
      }
    }
    try {
      const updated = await apiFetch<CartState>('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId, quantity }),
      });
      setCart(updated);
      if (shouldOpen) {
        setCartOpen(true);
        showToast('Added to your shopping bag.');
      }
      return updated;
    } catch {
      const cur = readLocalCart(getDefaultShippingFee()).items.map((i) => ({ product_id: i.product_id, quantity: i.quantity }));
      const idx = cur.findIndex((i) => i.product_id === productId);
      if (idx >= 0) {
        cur[idx].quantity = Math.min(20, cur[idx].quantity + quantity);
      } else {
        cur.push({ product_id: productId, quantity });
      }
      const nextCart = writeLocalCart(cur, getDefaultShippingFee());
      setCart(nextCart);
      if (shouldOpen) {
        setCartOpen(true);
        showToast('Added to your shopping bag.');
      }
      return nextCart;
    }
  }

  async function ensureFirebaseCustomerForCheckout(): Promise<User> {
    if (auth.currentUser) {
      return auth.currentUser;
    }
    try {
      const signedIn = await signInWithGoogle();
      setFirebaseUser(signedIn);
      const profile = await ensureUserPrivateProfile(signedIn).catch(() => ({
        id: 1,
        uid: signedIn.uid,
        full_name: signedIn.displayName || signedIn.email?.split('@')[0] || 'Patron',
        email: signedIn.email || '',
        phone: '',
        address: '',
        city: '',
        province: 'Punjab',
      }));
      setUser(profile);
      return signedIn;
    } catch (err) {
      const code = typeof (err as { code?: unknown })?.code === 'string'
        ? (err as { code: string }).code
        : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Sign-in was cancelled. Please sign in with Google to continue to checkout.');
      }
      throw new Error(
        err instanceof Error
          ? err.message
          : 'Google Sign-In is required to continue to checkout.'
      );
    }
  }

  async function handleProceedToShopifyCheckout(
    cartOverride?: CartState,
    authenticatedUser?: User
  ) {
    const activeUser = authenticatedUser || (await ensureFirebaseCustomerForCheckout());
    const targetCart = cartOverride || cart;
    if (targetCart.items.length === 0) {
      throw new Error('Your shopping bag is empty.');
    }

    const fee = getDefaultShippingFee();
    const profile =
      user && user.uid === activeUser.uid
        ? user
        : await ensureUserPrivateProfile(activeUser).catch(() => null);
    const buyerInfo = {
      email: activeUser.email || profile?.email || undefined,
      phone: profile?.phone || undefined,
      countryCode: 'PK',
    };

    const claimId = await requestShopifyCheckoutClaim(activeUser);
    const { checkoutUrl, cart: updatedCart } = await getOrCreateShopifyCheckoutUrl(
      targetCart,
      allProducts,
      fee,
      buyerInfo,
      claimId
    );
    if (updatedCart) {
      setCart(updatedCart);
    }
    window.location.assign(checkoutUrl);
  }

  async function handleApplyDiscountCode(code: string) {
    if (!shopifyActive || !isShopifyStorefrontConfigured()) {
      throw new Error('Discount codes are active when Shopify checkout is connected.');
    }
    const fee = getDefaultShippingFee();
    const updated = await applyShopifyDiscountCodes([code], allProducts, fee);
    setCart(updated);
    const applied = updated.shopify_discount_codes?.find(
      (d) => d.code.toUpperCase() === code.trim().toUpperCase()
    );
    if (applied && applied.applicable) {
      showToast(`Discount code ${applied.code} applied.`);
    } else if (applied && !applied.applicable) {
      throw new Error(`Code "${applied.code}" is not eligible for the items in your bag.`);
    }
  }

  async function handleRemoveDiscountCodes() {
    if (!shopifyActive || !isShopifyStorefrontConfigured()) return;
    const fee = getDefaultShippingFee();
    const updated = await applyShopifyDiscountCodes([], allProducts, fee);
    setCart(updated);
    showToast('Discount code removed.');
  }

  async function handleUpdateCartQty(id: number, quantity: number) {
    if (shopifyActive && isShopifyStorefrontConfigured()) {
      const item = cart.items.find((i) => i.id === id);
      if (item?.shopify_line_id) {
        try {
          const fee = getDefaultShippingFee();
          const updated = await updateShopifyCartLine(
            item.shopify_line_id,
            quantity,
            allProducts,
            fee
          );
          setCart(updated);
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to update cart quantity.');
          return;
        }
      }
    }
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const item = cart.items.find((i) => i.id === id);
      const prod = allProducts.find((p) => p.id === (item?.product_id || id));
      if (prod?.docId) {
        const fee = getDefaultShippingFee();
        const updated = await upsertFirestoreCartItem(firebaseUser.uid, prod, quantity, 'set', fee);
        setCart(updated);
        return;
      }
    }
    try {
      const updated = await apiFetch<CartState>(`/api/cart/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      setCart(updated);
    } catch {
      const cur = readLocalCart(getDefaultShippingFee()).items
        .map((i) =>
          i.id === id || i.product_id === id
            ? { product_id: i.product_id, quantity }
            : { product_id: i.product_id, quantity: i.quantity }
        )
        .filter((i) => i.quantity > 0);
      setCart(writeLocalCart(cur, getDefaultShippingFee()));
    }
  }

  async function handleRemoveCart(id: number) {
    if (shopifyActive && isShopifyStorefrontConfigured()) {
      const item = cart.items.find((i) => i.id === id);
      if (item?.shopify_line_id) {
        try {
          const fee = getDefaultShippingFee();
          const updated = await removeShopifyCartLine(item.shopify_line_id, allProducts, fee);
          setCart(updated);
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to remove cart item.');
          return;
        }
      }
    }
    if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
      const item = cart.items.find((i) => i.id === id);
      const docKey = item?.docId || item?.productDocId || item?.slug;
      if (docKey) {
        const fee = getDefaultShippingFee();
        const updated = await removeFirestoreCartItem(firebaseUser.uid, docKey, fee);
        setCart(updated);
        return;
      }
    }
    try {
      const updated = await apiFetch<CartState>(`/api/cart/${id}`, { method: 'DELETE' });
      setCart(updated);
    } catch {
      const cur = readLocalCart().items
        .filter((i) => i.id !== id && i.product_id !== id)
        .map((i) => ({ product_id: i.product_id, quantity: i.quantity }));
      setCart(writeLocalCart(cur));
    }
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
    try {
      const res = await apiFetch<{ wishlistedIds: number[] }>('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId }),
      });
      setWishlistedIds(res.wishlistedIds);
      showToast(
        res.wishlistedIds.includes(productId) ? 'Saved to wishlist.' : 'Removed from wishlist.'
      );
    } catch {
      const cur = readLocalWishlist();
      const next = cur.includes(productId) ? cur.filter((id) => id !== productId) : [...cur, productId];
      try {
        window.localStorage.setItem('hr_local_wishlist_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      setWishlistedIds(next);
      showToast(next.includes(productId) ? 'Saved to wishlist.' : 'Removed from wishlist.');
    }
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
        isAdmin={isAdmin}
        firestoreSeeded={firestoreSeeded}
        shopifyActive={shopifyActive}
        allProducts={allProducts}
        onOpenCart={() => setCartOpen(true)}
      />

      {toast && (
        <div className="fixed bottom-20 sm:bottom-22 right-4 sm:right-6 z-50 bg-[#130D0A] text-[#F7F0E6] border border-[#C49A59]/50 px-5 py-3 text-xs tracking-wider uppercase shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="max-w-[1360px] mx-auto px-4 py-16 text-center text-sm text-[#130D0A]/65">
              Loading collection...
            </div>
          }
        >
          {route.page === 'home' && (
            <HomePage
              settings={settings}
              allProducts={allProducts}
              bestSellers={bestSellers}
              featuredProducts={featuredProducts}
              reviews={reviews}
              wishlistedIds={wishlistedIds}
              onToggleWishlist={handleToggleWishlist}
              onAddToCart={(id) => handleAddToCart(id, 1)}
              navigate={navigate}
            />
          )}
          {(route.page === 'perfumes' ||
            route.page === 'watches' ||
            route.page === 'bags' ||
            route.page === 'decor') && (
            <CollectionPage
              categorySlug={route.page}
              firestoreSeeded={firestoreSeeded}
              shopifyActive={shopifyActive}
              shopifyProducts={allProducts}
              contactWhatsapp={settings.contact_whatsapp}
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
              shopifyActive={shopifyActive}
              shopifyProducts={allProducts}
              firebaseUser={firebaseUser}
              contactWhatsapp={settings.contact_whatsapp}
              wishlistedIds={wishlistedIds}
              onToggleWishlist={handleToggleWishlist}
              onAddToCart={handleAddToCart}
              onRequireCheckoutAuth={ensureFirebaseCustomerForCheckout}
              onProceedToCheckout={handleProceedToShopifyCheckout}
              navigate={navigate}
            />
          )}
          {route.page === 'cart' && (
            <CartPage
              cart={cart}
              shopifyActive={shopifyActive}
              onApplyDiscount={handleApplyDiscountCode}
              onRemoveDiscount={handleRemoveDiscountCodes}
              onCheckout={handleProceedToShopifyCheckout}
              onUpdateQty={handleUpdateCartQty}
              onRemove={handleRemoveCart}
              navigate={navigate}
            />
          )}
          {route.page === 'checkout' && (
            <CheckoutPage
              cart={cart}
              shopifyActive={shopifyActive}
              catalogProducts={allProducts}
              onCheckout={handleProceedToShopifyCheckout}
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
              isAdmin={isAdmin}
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
          {route.page === 'sitemap' && (
            <SitemapPage products={allProducts} navigate={navigate} />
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
        </Suspense>
      </main>

      <Footer navigate={navigate} settings={settings} firebaseUser={firebaseUser} />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        shopifyActive={shopifyActive}
        onCheckout={handleProceedToShopifyCheckout}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCart}
        navigate={navigate}
      />

      {!cartOpen && route.page !== 'admin' && (
        <WhatsAppHelpButton
          contactWhatsapp={settings.contact_whatsapp}
          productContext={
            route.page === 'product'
              ? (() => {
                  const active = allProducts.find((p) => p.slug === route.slug);
                  return active ? { name: active.name, sku: active.sku } : null;
                })()
              : null
          }
        />
      )}
    </div>
  );
}

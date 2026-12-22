import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  Film,
  ImagePlus,
  LogOut,
  Database,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Star,
  Tag,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import type { Category, Order, Product, Review } from '../types';
import {
  apiFetch,
  formatPKR,
  getAdminToken,
  setAdminToken,
  uploadMediaFile,
} from '../lib/api';
import {
  extractCampaignVideoUrls,
  isSafeMediaUrl,
  parseProductVideo,
  serializeCampaignVideoUrls,
} from '../lib/media';
import { formatFirestoreUserError, signInWithGoogle, signOutFirebase } from '../firebase';
import {
  bookTcsShipmentInFirebase,
  checkIsFirebaseAdmin,
  deleteProductInFirestore,
  deleteReviewInFirestore,
  fetchAdminDashboardFromFirestore,
  saveProductInFirestore,
  saveSettingsInFirestore,
  seedCatalogToFirestore,
  updateOrderStatusInFirestore,
  updateProductPriceInFirestore,
  updateProductVideoInFirestore,
} from '../lib/firebaseStore';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
} from '../data/catalog';
import { ShopifyAdminPanel } from '../components/ShopifyAdminPanel';
import { DEFAULT_CAMPAIGN_VIDEO_URL } from '../components/CinematicCampaign';

const MAX_MAIN_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB
const ALLOWED_MAIN_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);
const ALLOWED_MAIN_VIDEO_EXT = /\.(mp4|webm)$/i;

interface AdminOverview {
  seeded?: boolean;
  offline?: boolean;
  metrics: {
    total_revenue: number;
    total_orders: number;
    pending_orders: number;
    total_customers: number;
    total_products: number;
  };
  orders: Order[];
  products: Product[];
  categories: Category[];
  customers: Array<{
    id: number | string;
    full_name: string;
    email: string;
    phone: string;
    city: string;
    order_count: number;
    total_spent: number;
  }>;
  reviews: Review[];
  messages: Array<{
    id: number | string;
    full_name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
    status: string;
    created_at: string;
  }>;
  subscribers: Array<{ id: number | string; email: string; created_at: string }>;
  settings: Record<string, string>;
}

interface AdminDashboardPageProps {
  firebaseUser?: User | null;
  fallbackSettings: Record<string, string>;
  fallbackCategories: Category[];
  fallbackProducts: Product[];
  fallbackReviews: Review[];
  onSettingsChanged: () => Promise<void>;
}

const DEFAULT_PERFUME_IMAGE =
  '/assets/perfumes/deep-ember-bottle.jpg';

export function AdminDashboardPage({
  firebaseUser,
  fallbackSettings,
  fallbackCategories,
  fallbackProducts,
  fallbackReviews,
  onSettingsChanged,
}: AdminDashboardPageProps) {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [authed, setAuthed] = useState(Boolean(getAdminToken()));
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [showLegacyForm, setShowLegacyForm] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<
    | 'overview'
    | 'products'
    | 'categories'
    | 'orders'
    | 'customers'
    | 'reviews'
    | 'messages'
    | 'newsletter'
    | 'shopify'
    | 'settings'
  >('overview');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Product form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState(1);
  const [pBrand, setPBrand] = useState('House of Rashid');
  const [pPrice, setPPrice] = useState('');
  const [pOldPrice, setPOldPrice] = useState('');
  const [pDiscount, setPDiscount] = useState('0');
  const [pStock, setPStock] = useState('25');
  const [pGender, setPGender] = useState<'Men' | 'Women' | 'Unisex'>('Unisex');
  const [pSubCollection, setPSubCollection] = useState('');
  const [pFamily, setPFamily] = useState('');
  const [pWatchStyle, setPWatchStyle] = useState('');
  const [pBagType, setPBagType] = useState('');
  const [pColor, setPColor] = useState('');
  const [pNotes, setPNotes] = useState('');
  const [pShort, setPShort] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pFeatured, setPFeatured] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pNewArrival, setPNewArrival] = useState(true);
  const [pImages, setPImages] = useState<string[]>([DEFAULT_PERFUME_IMAGE]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [pVideoUrl, setPVideoUrl] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState<'image' | 'video' | 'campaign' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [savingProduct, setSavingProduct] = useState(false);
  const [formError, setFormError] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('all');
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({});
  const [mainVideoInput, setMainVideoInput] = useState<string>(DEFAULT_CAMPAIGN_VIDEO_URL);
  const [mainVideoError, setMainVideoError] = useState('');
  const [mainVideoSuccess, setMainVideoSuccess] = useState('');
  const [uploadingMainVideo, setUploadingMainVideo] = useState(false);
  const [savingMainVideo, setSavingMainVideo] = useState(false);
  const [campaignVideoInput, setCampaignVideoInput] = useState('');
  const [campaignError, setCampaignError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState('');
  const [quickVideoKey, setQuickVideoKey] = useState<string | null>(null);
  const [quickVideoInput, setQuickVideoInput] = useState('');
  const [savingVideoKey, setSavingVideoKey] = useState<string | null>(null);
  const [quickPriceKey, setQuickPriceKey] = useState<string | null>(null);
  const [quickPriceVal, setQuickPriceVal] = useState('');
  const [quickOldPriceVal, setQuickOldPriceVal] = useState('');
  const [savingPriceKey, setSavingPriceKey] = useState<string | null>(null);
  const [bookingOrderKey, setBookingOrderKey] = useState<string | null>(null);
  const [tcsErrors, setTcsErrors] = useState<Record<string, string>>({});
  const productFormRef = useRef<HTMLFormElement | null>(null);

  async function loadFirestoreOverview() {
    const fsOverview = await fetchAdminDashboardFromFirestore();
    const existingSlugs = new Set(fsOverview.products.map((p) => p.slug));
    const missingDefaults = fallbackProducts.filter((p) => !existingSlugs.has(p.slug));
    const mergedProducts = [...fsOverview.products, ...missingDefaults].sort((a, b) => a.id - b.id);
    const mergedCategories =
      fsOverview.categories.length > 0 ? fsOverview.categories : fallbackCategories;
    const customerMap = new Map<
      string,
      {
        id: string;
        full_name: string;
        email: string;
        phone: string;
        city: string;
        order_count: number;
        total_spent: number;
      }
    >();
    for (const o of fsOverview.orders) {
      const key = o.email.toLowerCase() || o.phone;
      const existing = customerMap.get(key);
      if (existing) {
        existing.order_count += 1;
        existing.total_spent += o.total_amount;
      } else {
        customerMap.set(key, {
          id: key,
          full_name: o.full_name,
          email: o.email,
          phone: o.phone,
          city: o.city,
          order_count: 1,
          total_spent: o.total_amount,
        });
      }
    }

    const activeSettings =
      Object.keys(fsOverview.settings).length > 0 ? fsOverview.settings : fallbackSettings;
    const normalizedSettings = {
      ...activeSettings,
      campaign_video_url: (
        activeSettings.campaign_video_url ||
        '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
      )
        .replaceAll(
          '/assets/aistudio/1796659589322626_35f34a26.mp4',
          '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
        )
        .replaceAll(
          '/assets/aistudio/1796802781306369_9e705fe4.mp4',
          '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
        ),
    };
    setData({
      seeded: fsOverview.seeded,
      offline: fsOverview.offline,
      metrics: {
        ...fsOverview.metrics,
        total_products: mergedProducts.length,
      },
      orders: fsOverview.orders,
      products: mergedProducts,
      categories: mergedCategories,
      customers: Array.from(customerMap.values()),
      reviews: fsOverview.reviews,
      messages: fsOverview.messages,
      subscribers: fsOverview.subscribers,
      settings: normalizedSettings,
    });
    setSettingsDraft(normalizedSettings);
    setMainVideoInput(
      extractCampaignVideoUrls(normalizedSettings.campaign_video_url)[0] ||
        DEFAULT_CAMPAIGN_VIDEO_URL
    );
  }

  async function loadOverview(useFb = isFirebaseAdmin) {
    if (useFb) {
      await loadFirestoreOverview();
      return;
    }
    const res = await apiFetch<AdminOverview>('/api/admin/overview', { authKind: 'admin' });
    const normalizedSettings = {
      ...res.settings,
      campaign_video_url: (
        res.settings.campaign_video_url ||
        '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
      )
        .replaceAll(
          '/assets/aistudio/1796659589322626_35f34a26.mp4',
          '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
        )
        .replaceAll(
          '/assets/aistudio/1796802781306369_9e705fe4.mp4',
          '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4'
        ),
    };
    setData({ ...res, settings: normalizedSettings });
    setSettingsDraft(normalizedSettings);
    setMainVideoInput(
      extractCampaignVideoUrls(normalizedSettings.campaign_video_url)[0] ||
        DEFAULT_CAMPAIGN_VIDEO_URL
    );
  }

  function applyOfflineAdminFallback() {
    setData({
      seeded: false,
      offline: true,
      metrics: {
        total_orders: 0,
        pending_orders: 0,
        total_revenue: 0,
        total_products: fallbackProducts.length,
        total_customers: 0,
      },
      orders: [],
      products: fallbackProducts,
      categories: fallbackCategories,
      customers: [],
      reviews: fallbackReviews,
      messages: [],
      subscribers: [],
      settings: fallbackSettings,
    });
    setSettingsDraft(fallbackSettings);
    setMainVideoInput(
      extractCampaignVideoUrls(fallbackSettings.campaign_video_url)[0] ||
        DEFAULT_CAMPAIGN_VIDEO_URL
    );
  }

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (firebaseUser) {
        try {
          const fbAdmin = await checkIsFirebaseAdmin(firebaseUser);
          if (!ignore && fbAdmin) {
            setIsFirebaseAdmin(true);
            setAuthed(true);
            setNeedsSetup(false);
            await loadFirestoreOverview().catch(() => {
              applyOfflineAdminFallback();
            });
            return;
          }
        } catch {
          // Fall through to legacy server status check
        }
      }

      if (!ignore) setIsFirebaseAdmin(false);
      try {
        const res = await apiFetch<{ needsSetup: boolean; authenticated: boolean }>(
          '/api/admin/status',
          { authKind: 'admin' }
        );
        if (!ignore) {
          setNeedsSetup(res.needsSetup);
          setAuthed(res.authenticated);
          if (res.authenticated) {
            await loadOverview(false);
          }
        }
      } catch {
        if (!ignore) {
          setNeedsSetup(false);
          setAuthed(false);
        }
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, [firebaseUser]);

  async function handleGoogleAdminLogin() {
    setAuthError('');
    try {
      const user = await signInWithGoogle();
      const fbAdmin = await checkIsFirebaseAdmin(user);
      if (!fbAdmin) {
        setAuthError(
          `Signed in as ${user.email}, which is not listed as a Firebase store administrator.`
        );
        return;
      }
      setIsFirebaseAdmin(true);
      setAuthed(true);
      setNeedsSetup(false);
      await loadFirestoreOverview().catch(() => {
        applyOfflineAdminFallback();
      });
    } catch (err) {
      setAuthError(formatFirestoreUserError(err, 'Google Admin sign-in failed.'));
    }
  }

  async function handleSeedFirestoreCatalog() {
    if (!firebaseUser) return;
    setSeeding(true);
    setNotice('');
    try {
      let bootSettings = DEFAULT_SETTINGS;
      let bootCategories = DEFAULT_CATEGORIES;
      let bootProducts = DEFAULT_PRODUCTS;
      let bootReviews = DEFAULT_REVIEWS;

      try {
        const [bootRes, prodRes] = await Promise.all([
          apiFetch<{
            settings: Record<string, string>;
            categories?: Category[];
            reviews: Review[];
          }>('/api/storefront/bootstrap'),
          apiFetch<{ products: Product[] }>('/api/products'),
        ]);
        if (bootRes.settings) bootSettings = bootRes.settings;
        if (bootRes.categories && bootRes.categories.length > 0) bootCategories = bootRes.categories;
        if (prodRes.products && prodRes.products.length > 0) bootProducts = prodRes.products;
        if (bootRes.reviews && bootRes.reviews.length > 0) bootReviews = bootRes.reviews;
      } catch {
        // Static hosting (Vercel) falls back to bundled catalog constants
      }

      await seedCatalogToFirestore({
        uid: firebaseUser.uid,
        settings: Object.keys(fallbackSettings).length > 0 ? fallbackSettings : bootSettings,
        categories: bootCategories.length > 0 ? bootCategories : fallbackCategories,
        products: bootProducts.length > 0 ? bootProducts : fallbackProducts,
        reviews: bootReviews.length > 0 ? bootReviews : fallbackReviews,
      });
      await loadFirestoreOverview();
      await onSettingsChanged();
      setNotice('Storefront catalog synchronized to Firestore.');
    } catch (err) {
      setNotice(formatFirestoreUserError(err, 'Unable to sync catalog to Firestore.'));
    } finally {
      setSeeding(false);
    }
  }

  async function handleSetup(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiFetch<{ token: string }>('/api/admin/bootstrap', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setAdminToken(res.token);
      setNeedsSetup(false);
      setAuthed(true);
      await loadOverview(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await apiFetch<{ token: string }>('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAdminToken(res.token);
      setAuthed(true);
      await loadOverview(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    }
  }

  function resetProductForm() {
    setEditingId(null);
    setEditingDocId(null);
    setPName('');
    setPCat(data?.categories[0]?.id || 1);
    setPBrand('House of Rashid');
    setPPrice('');
    setPOldPrice('');
    setPDiscount('0');
    setPStock('25');
    setPGender('Unisex');
    setPSubCollection('');
    setPFamily('');
    setPWatchStyle('');
    setPBagType('');
    setPColor('');
    setPNotes('');
    setPShort('');
    setPDesc('');
    setPFeatured(true);
    setPBestSeller(false);
    setPNewArrival(true);
    setPImages([DEFAULT_PERFUME_IMAGE]);
    setImageUrlInput('');
    setPVideoUrl('');
    setFormError('');
  }

  async function getFirebaseTokenIfAdmin(): Promise<string | null> {
    if (!firebaseUser) return null;
    try {
      return await firebaseUser.getIdToken();
    } catch {
      return null;
    }
  }

  async function handleUploadImage(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFormError('');
    setUploadingMedia('image');
    setUploadProgress(0);
    try {
      const fbToken = await getFirebaseTokenIfAdmin();
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadMediaFile(file, fbToken, setUploadProgress);
        uploadedUrls.push(res.url);
      }
      setPImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      setNotice(`${uploadedUrls.length} image${uploadedUrls.length > 1 ? 's' : ''} uploaded.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingMedia(null);
      setUploadProgress(0);
      e.target.value = '';
    }
  }

  async function syncProductVideoImmediately(targetProduct: Product, rawUrl: string): Promise<boolean> {
    const cleanVideo = rawUrl.trim();
    if (cleanVideo && !isSafeMediaUrl(cleanVideo)) {
      throw new Error('Video URL must be a valid https:// link, /assets/... or /uploads/... video.');
    }

    const fbReady =
      isFirebaseAdmin || (firebaseUser ? await checkIsFirebaseAdmin(firebaseUser) : false);

    if (fbReady) {
      await updateProductVideoInFirestore(targetProduct, cleanVideo);
    } else if (getAdminToken()) {
      await apiFetch(`/api/admin/products/${targetProduct.id}`, {
        method: 'PUT',
        authKind: 'admin',
        body: JSON.stringify({
          name: targetProduct.name,
          category_id: targetProduct.category_id,
          brand: targetProduct.brand,
          price: targetProduct.price,
          old_price: targetProduct.old_price,
          discount_percent: targetProduct.discount_percent,
          stock: targetProduct.stock,
          gender: targetProduct.gender,
          sub_collection: targetProduct.sub_collection || '',
          fragrance_family: targetProduct.fragrance_family || '',
          watch_style: targetProduct.watch_style || '',
          bag_type: targetProduct.bag_type || '',
          color: targetProduct.color || '',
          scent_notes: targetProduct.scent_notes || '',
          short_description: targetProduct.short_description || targetProduct.name,
          description: targetProduct.description || targetProduct.short_description || targetProduct.name,
          featured: Boolean(targetProduct.featured),
          is_best_seller: Boolean(targetProduct.is_best_seller),
          is_new_arrival: Boolean(targetProduct.is_new_arrival),
          images:
            targetProduct.images.length > 0
              ? targetProduct.images.map((i) => i.image_url)
              : [targetProduct.primary_image],
          video_url: cleanVideo,
        }),
      });
    } else {
      throw new Error('Sign in with Google Admin to save product videos to Firebase.');
    }

    const targetKey = targetProduct.docId || targetProduct.slug;
    setData((prev) =>
      prev
        ? {
            ...prev,
            products: prev.products.map((item) =>
              (item.docId || item.slug) === targetKey || item.id === targetProduct.id
                ? { ...item, video_url: cleanVideo }
                : item
            ),
          }
        : prev
    );

    if (editingDocId === targetKey || editingId === targetProduct.id) {
      setPVideoUrl(cleanVideo);
    }
    await onSettingsChanged();
    return fbReady;
  }

  async function handleUploadVideo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadingMedia('video');
    setUploadProgress(0);
    try {
      const fbToken = await getFirebaseTokenIfAdmin();
      const res = await uploadMediaFile(file, fbToken, setUploadProgress);
      setPVideoUrl(res.url);

      const editingProduct = data?.products.find(
        (p) =>
          (editingDocId && (p.docId === editingDocId || p.slug === editingDocId)) ||
          (editingId !== null && p.id === editingId)
      );
      if (editingProduct) {
        const syncedToFb = await syncProductVideoImmediately(editingProduct, res.url);
        setNotice(
          syncedToFb
            ? `Video uploaded and updated in Firebase for "${editingProduct.name}".`
            : `Video uploaded and saved for "${editingProduct.name}".`
        );
      } else {
        setNotice('Product video uploaded. Click "Create Product" to publish it to Firebase.');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploadingMedia(null);
      setUploadProgress(0);
      e.target.value = '';
    }
  }

  async function handleSaveFormVideo(overrideUrl?: string) {
    const editingProduct = data?.products.find(
      (p) =>
        (editingDocId && (p.docId === editingDocId || p.slug === editingDocId)) ||
        (editingId !== null && p.id === editingId)
    );
    if (!editingProduct) return;

    const nextUrl = (overrideUrl !== undefined ? overrideUrl : pVideoUrl).trim();
    const key = editingProduct.docId || editingProduct.slug;
    setFormError('');
    setSavingVideoKey(key);
    try {
      const syncedToFb = await syncProductVideoImmediately(editingProduct, nextUrl);
      if (nextUrl) {
        setNotice(
          syncedToFb
            ? `Video updated in Firebase for "${editingProduct.name}".`
            : `Video updated for "${editingProduct.name}".`
        );
      } else {
        setNotice(
          syncedToFb
            ? `Video removed in Firebase for "${editingProduct.name}".`
            : `Video removed for "${editingProduct.name}".`
        );
      }
    } catch (err) {
      setFormError(formatFirestoreUserError(err, 'Unable to update video in Firebase.'));
    } finally {
      setSavingVideoKey(null);
    }
  }

  async function handleQuickVideoUpload(product: Product, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const key = product.docId || product.slug;
    setSavingVideoKey(key);
    setUploadingMedia('video');
    setUploadProgress(0);
    setNotice('');
    try {
      const fbToken = await getFirebaseTokenIfAdmin();
      const res = await uploadMediaFile(file, fbToken, setUploadProgress);
      setQuickVideoInput(res.url);
      const syncedToFb = await syncProductVideoImmediately(product, res.url);
      setNotice(
        syncedToFb
          ? `Video uploaded and updated in Firebase for "${product.name}".`
          : `Video uploaded and saved for "${product.name}".`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Quick video upload failed.');
    } finally {
      setSavingVideoKey(null);
      setUploadingMedia(null);
      setUploadProgress(0);
      e.target.value = '';
    }
  }

  async function handleQuickVideoSave(product: Product, nextUrl: string) {
    const key = product.docId || product.slug;
    setSavingVideoKey(key);
    setNotice('');
    try {
      const syncedToFb = await syncProductVideoImmediately(product, nextUrl);
      if (!nextUrl.trim()) {
        setQuickVideoInput('');
      }
      setNotice(
        nextUrl.trim()
          ? syncedToFb
            ? `Video updated in Firebase for "${product.name}".`
            : `Video updated for "${product.name}".`
          : syncedToFb
          ? `Video removed from Firebase for "${product.name}".`
          : `Video removed for "${product.name}".`
      );
    } catch (err) {
      setNotice(formatFirestoreUserError(err, 'Unable to save video to Firebase.'));
    } finally {
      setSavingVideoKey(null);
    }
  }

  async function handleQuickPriceSave(product: Product) {
    const rowKey = product.docId || product.slug || String(product.id);
    const parsedPrice = Number(quickPriceVal);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setNotice('Please enter a valid positive PKR price.');
      return;
    }
    const trimmedOld = quickOldPriceVal.trim();
    const parsedOldPrice = trimmedOld ? Number(trimmedOld) : null;
    if (parsedOldPrice !== null && (!Number.isFinite(parsedOldPrice) || parsedOldPrice < 0)) {
      setNotice('Old price must be 0 or higher.');
      return;
    }
    const nextDiscount =
      parsedOldPrice && parsedOldPrice > parsedPrice
        ? Math.min(95, Math.round(((parsedOldPrice - parsedPrice) / parsedOldPrice) * 100))
        : 0;

    setSavingPriceKey(rowKey);
    setNotice('');
    try {
      const fbReady =
        isFirebaseAdmin || (firebaseUser ? await checkIsFirebaseAdmin(firebaseUser) : false);
      if (fbReady) {
        await updateProductPriceInFirestore(product, parsedPrice, parsedOldPrice, nextDiscount);
      } else if (getAdminToken()) {
        await apiFetch(`/api/admin/products/${product.id}`, {
          method: 'PUT',
          authKind: 'admin',
          body: JSON.stringify({
            name: product.name,
            category_id: product.category_id,
            brand: product.brand,
            price: Math.round(parsedPrice),
            old_price: parsedOldPrice !== null ? Math.round(parsedOldPrice) : null,
            discount_percent: nextDiscount,
            stock: product.stock,
            gender: product.gender,
            sub_collection: product.sub_collection || '',
            fragrance_family: product.fragrance_family || '',
            watch_style: product.watch_style || '',
            bag_type: product.bag_type || '',
            color: product.color || '',
            scent_notes: product.scent_notes || '',
            short_description: product.short_description || product.name,
            description: product.description || product.short_description || product.name,
            featured: Boolean(product.featured),
            is_best_seller: Boolean(product.is_best_seller),
            is_new_arrival: Boolean(product.is_new_arrival),
            images:
              product.images.length > 0
                ? product.images.map((i) => i.image_url)
                : [product.primary_image],
            video_url: product.video_url || '',
          }),
        });
      } else {
        throw new Error('Sign in as Admin to update product prices.');
      }

      const targetKey = product.docId || product.slug;
      const roundedPrice = Math.round(parsedPrice);
      const roundedOld = parsedOldPrice !== null ? Math.round(parsedOldPrice) : null;
      setData((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((item) =>
                (item.docId || item.slug) === targetKey || item.id === product.id
                  ? {
                      ...item,
                      price: roundedPrice,
                      old_price: roundedOld,
                      discount_percent: nextDiscount,
                    }
                  : item
              ),
            }
          : prev
      );

      if (editingDocId === targetKey || editingId === product.id) {
        setPPrice(String(roundedPrice));
        setPOldPrice(roundedOld ? String(roundedOld) : '');
        setPDiscount(String(nextDiscount));
      }

      setQuickPriceKey(null);
      setNotice(`Price updated for "${product.name}" to ${formatPKR(roundedPrice)}.`);
      await onSettingsChanged();
    } catch (err) {
      setNotice(formatFirestoreUserError(err, 'Unable to update product price.'));
    } finally {
      setSavingPriceKey(null);
    }
  }

  async function handleUploadCampaignVideo(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setNotice('');
    setCampaignError('');
    setUploadingMedia('campaign');
    setUploadProgress(0);
    try {
      const fbToken = await getFirebaseTokenIfAdmin();
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadMediaFile(file, fbToken, setUploadProgress);
        uploadedUrls.push(res.url);
      }
      setSettingsDraft((prev) => {
        const existing = extractCampaignVideoUrls(prev.campaign_video_url);
        return {
          ...prev,
          campaign_video_url: serializeCampaignVideoUrls([...existing, ...uploadedUrls]),
        };
      });
      setNotice(
        `${uploadedUrls.length} campaign video${uploadedUrls.length > 1 ? 's' : ''} added. Click "Save Settings" to publish to the homepage.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Campaign video upload failed.';
      setCampaignError(msg);
      setNotice(msg);
    } finally {
      setUploadingMedia(null);
      setUploadProgress(0);
      e.target.value = '';
    }
  }

  function handleAddCampaignVideoUrl() {
    const trimmed = campaignVideoInput.trim();
    if (!trimmed) return;
    if (!isSafeMediaUrl(trimmed)) {
      setNotice('Please enter a valid https:// video link or /uploads/... path.');
      return;
    }
    setSettingsDraft((prev) => {
      const existing = extractCampaignVideoUrls(prev.campaign_video_url);
      return {
        ...prev,
        campaign_video_url: serializeCampaignVideoUrls([...existing, trimmed]),
      };
    });
    setCampaignVideoInput('');
    setNotice('Campaign video added to playlist. Click "Save Settings" to publish.');
  }

  function handleRemoveCampaignVideo(idx: number) {
    setSettingsDraft((prev) => {
      const list = extractCampaignVideoUrls(prev.campaign_video_url).filter((_, i) => i !== idx);
      return { ...prev, campaign_video_url: serializeCampaignVideoUrls(list) };
    });
  }

  function handleMoveCampaignVideo(idx: number, direction: -1 | 1) {
    setSettingsDraft((prev) => {
      const list = [...extractCampaignVideoUrls(prev.campaign_video_url)];
      const target = idx + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, campaign_video_url: serializeCampaignVideoUrls(list) };
    });
  }

  async function persistMainVideoUrl(nextUrl: string, successLabel: string) {
    setSavingMainVideo(true);
    setMainVideoError('');
    setMainVideoSuccess('');
    try {
      const updatedDraft = {
        ...settingsDraft,
        campaign_video_url: nextUrl,
      };
      if (isFirebaseAdmin) {
        await saveSettingsInFirestore(updatedDraft);
      } else {
        await apiFetch('/api/admin/settings', {
          method: 'PUT',
          authKind: 'admin',
          body: JSON.stringify(updatedDraft),
        });
      }
      setSettingsDraft(updatedDraft);
      setMainVideoInput(nextUrl);
      await onSettingsChanged();
      setMainVideoSuccess(successLabel);
      setNotice(successLabel);
    } catch (err) {
      const msg = formatFirestoreUserError(err, 'Unable to save main video setting.');
      setMainVideoError(msg);
      setNotice(msg);
    } finally {
      setSavingMainVideo(false);
    }
  }

  async function handleUploadMainVideoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMainVideoError('');
    setMainVideoSuccess('');

    const mime = (file.type || '').split(';')[0].trim().toLowerCase();
    const validType =
      ALLOWED_MAIN_VIDEO_MIMES.has(mime) || ALLOWED_MAIN_VIDEO_EXT.test(file.name);
    if (!validType) {
      setMainVideoError(
        'Invalid file type. Please upload an MP4 or WEBM video file.'
      );
      return;
    }

    if (file.size > MAX_MAIN_VIDEO_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setMainVideoError(
        `File is too large (${sizeMb} MB). Maximum allowed size for the main video is 50 MB.`
      );
      return;
    }

    setUploadingMainVideo(true);
    setUploadProgress(0);
    try {
      const fbToken = await getFirebaseTokenIfAdmin();
      const res = await uploadMediaFile(file, fbToken, setUploadProgress);
      setMainVideoInput(res.url);
      setSettingsDraft((prev) => ({
        ...prev,
        campaign_video_url: res.url,
      }));
      setMainVideoSuccess(
        'Video uploaded successfully! Click "Save" to publish it on the main page.'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Upload failed. Please try again or paste a video URL.';
      setMainVideoError(msg);
    } finally {
      setUploadingMainVideo(false);
      setUploadProgress(0);
    }
  }

  async function handleSaveMainVideo() {
    const trimmed = mainVideoInput.trim();
    if (!trimmed) {
      setMainVideoError(
        'Please upload a video file, paste a valid video URL, or click "Reset to default".'
      );
      return;
    }
    if (!isSafeMediaUrl(trimmed)) {
      setMainVideoError(
        'Invalid video URL. Use an https:// link or a local /uploads/... or /assets/... path.'
      );
      return;
    }
    await persistMainVideoUrl(
      trimmed,
      'Main video saved and published live to the homepage.'
    );
  }

  async function handleResetMainVideo() {
    await persistMainVideoUrl(
      DEFAULT_CAMPAIGN_VIDEO_URL,
      'Main video reset to default and published to the homepage.'
    );
  }

  function handleAddImageUrl() {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!isSafeMediaUrl(trimmed)) {
      setFormError('Enter a valid https:// or /assets/... or /uploads/... image URL.');
      return;
    }
    setFormError('');
    setPImages((prev) => [...prev, trimmed].slice(0, 8));
    setImageUrlInput('');
  }

  function handleRemoveImage(idx: number) {
    setPImages((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleMakePrimaryImage(idx: number) {
    setPImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const chosen = prev[idx];
      return [chosen, ...prev.filter((_, i) => i !== idx)];
    });
  }

  async function saveProduct(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const trimmedName = pName.trim();
    if (trimmedName.length < 2) {
      setFormError('Product name must be at least 2 characters.');
      return;
    }
    const numericPrice = Number(pPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError('Please enter a valid positive PKR price.');
      return;
    }
    const trimmedOld = pOldPrice.trim();
    const numericOldPrice = trimmedOld ? Number(trimmedOld) : null;
    if (numericOldPrice !== null && (!Number.isFinite(numericOldPrice) || numericOldPrice < 0)) {
      setFormError('Old price must be 0 or higher.');
      return;
    }

    const cleanImages = pImages.map((u) => u.trim()).filter((u) => isSafeMediaUrl(u));
    if (cleanImages.length === 0) {
      setFormError('Please keep at least one product image.');
      return;
    }
    const cleanVideo = pVideoUrl.trim();
    if (cleanVideo && !isSafeMediaUrl(cleanVideo)) {
      setFormError('Video URL must be a valid https:// link or uploaded /uploads/... video.');
      return;
    }

    const editingProduct = data?.products.find(
      (p) =>
        (editingDocId && (p.docId === editingDocId || p.slug === editingDocId)) ||
        (editingId !== null && p.id === editingId)
    );
    const wasEdit = Boolean(editingId !== null || editingDocId);

    setSavingProduct(true);
    try {
      const fbReady =
        isFirebaseAdmin || (firebaseUser ? await checkIsFirebaseAdmin(firebaseUser) : false);
      if (fbReady) {
        const cat =
          data?.categories.find((c) => c.id === pCat) ||
          data?.categories[0] || {
            id: 1,
            name: 'Perfumes',
            slug: 'perfumes',
            description: '',
            banner_image: '',
            display_order: 1,
          };
        await saveProductInFirestore({
          existingDocId: editingDocId,
          numericId: editingId ?? editingProduct?.id ?? undefined,
          sku: editingProduct?.sku,
          rating_avg: editingProduct?.rating_avg,
          review_count: editingProduct?.review_count,
          is_sample: editingProduct?.is_sample,
          category: cat,
          name: trimmedName,
          brand: pBrand.trim() || 'House of Rashid',
          price: numericPrice,
          old_price: numericOldPrice,
          discount_percent: Number(pDiscount || 0),
          stock: Number(pStock || 0),
          gender: pGender,
          sub_collection: pSubCollection,
          fragrance_family: pFamily,
          watch_style: pWatchStyle,
          bag_type: pBagType,
          color: pColor,
          scent_notes: pNotes,
          short_description: pShort.trim() || trimmedName,
          description: pDesc.trim() || pShort.trim() || trimmedName,
          featured: pFeatured,
          is_best_seller: pBestSeller,
          is_new_arrival: pNewArrival,
          images: cleanImages,
          video_url: cleanVideo,
        });
      } else if (getAdminToken()) {
        const payload = {
          name: trimmedName,
          category_id: pCat,
          brand: pBrand.trim() || 'House of Rashid',
          price: Math.round(numericPrice),
          old_price: numericOldPrice !== null ? Math.round(numericOldPrice) : null,
          discount_percent: Number(pDiscount || 0),
          stock: Number(pStock || 0),
          gender: pGender,
          sub_collection: pSubCollection,
          fragrance_family: pFamily,
          watch_style: pWatchStyle,
          bag_type: pBagType,
          color: pColor,
          scent_notes: pNotes,
          short_description: pShort.trim() || trimmedName,
          description: pDesc.trim() || pShort.trim() || trimmedName,
          featured: pFeatured,
          is_best_seller: pBestSeller,
          is_new_arrival: pNewArrival,
          images: cleanImages,
          video_url: cleanVideo,
        };
        if (editingId !== null) {
          await apiFetch(`/api/admin/products/${editingId}`, {
            method: 'PUT',
            authKind: 'admin',
            body: JSON.stringify(payload),
          });
        } else {
          await apiFetch('/api/admin/products', {
            method: 'POST',
            authKind: 'admin',
            body: JSON.stringify(payload),
          });
        }
      } else {
        throw new Error('Admin authentication required. Please sign in again.');
      }

      resetProductForm();
      setNotice(
        wasEdit
          ? `"${trimmedName}" updated (${formatPKR(Math.round(numericPrice))}).`
          : 'New product created.'
      );
      await loadOverview(fbReady);
      await onSettingsChanged();
    } catch (err) {
      setFormError(formatFirestoreUserError(err, 'Unable to save product.'));
    } finally {
      setSavingProduct(false);
    }
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setEditingDocId(p.docId || p.slug);
    setPName(p.name);
    setPCat(p.category_id);
    setPBrand(p.brand);
    setPPrice(String(p.price));
    setPOldPrice(p.old_price ? String(p.old_price) : '');
    setPDiscount(String(p.discount_percent));
    setPStock(String(p.stock));
    setPGender(p.gender);
    setPSubCollection(p.sub_collection || '');
    setPFamily(p.fragrance_family || '');
    setPWatchStyle(p.watch_style || '');
    setPBagType(p.bag_type || '');
    setPColor(p.color || '');
    setPNotes(p.scent_notes || '');
    setPShort(p.short_description || '');
    setPDesc(p.description || '');
    setPFeatured(Boolean(p.featured));
    setPBestSeller(Boolean(p.is_best_seller));
    setPNewArrival(Boolean(p.is_new_arrival));
    setPImages(p.images.length > 0 ? p.images.map((i) => i.image_url) : [p.primary_image]);
    setImageUrlInput('');
    setPVideoUrl(p.video_url || '');
    setFormError('');
    setNotice(`Editing "${p.name}" — update price or details in the form and click Update Product.`);
    setTab('products');
    window.setTimeout(() => {
      productFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  async function deleteProduct(p: Product) {
    try {
      if (isFirebaseAdmin) {
        await deleteProductInFirestore(p.docId || p.slug);
      } else {
        await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE', authKind: 'admin' });
      }
      if (editingId === p.id) resetProductForm();
      setNotice(`Removed "${p.name}".`);
      await loadOverview();
      await onSettingsChanged();
    } catch (err) {
      setNotice(formatFirestoreUserError(err, 'Unable to remove product.'));
    }
  }

  async function updateOrder(o: Order, order_status: string, payment_status: string) {
    try {
      if (isFirebaseAdmin && o.docId) {
        await updateOrderStatusInFirestore(o.docId, o.order_number, order_status, payment_status);
      } else {
        await apiFetch(`/api/admin/orders/${o.id}`, {
          method: 'PATCH',
          authKind: 'admin',
          body: JSON.stringify({ order_status, payment_status }),
        });
      }
      await loadOverview();
    } catch (err) {
      setNotice(formatFirestoreUserError(err, 'Unable to update order status.'));
    }
  }

  async function handleSendToTcs(o: Order) {
    const orderKey = o.docId || String(o.id);
    if (o.tcs_tracking_number) return;

    setTcsErrors((prev) => {
      const next = { ...prev };
      delete next[orderKey];
      return next;
    });
    setNotice('');

    if (!isFirebaseAdmin || !o.docId) {
      setTcsErrors((prev) => ({
        ...prev,
        [orderKey]:
          'Sign in with Google (Firebase Admin) to dispatch Firestore orders through the TCS Cloud Function.',
      }));
      return;
    }

    setBookingOrderKey(orderKey);
    try {
      const res = await bookTcsShipmentInFirebase(o.docId);
      setData((prev) =>
        prev
          ? {
              ...prev,
              orders: prev.orders.map((item) =>
                (item.docId || String(item.id)) === orderKey
                  ? {
                      ...item,
                      tcs_tracking_number: res.trackingNumber,
                      tcs_booking_status: res.bookingStatus || 'Booked',
                      tcs_destination_city: res.destinationCity,
                      tcs_courier: 'TCS COD',
                      tcs_booking_message: res.message,
                      tcs_last_error: null,
                      order_status: res.orderStatus || item.order_status,
                    }
                  : item
              ),
            }
          : prev
      );
      setNotice(
        `TCS booking confirmed for ${o.order_number} — CN #${res.trackingNumber}.`
      );
      await loadOverview(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'TCS shipment booking failed. Please try again.';
      setTcsErrors((prev) => ({ ...prev, [orderKey]: msg }));
      await loadOverview(true).catch(() => {});
    } finally {
      setBookingOrderKey(null);
    }
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setNotice('');
    try {
      if (isFirebaseAdmin) {
        await saveSettingsInFirestore(settingsDraft);
      } else {
        await apiFetch('/api/admin/settings', {
          method: 'PUT',
          authKind: 'admin',
          body: JSON.stringify(settingsDraft),
        });
      }
      await onSettingsChanged();
      setNotice('Website settings & campaign videos published to homepage.');
    } catch (err) {
      setNotice(formatFirestoreUserError(err, 'Unable to save website settings.'));
    } finally {
      setSavingSettings(false);
    }
  }

  if (needsSetup === null && !authed) {
    return <div className="py-16 text-center text-sm">Loading admin console...</div>;
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-[#130D0A]/15 p-8 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019]">
              House of Rashid Management
            </p>
            <h1 className="font-serif text-3xl font-semibold mt-1">Admin Portal</h1>
            <p className="text-xs text-[#130D0A]/65 mt-2 leading-relaxed">
              Sign in with your authorized administrator Google account to manage Firestore products, orders, reviews, and storefront banners.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleAdminLogin}
            className="w-full py-3.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] transition-colors"
          >
            Sign In with Google (Admin)
          </button>

          {authError && <p className="text-xs text-red-700">{authError}</p>}

          <div className="pt-2 border-t border-[#130D0A]/10">
            <button
              type="button"
              onClick={() => setShowLegacyForm((v) => !v)}
              className="text-xs text-[#130D0A]/65 hover:text-[#4A1019] underline"
            >
              {showLegacyForm ? 'Hide Local Credentials Form' : 'Use Local Server Credentials'}
            </button>

            {showLegacyForm && (
              <form
                onSubmit={needsSetup ? handleSetup : handleLogin}
                className="space-y-3 mt-4"
              >
                {needsSetup && (
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Administrator Name"
                    className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                  />
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Admin Email"
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 8 chars)"
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
                >
                  {needsSetup ? 'Claim Local Admin Access' : 'Sign In Locally'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!data) return <div className="py-16 text-center text-sm">Loading dashboard...</div>;

  if (printOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 bg-white my-8 border border-[#130D0A]/20 space-y-6">
        <div className="flex justify-between items-start border-b pb-4">
          <div>
            <h1 className="font-serif text-2xl font-bold">HOUSE OF RASHID — INVOICE</h1>
            <p className="text-xs text-[#130D0A]/65">Order #{printOrder.order_number}</p>
          </div>
          <div className="flex gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-[#4A1019] text-white text-xs uppercase"
            >
              Print Invoice
            </button>
            <button
              type="button"
              onClick={() => setPrintOrder(null)}
              className="px-4 py-2 border text-xs uppercase"
            >
              Back
            </button>
          </div>
        </div>
        <div className="text-sm space-y-1">
          <p><strong>Customer:</strong> {printOrder.full_name} ({printOrder.phone})</p>
          <p><strong>Address:</strong> {printOrder.address}, {printOrder.city}, {printOrder.province}</p>
          <p><strong>Payment:</strong> {printOrder.payment_method} ({printOrder.payment_status})</p>
        </div>
        <div className="divide-y border-t border-b">
          {printOrder.items?.map((item) => (
            <div key={item.docId || item.id} className="py-2 flex justify-between text-sm">
              <span>{item.product_name} × {item.quantity}</span>
              <span className="tabular-nums">{formatPKR(item.line_total)}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-between text-base font-bold">
          <span>Total</span>
          <span className="tabular-nums">{formatPKR(printOrder.total_amount)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#130D0A]/10 pb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019]">
            {isFirebaseAdmin ? 'Firebase Operations Suite' : 'Operations Suite'}
          </p>
          <h1 className="font-serif text-3xl font-semibold">Admin Dashboard</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {notice && <span className="text-xs text-[#4A1019] font-medium">{notice}</span>}
          {isFirebaseAdmin && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedFirestoreCatalog}
              className="px-4 py-2 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#DFBA7C] disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Syncing Firestore...' : data.seeded ? 'Sync Catalog to Firestore' : 'Initialize Storefront in Firestore'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              if (isFirebaseAdmin) {
                await signOutFirebase().catch(() => {});
              }
              setAdminToken(null);
              setIsFirebaseAdmin(false);
              setAuthed(false);
            }}
            className="px-4 py-2 border border-[#130D0A]/25 text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {isFirebaseAdmin && data.offline && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 p-5 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-900">
            Cloud Firestore Disabled / Unreachable (house-of-rashid)
          </p>
          <p className="text-sm leading-relaxed">
            Google Cloud is returning <strong>403 Permission denied on service</strong> for <code className="font-mono text-xs">firestore.googleapis.com</code> in project <strong>house-of-rashid</strong>, so creating or saving products to Firestore is blocked. Local catalog data is currently shown. Enable the Cloud Firestore API and create the <strong>(default)</strong> Firestore database, then deploy <code className="font-mono text-xs">firestore.rules</code>:
          </p>
          <div className="flex flex-wrap gap-2.5 pt-0.5">
            <a
              href="https://console.cloud.google.com/apis/library/firestore.googleapis.com?project=house-of-rashid"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-900 text-amber-50 text-xs font-semibold uppercase tracking-wider hover:bg-amber-800 transition-colors"
            >
              <span>Enable Firestore API</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://console.firebase.google.com/project/house-of-rashid/firestore"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-400 text-amber-950 text-xs font-semibold uppercase tracking-wider hover:bg-amber-100 transition-colors"
            >
              <span>Open Firestore Console</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {isFirebaseAdmin && !data.seeded && !data.offline && (
        <div className="bg-[#130D0A] text-[#F7F0E6] border border-[#C49A59]/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.18em] text-[#C49A59]">
              First-Time Firestore Setup
            </p>
            <p className="text-sm text-[#F7F0E6]/85">
              Your Cloud Firestore database is ready. Click to publish the curated House of Rashid perfumes, watches, bags, and storefront settings to Firestore.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedFirestoreCatalog}
            className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider shrink-0 hover:bg-[#DFBA7C]"
          >
            {seeding ? 'Publishing...' : 'Publish Catalog to Firestore'}
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            'overview',
            'products',
            'categories',
            'orders',
            'customers',
            'reviews',
            'messages',
            'newsletter',
            'shopify',
            'settings',
          ] as const
        ).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold uppercase tracking-wider border ${
              tab === t
                ? 'bg-[#4A1019] text-[#F7F0E6] border-[#4A1019]'
                : 'bg-white text-[#130D0A] border-[#130D0A]/15'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Revenue', val: formatPKR(data.metrics.total_revenue) },
              { label: 'Total Orders', val: String(data.metrics.total_orders) },
              { label: 'Pending Orders', val: String(data.metrics.pending_orders) },
              { label: 'Customers', val: String(data.metrics.total_customers) },
              { label: 'Catalog Products', val: String(data.metrics.total_products) },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#130D0A]/10 p-5">
                <p className="text-xs uppercase tracking-wider text-[#130D0A]/60">{kpi.label}</p>
                <p className="font-serif text-2xl font-bold mt-2 tabular-nums text-[#130D0A]">
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-semibold">Recent Orders</h2>
              <button
                type="button"
                onClick={() => setTab('products')}
                className="px-4 py-2 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] transition-colors"
              >
                Manage Products, Images &amp; Videos
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b text-xs uppercase text-[#130D0A]/60">
                  <tr>
                    <th className="py-2 pr-4">Order #</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">City</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.orders.slice(0, 6).map((o) => (
                    <tr key={o.docId || o.id}>
                      <td className="py-2.5 pr-4 font-semibold tabular-nums">{o.order_number}</td>
                      <td className="py-2.5 pr-4">{o.full_name}</td>
                      <td className="py-2.5 pr-4">{o.city}</td>
                      <td className="py-2.5 pr-4 text-[#4A1019]">{o.order_status}</td>
                      <td className="py-2.5 text-right tabular-nums font-medium">{formatPKR(o.total_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'products' && (() => {
        const selectedCatSlug = data.categories.find((c) => c.id === pCat)?.slug || 'perfumes';
        const previewVideo = parseProductVideo(pVideoUrl);
        const searchNeedle = catalogSearch.trim().toLowerCase();
        const filteredCatalog = data.products.filter((p) => {
          const matchesCat =
            catalogCategoryFilter === 'all' || p.category_slug === catalogCategoryFilter;
          const matchesSearch =
            !searchNeedle ||
            p.name.toLowerCase().includes(searchNeedle) ||
            p.sku.toLowerCase().includes(searchNeedle) ||
            p.brand.toLowerCase().includes(searchNeedle);
          return matchesCat && matchesSearch;
        });

        const isEditingProduct = editingId !== null || Boolean(editingDocId);

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              ref={productFormRef}
              onSubmit={saveProduct}
              className={`lg:col-span-5 bg-white p-6 space-y-4 h-fit border ${
                isEditingProduct ? 'border-[#C49A59] ring-1 ring-[#C49A59]/40' : 'border-[#130D0A]/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#130D0A]/10">
                <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
                  {isEditingProduct ? (
                    <Pencil className="w-4 h-4 text-[#4A1019]" />
                  ) : (
                    <Plus className="w-4 h-4 text-[#4A1019]" />
                  )}
                  <span>{isEditingProduct ? `Edit: ${pName || 'Product'}` : 'Add New Product'}</span>
                </h2>
                {isEditingProduct && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs text-[#4A1019] hover:underline inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>New Product</span>
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Deep Ember Extrait"
                  className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Category
                  </label>
                  <select
                    value={pCat}
                    onChange={(e) => setPCat(Number(e.target.value))}
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm bg-white"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Gender
                  </label>
                  <select
                    value={pGender}
                    onChange={(e) => setPGender(e.target.value as 'Men' | 'Women' | 'Unisex')}
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Men">Men</option>
                    <option value="Women">Women</option>
                    <option value="Unisex">Unisex</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Price (PKR)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    placeholder="19999"
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Old Price
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pOldPrice}
                    onChange={(e) => setPOldPrice(e.target.value)}
                    placeholder="24999"
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Stock
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    placeholder="25"
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    placeholder="House of Rashid"
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Discount %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    value={pDiscount}
                    onChange={(e) => setPDiscount(e.target.value)}
                    placeholder="0"
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-1">
                    Color
                  </label>
                  <input
                    type="text"
                    value={pColor}
                    onChange={(e) => setPColor(e.target.value)}
                    placeholder="e.g. Black Gold"
                    className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {selectedCatSlug === 'perfumes' && (
                  <input
                    type="text"
                    value={pFamily}
                    onChange={(e) => setPFamily(e.target.value)}
                    placeholder="Fragrance Family (Woody, Amber)"
                    className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                  />
                )}
                {selectedCatSlug === 'watches' && (
                  <input
                    type="text"
                    value={pWatchStyle}
                    onChange={(e) => setPWatchStyle(e.target.value)}
                    placeholder="Watch Style (Dress, Automatic)"
                    className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                  />
                )}
                {selectedCatSlug === 'bags' && (
                  <input
                    type="text"
                    value={pBagType}
                    onChange={(e) => setPBagType(e.target.value)}
                    placeholder="Bag Type (Handbags, Tote Bags)"
                    className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                  />
                )}
                <input
                  type="text"
                  value={pSubCollection}
                  onChange={(e) => setPSubCollection(e.target.value)}
                  placeholder="Sub-Collection"
                  className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                />
              </div>

              <input
                type="text"
                value={pNotes}
                onChange={(e) => setPNotes(e.target.value)}
                placeholder="Notes / Specs (e.g. Oud · Rose · Amber)"
                className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={pShort}
                onChange={(e) => setPShort(e.target.value)}
                placeholder="Short Summary"
                className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Full Description"
                className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
              />

              {/* Product Images Manager */}
              <div className="border border-[#130D0A]/15 bg-[#FAF5EE] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5 text-[#4A1019]" />
                    <span>Product Images ({pImages.length}/8)</span>
                  </span>
                  <label className="px-3 py-1.5 bg-[#130D0A] text-[#F7F0E6] text-[11px] font-semibold uppercase tracking-wider cursor-pointer hover:bg-[#4A1019] inline-flex items-center gap-1.5">
                    <Upload className="w-3 h-3" />
                    <span>{uploadingMedia === 'image' ? 'Uploading...' : 'Upload Images'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste image URL (/assets/... or https://...)"
                    className="flex-1 bg-white border border-[#130D0A]/20 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 border border-[#130D0A]/25 bg-white text-xs font-semibold hover:bg-[#F7F0E6]"
                  >
                    Add
                  </button>
                </div>

                {pImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {pImages.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="relative group border border-[#130D0A]/20 bg-white">
                        <img src={url} alt="" className="w-full h-16 object-cover" />
                        {idx === 0 ? (
                          <span className="absolute bottom-0 inset-x-0 bg-[#4A1019] text-[#F7F0E6] text-[9px] font-semibold uppercase text-center py-0.5">
                            Main
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMakePrimaryImage(idx)}
                            className="absolute bottom-0 inset-x-0 bg-[#130D0A]/80 text-[#F7F0E6] text-[9px] uppercase py-0.5 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center justify-center gap-0.5"
                            title="Set as primary image"
                          >
                            <Star className="w-2.5 h-2.5 text-[#C49A59]" />
                            <span>Set Main</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          aria-label="Remove image"
                          className="absolute top-1 right-1 w-5 h-5 bg-[#130D0A]/85 text-white flex items-center justify-center hover:bg-red-700"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Video Manager */}
              <div className="border border-[#130D0A]/15 bg-[#FAF5EE] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-[#4A1019]" />
                      <span>Product Video (Optional)</span>
                    </span>
                    {isFirebaseAdmin ? (
                      <span className="px-2 py-0.5 bg-emerald-900/10 border border-emerald-800/25 text-emerald-900 text-[10px] font-semibold uppercase tracking-wider">
                        Firebase Live Sync
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleGoogleAdminLogin}
                        className="px-2 py-0.5 border border-[#4A1019]/30 bg-white text-[#4A1019] text-[10px] font-semibold uppercase tracking-wider hover:bg-[#4A1019] hover:text-white transition-colors"
                      >
                        Connect Google for Firebase
                      </button>
                    )}
                  </div>
                  <label className="px-3 py-1.5 bg-[#C49A59] text-[#130D0A] text-[11px] font-semibold uppercase tracking-wider cursor-pointer hover:bg-[#DFBA7C] inline-flex items-center gap-1.5">
                    <Upload className="w-3 h-3" />
                    <span>
                      {uploadingMedia === 'video' ? `Uploading... ${uploadProgress}%` : 'Upload Video'}
                    </span>
                    <input
                      type="file"
                      accept="video/*,.mp4,.webm,.mov,.m4v,.ogv,.mkv"
                      onChange={handleUploadVideo}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={pVideoUrl}
                    onChange={(e) => setPVideoUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (editingId || editingDocId)) {
                        e.preventDefault();
                        handleSaveFormVideo();
                      }
                    }}
                    placeholder="Paste video URL (.mp4, YouTube, Drive) or upload MP4/WEBM (max 100MB)"
                    className="flex-1 min-w-[200px] bg-white border border-[#130D0A]/20 px-2.5 py-1.5 text-xs"
                  />
                  {(editingId || editingDocId) && (
                    <button
                      type="button"
                      disabled={savingVideoKey !== null}
                      onClick={() => handleSaveFormVideo()}
                      className="px-3 py-1.5 bg-[#130D0A] text-[#C49A59] text-xs font-semibold uppercase tracking-wider hover:bg-[#4A1019] hover:text-white disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{savingVideoKey ? 'Saving...' : 'Save to Firebase'}</span>
                    </button>
                  )}
                  {pVideoUrl && (
                    <button
                      type="button"
                      disabled={savingVideoKey !== null}
                      onClick={() => {
                        setPVideoUrl('');
                        if (editingId || editingDocId) {
                          handleSaveFormVideo('');
                        }
                      }}
                      className="px-2.5 py-1.5 border border-[#130D0A]/25 bg-white text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {(editingId || editingDocId) && (
                  <p className="text-[11px] text-[#130D0A]/65">
                    Uploading a video or clicking &ldquo;Save to Firebase&rdquo; immediately updates this product in Firebase Firestore.
                  </p>
                )}

                {previewVideo && (
                  <div className="aspect-video bg-black border border-[#130D0A]/20 overflow-hidden">
                    {previewVideo.kind === 'native' ? (
                      <video
                        src={previewVideo.src}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <iframe
                        src={previewVideo.src}
                        title="Product video preview"
                        className="w-full h-full border-0"
                        allowFullScreen
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Homepage Placement Flags */}
              <div className="flex flex-wrap gap-4 text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} />
                  <span>Featured</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pBestSeller} onChange={(e) => setPBestSeller(e.target.checked)} />
                  <span>Best Seller (Runway)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pNewArrival} onChange={(e) => setPNewArrival(e.target.checked)} />
                  <span>New Arrival</span>
                </label>
              </div>

              {formError && <p className="text-xs text-red-700 font-medium">{formError}</p>}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingProduct || uploadingMedia !== null}
                  className="px-5 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50"
                >
                  {savingProduct
                    ? 'Saving...'
                    : isEditingProduct
                    ? 'Update Product'
                    : 'Create Product'}
                </button>
                {isEditingProduct && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="px-4 py-2.5 border text-xs uppercase"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#130D0A]/10 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold">
                  Catalog ({filteredCatalog.length} of {data.products.length})
                </h2>
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 text-[#130D0A]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search name, SKU, brand..."
                    className="w-full border border-[#130D0A]/20 pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'perfumes', label: 'Perfumes' },
                  { key: 'watches', label: 'Watches' },
                  { key: 'bags', label: 'Bags' },
                  { key: 'decor', label: 'Decor' },
                ].map((catBtn) => (
                  <button
                    key={catBtn.key}
                    type="button"
                    onClick={() => setCatalogCategoryFilter(catBtn.key)}
                    className={`px-3 py-1 text-xs uppercase tracking-wider border ${
                      catalogCategoryFilter === catBtn.key
                        ? 'bg-[#130D0A] text-[#F7F0E6] border-[#130D0A]'
                        : 'bg-[#FAF5EE] text-[#130D0A] border-[#130D0A]/15'
                    }`}
                  >
                    {catBtn.label}
                  </button>
                ))}
              </div>

              <div className="divide-y">
                {filteredCatalog.map((p) => {
                  const rowKey = p.docId || p.slug || String(p.id);
                  const isQuickOpen = quickVideoKey === rowKey;
                  const isQuickPriceOpen = quickPriceKey === rowKey;
                  const isSavingThisRow = savingVideoKey === rowKey;
                  const isSavingThisPrice = savingPriceKey === rowKey;
                  const isRowBeingEdited =
                    (editingDocId && (p.docId === editingDocId || p.slug === editingDocId)) ||
                    (editingId !== null && p.id === editingId);
                  return (
                    <div
                      key={p.docId || p.id}
                      className={`py-3 space-y-2.5 ${isRowBeingEdited ? 'bg-[#FAF5EE]/70 px-2 -mx-2' : ''}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <img src={p.primary_image} alt={p.name} className="w-14 h-12 object-cover bg-[#F7F0E6] border border-[#130D0A]/10 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold truncate">{p.name}</p>
                              {parseProductVideo(p.video_url) && (
                                <span className="px-1.5 py-0.5 bg-[#130D0A] text-[#C49A59] text-[10px] uppercase tracking-wider inline-flex items-center gap-1 shrink-0">
                                  <Film className="w-2.5 h-2.5" />
                                  <span>Video</span>
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#130D0A]/60 tabular-nums">
                              {p.category_name} · <span className="font-semibold text-[#130D0A]">{formatPKR(p.price)}</span>
                              {p.old_price ? ` (was ${formatPKR(p.old_price)})` : ''} · Stock {p.stock} · {p.images.length} {p.images.length === 1 ? 'img' : 'imgs'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isQuickPriceOpen) {
                                setQuickPriceKey(null);
                              } else {
                                setQuickPriceKey(rowKey);
                                setQuickPriceVal(String(p.price));
                                setQuickOldPriceVal(p.old_price ? String(p.old_price) : '');
                                setQuickVideoKey(null);
                              }
                            }}
                            className={`px-2.5 py-1.5 border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                              isQuickPriceOpen
                                ? 'bg-[#4A1019] text-[#F7F0E6] border-[#4A1019]'
                                : 'border-[#130D0A]/25 text-[#130D0A] hover:bg-[#FAF5EE]'
                            }`}
                          >
                            <Tag className="w-3 h-3" />
                            <span>Price</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isQuickOpen) {
                                setQuickVideoKey(null);
                              } else {
                                setQuickVideoKey(rowKey);
                                setQuickVideoInput(p.video_url || '');
                                setQuickPriceKey(null);
                              }
                            }}
                            className={`px-2.5 py-1.5 border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                              isQuickOpen
                                ? 'bg-[#130D0A] text-[#C49A59] border-[#130D0A]'
                                : 'border-[#C49A59]/50 text-[#4A1019] hover:bg-[#FAF5EE]'
                            }`}
                          >
                            <Film className="w-3 h-3" />
                            <span>{p.video_url ? 'Video' : '+ Video'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className={`px-3 py-1.5 border text-xs font-medium transition-colors ${
                              isRowBeingEdited
                                ? 'bg-[#C49A59] text-[#130D0A] border-[#C49A59]'
                                : 'border-[#130D0A]/25 hover:bg-[#F7F0E6]'
                            }`}
                          >
                            {isRowBeingEdited ? 'Editing' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(p)}
                            className="p-1.5 text-[#130D0A]/60 hover:text-red-700"
                            aria-label="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isQuickPriceOpen && (
                        <div className="bg-[#FAF5EE] border border-[#130D0A]/15 p-3 space-y-2">
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#4A1019]">
                            Quick Price Update — {p.name}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex-1 min-w-[130px]">
                              <input
                                type="number"
                                min={1}
                                value={quickPriceVal}
                                onChange={(e) => setQuickPriceVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleQuickPriceSave(p);
                                  }
                                }}
                                placeholder="New Price (PKR)"
                                className="w-full bg-white border border-[#130D0A]/20 px-2.5 py-1.5 text-xs tabular-nums"
                              />
                            </div>
                            <div className="flex-1 min-w-[130px]">
                              <input
                                type="number"
                                min={0}
                                value={quickOldPriceVal}
                                onChange={(e) => setQuickOldPriceVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleQuickPriceSave(p);
                                  }
                                }}
                                placeholder="Old Price (optional)"
                                className="w-full bg-white border border-[#130D0A]/20 px-2.5 py-1.5 text-xs tabular-nums"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={isSavingThisPrice}
                              onClick={() => handleQuickPriceSave(p)}
                              className="px-3.5 py-1.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50"
                            >
                              {isSavingThisPrice ? 'Saving...' : 'Save Price'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickPriceKey(null)}
                              className="px-2.5 py-1.5 border border-[#130D0A]/20 bg-white text-xs hover:bg-[#F7F0E6]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {isQuickOpen && (
                        <div className="bg-[#FAF5EE] border border-[#130D0A]/15 p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4A1019]">
                              Instant Firebase Video Update — {p.name}
                            </span>
                            <label className="px-2.5 py-1 bg-[#C49A59] text-[#130D0A] text-[11px] font-semibold uppercase tracking-wider cursor-pointer hover:bg-[#DFBA7C] inline-flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>
                                {isSavingThisRow && uploadingMedia === 'video'
                                  ? `Uploading... ${uploadProgress}%`
                                  : 'Upload Video'}
                              </span>
                              <input
                                type="file"
                                accept="video/*,.mp4,.webm,.mov,.m4v,.ogv,.mkv"
                                onChange={(e) => handleQuickVideoUpload(p, e)}
                                className="hidden"
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={quickVideoInput}
                              onChange={(e) => setQuickVideoInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleQuickVideoSave(p, quickVideoInput);
                                }
                              }}
                              placeholder="Paste YouTube, Google Drive, or MP4 URL..."
                              className="flex-1 min-w-[180px] bg-white border border-[#130D0A]/20 px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={isSavingThisRow}
                              onClick={() => handleQuickVideoSave(p, quickVideoInput)}
                              className="px-3 py-1.5 bg-[#130D0A] text-[#C49A59] text-xs font-semibold uppercase tracking-wider hover:bg-[#4A1019] hover:text-white disabled:opacity-50"
                            >
                              {isSavingThisRow ? 'Saving...' : 'Save to Firebase'}
                            </button>
                            {p.video_url && (
                              <button
                                type="button"
                                disabled={isSavingThisRow}
                                onClick={() => handleQuickVideoSave(p, '')}
                                className="px-2.5 py-1.5 border border-[#130D0A]/25 bg-white text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredCatalog.length === 0 && (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-xs text-[#130D0A]/60">
                      {isFirebaseAdmin && !data.seeded
                        ? 'Your Cloud Firestore catalog is empty. Publish the existing storefront products to edit them here, or add a new product on the left.'
                        : 'No matching products found.'}
                    </p>
                    {isFirebaseAdmin && !data.seeded && (
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeedFirestoreCatalog}
                        className="px-4 py-2 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] disabled:opacity-50"
                      >
                        {seeding ? 'Publishing...' : 'Publish Existing Products to Firestore'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {data.categories.map((c) => (
            <div key={c.id} className="bg-white border border-[#130D0A]/10 p-6 space-y-2">
              <h3 className="font-serif text-xl font-semibold">{c.name}</h3>
              <p className="text-xs text-[#4A1019] uppercase tracking-wider">/{c.slug}</p>
              <p className="text-sm text-[#130D0A]/75">{c.description}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold">Order Management</h2>
            <p className="text-xs text-[#130D0A]/60">
              Dispatch COD parcels directly to TCS Courier and monitor CN tracking status.
            </p>
          </div>
          <div className="space-y-4">
            {data.orders.map((o) => {
              const orderKey = o.docId || String(o.id);
              const isBookingThis = bookingOrderKey === orderKey;
              const isAlreadyBooked = Boolean(o.tcs_tracking_number);
              const displayError =
                tcsErrors[orderKey] || (!isAlreadyBooked ? o.tcs_last_error : null);
              const totalPieces =
                o.items?.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0) || 1;
              const codAmount =
                o.payment_status === 'Paid' ? 0 : Math.round(Number(o.total_amount) || 0);

              return (
                <div key={orderKey} className="border border-[#130D0A]/10 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold tabular-nums">
                          {o.order_number} — {o.full_name}
                        </p>
                        {isAlreadyBooked ? (
                          <span className="px-2 py-0.5 bg-emerald-900/10 border border-emerald-800/25 text-emerald-900 text-[11px] font-semibold uppercase tracking-wider">
                            TCS {o.tcs_booking_status || 'Booked'} · CN {o.tcs_tracking_number}
                          </span>
                        ) : o.tcs_booking_status === 'Booking' ? (
                          <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-700/25 text-amber-900 text-[11px] font-semibold uppercase tracking-wider">
                            Booking in Progress
                          </span>
                        ) : o.tcs_booking_status === 'Failed' ? (
                          <span className="px-2 py-0.5 bg-red-50 border border-red-200 text-red-800 text-[11px] font-semibold uppercase tracking-wider">
                            TCS Failed
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[#130D0A]/65">
                        {o.phone} · {o.address}, {o.city}, {o.province} · {o.payment_method} ·{' '}
                        <span className="tabular-nums font-medium text-[#130D0A]">
                          COD {formatPKR(codAmount)}
                        </span>{' '}
                        · {totalPieces} {totalPieces === 1 ? 'pc' : 'pcs'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={o.order_status}
                        onChange={(e) => updateOrder(o, e.target.value, o.payment_status)}
                        className="border px-2.5 py-1.5 text-xs bg-white"
                      >
                        {['Order Placed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <select
                        value={o.payment_status}
                        onChange={(e) => updateOrder(o, o.order_status, e.target.value)}
                        className="border px-2.5 py-1.5 text-xs bg-white"
                      >
                        {['Pending', 'Awaiting Verification', 'Paid', 'Refunded'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={
                          isAlreadyBooked ||
                          isBookingThis ||
                          o.tcs_booking_status === 'Booking' ||
                          o.order_status === 'Cancelled'
                        }
                        onClick={() => handleSendToTcs(o)}
                        className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors ${
                          isAlreadyBooked
                            ? 'bg-[#130D0A]/10 text-[#130D0A]/50 border border-[#130D0A]/15 cursor-not-allowed'
                            : 'bg-[#4A1019] text-[#F7F0E6] hover:bg-[#350A11] disabled:opacity-50 disabled:cursor-not-allowed'
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>
                          {isBookingThis
                            ? 'Sending to TCS...'
                            : isAlreadyBooked
                              ? 'Sent to TCS'
                              : 'Send to TCS'}
                        </span>
                      </button>
                      {o.tcs_tracking_number && (
                        <a
                          href={`https://www.tcsexpress.com/track/${encodeURIComponent(o.tcs_tracking_number)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 border border-[#C49A59] bg-[#FAF5EE] text-[#130D0A] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1 hover:bg-[#C49A59]/25"
                        >
                          <span>Track</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setPrintOrder(o)}
                        className="px-3 py-1.5 border text-xs inline-flex items-center gap-1 hover:bg-[#F7F0E6]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>
                    </div>
                  </div>

                  {displayError && (
                    <div className="bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
                      <strong>TCS Booking Error:</strong> {displayError}
                    </div>
                  )}
                </div>
              );
            })}
            {data.orders.length === 0 && (
              <p className="text-sm text-[#130D0A]/60 py-6 text-center">
                No customer orders found yet.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="bg-white border border-[#130D0A]/10 p-6">
          <h2 className="font-serif text-xl font-semibold mb-4">Registered Customers</h2>
          <table className="w-full text-sm text-left">
            <thead className="border-b text-xs uppercase text-[#130D0A]/60">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Phone</th>
                <th className="py-2">Orders</th>
                <th className="py-2 text-right">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5">{c.full_name}</td>
                  <td className="py-2.5">{c.email}</td>
                  <td className="py-2.5">{c.phone}</td>
                  <td className="py-2.5 tabular-nums">{c.order_count}</td>
                  <td className="py-2.5 text-right tabular-nums">{formatPKR(c.total_spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white border border-[#130D0A]/10 p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Customer Reviews</h2>
          {data.reviews.map((r) => (
            <div key={r.docId || r.id} className="border p-4 flex justify-between items-start gap-4">
              <div>
                <p className="text-sm font-semibold">{r.reviewer_name} on {r.product_name} ({r.rating}/5)</p>
                <p className="text-sm text-[#130D0A]/75 mt-1">{r.comment}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    if (isFirebaseAdmin && r.docId) {
                      await deleteReviewInFirestore(r.docId);
                    } else {
                      await apiFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE', authKind: 'admin' });
                    }
                    await loadOverview();
                  } catch (err) {
                    setNotice(formatFirestoreUserError(err, 'Unable to delete review.'));
                  }
                }}
                className="text-xs text-red-700 hover:underline"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'messages' && (
        <div className="bg-white border border-[#130D0A]/10 p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Contact Inquiries</h2>
          {data.messages.map((m) => (
            <div key={m.id} className="border p-4 space-y-1">
              <div className="flex justify-between text-sm font-semibold">
                <span>{m.subject} — {m.full_name}</span>
                <span className="text-xs text-[#4A1019]">{m.status}</span>
              </div>
              <p className="text-xs text-[#130D0A]/60">{m.email} · {m.phone}</p>
              <p className="text-sm text-[#130D0A]/80 pt-1">{m.message}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'newsletter' && (
        <div className="bg-white border border-[#130D0A]/10 p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Newsletter Subscribers ({data.subscribers.length})</h2>
          <div className="divide-y text-sm">
            {data.subscribers.map((s) => (
              <div key={s.id} className="py-2 flex justify-between">
                <span>{s.email}</span>
                <span className="text-xs text-[#130D0A]/55">{s.created_at}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'shopify' && (
        <ShopifyAdminPanel
          firebaseUser={firebaseUser}
          catalogProducts={data.products}
        />
      )}

      {tab === 'settings' && (
        <form onSubmit={saveSettings} className="bg-white border border-[#130D0A]/10 p-6 space-y-5 max-w-2xl">
          <h2 className="font-serif text-xl font-semibold">Website &amp; Campaign Video Settings</h2>

          {/* Main Video Quick Manager */}
          <div className="border border-[#4A1019]/25 bg-[#FAF5EE] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 text-[#4A1019]">
                  <Film className="w-4 h-4" />
                  <span>Main Video</span>
                </h3>
                <p className="text-[11px] text-[#130D0A]/70 mt-1">
                  Replace the homepage featured video without changing code. Supports MP4 or WEBM uploads (max 50 MB) or a direct video URL.
                </p>
              </div>
              <label
                className={`px-3.5 py-2 bg-[#C49A59] text-[#130D0A] text-[11px] font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] inline-flex items-center gap-1.5 shrink-0 ${
                  uploadingMainVideo || savingMainVideo
                    ? 'opacity-60 pointer-events-none'
                    : 'cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingMainVideo
                    ? `Uploading... ${uploadProgress}%`
                    : 'Upload Video (MP4 / WEBM)'}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,.mp4,.webm"
                  onChange={handleUploadMainVideoFile}
                  disabled={uploadingMainVideo || savingMainVideo}
                  className="hidden"
                />
              </label>
            </div>

            {(() => {
              const previewTarget =
                mainVideoInput.trim() ||
                extractCampaignVideoUrls(settingsDraft.campaign_video_url)[0] ||
                DEFAULT_CAMPAIGN_VIDEO_URL;
              const parsedPreview = parseProductVideo(previewTarget);
              return (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#130D0A]/60">
                    Current Video Preview
                  </p>
                  <div className="w-full aspect-video bg-black border border-[#130D0A]/15 overflow-hidden">
                    {parsedPreview?.kind === 'native' ? (
                      <video
                        key={parsedPreview.src}
                        src={parsedPreview.src}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover bg-black"
                      />
                    ) : parsedPreview?.kind === 'embed' ? (
                      <iframe
                        key={parsedPreview.src}
                        src={parsedPreview.src}
                        title="Main video preview"
                        className="w-full h-full border-0 bg-black"
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#F7F0E6]/65 px-4 text-center">
                        No valid video preview available. Upload an MP4/WEBM file or paste a valid URL.
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="space-y-1.5">
              <label
                htmlFor="main-video-url-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#130D0A]/75"
              >
                Or paste a video URL
              </label>
              <input
                id="main-video-url-input"
                type="text"
                value={mainVideoInput}
                onChange={(e) => {
                  setMainVideoInput(e.target.value);
                  setMainVideoError('');
                  setMainVideoSuccess('');
                }}
                placeholder="https://... (.mp4, .webm, YouTube, Drive) or /uploads/main-video.mp4"
                className="w-full bg-white border border-[#130D0A]/20 px-3 py-2 text-xs"
              />
              <p className="text-[11px] text-[#130D0A]/65 leading-relaxed">
                Fastest free option: upload your video to <strong>Shopify Admin → Content → Files</strong> (or Google Drive / YouTube) and paste its link above. For direct file uploads on Vercel, either configure Cloudinary env vars or enable{' '}
                <a
                  href="https://console.firebase.google.com/project/house-of-rashid/storage"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#4A1019] hover:text-[#130D0A]"
                >
                  Firebase Storage (house-of-rashid)
                </a>{' '}
                and deploy <code className="font-mono text-[10px]">storage.rules</code>.
              </p>
            </div>

            {mainVideoError && (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 font-medium"
              >
                {mainVideoError}
              </p>
            )}
            {mainVideoSuccess && (
              <p
                role="status"
                className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-2 font-medium"
              >
                {mainVideoSuccess}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSaveMainVideo}
                disabled={savingMainVideo || uploadingMainVideo}
                className="px-5 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingMainVideo ? 'Saving...' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetMainVideo}
                disabled={savingMainVideo || uploadingMainVideo}
                className="px-4 py-2.5 border border-[#130D0A]/25 bg-white text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F0E6] disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default</span>
              </button>
            </div>
          </div>

          {/* Dedicated Homepage 16:9 Auto-Rotating Campaign Video Playlist */}
          <div className="border border-[#C49A59]/40 bg-[#FAF5EE] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-[#4A1019]" />
                  <span>
                    Homepage 16:9 Auto-Play Video Playlist ({extractCampaignVideoUrls(settingsDraft.campaign_video_url).length})
                  </span>
                </span>
                <p className="text-[11px] text-[#130D0A]/65 mt-0.5">
                  Upload MP4/WEBM/MOV videos (up to 100MB each) or paste Google Drive/YouTube links. Videos play in 16:9 widescreen and switch sequentially.
                </p>
              </div>
              <label className="px-3 py-1.5 bg-[#C49A59] text-[#130D0A] text-[11px] font-semibold uppercase tracking-wider cursor-pointer hover:bg-[#DFBA7C] inline-flex items-center gap-1.5 shrink-0">
                <Upload className="w-3 h-3" />
                <span>
                  {uploadingMedia === 'campaign' ? `Uploading... ${uploadProgress}%` : 'Upload Video(s)'}
                </span>
                <input
                  type="file"
                  multiple
                  accept="video/*,.mp4,.webm,.mov,.m4v,.ogv,.mkv"
                  onChange={handleUploadCampaignVideo}
                  className="hidden"
                />
              </label>
            </div>

            {campaignError && (
              <p className="text-xs text-red-700 font-medium">{campaignError}</p>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={campaignVideoInput}
                onChange={(e) => setCampaignVideoInput(e.target.value)}
                placeholder="Paste Google Drive, YouTube, or direct .mp4 URL (https://...) and click Add"
                className="flex-1 bg-white border border-[#130D0A]/20 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCampaignVideoUrl}
                className="px-3.5 py-2 border border-[#130D0A]/25 bg-white text-xs font-semibold hover:bg-[#F7F0E6]"
              >
                Add Video
              </button>
            </div>

            {(() => {
              const playlist = extractCampaignVideoUrls(settingsDraft.campaign_video_url);
              if (playlist.length === 0) {
                return (
                  <p className="text-[11px] text-[#130D0A]/55 italic">
                    No campaign videos added yet — the lower 16:9 homepage section stays solid black until you add videos and save.
                  </p>
                );
              }
              return (
                <div className="space-y-2">
                  {playlist.map((url, idx) => {
                    const parsed = parseProductVideo(url);
                    return (
                      <div
                        key={`${url}-${idx}`}
                        className="bg-white border border-[#130D0A]/15 p-2.5 flex items-center gap-3"
                      >
                        <div className="w-24 aspect-video bg-black overflow-hidden shrink-0">
                          {parsed?.kind === 'native' ? (
                            <video
                              src={parsed.src}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-[#C49A59]">
                              Embed
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#130D0A]">
                            Video #{idx + 1}
                          </p>
                          <p className="text-[11px] text-[#130D0A]/60 truncate">{url}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveCampaignVideo(idx, -1)}
                            aria-label="Move up"
                            className="p-1.5 border border-[#130D0A]/15 hover:bg-[#F7F0E6] disabled:opacity-35"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === playlist.length - 1}
                            onClick={() => handleMoveCampaignVideo(idx, 1)}
                            aria-label="Move down"
                            className="p-1.5 border border-[#130D0A]/15 hover:bg-[#F7F0E6] disabled:opacity-35"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCampaignVideo(idx)}
                            aria-label="Remove video"
                            className="p-1.5 border border-[#130D0A]/15 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {Object.entries(settingsDraft)
            .filter(([key]) => key !== 'campaign_video_url' && key !== 'hero_video_url')
            .map(([key, val]) => (
              <div key={key}>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1">
                  {key.replace(/_/g, ' ')}
                </label>
                <input
                  type="text"
                  value={val}
                  onChange={(e) => setSettingsDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
                />
              </div>
            ))}
          <button
            type="submit"
            disabled={savingSettings || uploadingMedia === 'campaign'}
            className="px-6 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50"
          >
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      )}
    </div>
  );
}

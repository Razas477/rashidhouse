import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, ChevronRight, Film, Heart, MessageCircle, Minus, Plus, ShieldCheck, Star, Truck, RefreshCw } from 'lucide-react';
import type { AppRoute, CartState, Product, ProductVariant, Review } from '../types';
import { apiFetch, formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { parseProductVideo } from '../lib/media';
import { buildWhatsAppOrderUrl } from '../lib/whatsapp';
import {
  fetchProductDetailFromFirestore,
  submitReviewToFirestore,
} from '../lib/firebaseStore';
import {
  fetchShopifyProductByHandle,
  getOrCreateShopifyCheckoutUrl,
  isSafeHttpsUrl,
  isShopifyStorefrontConfigured,
  searchShopifyProducts,
} from '../lib/shopify';
import { getStaticProductDetail, isComingSoonProduct } from '../data/catalog';
import { ProductCard } from '../components/ProductCard';

interface ProductDetailPageProps {
  slug: string;
  firestoreSeeded?: boolean;
  shopifyActive?: boolean;
  shopifyProducts?: Product[];
  firebaseUser?: User | null;
  contactWhatsapp?: string;
  wishlistedIds: number[];
  onToggleWishlist: (id: number) => void;
  onAddToCart: (
    id: number,
    quantity?: number,
    variantIdOverride?: string,
    options?: { openDrawer?: boolean }
  ) => Promise<CartState | null | void>;
  onRequireCheckoutAuth?: () => Promise<User>;
  onProceedToCheckout?: (cartOverride?: CartState, authenticatedUser?: User) => Promise<void>;
  navigate: (route: AppRoute) => void;
}

export function ProductDetailPage({
  slug,
  firestoreSeeded,
  shopifyActive,
  shopifyProducts,
  firebaseUser,
  contactWhatsapp,
  wishlistedIds,
  onToggleWishlist,
  onAddToCart,
  onRequireCheckoutAuth,
  onProceedToCheckout,
  navigate,
}: ProductDetailPageProps) {
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImage, setActiveImage] = useState('');
  const [showVideo, setShowVideo] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [tab, setTab] = useState<'description' | 'shipping' | 'reviews'>('description');
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSuccess, setRevSuccess] = useState('');
  const [buyingNow, setBuyingNow] = useState(false);
  const [buyNowError, setBuyNowError] = useState('');

  async function loadProduct() {
    if (shopifyActive) {
      const normalizedSlug = slug.trim().toLowerCase();
      const localMatch = (shopifyProducts || []).find(
        (p) =>
          p.slug.trim().toLowerCase() === normalizedSlug ||
          (p.shopify_handle || '').trim().toLowerCase() === normalizedSlug
      );
      let shpProduct =
        localMatch || (await fetchShopifyProductByHandle(normalizedSlug, shopifyProducts || []));
      if (!shpProduct && normalizedSlug) {
        const titleHint = normalizedSlug.replace(/-/g, ' ');
        const searched = await searchShopifyProducts(titleHint, shopifyProducts || []);
        shpProduct =
          searched.find(
            (p) =>
              p.slug.trim().toLowerCase() === normalizedSlug ||
              (p.shopify_handle || '').trim().toLowerCase() === normalizedSlug ||
              p.name.trim().toLowerCase() === titleHint
          ) || null;
      }
      if (shpProduct) {
        setProduct(shpProduct);
        setSelectedVariant(
          shpProduct.shopify_variants?.find((v) => v.availableForSale) ||
            shpProduct.shopify_variants?.[0] ||
            null
        );
        setRelated(
          (shopifyProducts || [])
            .filter((p) => p.category_slug === shpProduct!.category_slug && p.id !== shpProduct!.id)
            .slice(0, 4)
        );
        setReviews(getStaticProductDetail(slug).reviews);
        setActiveImage(shpProduct.primary_image);
        setShowVideo(false);
        setQuantity(1);
        return;
      }
    }
    if (firestoreSeeded) {
      try {
        const fsDetail = await fetchProductDetailFromFirestore(slug);
        if (fsDetail.product) {
          setProduct(fsDetail.product);
          setSelectedVariant(null);
          setReviews(fsDetail.reviews);
          setRelated(fsDetail.related);
          setActiveImage(fsDetail.product.primary_image);
          setShowVideo(false);
          setQuantity(1);
          return;
        }
      } catch {
        // Fall through to Express/static fallback
      }
    }
    try {
      const data = await apiFetch<{ product: Product; reviews: Review[]; related: Product[] }>(
        `/api/products/${encodeURIComponent(slug)}`
      );
      setProduct(data.product);
      setReviews(data.reviews);
      setRelated(data.related);
      setActiveImage(data.product.primary_image);
      setShowVideo(false);
      setQuantity(1);
    } catch {
      const fallback = getStaticProductDetail(slug);
      setProduct(fallback.product);
      setReviews(fallback.reviews);
      setRelated(fallback.related);
      setActiveImage(fallback.product?.primary_image || '');
      setShowVideo(false);
      setQuantity(1);
    }
  }

  useEffect(() => {
    loadProduct();
  }, [slug, firestoreSeeded, shopifyActive, shopifyProducts]);

  async function submitReview(e: FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (firestoreSeeded && firebaseUser && firebaseUser.emailVerified) {
      await submitReviewToFirestore({
        uid: firebaseUser.uid,
        product,
        reviewer_name: revName,
        reviewer_city: revCity,
        rating: revRating,
        comment: revComment,
      });
    } else {
      await apiFetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          reviewer_name: revName,
          reviewer_city: revCity,
          rating: revRating,
          comment: revComment,
        }),
      });
    }
    setRevName('');
    setRevCity('');
    setRevComment('');
    setRevSuccess('Your review has been published.');
    await loadProduct();
  }

  if (!product) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 py-20 text-center text-sm text-[#130D0A]/65">
        Loading piece details...
      </div>
    );
  }

  const isWishlisted = wishlistedIds.includes(product.id);
  const isComingSoon = isComingSoonProduct(product);
  const notes = (product.scent_notes || '').split('·').map((s) => s.trim()).filter(Boolean);
  const parsedVideo = parseProductVideo(product.video_url);
  const activePrice = selectedVariant?.price ?? product.price;
  const activeOldPrice =
    selectedVariant?.compareAtPrice && selectedVariant.compareAtPrice > activePrice
      ? selectedVariant.compareAtPrice
      : product.old_price;
  const activeDiscount =
    activeOldPrice && activeOldPrice > activePrice
      ? Math.round(((activeOldPrice - activePrice) / activeOldPrice) * 100)
      : product.discount_percent;
  const activeSku = selectedVariant?.sku || product.sku;
  const activeStock =
    selectedVariant
      ? selectedVariant.availableForSale
        ? typeof selectedVariant.quantityAvailable === 'number'
          ? selectedVariant.quantityAvailable
          : product.stock || 15
        : 0
      : product.stock;
  const variantList = product.shopify_variants || [];
  const hasMultipleVariants =
    variantList.length > 1 ||
    (variantList.length === 1 && variantList[0].title !== 'Default Title');

  const categoryRoute: AppRoute =
    product.category_slug === 'watches'
      ? { page: 'watches' }
      : product.category_slug === 'bags'
      ? { page: 'bags' }
      : product.category_slug === 'decor'
      ? { page: 'decor' }
      : { page: 'perfumes' };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#130D0A]/10 text-xs">
        <a
          href={routeToPath(categoryRoute)}
          onClick={(e) => handleLinkClick(e, categoryRoute, navigate)}
          className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#4A1019] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to {product.category_name}</span>
        </a>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[#130D0A]/65">
          <a
            href={routeToPath({ page: 'home' })}
            onClick={(e) => handleLinkClick(e, { page: 'home' }, navigate)}
            className="hover:text-[#4A1019] hover:underline"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <a
            href={routeToPath(categoryRoute)}
            onClick={(e) => handleLinkClick(e, categoryRoute, navigate)}
            className="hover:text-[#4A1019] hover:underline"
          >
            {product.category_name}
          </a>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <span className="text-[#130D0A] font-medium truncate max-w-[200px] sm:max-w-none">
            {product.name}
          </span>
        </nav>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Image & Video Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div
            className={`group/gallery relative aspect-[5/4] border border-[#130D0A]/10 overflow-hidden ${
              product.category_slug === 'decor'
                ? 'bg-[#0B0908]'
                : product.category_slug === 'perfumes' || product.category_slug === 'bags'
                ? 'bg-[#F6F5F1]'
                : 'bg-[#130D0A]'
            }`}
          >
            {isComingSoon && (
              <div
                className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#130D0A]/75 backdrop-blur-[2px] opacity-0 group-hover/gallery:opacity-100 transition-opacity duration-300 px-4 text-center pointer-events-none"
                aria-hidden="true"
              >
                <span className="border border-[#C49A59]/80 px-6 py-2.5 font-serif text-xl sm:text-2xl font-semibold uppercase tracking-[0.22em] text-[#F7F0E6]">
                  Coming Soon
                </span>
                <span className="mt-2.5 text-xs uppercase tracking-[0.22em] text-[#C49A59]">
                  New Release · 50 ml
                </span>
              </div>
            )}
            {showVideo && parsedVideo ? (
              parsedVideo.kind === 'native' ? (
                <video
                  src={parsedVideo.src}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <iframe
                  src={parsedVideo.src}
                  title={`${product.name} Video`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0 bg-black"
                />
              )
            ) : (
              <img
                src={activeImage || product.primary_image}
                alt={product.name}
                fetchPriority="high"
                decoding="async"
                width={1000}
                height={800}
                referrerPolicy="no-referrer"
                className={`w-full h-full ${
                  product.category_slug === 'decor'
                    ? 'object-contain bg-[#0B0908] p-2'
                    : product.category_slug === 'perfumes' || product.category_slug === 'bags'
                    ? 'object-contain bg-[#F6F5F1] p-2 sm:p-4'
                    : 'object-cover bg-white'
                }`}
              />
            )}
          </div>
          {(product.images.length > 1 || Boolean(parsedVideo)) && (
            <div className="flex flex-wrap gap-3">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setActiveImage(img.image_url);
                    setShowVideo(false);
                  }}
                  className={`w-24 h-20 border overflow-hidden ${
                    product.category_slug === 'decor'
                      ? 'bg-[#0B0908]'
                      : product.category_slug === 'perfumes' || product.category_slug === 'bags'
                      ? 'bg-[#F6F5F1]'
                      : ''
                  } ${
                    !showVideo && activeImage === img.image_url
                      ? 'border-[#4A1019] ring-1 ring-[#4A1019]'
                      : 'border-[#130D0A]/15'
                  }`}
                >
                  <img
                    src={img.image_url}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    width={96}
                    height={80}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full ${
                      product.category_slug === 'decor'
                        ? 'object-contain p-0.5'
                        : product.category_slug === 'perfumes' || product.category_slug === 'bags'
                        ? 'object-contain p-1'
                        : 'object-cover'
                    }`}
                  />
                </button>
              ))}
              {parsedVideo && (
                <button
                  type="button"
                  onClick={() => setShowVideo(true)}
                  className={`w-24 h-20 border bg-[#130D0A] text-[#F7F0E6] flex flex-col items-center justify-center gap-1 transition-colors ${
                    showVideo
                      ? 'border-[#C49A59] ring-2 ring-[#C49A59]'
                      : 'border-[#130D0A]/25 hover:border-[#C49A59]'
                  }`}
                >
                  <Film className="w-5 h-5 text-[#C49A59]" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider">Video</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <p className="text-xs tracking-[0.16em] uppercase text-[#4A1019] mb-2">
              {product.category_name} · {product.brand} · SKU {activeSku}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#130D0A]">
              {product.name}
            </h1>
            <div className="mt-2 flex items-center gap-2 text-sm text-[#130D0A]/75">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-[#C49A59] text-[#C49A59]" />
                ))}
              </div>
              <span className="tabular-nums font-medium">{Number(product.rating_avg).toFixed(1)}</span>
              <span>·</span>
              <span className="tabular-nums">{product.review_count} reviews</span>
            </div>
          </div>

          <div className="flex items-baseline gap-3 pb-4 border-b border-[#130D0A]/10">
            {isComingSoon ? (
              <span className="text-xl sm:text-2xl font-serif font-semibold text-[#4A1019] uppercase tracking-[0.14em]">
                Coming Soon
              </span>
            ) : (
              <>
                <span className="text-2xl font-bold text-[#130D0A] tabular-nums">
                  {formatPKR(activePrice)}
                </span>
                {activeOldPrice && activeOldPrice > activePrice && (
                  <span className="text-base text-[#130D0A]/45 line-through tabular-nums">
                    {formatPKR(activeOldPrice)}
                  </span>
                )}
                {activeDiscount > 0 && (
                  <span className="bg-[#4A1019] text-[#F7F0E6] text-xs font-medium px-2.5 py-0.5 tabular-nums">
                    {activeDiscount}% OFF
                  </span>
                )}
              </>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#130D0A]/80 leading-relaxed">
            {product.short_description}
          </p>

          {notes.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/65 mb-2.5">
                Signature Notes &amp; Craft Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {notes.map((note) => (
                  <div
                    key={note}
                    className="bg-white border border-[#130D0A]/10 px-3.5 py-3 text-center text-xs font-medium text-[#130D0A]"
                  >
                    {note}
                  </div>
                ))}
              </div>
            </div>
          )}

          {hasMultipleVariants && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#130D0A]/65">
                Select Option
              </p>
              <div className="flex flex-wrap gap-2">
                {variantList.map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!variant.availableForSale}
                      onClick={() => {
                        setSelectedVariant(variant);
                        if (variant.imageUrl) {
                          setActiveImage(variant.imageUrl);
                          setShowVideo(false);
                        }
                      }}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-[#130D0A] text-[#F7F0E6] border-[#130D0A]'
                          : 'bg-white text-[#130D0A] border-[#130D0A]/20 hover:border-[#4A1019]'
                      } disabled:opacity-40 disabled:line-through`}
                    >
                      {variant.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-xs font-medium">
            {isComingSoon ? (
              <span className="text-[#4A1019] uppercase tracking-wider">
                Coming Soon — Launching Shortly
              </span>
            ) : activeStock > 0 ? (
              <span className="text-[#4A1019]">In Stock ({activeStock} available for dispatch)</span>
            ) : (
              <span className="text-red-700">Currently Out of Stock</span>
            )}
          </div>

          {isComingSoon ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled
                className="flex-1 min-w-[200px] h-12 px-6 bg-[#130D0A]/90 border border-[#C49A59]/55 text-[#DFBA7C] text-xs font-semibold uppercase tracking-[0.18em] cursor-not-allowed"
              >
                Coming Soon
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className="h-12 px-4 border border-[#130D0A]/25 bg-white hover:border-[#4A1019] flex items-center justify-center"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#4A1019] text-[#4A1019]' : ''}`} />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center border border-[#130D0A]/25 bg-white h-12">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-3.5 h-full hover:bg-[#F7F0E6]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(activeStock || 1, q + 1))}
                  aria-label="Increase quantity"
                  className="px-3.5 h-full hover:bg-[#F7F0E6]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={activeStock <= 0}
                onClick={() => onAddToCart(product.id, quantity, selectedVariant?.id)}
                className="flex-1 min-w-[160px] h-12 px-6 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-45 transition-colors"
              >
                Add to Cart
              </button>

              <button
                type="button"
                disabled={activeStock <= 0 || buyingNow}
                onClick={async () => {
                  if (buyingNow) return;
                  setBuyingNow(true);
                  setBuyNowError('');
                  try {
                    // Trigger Firebase Google Sign-In immediately inside click handler so popup is not blocked
                    const activeUser = onRequireCheckoutAuth
                      ? await onRequireCheckoutAuth()
                      : firebaseUser || undefined;
                    const updated = await onAddToCart(
                      product.id,
                      quantity,
                      selectedVariant?.id,
                      { openDrawer: false }
                    );
                    if (updated === null && shopifyActive) {
                      setBuyNowError('Unable to add this item to your Shopify cart. Please check availability and try again.');
                      setBuyingNow(false);
                      return;
                    }
                    if (updated && onProceedToCheckout) {
                      await onProceedToCheckout(updated, activeUser);
                      return;
                    }
                    if (updated && updated.shopify_checkout_url && isSafeHttpsUrl(updated.shopify_checkout_url)) {
                      window.location.assign(updated.shopify_checkout_url);
                      return;
                    }
                    if (updated && updated.items.length > 0 && isShopifyStorefrontConfigured()) {
                      const { checkoutUrl } = await getOrCreateShopifyCheckoutUrl(
                        updated,
                        shopifyProducts || [product],
                        0,
                        activeUser?.email ? { email: activeUser.email, countryCode: 'PK' } : undefined
                      );
                      window.location.assign(checkoutUrl);
                      return;
                    }
                    navigate({ page: 'checkout' });
                  } catch (err) {
                    setBuyNowError(
                      err instanceof Error
                        ? err.message
                        : 'Unable to open Shopify checkout. Please try again.'
                    );
                    setBuyingNow(false);
                  }
                }}
                className="h-12 px-6 bg-[#130D0A] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#2E2019] disabled:opacity-45 transition-colors"
              >
                {buyingNow ? 'Redirecting...' : 'Buy Now'}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className="h-12 px-4 border border-[#130D0A]/25 bg-white hover:border-[#4A1019] flex items-center justify-center"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#4A1019] text-[#4A1019]' : ''}`} />
              </button>
            </div>
          )}

          {buyNowError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
            >
              {buyNowError}
            </div>
          )}

          {product.category_slug === 'decor' && (
            <a
              href={buildWhatsAppOrderUrl(
                contactWhatsapp,
                `Assalam-o-Alaikum House of Rashid, I want to customize "${product.name}" (SKU: ${product.sku}) with custom size, wording, or finish.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 px-5 bg-[#130D0A] border border-[#C49A59]/55 text-[#DFBA7C] hover:bg-[#1E1410] hover:text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Customize Size or Design on WhatsApp</span>
            </a>
          )}

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#130D0A]/10 text-xs text-[#130D0A]/75">
            <div className="flex items-center gap-2 bg-white p-3 border border-[#130D0A]/10">
              <Truck className="w-4 h-4 text-[#4A1019] shrink-0" />
              <span>Rs. 300 Shipping</span>
            </div>
            <div className="flex items-center gap-2 bg-white p-3 border border-[#130D0A]/10">
              <ShieldCheck className="w-4 h-4 text-[#4A1019] shrink-0" />
              <span>COD Available</span>
            </div>
            <div className="flex items-center gap-2 bg-white p-3 border border-[#130D0A]/10">
              <RefreshCw className="w-4 h-4 text-[#4A1019] shrink-0" />
              <span>7-Day Returns</span>
            </div>
          </div>

          {/* Detail Tabs */}
          <div className="pt-4">
            <div className="flex border-b border-[#130D0A]/15 gap-6">
              {(
                [
                  { id: 'description', label: 'Description' },
                  { id: 'shipping', label: 'Shipping & Returns' },
                  { id: 'reviews', label: `Reviews (${reviews.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors ${
                    tab === t.id
                      ? 'border-[#4A1019] text-[#4A1019]'
                      : 'border-transparent text-[#130D0A]/60 hover:text-[#130D0A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="pt-5 text-sm text-[#130D0A]/80 leading-relaxed">
              {tab === 'description' && <p>{product.description}</p>}
              {tab === 'shipping' && (
                <p>
                  Flat Rs. 300 insured nationwide delivery across Lahore, Karachi, Islamabad, Rawalpindi, Faisalabad, Multan, and all major Pakistani cities within 2–4 business days (confirmed at Shopify checkout). Unopened items qualify for 7-day easy returns.
                </p>
              )}
              {tab === 'reviews' && (
                <div className="space-y-6">
                  <div className="space-y-4">
                    {reviews.length === 0 ? (
                      <p className="text-[#130D0A]/60">No reviews yet. Be the first to share your impression.</p>
                    ) : (
                      reviews.map((r) => (
                        <div key={r.id} className="bg-white p-4 border border-[#130D0A]/10">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-[#130D0A]">
                              {r.reviewer_name} · {r.reviewer_city}
                            </span>
                            <span className="text-xs text-[#C49A59] font-semibold tabular-nums">
                              {r.rating}/5
                            </span>
                          </div>
                          <p className="text-[#130D0A]/75">{r.comment}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={submitReview} className="bg-white p-5 border border-[#130D0A]/10 space-y-3">
                    <h3 className="font-serif text-base font-semibold">Write a Review</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={revName}
                        onChange={(e) => setRevName(e.target.value)}
                        placeholder="Your Name"
                        className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={revCity}
                        onChange={(e) => setRevCity(e.target.value)}
                        placeholder="City (e.g. Lahore)"
                        className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                      />
                      <select
                        value={revRating}
                        onChange={(e) => setRevRating(Number(e.target.value))}
                        className="border border-[#130D0A]/20 px-3 py-2 text-sm"
                      >
                        <option value={5}>5 Stars — Exceptional</option>
                        <option value={4}>4 Stars — Refined</option>
                        <option value={3}>3 Stars — Good</option>
                        <option value={2}>2 Stars — Fair</option>
                        <option value={1}>1 Star — Poor</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={3}
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Share your experience with this piece..."
                      className="w-full border border-[#130D0A]/20 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
                    >
                      Submit Review
                    </button>
                    {revSuccess && <p className="text-xs text-[#4A1019]">{revSuccess}</p>}
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="pt-10 border-t border-[#130D0A]/10">
          <h2 className="font-serif text-2xl font-semibold mb-6">Related Creations</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {related.map((p, idx) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistedIds.includes(p.id)}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={(id) => onAddToCart(id, 1)}
                navigate={navigate}
                animateIndex={idx}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

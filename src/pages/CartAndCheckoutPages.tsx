import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Banknote,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import type { AppRoute, CartState, Product } from '../types';
import { formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { isShopifyStorefrontConfigured } from '../lib/shopify';

interface CartPageProps {
  cart: CartState;
  shopifyActive?: boolean;
  onApplyDiscount?: (code: string) => Promise<void>;
  onRemoveDiscount?: () => Promise<void>;
  onCheckout?: () => Promise<void>;
  onUpdateQty: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

export function CartPage({
  cart,
  shopifyActive,
  onApplyDiscount,
  onRemoveDiscount,
  onCheckout,
  onUpdateQty,
  onRemove,
  navigate,
}: CartPageProps) {
  const [discountInput, setDiscountInput] = useState('');
  const [discountMsg, setDiscountMsg] = useState('');
  const [applyingDiscount, setApplyingDiscount] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const inFlightRef = useRef(false);

  async function handleDiscountSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onApplyDiscount || !discountInput.trim()) return;
    setApplyingDiscount(true);
    setDiscountMsg('');
    try {
      await onApplyDiscount(discountInput.trim());
      setDiscountInput('');
    } catch (err) {
      setDiscountMsg(err instanceof Error ? err.message : 'Invalid discount code.');
    } finally {
      setApplyingDiscount(false);
    }
  }

  async function handleCheckoutClick() {
    if (!onCheckout) {
      navigate({ page: 'checkout' });
      return;
    }
    if (inFlightRef.current || redirecting) return;
    inFlightRef.current = true;
    setRedirecting(true);
    setCheckoutError('');
    try {
      await onCheckout();
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'Unable to open Shopify checkout. Please try again.'
      );
      inFlightRef.current = false;
      setRedirecting(false);
    }
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold mb-8">Your Shopping Bag</h1>

      {cart.items.length === 0 ? (
        <div className="bg-white border border-[#130D0A]/10 p-12 text-center space-y-4">
          <p className="font-serif text-2xl">Your bag is currently empty</p>
          <p className="text-sm text-[#130D0A]/65">
            Discover our signature perfumes, Swiss-inspired watches, and calfskin bags.
          </p>
          <a
            href={routeToPath({ page: 'perfumes' })}
            onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
            className="inline-block px-7 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
          >
            Continue Shopping
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-[#130D0A]/10 divide-y divide-[#130D0A]/10">
            {cart.items.map((item) => (
              <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center gap-5">
                <img
                  src={item.image_url}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-24 h-20 object-cover bg-[#F7F0E6] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[#130D0A]/55">
                    {item.category_name}
                    {item.variant_title ? ` · ${item.variant_title}` : ''}
                  </p>
                  <a
                    href={routeToPath({ page: 'product', slug: item.slug })}
                    onClick={(e) =>
                      handleLinkClick(e, { page: 'product', slug: item.slug }, navigate)
                    }
                    className="font-serif text-lg font-semibold text-[#130D0A] hover:text-[#4A1019] text-left inline-block"
                  >
                    {item.name}
                  </a>
                  <p className="text-sm font-medium text-[#130D0A]/80 tabular-nums mt-1">
                    {formatPKR(item.price)}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5">
                  <div className="inline-flex items-center border border-[#130D0A]/20 bg-[#F7F0E6]">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                      className="p-2 hover:bg-white"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3.5 text-sm font-medium tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                      className="p-2 hover:bg-white"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="text-base font-semibold tabular-nums min-w-[100px] text-right">
                    {formatPKR(item.price * item.quantity)}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    className="text-[#130D0A]/45 hover:text-[#4A1019]"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 bg-white border border-[#130D0A]/10 p-6 space-y-5">
            <h2 className="font-serif text-xl font-semibold">Order Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#130D0A]/70">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatPKR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#130D0A]/70">Shipping (Pakistan)</span>
                <span className="text-xs font-medium text-[#4A1019] text-right">
                  {shopifyActive
                    ? 'Confirmed at Shopify checkout'
                    : 'Flat Rs. 300 at checkout'}
                </span>
              </div>
              <div className="pt-3 border-t border-[#130D0A]/10 flex justify-between text-base font-bold">
                <span>Estimated Subtotal</span>
                <span className="tabular-nums">{formatPKR(cart.subtotal)}</span>
              </div>
              <p className="text-[11px] text-[#130D0A]/60 leading-relaxed">
                Final shipping (flat Rs. 300 across Pakistan when configured in Shopify), discount codes, and Cash on Delivery (COD) are confirmed securely at Shopify checkout.
              </p>
            </div>
            {shopifyActive && onApplyDiscount && (
              <div className="space-y-2 pt-2 border-t border-[#130D0A]/10">
                <form onSubmit={handleDiscountSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value.toUpperCase())}
                    placeholder="Discount code"
                    className="flex-1 border border-[#130D0A]/20 px-3 py-2 text-xs uppercase"
                  />
                  <button
                    type="submit"
                    disabled={applyingDiscount || !discountInput.trim()}
                    className="px-3.5 py-2 bg-[#130D0A] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider disabled:opacity-50"
                  >
                    {applyingDiscount ? '...' : 'Apply'}
                  </button>
                </form>
                {discountMsg && <p className="text-xs text-red-700">{discountMsg}</p>}
                {cart.shopify_discount_codes && cart.shopify_discount_codes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {cart.shopify_discount_codes.map((d) => (
                      <span
                        key={d.code}
                        className={`text-[11px] px-2 py-0.5 border inline-flex items-center gap-1.5 ${
                          d.applicable
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        {d.code}
                        {onRemoveDiscount && (
                          <button
                            type="button"
                            onClick={() => onRemoveDiscount()}
                            aria-label={`Remove ${d.code}`}
                            className="hover:underline"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {checkoutError && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                {checkoutError}
              </div>
            )}

            <button
              type="button"
              disabled={redirecting}
              onClick={handleCheckoutClick}
              className="w-full py-3.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{redirecting ? 'Redirecting to Shopify...' : 'Proceed to Shopify Checkout'}</span>
            </button>
            <a
              href={routeToPath({ page: 'perfumes' })}
              onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
              className="w-full py-3 border border-[#130D0A]/25 text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F0E6] inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Continue Shopping</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

interface CheckoutPageProps {
  cart: CartState;
  shopifyActive?: boolean;
  catalogProducts?: Product[];
  onCheckout: () => Promise<void>;
  navigate: (route: AppRoute) => void;
}

export function CheckoutPage({
  cart,
  shopifyActive,
  catalogProducts = [],
  onCheckout,
  navigate,
}: CheckoutPageProps) {
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState('');
  const inFlightRef = useRef(false);

  const summaryLines = useMemo(() => {
    return cart.items.map((item) => {
      const matchedProd = catalogProducts.find(
        (p) =>
          (item.shopify_variant_id &&
            (p.shopify_variant_id === item.shopify_variant_id ||
              (p.shopify_variants || []).some((v) => v.id === item.shopify_variant_id))) ||
          p.slug.toLowerCase() === item.slug.toLowerCase() ||
          p.id === item.product_id
      );
      const matchedVariant = item.shopify_variant_id
        ? matchedProd?.shopify_variants?.find((v) => v.id === item.shopify_variant_id)
        : undefined;
      const unitPrice = matchedVariant?.price ?? matchedProd?.price ?? item.price;
      return {
        ...item,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
      };
    });
  }, [cart.items, catalogProducts]);

  const subtotal = useMemo(
    () => summaryLines.reduce((sum, l) => sum + l.lineTotal, 0),
    [summaryLines]
  );

  async function handleProceedToShopify() {
    if (inFlightRef.current || redirecting) return;
    setError('');
    if (cart.items.length === 0) {
      setError('Your shopping bag is empty.');
      return;
    }
    inFlightRef.current = true;
    setRedirecting(true);
    try {
      await onCheckout();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to open Shopify checkout. Please try again.'
      );
      inFlightRef.current = false;
      setRedirecting(false);
    }
  }

  const configured = shopifyActive || isShopifyStorefrontConfigured();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="bg-white border border-[#130D0A]/15 p-7 sm:p-10 space-y-6">
        <div className="space-y-1.5 border-b border-[#130D0A]/10 pb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#4A1019]">
            Secure Checkout
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#130D0A]">
            Complete Your Order
          </h1>
          <p className="text-sm text-[#130D0A]/70 leading-relaxed">
            You will sign in with Google (if not already signed in) so your order appears in <strong>My Orders</strong>, then be redirected to Shopify&apos;s official encrypted checkout to confirm your address, shipping, and Cash on Delivery (COD) payment.
          </p>
        </div>

        {cart.items.length === 0 ? (
          <div className="py-8 text-center space-y-4">
            <p className="font-serif text-xl">Your shopping bag is empty</p>
            <a
              href={routeToPath({ page: 'perfumes' })}
              onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
              className="inline-block px-7 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
            >
              Continue Shopping
            </a>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#130D0A]/10 border-b border-[#130D0A]/10">
              {summaryLines.map((item) => (
                <div key={item.id} className="py-3.5 flex items-center gap-3.5 text-sm">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 object-cover bg-[#F7F0E6] border border-[#130D0A]/10 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-serif font-semibold text-[#130D0A] truncate">
                      {item.name}
                    </p>
                    {item.variant_title && (
                      <p className="text-xs text-[#130D0A]/55">{item.variant_title}</p>
                    )}
                    <p className="text-xs text-[#130D0A]/65 tabular-nums">
                      {formatPKR(item.unitPrice)} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums shrink-0">
                    {formatPKR(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#130D0A]/70">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatPKR(subtotal)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#130D0A]/70">Shipping &amp; Total</span>
                <span className="text-xs font-medium text-[#4A1019] text-right">
                  Calculated at Shopify checkout
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#130D0A]/75">
              <div className="flex items-center gap-2.5 bg-[#F7F0E6]/70 border border-[#130D0A]/10 p-3.5">
                <Truck className="w-4 h-4 text-[#4A1019] shrink-0" />
                <span>Pakistan Shipping (Flat Rs. 300 in Shopify)</span>
              </div>
              <div className="flex items-center gap-2.5 bg-[#F7F0E6]/70 border border-[#130D0A]/10 p-3.5">
                <Banknote className="w-4 h-4 text-[#4A1019] shrink-0" />
                <span>Cash on Delivery (COD) supported</span>
              </div>
            </div>

            {!configured && (
              <div
                role="alert"
                className="p-3.5 bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
              >
                Shopify Storefront API is not configured in this environment. Set{' '}
                <code className="font-mono">VITE_SHOPIFY_STORE_DOMAIN</code> and{' '}
                <code className="font-mono">VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN</code> in your deployment environment variables to enable Shopify checkout.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3.5 bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={redirecting}
                onClick={handleProceedToShopify}
                className="flex-1 py-4 px-6 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#350A11] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {redirecting ? 'Redirecting to Shopify...' : 'Continue to Shopify Checkout'}
                </span>
              </button>
              <a
                href={routeToPath({ page: 'cart' })}
                onClick={(e) => handleLinkClick(e, { page: 'cart' }, navigate)}
                className="py-4 px-6 border border-[#130D0A]/25 text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F0E6] inline-flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Bag</span>
              </a>
            </div>

            <div className="flex items-center justify-center gap-2 text-[11px] text-[#130D0A]/60 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#4A1019] shrink-0" />
              <span>Protected by Shopify&apos;s official encrypted checkout.</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

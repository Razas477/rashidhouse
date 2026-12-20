import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Minus, Plus, Trash2, CheckCircle2, ArrowLeft } from 'lucide-react';
import type { AppRoute, CartState, Order, OrderItem, Product, UserProfile } from '../types';
import { apiFetch, formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { placeFirestoreOrder } from '../lib/firebaseStore';
import {
  createShopifyCheckoutFromCartItems,
  isSafeHttpsUrl,
  isShopifyStorefrontConfigured,
} from '../lib/shopify';

interface CartPageProps {
  cart: CartState;
  shopifyActive?: boolean;
  onApplyDiscount?: (code: string) => Promise<void>;
  onRemoveDiscount?: () => Promise<void>;
  onUpdateQty: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

export function CartPage({
  cart,
  shopifyActive,
  onApplyDiscount,
  onRemoveDiscount,
  onUpdateQty,
  onRemove,
  navigate,
}: CartPageProps) {
  const [discountInput, setDiscountInput] = useState('');
  const [discountMsg, setDiscountMsg] = useState('');
  const [applyingDiscount, setApplyingDiscount] = useState(false);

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
              <div className="flex justify-between">
                <span className="text-[#130D0A]/70">Nationwide Shipping</span>
                <span className="font-semibold text-[#4A1019] tabular-nums">
                  {cart.shipping_fee === 0 ? 'Free' : formatPKR(cart.shipping_fee)}
                </span>
              </div>
              <div className="pt-3 border-t border-[#130D0A]/10 flex justify-between text-base font-bold">
                <span>Total</span>
                <span className="tabular-nums">{formatPKR(cart.total)}</span>
              </div>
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
            {cart.shopify_checkout_url && /^https:\/\//i.test(cart.shopify_checkout_url) ? (
              <a
                href={cart.shopify_checkout_url}
                className="block text-center w-full py-3.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] transition-colors"
              >
                Proceed to Checkout
              </a>
            ) : (
              <a
                href={routeToPath({ page: 'checkout' })}
                onClick={(e) => handleLinkClick(e, { page: 'checkout' }, navigate)}
                className="block text-center w-full py-3.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] transition-colors"
              >
                Proceed to Checkout
              </a>
            )}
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
  user: UserProfile | null;
  firebaseUser?: User | null;
  firestoreSeeded?: boolean;
  shopifyActive?: boolean;
  catalogProducts?: Product[];
  settings: Record<string, string>;
  onShopifyCartCreated?: (nextCart: CartState) => void;
  onOrderComplete: () => Promise<void>;
  navigate: (route: AppRoute) => void;
}

const PAKISTAN_PROVINCES = [
  'Punjab',
  'Sindh',
  'Islamabad Capital Territory',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
];

export function CheckoutPage({
  cart,
  user,
  firebaseUser,
  firestoreSeeded,
  shopifyActive,
  catalogProducts = [],
  settings,
  onShopifyCartCreated,
  onOrderComplete,
  navigate,
}: CheckoutPageProps) {
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [province, setProvince] = useState(user?.province || 'Punjab');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<{ order: Order; items: OrderItem[] } | null>(null);
  const shopifyConfigured = Boolean(shopifyActive) || isShopifyStorefrontConfigured();

  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.full_name || '');
    setPhone((prev) => prev || user.phone || '');
    setEmail((prev) => prev || user.email || '');
    setAddress((prev) => prev || user.address || '');
    setCity((prev) => prev || user.city || '');
    if (user.province) setProvince(user.province);
  }, [user]);

  async function handleStartShopifyCheckout() {
    setError('');
    if (cart.shopify_checkout_url && isSafeHttpsUrl(cart.shopify_checkout_url)) {
      window.location.assign(cart.shopify_checkout_url);
      return;
    }
    setSubmitting(true);
    try {
      const fee = Number(settings.shipping_fee_pkr || 0);
      const updated = await createShopifyCheckoutFromCartItems(cart.items, catalogProducts, fee, {
        email: email || user?.email || undefined,
      });
      onShopifyCartCreated?.(updated);
      if (updated.shopify_checkout_url && isSafeHttpsUrl(updated.shopify_checkout_url)) {
        window.location.assign(updated.shopify_checkout_url);
        return;
      }
      throw new Error('Shopify did not return a valid hosted checkout URL.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Shopify checkout.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      // Never hit legacy /api/orders when Shopify Headless is configured — use Shopify hosted checkoutUrl.
      if (shopifyConfigured) {
        await handleStartShopifyCheckout();
        return;
      }

      if (firebaseUser && firebaseUser.emailVerified && firestoreSeeded) {
        const res = await placeFirestoreOrder({
          uid: firebaseUser.uid,
          cart,
          full_name: fullName,
          phone,
          email,
          address,
          city,
          province,
          payment_method: paymentMethod,
          notes,
        });
        setConfirmed(res);
        await onOrderComplete();
        return;
      }

      const res = await apiFetch<{ order: Order; items: OrderItem[] }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          phone,
          email,
          address,
          city,
          province,
          payment_method: paymentMethod,
          notes,
        }),
      });
      setConfirmed(res);
      await onOrderComplete();
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Unable to place order.';
      if (rawMsg.includes('(404)')) {
        setError(
          'Online checkout is not connected yet. Add VITE_SHOPIFY_STORE_DOMAIN and VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN in your host settings to redirect orders to Shopify Checkout.'
        );
      } else {
        setError(rawMsg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    const { order, items } = confirmed;
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#130D0A]/15 p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 text-[#4A1019]">
            <CheckCircle2 className="w-8 h-8 shrink-0" />
            <div>
              <p className="text-xs uppercase tracking-[0.2em]">Order Confirmed</p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#130D0A]">
                Thank you, {order.full_name}
              </h1>
            </div>
          </div>

          <div className="bg-[#F7F0E6] p-5 border border-[#130D0A]/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#130D0A]/60">Order Number</p>
              <p className="font-semibold tabular-nums">{order.order_number}</p>
            </div>
            <div>
              <p className="text-xs text-[#130D0A]/60">Payment Method</p>
              <p className="font-semibold">{order.payment_method}</p>
            </div>
            <div>
              <p className="text-xs text-[#130D0A]/60">Status</p>
              <p className="font-semibold text-[#4A1019]">{order.order_status}</p>
            </div>
          </div>

          {order.payment_method !== 'Cash on Delivery' && (
            <div className="p-4 bg-[#4A1019]/5 border border-[#4A1019]/25 text-xs text-[#130D0A]/80 leading-relaxed">
              <strong>Manual Transfer Verification Notice:</strong> Online payment gateways are not automated in this storefront. Your order is saved as <em>Awaiting Verification</em> — {settings.bank_transfer_instructions}
            </div>
          )}

          <div className="divide-y divide-[#130D0A]/10 border-t border-b border-[#130D0A]/10">
            {items.map((item) => (
              <div key={item.id} className="py-3 flex justify-between text-sm">
                <span>
                  {item.product_name} × {item.quantity}
                </span>
                <span className="font-semibold tabular-nums">{formatPKR(item.line_total)}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center text-lg font-bold">
            <span>Total Payable</span>
            <span className="tabular-nums">{formatPKR(order.total_amount)}</span>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={routeToPath({ page: 'track' })}
              onClick={(e) => handleLinkClick(e, { page: 'track' }, navigate)}
              className="px-6 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
            >
              Track Order Status
            </a>
            <a
              href={routeToPath({ page: 'home' })}
              onClick={(e) => handleLinkClick(e, { page: 'home' }, navigate)}
              className="px-6 py-3 border border-[#130D0A]/25 text-xs font-semibold uppercase tracking-wider"
            >
              Return Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (
    cart.items.length > 0 &&
    ((cart.shopify_checkout_url && isSafeHttpsUrl(cart.shopify_checkout_url)) || shopifyConfigured)
  ) {
    const hasDirectUrl = Boolean(cart.shopify_checkout_url && isSafeHttpsUrl(cart.shopify_checkout_url));
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#130D0A]/15 p-8 sm:p-10 space-y-6">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019]">Secure Checkout</p>
            <h1 className="font-serif text-3xl font-semibold">Complete Your Order</h1>
            <p className="text-sm text-[#130D0A]/70">
              You will be redirected to Shopify&apos;s encrypted checkout to confirm shipping, discount codes, and the payment methods enabled in your Shopify store.
            </p>
          </div>
          <div className="divide-y divide-[#130D0A]/10 border-t border-b border-[#130D0A]/10">
            {cart.items.map((item) => (
              <div key={item.id} className="py-3 flex justify-between text-sm">
                <span>
                  {item.name}
                  {item.variant_title ? ` (${item.variant_title})` : ''} × {item.quantity}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatPKR(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center text-lg font-bold">
            <span>Total</span>
            <span className="tabular-nums">{formatPKR(cart.total)}</span>
          </div>
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {error}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            {hasDirectUrl ? (
              <a
                href={cart.shopify_checkout_url!}
                className="flex-1 text-center py-3.5 px-6 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] transition-colors"
              >
                Continue to Shopify Checkout
              </a>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleStartShopifyCheckout}
                className="flex-1 text-center py-3.5 px-6 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Preparing Shopify Checkout...' : 'Continue to Shopify Checkout'}
              </button>
            )}
            <a
              href={routeToPath({ page: 'cart' })}
              onClick={(e) => handleLinkClick(e, { page: 'cart' }, navigate)}
              className="py-3.5 px-6 border border-[#130D0A]/25 text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F0E6]"
            >
              Back to Bag
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold mb-8">Checkout</h1>

      {cart.items.length === 0 ? (
        <div className="bg-white border border-[#130D0A]/10 p-10 text-center space-y-4">
          <p className="font-serif text-xl">Your shopping bag is empty</p>
          <a
            href={routeToPath({ page: 'perfumes' })}
            onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
            className="inline-block px-6 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
          >
            Browse Perfumes
          </a>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#130D0A]/10 p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-xl font-semibold">Billing &amp; Delivery Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                Complete Street Address *
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Street / Sector / Block"
                className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Lahore, Karachi, Islamabad..."
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                  Province *
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm bg-white"
                >
                  {PAKISTAN_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                Delivery Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gate instructions or gift wrapping note"
                className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
              <h2 className="font-serif text-xl font-semibold">Payment Method</h2>
              <div className="space-y-2.5">
                {[
                  {
                    id: 'Cash on Delivery',
                    desc: 'Pay in cash upon courier delivery anywhere in Pakistan (Instant confirmation).',
                  },
                  {
                    id: 'Bank Transfer',
                    desc: 'Manual IBAN transfer — order placed as Awaiting Verification.',
                  },
                  {
                    id: 'JazzCash',
                    desc: 'Manual JazzCash transfer — order placed as Awaiting Verification.',
                  },
                  {
                    id: 'Easypaisa',
                    desc: 'Manual Easypaisa transfer — order placed as Awaiting Verification.',
                  },
                ].map((pm) => (
                  <label
                    key={pm.id}
                    className={`block p-3.5 border cursor-pointer transition-colors ${
                      paymentMethod === pm.id
                        ? 'border-[#4A1019] bg-[#F7F0E6]/65'
                        : 'border-[#130D0A]/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === pm.id}
                        onChange={() => setPaymentMethod(pm.id)}
                        className="accent-[#4A1019]"
                      />
                      <span className="text-sm font-semibold">{pm.id}</span>
                    </div>
                    <p className="text-xs text-[#130D0A]/65 mt-1 pl-6">{pm.desc}</p>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
              <h2 className="font-serif text-xl font-semibold">Order Summary</h2>
              <div className="space-y-2 text-sm max-h-48 overflow-y-auto">
                {cart.items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span className="text-[#130D0A]/80">
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatPKR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[#130D0A]/10 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#130D0A]/70">Shipping</span>
                  <span className="font-medium text-[#4A1019] tabular-nums">
                    {cart.shipping_fee === 0 ? 'Free' : formatPKR(cart.shipping_fee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPKR(cart.total)}</span>
                </div>
              </div>

              {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Placing Order...' : 'Place Order'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

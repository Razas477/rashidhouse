import { useRef, useState } from 'react';
import { X, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import type { AppRoute, CartState } from '../types';
import { formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';

interface CartDrawerProps {
  open: boolean;
  cart: CartState;
  shopifyActive?: boolean;
  onCheckout?: () => Promise<void>;
  onClose: () => void;
  onUpdateQty: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

export function CartDrawer({
  open,
  cart,
  shopifyActive,
  onCheckout,
  onClose,
  onUpdateQty,
  onRemove,
  navigate,
}: CartDrawerProps) {
  const [redirecting, setRedirecting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const inFlightRef = useRef(false);

  if (!open) return null;

  async function handleCheckoutClick() {
    if (!onCheckout) {
      navigate({ page: 'checkout' });
      onClose();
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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#130D0A]/65 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-[#F7F0E6] text-[#130D0A] h-full flex flex-col border-l border-[#130D0A]/15 shadow-2xl">
        <div className="px-6 py-5 bg-[#130D0A] text-[#F7F0E6] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#C49A59]" />
            <h2 className="font-serif text-lg font-semibold tracking-wide">
              Shopping Bag ({cart.count})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-1.5 text-[#F7F0E6]/75 hover:text-[#C49A59]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {cart.items.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="font-serif text-xl text-[#130D0A]">Your bag is empty</p>
              <p className="text-sm text-[#130D0A]/65">
                Explore our signature fragrances, timepieces, and leather goods.
              </p>
              <a
                href={routeToPath({ page: 'perfumes' })}
                onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate, onClose)}
                className="inline-block px-6 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs uppercase tracking-widest hover:bg-[#350A11] transition-colors"
              >
                Explore Perfumes
              </a>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 bg-white p-3.5 border border-[#130D0A]/10"
              >
                <img
                  src={item.image_url}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-cover bg-[#F7F0E6] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={routeToPath({ page: 'product', slug: item.slug })}
                      onClick={(e) =>
                        handleLinkClick(e, { page: 'product', slug: item.slug }, navigate, onClose)
                      }
                      className="font-serif text-sm font-semibold text-[#130D0A] hover:text-[#4A1019] text-left truncate"
                    >
                      {item.name}
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#130D0A]/45 hover:text-[#4A1019]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-[#130D0A]/55 mt-0.5">
                    {item.category_name}
                    {item.variant_title ? ` · ${item.variant_title}` : ''}
                  </p>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#130D0A]/20 bg-[#F7F0E6]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 hover:bg-white"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-3 text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 hover:bg-white"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold text-[#130D0A] tabular-nums">
                      {formatPKR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="p-6 bg-white border-t border-[#130D0A]/15 space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#130D0A]/70">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-[#130D0A]">
                  {formatPKR(cart.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#130D0A]/70 gap-3">
                <span>Shipping (Pakistan)</span>
                <span className="text-xs font-medium text-[#4A1019] text-right">
                  {shopifyActive ? 'Confirmed at Shopify checkout' : formatPKR(cart.shipping_fee > 0 ? cart.shipping_fee : 300)}
                </span>
              </div>
              <p className="text-[11px] text-[#130D0A]/55 leading-relaxed pt-1">
                Cash on Delivery (COD) &amp; final shipping (flat Rs. 300 in Pakistan when configured) are confirmed securely at Shopify checkout.
              </p>
            </div>

            {checkoutError && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
              >
                {checkoutError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-center">
              <a
                href={routeToPath({ page: 'cart' })}
                onClick={(e) => handleLinkClick(e, { page: 'cart' }, navigate, onClose)}
                className="py-3 px-4 border border-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F0E6] transition-colors"
              >
                View Cart
              </a>
              <button
                type="button"
                disabled={redirecting}
                onClick={handleCheckoutClick}
                className="py-3 px-4 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {redirecting ? 'Redirecting...' : 'Checkout'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

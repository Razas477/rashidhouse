import { useState } from 'react';
import { Film, Heart, ShoppingBag, Star } from 'lucide-react';
import type { AppRoute, Product } from '../types';
import { formatPKR } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { parseProductVideo } from '../lib/media';
import { isComingSoonProduct } from '../data/catalog';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (id: number) => void;
  onAddToCart: (id: number) => void;
  navigate: (route: AppRoute) => void;
  animateIndex?: number;
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  navigate,
  animateIndex,
}: ProductCardProps) {
  const [failedPrimarySrc, setFailedPrimarySrc] = useState<string | null>(null);
  const [failedSecondarySrc, setFailedSecondarySrc] = useState<string | null>(null);

  const animStyle =
    animateIndex !== undefined
      ? { animationDelay: `${Math.min(animateIndex, 8) * 65}ms` }
      : undefined;
  const hasVideo = Boolean(parseProductVideo(product.video_url));
  const isComingSoon = isComingSoonProduct(product);
  const productRoute: AppRoute = { page: 'product', slug: product.slug };
  const productHref = routeToPath(productRoute);
  const displayName = product.name.replace(' (Sample)', '');
  const isPerfume = product.category_slug === 'perfumes';
  const isBag = product.category_slug === 'bags';
  const isDecor = product.category_slug === 'decor';
  const useContainFraming = isPerfume || isBag || isDecor;
  const frameBgClass = isDecor ? 'bg-[#0B0908]' : useContainFraming ? 'bg-[#F6F5F1]' : 'bg-[#F4ECE0]';
  const containImgClass = isDecor
    ? 'object-contain bg-[#0B0908] p-0.5 sm:p-1'
    : 'object-contain bg-[#F6F5F1] p-1 sm:p-1.5';
  const sizeMatch = (product.scent_notes || '').match(/Size:\s*([^·]+)/i);
  const subtitleText = isDecor
    ? [product.sub_collection || product.brand || product.category_name, sizeMatch?.[1]?.trim()]
        .filter(Boolean)
        .join(' · ')
    : `${product.brand || product.category_name} · ${product.gender}`;
  const primaryImage = product.primary_image || product.images?.[0]?.image_url || '';
  const secondaryImage =
    product.images?.find((img) => img.image_url && img.image_url !== primaryImage)?.image_url || '';
  const imgFailed = !primaryImage || failedPrimarySrc === primaryImage;
  const secondaryFailed = !secondaryImage || failedSecondarySrc === secondaryImage;
  const hasHoverSwap = Boolean(secondaryImage && !secondaryFailed);

  return (
    <article
      style={animStyle}
      className={`group bg-white border border-[#130D0A]/10 flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C49A59]/50 hover:shadow-[0_12px_26px_-14px_rgba(19,13,10,0.22)] ${
        animateIndex !== undefined ? 'product-enter-ltr' : ''
      }`}
    >
      <div
        className={`group/media relative aspect-square sm:aspect-[4/3] ${frameBgClass} overflow-hidden`}
      >
        <a
          href={productHref}
          onClick={(e) => handleLinkClick(e, productRoute, navigate)}
          className="w-full h-full block text-left relative"
          aria-label={`View ${displayName}`}
        >
          {!imgFailed ? (
            <>
              <img
                key={`${product.id}-${primaryImage}`}
                src={primaryImage}
                alt={displayName}
                width={800}
                height={600}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFailedPrimarySrc(primaryImage)}
                className={`w-full h-full ${
                  useContainFraming ? containImgClass : 'object-cover'
                } transition-all duration-300 ${
                  hasHoverSwap
                    ? 'group-hover/media:opacity-0 group-focus-within/media:opacity-0'
                    : 'group-hover/media:scale-[1.04]'
                }`}
              />
              {hasHoverSwap && (
                <img
                  key={`${product.id}-${secondaryImage}`}
                  src={secondaryImage}
                  alt={isPerfume ? `${displayName} box presentation` : `${displayName} alternate view`}
                  width={800}
                  height={600}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedSecondarySrc(secondaryImage)}
                  className={`absolute inset-0 w-full h-full ${
                    useContainFraming ? containImgClass : 'object-cover'
                  } opacity-0 transition-all duration-300 group-hover/media:opacity-100 group-hover/media:scale-[1.02] group-focus-within/media:opacity-100`}
                />
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#1E1410] text-[#DFBA7C] p-3 text-center">
              <span className="font-serif text-sm font-semibold">{product.category_name}</span>
              <span className="text-[11px] text-[#F7F0E6]/70 mt-1 line-clamp-2">{displayName}</span>
            </div>
          )}

          {isComingSoon && (
            <div
              className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#130D0A]/75 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300 px-3 text-center"
              aria-hidden="true"
            >
              <span className="border border-[#C49A59]/80 px-4 py-2 font-serif text-sm sm:text-lg font-semibold uppercase tracking-[0.2em] text-[#F7F0E6]">
                Coming Soon
              </span>
              <span className="mt-2 text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#C49A59]">
                New Release · 50 ml
              </span>
            </div>
          )}
        </a>

        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 z-20 flex flex-col items-start gap-1 pointer-events-none">
          {isComingSoon && (
            <span className="bg-[#130D0A]/90 border border-[#C49A59]/70 text-[#DFBA7C] text-[10px] font-semibold px-2 py-0.5 tracking-wider uppercase">
              Coming Soon
            </span>
          )}
          {!isComingSoon && product.discount_percent > 0 && (
            <span className="bg-[#4A1019] text-[#F7F0E6] text-[10px] sm:text-[11px] font-medium px-1.5 sm:px-2 py-0.5 tracking-wide tabular-nums">
              -{product.discount_percent}%
            </span>
          )}
          {hasVideo && (
            <span className="bg-[#130D0A]/85 border border-[#C49A59]/40 text-[#F7F0E6] text-[10px] font-medium px-1.5 sm:px-2 py-0.5 tracking-wider uppercase inline-flex items-center gap-1">
              <Film className="w-3 h-3 text-[#C49A59]" />
              <span className="hidden sm:inline">Video</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 z-20 w-7 h-7 sm:w-8 sm:h-8 bg-white/95 border border-[#130D0A]/15 flex items-center justify-center text-[#130D0A] hover:text-[#4A1019] transition-colors"
        >
          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isWishlisted ? 'fill-[#4A1019] text-[#4A1019]' : ''}`} />
        </button>
      </div>

      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 sm:gap-3 text-center">
        <div>
          <div className="text-[10px] sm:text-[11px] text-[#130D0A]/55 tracking-wide mb-0.5 sm:mb-1 truncate">
            {subtitleText}
          </div>
          <a
            href={productHref}
            onClick={(e) => handleLinkClick(e, productRoute, navigate)}
            className="block w-full"
          >
            <h3 className="font-serif text-[13px] sm:text-base font-semibold text-[#130D0A] group-hover:text-[#4A1019] transition-colors leading-snug line-clamp-2 min-h-[2.45em]">
              {displayName}
            </h3>
          </a>

          {isComingSoon ? (
            <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs font-medium uppercase tracking-wider text-[#4A1019]">
              Launching Soon
            </div>
          ) : (
            <div className="mt-1 sm:mt-1.5 flex items-center justify-center gap-1 text-[11px] sm:text-xs text-[#130D0A]/70">
              <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#C49A59] text-[#C49A59]" />
              <span className="tabular-nums font-medium">{Number(product.rating_avg).toFixed(1)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">({product.review_count})</span>
            </div>
          )}
        </div>

        <div className="space-y-2 sm:space-y-3 pt-0.5 sm:pt-1">
          {isComingSoon ? (
            <div className="text-xs sm:text-sm font-semibold text-[#4A1019] tracking-wider uppercase">
              Coming Soon
            </div>
          ) : (
            <div className="flex flex-wrap items-baseline justify-center gap-1.5 sm:gap-2">
              <span className="text-xs sm:text-sm font-bold text-[#130D0A] tabular-nums">
                {formatPKR(product.price)}
              </span>
              {product.old_price && product.old_price > product.price && (
                <span className="text-[11px] sm:text-xs text-[#130D0A]/45 line-through tabular-nums">
                  {formatPKR(product.old_price)}
                </span>
              )}
            </div>
          )}

          {isComingSoon ? (
            <button
              type="button"
              disabled
              className="w-full min-h-[38px] sm:min-h-[42px] px-2 sm:px-4 bg-[#130D0A]/85 text-[#DFBA7C] border border-[#C49A59]/45 text-[11px] sm:text-xs font-medium tracking-wider uppercase flex items-center justify-center cursor-not-allowed whitespace-nowrap shrink-0"
            >
              Coming Soon
            </button>
          ) : (
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => onAddToCart(product.id)}
              className="w-full min-h-[38px] sm:min-h-[42px] px-2 sm:px-4 bg-[#130D0A] text-[#F7F0E6] text-[11px] sm:text-xs font-medium tracking-wider uppercase flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[#4A1019] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

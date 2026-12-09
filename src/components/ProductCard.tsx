import { Film, Heart, ShoppingBag, Star } from 'lucide-react';
import type { AppRoute, Product } from '../types';
import { formatPKR } from '../lib/api';
import { parseProductVideo } from '../lib/media';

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
  const animStyle =
    animateIndex !== undefined
      ? { animationDelay: `${Math.min(animateIndex, 8) * 75}ms` }
      : undefined;
  const hasVideo = Boolean(parseProductVideo(product.video_url));

  return (
    <article
      style={animStyle}
      className={`group bg-white border border-[#130D0A]/10 flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(19,13,10,0.22)] ${
        animateIndex !== undefined ? 'product-enter-ltr' : ''
      }`}
    >
      <div className="relative aspect-[4/3] bg-[#130D0A] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate({ page: 'product', slug: product.slug })}
          className="w-full h-full block text-left"
          aria-label={`View ${product.name}`}
        >
          <img
            src={product.primary_image}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </button>

        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 pointer-events-none">
          {product.discount_percent > 0 && (
            <span className="bg-[#4A1019] text-[#F7F0E6] text-[11px] font-medium px-2 py-0.5 tracking-wide tabular-nums">
              -{product.discount_percent}%
            </span>
          )}
          {hasVideo && (
            <span className="bg-[#130D0A]/85 border border-[#C49A59]/40 text-[#F7F0E6] text-[10px] font-medium px-2 py-0.5 tracking-wider uppercase inline-flex items-center gap-1">
              <Film className="w-3 h-3 text-[#C49A59]" />
              <span>Video</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-3 right-3 w-8 h-8 bg-white/95 border border-[#130D0A]/15 flex items-center justify-center text-[#130D0A] hover:text-[#4A1019] transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#4A1019] text-[#4A1019]' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-center">
        <div>
          <div className="text-[11px] text-[#130D0A]/55 tracking-wide mb-1">
            {product.category_name} · {product.gender}
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'product', slug: product.slug })}
            className="block w-full"
          >
            <h3 className="font-serif text-base font-semibold text-[#130D0A] group-hover:text-[#4A1019] transition-colors leading-snug">
              {product.name.replace(' (Sample)', '')}
            </h3>
          </button>

          <div className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-[#130D0A]/70">
            <Star className="w-3.5 h-3.5 fill-[#C49A59] text-[#C49A59]" />
            <span className="tabular-nums font-medium">{Number(product.rating_avg).toFixed(1)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">({product.review_count})</span>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-sm font-bold text-[#130D0A] tabular-nums">
              {formatPKR(product.price)}
            </span>
            {product.old_price && product.old_price > product.price && (
              <span className="text-xs text-[#130D0A]/45 line-through tabular-nums">
                {formatPKR(product.old_price)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => onAddToCart(product.id)}
            className="w-full py-2.5 px-4 bg-[#130D0A] text-[#F7F0E6] text-xs font-medium tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-[#4A1019] disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

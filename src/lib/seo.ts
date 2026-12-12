import type { AppRoute, Product } from '../types';
import { routeToPath } from './routing';

interface SeoMeta {
  title: string;
  description: string;
  robots: string;
  image: string;
  type: 'website' | 'product';
  jsonLd: Record<string, unknown> | Array<Record<string, unknown>>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(payload: Record<string, unknown> | Array<Record<string, unknown>>) {
  let script = document.getElementById('hr-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'hr-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

function toAbsoluteUrl(origin: string, urlOrPath: string): string {
  if (!urlOrPath) return `${origin}/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM__1__28e86391.jpeg`;
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  return `${origin}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

export function buildSeoForRoute(
  route: AppRoute,
  origin: string,
  products: Product[]
): SeoMeta {
  const defaultImg = toAbsoluteUrl(
    origin,
    '/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM__1__28e86391.jpeg'
  );
  const canonicalUrl = `${origin}${routeToPath(route)}`;

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'House of Rashid',
    url: origin,
    image: defaultImg,
    description:
      'Luxury perfumes, precision watches, and artisan leather handbags across Pakistan with Cash on Delivery and free nationwide shipping.',
    priceRange: 'PKR 4,499 - PKR 32,999',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'PK',
    },
  };

  if (route.page === 'product') {
    const product = products.find((p) => p.slug === route.slug);
    if (product) {
      const prodImg = toAbsoluteUrl(origin, product.primary_image);
      const title = `${product.name} (${product.category_name}) | House of Rashid`;
      const description = `${product.short_description} Now PKR ${Math.round(product.price).toLocaleString('en-PK')} with free shipping and Cash on Delivery across Pakistan.`.slice(0, 160);
      const productSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        image: product.images?.length
          ? product.images.map((i) => toAbsoluteUrl(origin, i.image_url))
          : [prodImg],
        description: product.description || product.short_description,
        sku: product.sku,
        brand: {
          '@type': 'Brand',
          name: product.brand || 'House of Rashid',
        },
        category: product.category_name,
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          priceCurrency: 'PKR',
          price: Math.round(product.price),
          availability:
            product.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
        },
      };
      if (product.review_count > 0) {
        productSchema.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: Number(product.rating_avg || 4.9).toFixed(1),
          reviewCount: product.review_count,
        };
      }
      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: product.category_name,
            item: `${origin}/${product.category_slug}`,
          },
          { '@type': 'ListItem', position: 3, name: product.name, item: canonicalUrl },
        ],
      };
      return {
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        image: prodImg,
        type: 'product',
        jsonLd: [productSchema, breadcrumbSchema],
      };
    }
  }

  switch (route.page) {
    case 'perfumes':
      return {
        title: 'Luxury Perfumes in Pakistan — Deep Ember & More | House of Rashid',
        description:
          'Shop long-lasting extrait perfumes for men, women, and unisex patrons in Pakistan. Explore Deep Ember, Sharp Horizon, Roseveil, Prism Dew & Royal Ridge.',
        robots: 'index, follow, max-image-preview:large',
        image: defaultImg,
        type: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'House of Rashid Luxury Perfumes',
            url: canonicalUrl,
            description:
              'Long-lasting extrait and Eau de Parfum fragrances crafted with rare oud, saffron, damask rose, and amber.',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Perfumes', item: canonicalUrl },
            ],
          },
        ],
      };
    case 'watches':
      return {
        title: 'Luxury & Dress Watches in Pakistan | House of Rashid Horology',
        description:
          'Discover precision dress, automatic, two-tone gold, ceramic, and silicone watches in Pakistan starting PKR 5,000 with Cash on Delivery.',
        robots: 'index, follow, max-image-preview:large',
        image: toAbsoluteUrl(origin, '/assets/images/showcase-watch-banner.jpg'),
        type: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'House of Rashid Watches Collection',
          url: canonicalUrl,
          description: 'Precision timepieces curated for men and women across Pakistan.',
        },
      };
    case 'bags':
      return {
        title: 'Designer Leather Handbags & Totes in Pakistan | House of Rashid',
        description:
          'Shop structured satchels, cognac leather totes, bucket bags, and 3-piece handbag ensembles across Pakistan with free delivery.',
        robots: 'index, follow, max-image-preview:large',
        image: toAbsoluteUrl(origin, '/assets/images/showcase-bag-banner.jpg'),
        type: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'House of Rashid Leather Bags',
          url: canonicalUrl,
          description: 'Structured leather satchels, totes, and shoulder bags.',
        },
      };
    case 'decor':
      return {
        title: 'Bespoke Decor & House of Rashid Signature Board | House of Rashid',
        description:
          'Explore bespoke interior decor, illuminated House of Rashid walnut & brass wall boards, marble bakhoor burners, and vanity trays across Pakistan.',
        robots: 'index, follow, max-image-preview:large',
        image: toAbsoluteUrl(origin, '/assets/decor/rashid-board.jpg'),
        type: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'House of Rashid Decor Collection',
          url: canonicalUrl,
          description: 'Architectural wall boards, brass trays, and bespoke interior decor pieces.',
        },
      };
    case 'about':
      return {
        title: 'About House of Rashid — Luxury Perfumes, Watches & Bags Atelier',
        description:
          'Learn about House of Rashid’s devotion to fine perfumery, precision horology, leathercraft, and 7-day easy returns across Pakistan.',
        robots: 'index, follow',
        image: toAbsoluteUrl(origin, '/assets/images/showcase-about.jpg'),
        type: 'website',
        jsonLd: orgSchema,
      };
    case 'contact':
      return {
        title: 'Contact House of Rashid Concierge | Customer Support Pakistan',
        description:
          'Reach House of Rashid for fragrance consultations, gift hampers, WhatsApp support, or order inquiries across Pakistan.',
        robots: 'index, follow',
        image: defaultImg,
        type: 'website',
        jsonLd: orgSchema,
      };
    case 'track':
      return {
        title: 'Track Your Order | House of Rashid Pakistan',
        description:
          'Check live courier and dispatch updates for your House of Rashid order using your order number and phone.',
        robots: 'index, follow',
        image: defaultImg,
        type: 'website',
        jsonLd: orgSchema,
      };
    case 'sitemap':
      return {
        title: 'HTML Sitemap — All Pages & Products | House of Rashid',
        description:
          'Browse every category, concierge page, and signature perfume, watch, and leather handbag at House of Rashid.',
        robots: 'index, follow',
        image: defaultImg,
        type: 'website',
        jsonLd: orgSchema,
      };
    case 'cart':
    case 'checkout':
    case 'login':
    case 'register':
    case 'account':
    case 'wishlist':
    case 'admin':
      return {
        title: `${route.page.charAt(0).toUpperCase() + route.page.slice(1)} | House of Rashid`,
        description: 'House of Rashid customer portal and shopping bag.',
        robots: 'noindex, nofollow',
        image: defaultImg,
        type: 'website',
        jsonLd: orgSchema,
      };
    case 'home':
    default:
      return {
        title: 'House of Rashid — Luxury Perfumes, Watches & Leather Bags Pakistan',
        description:
          'Shop signature extrait perfumes, precision two-tone watches, and designer leather handbags at House of Rashid. Free nationwide shipping & COD across Pakistan.',
        robots: 'index, follow, max-image-preview:large',
        image: defaultImg,
        type: 'website',
        jsonLd: [
          orgSchema,
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'House of Rashid',
            url: origin,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${origin}/perfumes?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ],
      };
  }
}

export function applyClientSeo(route: AppRoute, products: Product[]) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const origin = window.location.origin;
  const canonical = `${origin}${routeToPath(route)}`;
  const meta = buildSeoForRoute(route, origin, products);

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);
  upsertMeta('property', 'og:type', meta.type);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', canonical);
  upsertMeta('property', 'og:image', meta.image);
  upsertMeta('property', 'og:site_name', 'House of Rashid');
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', meta.image);
  upsertCanonical(canonical);
  upsertJsonLd(meta.jsonLd);
}

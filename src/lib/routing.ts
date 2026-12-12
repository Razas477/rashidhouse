import type { AppRoute } from '../types';

export function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'perfumes':
      return '/perfumes';
    case 'watches':
      return '/watches';
    case 'bags':
      return '/bags';
    case 'decor':
      return '/decor';
    case 'product':
      return `/product/${encodeURIComponent(route.slug)}`;
    case 'cart':
      return '/cart';
    case 'checkout':
      return '/checkout';
    case 'track':
      return '/track-order';
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'login':
      return '/login';
    case 'register':
      return '/register';
    case 'account':
      return '/account';
    case 'wishlist':
      return '/wishlist';
    case 'admin':
      return '/admin';
    case 'sitemap':
      return '/sitemap';
    default:
      return '/';
  }
}

export function pathToRoute(pathname: string): AppRoute {
  const clean = pathname
    .split('?')[0]
    .split('#')[0]
    .replace(/\/+$/, '')
    .replace(/\.html$/i, '') || '/';

  if (clean === '/' || clean === '/index') return { page: 'home' };
  if (clean === '/perfumes') return { page: 'perfumes' };
  if (clean === '/watches') return { page: 'watches' };
  if (clean === '/bags') return { page: 'bags' };
  if (clean === '/decor') return { page: 'decor' };
  if (clean === '/cart') return { page: 'cart' };
  if (clean === '/checkout') return { page: 'checkout' };
  if (clean === '/track' || clean === '/track-order') return { page: 'track' };
  if (clean === '/about') return { page: 'about' };
  if (clean === '/contact') return { page: 'contact' };
  if (clean === '/login') return { page: 'login' };
  if (clean === '/register') return { page: 'register' };
  if (clean === '/account') return { page: 'account' };
  if (clean === '/wishlist') return { page: 'wishlist' };
  if (clean === '/admin') return { page: 'admin' };
  if (clean === '/sitemap') return { page: 'sitemap' };

  if (clean.startsWith('/product/')) {
    const slug = decodeURIComponent(clean.slice('/product/'.length)).trim();
    if (slug) return { page: 'product', slug };
  }

  return { page: 'home' };
}

export function handleLinkClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  route: AppRoute,
  navigate: (next: AppRoute) => void,
  afterNavigate?: () => void
) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return;
  }
  e.preventDefault();
  navigate(route);
  if (afterNavigate) afterNavigate();
}

import type { AppRoute, Product } from '../types';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { formatPKR } from '../lib/api';

interface SitemapPageProps {
  products: Product[];
  navigate: (route: AppRoute) => void;
}

export function SitemapPage({ products, navigate }: SitemapPageProps) {
  const perfumes = products.filter((p) => p.category_slug === 'perfumes');
  const watches = products.filter((p) => p.category_slug === 'watches');
  const bags = products.filter((p) => p.category_slug === 'bags');
  const decor = products.filter((p) => p.category_slug === 'decor');

  const corePages: Array<{ label: string; route: AppRoute; desc: string }> = [
    { label: 'Home', route: { page: 'home' }, desc: 'Main storefront, signature slider, and curated highlights' },
    { label: 'Perfumes Collection', route: { page: 'perfumes' }, desc: 'Signature Extraits & Eau de Parfum creations' },
    { label: 'Watches Collection', route: { page: 'watches' }, desc: 'Precision dress, automatic, and two-tone timepieces' },
    { label: 'Bags Collection', route: { page: 'bags' }, desc: 'Structured leather satchels, totes & bucket bags' },
    { label: 'Decor Showcase', route: { page: 'decor' }, desc: 'House of Rashid signature wall boards, brass trays & bakhoor decor' },
    { label: 'About House of Rashid', route: { page: 'about' }, desc: 'Brand craftsmanship philosophy and quality promise' },
    { label: 'Contact Concierge', route: { page: 'contact' }, desc: 'Lahore concierge, phone, WhatsApp & email inquiries' },
    { label: 'Track Your Order', route: { page: 'track' }, desc: 'Live dispatch and delivery status lookup' },
  ];

  const groups = [
    { title: `Signature Perfumes (${perfumes.length})`, items: perfumes, route: { page: 'perfumes' } as AppRoute },
    { title: `Horology Watches (${watches.length})`, items: watches, route: { page: 'watches' } as AppRoute },
    { title: `Leather Bags (${bags.length})`, items: bags, route: { page: 'bags' } as AppRoute },
    { title: `Bespoke Decor (${decor.length})`, items: decor, route: { page: 'decor' } as AppRoute },
  ];

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <header className="border-b border-[#130D0A]/10 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019] mb-2">
            Store Directory &amp; Index
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#130D0A]">
            House of Rashid Sitemap
          </h1>
          <p className="text-sm text-[#130D0A]/70 mt-2">
            Complete directory of storefront pages, categories, and individual product editions.
          </p>
        </div>
        <a
          href="/sitemap.xml"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 bg-[#130D0A] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#4A1019] w-fit"
        >
          View XML Sitemap
        </a>
      </header>

      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#130D0A]">Main Storefront Pages</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {corePages.map((item) => (
            <a
              key={item.label}
              href={routeToPath(item.route)}
              onClick={(e) => handleLinkClick(e, item.route, navigate)}
              className="bg-white border border-[#130D0A]/10 p-5 hover:border-[#C49A59] transition-colors block"
            >
              <p className="font-serif text-lg font-semibold text-[#4A1019]">{item.label}</p>
              <p className="text-xs text-[#130D0A]/65 mt-1">{item.desc}</p>
            </a>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {groups.map((grp) => (
          <section key={grp.title} className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#130D0A]/10 pb-3">
              <h2 className="font-serif text-xl font-semibold text-[#130D0A]">{grp.title}</h2>
              <a
                href={routeToPath(grp.route)}
                onClick={(e) => handleLinkClick(e, grp.route, navigate)}
                className="text-xs font-semibold uppercase tracking-wider text-[#4A1019] hover:underline"
              >
                View All
              </a>
            </div>
            <ul className="space-y-2.5 text-sm">
              {grp.items.map((p) => (
                <li key={p.slug} className="flex items-baseline justify-between gap-3">
                  <a
                    href={routeToPath({ page: 'product', slug: p.slug })}
                    onClick={(e) =>
                      handleLinkClick(e, { page: 'product', slug: p.slug }, navigate)
                    }
                    className="text-[#130D0A]/85 hover:text-[#4A1019] hover:underline truncate"
                  >
                    {p.name}
                  </a>
                  <span className="text-xs text-[#130D0A]/55 tabular-nums shrink-0">
                    {formatPKR(p.price)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

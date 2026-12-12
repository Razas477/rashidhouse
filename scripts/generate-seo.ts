import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_PRODUCTS } from '../src/data/catalog.ts';
import { buildSeoForRoute } from '../src/lib/seo.ts';
import { routeToPath } from '../src/lib/routing.ts';
import type { AppRoute, Product } from '../src/types.ts';

const SITE_URL = (
  process.env.SITE_URL ||
  process.env.APP_URL ||
  'https://ais-pre-r54eulqjq5af5n67jb5tqe-380120836201.asia-east1.run.app'
)
  .trim()
  .replace(/\/+$/, '');

const distDir = path.resolve('dist');
const publicDir = path.resolve('public');

function escHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(urlOrPath: string): string {
  if (!urlOrPath) return `${SITE_URL}/assets/aistudio/WhatsApp_Image_2026-12-10_at_8.30.00_PM__1__28e86391.jpeg`;
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  return `${SITE_URL}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

function applySeoToHtmlTemplate(template: string, route: AppRoute, products: Product[]): string {
  const pathUrl = routeToPath(route);
  const canonical = `${SITE_URL}${pathUrl}`;
  const meta = buildSeoForRoute(route, SITE_URL, products);

  const seoHeadBlock = `    <title>${escHtml(meta.title)}</title>
    <meta name="description" content="${escHtml(meta.description)}" />
    <meta name="robots" content="${escHtml(meta.robots)}" />
    <link rel="canonical" href="${escHtml(canonical)}" />
    <meta property="og:site_name" content="House of Rashid" />
    <meta property="og:locale" content="en_PK" />
    <meta property="og:type" content="${escHtml(meta.type)}" />
    <meta property="og:title" content="${escHtml(meta.title)}" />
    <meta property="og:description" content="${escHtml(meta.description)}" />
    <meta property="og:url" content="${escHtml(canonical)}" />
    <meta property="og:image" content="${escHtml(meta.image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escHtml(meta.title)}" />
    <meta name="twitter:description" content="${escHtml(meta.description)}" />
    <meta name="twitter:image" content="${escHtml(meta.image)}" />
    <script id="hr-jsonld" type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`;

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, seoHeadBlock);
  // Remove older duplicate static meta tags when replacing <title>
  const stripPatterns = [
    /<meta\s+name="description"[^>]*>\s*/gi,
    /<meta\s+name="robots"[^>]*>\s*/gi,
    /<link\s+rel="canonical"[^>]*>\s*/gi,
    /<meta\s+property="og:[^"]*"[^>]*>\s*/gi,
    /<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi,
    /<script\s+id="hr-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi,
  ];
  // Re-split head cleanly after the injected block so we keep exactly one set of tags
  const headSplitIdx = html.indexOf('</head>');
  if (headSplitIdx !== -1) {
    const marker = '<script id="hr-jsonld" type="application/ld+json">';
    const injectedEnd = html.indexOf('</script>', html.indexOf(marker)) + '</script>'.length;
    const beforeInjected = html.slice(0, html.indexOf(seoHeadBlock));
    let afterInjected = html.slice(injectedEnd, headSplitIdx);
    for (const pat of stripPatterns) {
      afterInjected = afterInjected.replace(pat, '');
    }
    html = beforeInjected + seoHeadBlock + '\n' + afterInjected + html.slice(headSplitIdx);
  }

  return html;
}

function writePageFile(relPath: string, content: string) {
  const clean = relPath === '/' ? '' : relPath.replace(/^\/+/, '');
  if (!clean) {
    fs.writeFileSync(path.join(distDir, 'index.html'), content, 'utf8');
    return;
  }
  const folderTarget = path.join(distDir, clean, 'index.html');
  fs.mkdirSync(path.dirname(folderTarget), { recursive: true });
  fs.writeFileSync(folderTarget, content, 'utf8');

  const htmlFileTarget = path.join(distDir, `${clean}.html`);
  fs.mkdirSync(path.dirname(htmlFileTarget), { recursive: true });
  fs.writeFileSync(htmlFileTarget, content, 'utf8');
}

function main() {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  const template = fs.readFileSync(indexHtmlPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);

  const corePages: Array<{ route: AppRoute; path: string; priority: string; changefreq: string }> = [
    { route: { page: 'home' }, path: '/', priority: '1.0', changefreq: 'daily' },
    { route: { page: 'perfumes' }, path: '/perfumes', priority: '0.9', changefreq: 'daily' },
    { route: { page: 'watches' }, path: '/watches', priority: '0.9', changefreq: 'daily' },
    { route: { page: 'bags' }, path: '/bags', priority: '0.9', changefreq: 'daily' },
    { route: { page: 'decor' }, path: '/decor', priority: '0.9', changefreq: 'daily' },
    { route: { page: 'about' }, path: '/about', priority: '0.7', changefreq: 'monthly' },
    { route: { page: 'contact' }, path: '/contact', priority: '0.7', changefreq: 'monthly' },
    { route: { page: 'track' }, path: '/track-order', priority: '0.6', changefreq: 'weekly' },
    { route: { page: 'sitemap' }, path: '/sitemap', priority: '0.6', changefreq: 'weekly' },
  ];

  for (const p of corePages) {
    const pageHtml = applySeoToHtmlTemplate(template, p.route, DEFAULT_PRODUCTS);
    writePageFile(p.path, pageHtml);
  }

  for (const product of DEFAULT_PRODUCTS) {
    const route: AppRoute = { page: 'product', slug: product.slug };
    const pageHtml = applySeoToHtmlTemplate(template, route, DEFAULT_PRODUCTS);
    writePageFile(`/product/${product.slug}`, pageHtml);
  }

  const urlBlocks: string[] = [];
  for (const p of corePages) {
    urlBlocks.push(`  <url>
    <loc>${escXml(`${SITE_URL}${p.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`);
  }

  for (const product of DEFAULT_PRODUCTS) {
    const imgLoc = toAbsoluteUrl(product.primary_image);
    urlBlocks.push(`  <url>
    <loc>${escXml(`${SITE_URL}/product/${product.slug}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
    <image:image>
      <image:loc>${escXml(imgLoc)}</image:loc>
      <image:title>${escXml(product.name)}</image:title>
    </image:image>
  </url>`);
  }

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlBlocks.join('\n')}
</urlset>
`;

  const robotsTxt = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Disallow: /cart
Disallow: /checkout
Disallow: /account
Disallow: /login
Disallow: /register

Sitemap: ${SITE_URL}/sitemap.xml
`;

  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'robots.txt'), robotsTxt, 'utf8');
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf8');

  console.log(
    `Generated ${corePages.length + DEFAULT_PRODUCTS.length} HTML routes + sitemap.xml + robots.txt (${SITE_URL})`
  );
}

main();

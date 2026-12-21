import type { CartDiscountCode, CartItem, CartState, Category, Product, ProductVariant } from '../types';

const MYSHOPIFY_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i;
const API_VERSION_RE = /^\d{4}-\d{2}$/;
const CART_STORAGE_KEY = 'hr_shopify_cart_id_v1';

export const SHOPIFY_API_VERSION_DEFAULT = '2026-10';

export interface ShopifyCustomerAccountDiscovery {
  openidConfigurationUrl: string;
  customerAccountApiUrl: string;
}

export interface ShopifyDiscoveredEndpoints {
  authorizationEndpoint: string | null;
  tokenEndpoint: string | null;
  endSessionEndpoint: string | null;
  graphqlApiUrl: string | null;
}

export function getShopifyClientConfig() {
  const rawDomain = String(import.meta.env.VITE_SHOPIFY_STORE_DOMAIN || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  const storeDomain = MYSHOPIFY_RE.test(rawDomain) ? rawDomain : '';
  const token = String(
    import.meta.env.VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN ||
      import.meta.env.VITE_SHOPIFY_STOREFRONT_TOKEN ||
      ''
  ).trim();
  const rawVer = String(
    import.meta.env.VITE_SHOPIFY_API_VERSION || SHOPIFY_API_VERSION_DEFAULT
  ).trim();
  const apiVersion = API_VERSION_RE.test(rawVer) ? rawVer : SHOPIFY_API_VERSION_DEFAULT;
  const rawAccountUrl = String(import.meta.env.VITE_SHOPIFY_CUSTOMER_ACCOUNT_URL || '').trim();
  const customerAccountUrl = isSafeHttpsUrl(rawAccountUrl)
    ? rawAccountUrl
    : storeDomain
      ? `https://${storeDomain}/account`
      : '';
  const rawOrdersUrl = String(import.meta.env.VITE_SHOPIFY_CUSTOMER_ORDERS_URL || '').trim();
  const customerAccountOrdersUrl = isSafeHttpsUrl(rawOrdersUrl)
    ? rawOrdersUrl
    : customerAccountUrl;
  return { storeDomain, token, apiVersion, customerAccountUrl, customerAccountOrdersUrl };
}

export function getShopifyCustomerAccountDiscoveryUrls(): ShopifyCustomerAccountDiscovery | null {
  const cfg = getShopifyClientConfig();
  if (!cfg.storeDomain) return null;
  return {
    openidConfigurationUrl: `https://${cfg.storeDomain}/.well-known/openid-configuration`,
    customerAccountApiUrl: `https://${cfg.storeDomain}/.well-known/customer-account-api`,
  };
}

export async function fetchShopifyCustomerAccountDiscovery(): Promise<ShopifyDiscoveredEndpoints | null> {
  const urls = getShopifyCustomerAccountDiscoveryUrls();
  if (!urls) return null;
  try {
    const [oidcResp, apiResp] = await Promise.all([
      fetch(urls.openidConfigurationUrl, { headers: { Accept: 'application/json' } }),
      fetch(urls.customerAccountApiUrl, { headers: { Accept: 'application/json' } }),
    ]);
    const oidc = oidcResp.ok
      ? ((await oidcResp.json().catch(() => null)) as Record<string, unknown> | null)
      : null;
    const apiCfg = apiResp.ok
      ? ((await apiResp.json().catch(() => null)) as Record<string, unknown> | null)
      : null;

    const authEndpoint =
      typeof oidc?.authorization_endpoint === 'string' && isSafeHttpsUrl(oidc.authorization_endpoint)
        ? oidc.authorization_endpoint
        : null;
    const tokenEndpoint =
      typeof oidc?.token_endpoint === 'string' && isSafeHttpsUrl(oidc.token_endpoint)
        ? oidc.token_endpoint
        : null;
    const endSessionEndpoint =
      typeof oidc?.end_session_endpoint === 'string' && isSafeHttpsUrl(oidc.end_session_endpoint)
        ? oidc.end_session_endpoint
        : null;
    const graphqlApiUrl =
      typeof apiCfg?.graphql_api === 'string' && isSafeHttpsUrl(apiCfg.graphql_api)
        ? apiCfg.graphql_api
        : null;

    if (!authEndpoint && !graphqlApiUrl) return null;
    return {
      authorizationEndpoint: authEndpoint,
      tokenEndpoint,
      endSessionEndpoint,
      graphqlApiUrl,
    };
  } catch {
    return null;
  }
}

export function getShopifyCustomerAccountUrl(): string | null {
  const cfg = getShopifyClientConfig();
  return cfg.customerAccountUrl || null;
}

export function getShopifyCustomerAccountOrdersUrl(): string | null {
  const cfg = getShopifyClientConfig();
  return cfg.customerAccountOrdersUrl || cfg.customerAccountUrl || null;
}

export function isShopifyStorefrontConfigured(): boolean {
  const cfg = getShopifyClientConfig();
  return Boolean(cfg.storeDomain && cfg.token);
}

export function isSafeHttpsUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const SHOPIFY_VARIANT_GID_RE = /^gid:\/\/shopify\/ProductVariant\/\d+$/;
let lastShopifyError: string | null = null;

export function getLastShopifyError(): string | null {
  return lastShopifyError;
}

function normalizeMatchText(value: string | null | undefined): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isValidVariantGid(id: string | null | undefined): id is string {
  return typeof id === 'string' && SHOPIFY_VARIANT_GID_RE.test(id.trim());
}

function logShopifyDiagnostic(context: string, err: unknown): string {
  const cfg = getShopifyClientConfig();
  const rawMessage = err instanceof Error ? err.message : String(err);
  // Strip any accidental token-like strings from diagnostic output
  const safeMessage = rawMessage
    .replace(/shpat_[A-Za-z0-9_-]+/gi, '[REDACTED_TOKEN]')
    .replace(/[a-f0-9]{32,}/gi, (m) => (cfg.token && m === cfg.token ? '[REDACTED_TOKEN]' : m))
    .slice(0, 300);
  lastShopifyError = safeMessage;
  console.warn('[Shopify Storefront]', {
    context,
    storeDomain: cfg.storeDomain || null,
    apiVersion: cfg.apiVersion,
    message: safeMessage,
  });
  return safeMessage;
}

async function storefrontGraphql<T = Record<string, unknown>>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const cfg = getShopifyClientConfig();
  if (!cfg.storeDomain || !cfg.token) {
    throw new Error('Shopify Storefront API is not configured.');
  }
  const resp = await fetch(
    `https://${cfg.storeDomain}/api/${cfg.apiVersion}/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': cfg.token,
      },
      body: JSON.stringify({ query, variables }),
    }
  );
  const json = (await resp.json().catch(() => null)) as {
    data?: T;
    errors?: Array<{ message?: string; extensions?: { code?: string } }>;
  } | null;
  if (!resp.ok || (json?.errors && json.errors.length > 0)) {
    const msg =
      json?.errors?.map((e) => e.message).filter(Boolean).join('; ') ||
      `Shopify Storefront request failed (${resp.status})`;
    throw new Error(msg);
  }
  lastShopifyError = null;
  return (json?.data || {}) as T;
}

interface ShopifyProductNode {
  id: string;
  title: string;
  handle: string;
  vendor: string;
  productType: string;
  description: string;
  tags: string[];
  availableForSale: boolean;
  featuredImage?: { url: string } | null;
  images: { edges: Array<{ node: { url: string } }> };
  collections?: { edges: Array<{ node: { handle: string; title: string } }> };
  variants: {
    edges: Array<{
      node: {
        id: string;
        title: string;
        sku?: string | null;
        availableForSale: boolean;
        quantityAvailable?: number | null;
        image?: { url: string } | null;
        selectedOptions?: Array<{ name: string; value: string }>;
        price: { amount: string; currencyCode: string };
        compareAtPrice?: { amount: string; currencyCode: string } | null;
      };
    }>;
  };
}

const PRODUCT_FIELDS_FRAGMENT = `
  fragment ProductFields on Product {
    id
    title
    handle
    vendor
    productType
    description
    tags
    availableForSale
    featuredImage { url }
    images(first: 10) {
      edges { node { url } }
    }
    collections(first: 10) {
      edges { node { handle title } }
    }
    variants(first: 25) {
      edges {
        node {
          id
          title
          sku
          availableForSale
          image { url }
          selectedOptions { name value }
          price { amount currencyCode }
          compareAtPrice { amount currencyCode }
        }
      }
    }
  }
`;

// Minimal fallback fragment without collections in case unauthenticated_read_collection_listings is unavailable
const PRODUCT_FIELDS_MINIMAL_FRAGMENT = `
  fragment ProductFields on Product {
    id
    title
    handle
    vendor
    productType
    description
    tags
    availableForSale
    featuredImage { url }
    images(first: 10) {
      edges { node { url } }
    }
    variants(first: 25) {
      edges {
        node {
          id
          title
          sku
          availableForSale
          image { url }
          selectedOptions { name value }
          price { amount currencyCode }
          compareAtPrice { amount currencyCode }
        }
      }
    }
  }
`;

function isCollectionAccessError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /collections|unauthenticated_read_collection_listings/i.test(msg);
}

function stableNumericId(gid: string, fallback: number): number {
  const match = gid.match(/(\d+)$/);
  if (match) {
    const n = Number(match[1].slice(-9));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return fallback;
}

const CATEGORY_MAP: Record<string, { id: number; name: string; slug: string }> = {
  perfumes: { id: 1, name: 'Perfumes', slug: 'perfumes' },
  perfume: { id: 1, name: 'Perfumes', slug: 'perfumes' },
  fragrance: { id: 1, name: 'Perfumes', slug: 'perfumes' },
  fragrances: { id: 1, name: 'Perfumes', slug: 'perfumes' },
  watches: { id: 2, name: 'Watches', slug: 'watches' },
  watch: { id: 2, name: 'Watches', slug: 'watches' },
  bags: { id: 3, name: 'Bags', slug: 'bags' },
  bag: { id: 3, name: 'Bags', slug: 'bags' },
  handbags: { id: 3, name: 'Bags', slug: 'bags' },
  decor: { id: 4, name: 'Decor', slug: 'decor' },
  home: { id: 4, name: 'Decor', slug: 'decor' },
};

function mapShopifyProduct(
  node: ShopifyProductNode,
  idx: number,
  fallbackBySlug: Map<string, Product>,
  fallbackBySku: Map<string, Product>,
  fallbackByTitle?: Map<string, Product>
): Product {
  const mappedVariants: ProductVariant[] = (node.variants?.edges || []).map(({ node: v }) => ({
    id: v.id,
    title: v.title,
    sku: v.sku || null,
    availableForSale: v.availableForSale,
    quantityAvailable: null,
    price: Math.round(Number(v.price?.amount || 0)),
    compareAtPrice: v.compareAtPrice?.amount
      ? Math.round(Number(v.compareAtPrice.amount))
      : null,
    selectedOptions: v.selectedOptions || [],
    imageUrl: v.image?.url || null,
  }));

  const primaryVariant = mappedVariants.find((v) => v.availableForSale) || mappedVariants[0];
  const sku = String(primaryVariant?.sku || '').trim();
  const matched =
    fallbackBySlug.get(normalizeMatchText(node.handle)) ||
    (sku ? fallbackBySku.get(normalizeMatchText(sku)) : undefined) ||
    mappedVariants
      .map((v) => (v.sku ? fallbackBySku.get(normalizeMatchText(v.sku)) : undefined))
      .find(Boolean) ||
    fallbackByTitle?.get(normalizeMatchText(node.title));

  const collectionHandles = (node.collections?.edges || []).map((e) =>
    e.node.handle.toLowerCase()
  );
  const resolvedCategoryKey =
    CATEGORY_MAP[String(node.productType || '').trim().toLowerCase()]
      ? String(node.productType || '').trim().toLowerCase()
      : collectionHandles.find((h) => CATEGORY_MAP[h]) ||
        String(matched?.category_slug || 'perfumes').toLowerCase();

  const cat = CATEGORY_MAP[resolvedCategoryKey] || {
    id: matched?.category_id || 1,
    name: matched?.category_name || node.productType || 'Perfumes',
    slug: matched?.category_slug || 'perfumes',
  };

  const price = primaryVariant?.price || matched?.price || 0;
  const rawCompare = primaryVariant?.compareAtPrice || matched?.old_price || null;
  const oldPrice = rawCompare && rawCompare > price ? rawCompare : null;
  const discount =
    oldPrice && price > 0 ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;

  const remoteImages = (node.images?.edges || []).map((e) => e.node.url).filter(Boolean);
  const imageUrls =
    remoteImages.length > 0
      ? remoteImages
      : matched?.images?.map((i) => i.image_url) ||
        (node.featuredImage?.url ? [node.featuredImage.url] : []);

  const anyVariantAvailable = mappedVariants.some((v) => v.availableForSale);
  const isAvailable = Boolean(node.availableForSale && (mappedVariants.length === 0 || anyVariantAvailable));
  const stock = isAvailable ? matched?.stock || 15 : 0;

  return {
    id: matched?.id ?? stableNumericId(node.id, 1000 + idx),
    docId: matched?.docId,
    category_id: cat.id,
    category_name: cat.name,
    category_slug: cat.slug,
    name: node.title || matched?.name || 'Luxury Piece',
    slug: matched?.slug || node.handle,
    brand: node.vendor || matched?.brand || 'House of Rashid',
    sku: sku || matched?.sku || `SHP-${idx + 1}`,
    price,
    old_price: oldPrice,
    discount_percent: discount,
    stock,
    gender: matched?.gender || 'Unisex',
    sub_collection: matched?.sub_collection || node.productType || '',
    fragrance_family: matched?.fragrance_family || '',
    watch_style: matched?.watch_style || '',
    bag_type: matched?.bag_type || '',
    color: matched?.color || '',
    scent_notes: matched?.scent_notes || '',
    short_description: matched?.short_description || node.description.slice(0, 140),
    description: node.description || matched?.description || node.title,
    featured: matched?.featured ?? 1,
    is_best_seller: matched?.is_best_seller ?? 0,
    is_new_arrival: matched?.is_new_arrival ?? 1,
    rating_avg: matched?.rating_avg ?? 4.9,
    review_count: matched?.review_count ?? 12,
    is_sample: 0,
    primary_image: imageUrls[0] || '/assets/perfumes/deep-ember-bottle.jpg',
    video_url: matched?.video_url,
    images: imageUrls.map((url, i) => ({
      id: i + 1,
      image_url: url,
      is_primary: i === 0 ? 1 : 0,
      sort_order: i + 1,
    })),
    shopify_product_id: node.id,
    shopify_variant_id: primaryVariant?.id,
    shopify_handle: node.handle,
    shopify_available: node.availableForSale,
    shopify_variants: mappedVariants,
    shopify_collections: collectionHandles,
  };
}

function buildFallbackMaps(fallbackCatalog: Product[]) {
  const fallbackBySlug = new Map(fallbackCatalog.map((p) => [normalizeMatchText(p.slug), p]));
  const fallbackBySku = new Map(
    fallbackCatalog
      .filter((p) => Boolean(p.sku && p.sku.trim()))
      .map((p) => [normalizeMatchText(p.sku), p])
  );
  const fallbackByTitle = new Map(fallbackCatalog.map((p) => [normalizeMatchText(p.name), p]));
  return { fallbackBySlug, fallbackBySku, fallbackByTitle };
}

async function queryWithFragmentFallback<T>(
  buildQuery: (fragment: string) => string,
  variables: Record<string, unknown>,
  context: string
): Promise<T> {
  try {
    return await storefrontGraphql<T>(buildQuery(PRODUCT_FIELDS_FRAGMENT), variables);
  } catch (err) {
    if (isCollectionAccessError(err)) {
      logShopifyDiagnostic(`${context} (retrying without collections field)`, err);
      return await storefrontGraphql<T>(buildQuery(PRODUCT_FIELDS_MINIMAL_FRAGMENT), variables);
    }
    throw err;
  }
}

export async function fetchShopifyProducts(fallbackCatalog: Product[] = []): Promise<Product[] | null> {
  if (!isShopifyStorefrontConfigured()) return null;

  const buildQuery = (fragment: string) => `
    ${fragment}
    query StorefrontCatalog($first: Int!, $after: String) {
      products(first: $first, after: $after) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            ...ProductFields
          }
        }
      }
    }
  `;

  try {
    const allNodes: ShopifyProductNode[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 3; page += 1) {
      const data: {
        products?: {
          pageInfo?: { hasNextPage: boolean; endCursor: string | null };
          edges: Array<{ node: ShopifyProductNode }>;
        };
      } = await queryWithFragmentFallback(buildQuery, { first: 80, after: cursor }, 'fetchShopifyProducts');
      const edges = data.products?.edges || [];
      for (const e of edges) allNodes.push(e.node);
      if (!data.products?.pageInfo?.hasNextPage || !data.products.pageInfo.endCursor) {
        break;
      }
      cursor = data.products.pageInfo.endCursor;
    }

    if (allNodes.length === 0) return null;

    const { fallbackBySlug, fallbackBySku, fallbackByTitle } = buildFallbackMaps(fallbackCatalog);
    return allNodes.map((node, idx) =>
      mapShopifyProduct(node, idx, fallbackBySlug, fallbackBySku, fallbackByTitle)
    );
  } catch (err) {
    logShopifyDiagnostic('fetchShopifyProducts', err);
    return null;
  }
}

export async function fetchShopifyCollections(fallbackCategories: Category[] = []): Promise<Category[] | null> {
  if (!isShopifyStorefrontConfigured()) return null;

  const query = `
    query StorefrontCollections {
      collections(first: 20) {
        edges {
          node {
            id
            title
            handle
            description
            image { url }
          }
        }
      }
    }
  `;

  try {
    const data = await storefrontGraphql<{
      collections?: {
        edges: Array<{
          node: {
            id: string;
            title: string;
            handle: string;
            description: string;
            image?: { url: string } | null;
          };
        }>;
      };
    }>(query);
    const nodes = (data.collections?.edges || []).map((e) => e.node);
    if (nodes.length === 0) return null;

    const fallbackBySlug = new Map(fallbackCategories.map((c) => [c.slug.toLowerCase(), c]));
    return nodes.map((c, idx) => {
      const matched = fallbackBySlug.get(c.handle.toLowerCase());
      return {
        id: matched?.id ?? idx + 1,
        name: c.title || matched?.name || c.handle,
        slug: c.handle.toLowerCase(),
        description: c.description || matched?.description || '',
        banner_image: c.image?.url || matched?.banner_image || '/assets/perfumes/sharp-horizon-set.jpg',
        display_order: matched?.display_order ?? idx + 1,
      };
    });
  } catch (err) {
    logShopifyDiagnostic('fetchShopifyCollections', err);
    return null;
  }
}

export async function fetchShopifyProductByHandle(
  handle: string,
  fallbackCatalog: Product[] = []
): Promise<Product | null> {
  if (!isShopifyStorefrontConfigured()) return null;
  const cleanHandle = handle.trim().toLowerCase();
  if (!cleanHandle) return null;
  const buildQuery = (fragment: string) => `
    ${fragment}
    query ProductByHandle($handle: String!) {
      product(handle: $handle) {
        ...ProductFields
      }
    }
  `;
  try {
    const data = await queryWithFragmentFallback<{ product?: ShopifyProductNode | null }>(
      buildQuery,
      { handle: cleanHandle },
      'fetchShopifyProductByHandle'
    );
    if (!data.product) return null;
    const { fallbackBySlug, fallbackBySku, fallbackByTitle } = buildFallbackMaps(fallbackCatalog);
    return mapShopifyProduct(data.product, 0, fallbackBySlug, fallbackBySku, fallbackByTitle);
  } catch (err) {
    logShopifyDiagnostic('fetchShopifyProductByHandle', err);
    return null;
  }
}

export async function searchShopifyProducts(
  searchText: string,
  fallbackCatalog: Product[] = []
): Promise<Product[]> {
  if (!isShopifyStorefrontConfigured()) return [];
  const trimmed = searchText.trim();
  if (!trimmed) return [];
  const buildQuery = (fragment: string) => `
    ${fragment}
    query SearchProducts($q: String!) {
      products(first: 20, query: $q) {
        edges {
          node {
            ...ProductFields
          }
        }
      }
    }
  `;
  try {
    const data = await queryWithFragmentFallback<{
      products?: { edges: Array<{ node: ShopifyProductNode }> };
    }>(buildQuery, { q: trimmed }, 'searchShopifyProducts');
    const { fallbackBySlug, fallbackBySku, fallbackByTitle } = buildFallbackMaps(fallbackCatalog);
    return (data.products?.edges || []).map((e, idx) =>
      mapShopifyProduct(e.node, idx, fallbackBySlug, fallbackBySku, fallbackByTitle)
    );
  } catch (err) {
    logShopifyDiagnostic('searchShopifyProducts', err);
    return [];
  }
}

const CART_FRAGMENT = `
  fragment CartFields on Cart {
    id
    checkoutUrl
    totalQuantity
    discountCodes {
      code
      applicable
    }
    cost {
      subtotalAmount { amount currencyCode }
      totalAmount { amount currencyCode }
    }
    lines(first: 50) {
      edges {
        node {
          id
          quantity
          merchandise {
            ... on ProductVariant {
              id
              title
              sku
              price { amount }
              compareAtPrice { amount }
              image { url }
              product {
                id
                title
                handle
                productType
                featuredImage { url }
              }
            }
          }
        }
      }
    }
  }
`;

interface RawShopifyCart {
  id: string;
  checkoutUrl?: string;
  totalQuantity: number;
  discountCodes?: CartDiscountCode[];
  cost?: {
    subtotalAmount?: { amount?: string };
    totalAmount?: { amount?: string };
  };
  lines?: {
    edges: Array<{
      node: {
        id: string;
        quantity: number;
        merchandise: {
          id: string;
          title?: string;
          sku?: string | null;
          price: { amount: string };
          compareAtPrice?: { amount: string } | null;
          image?: { url: string } | null;
          product: {
            id: string;
            title: string;
            handle: string;
            productType?: string;
            featuredImage?: { url: string } | null;
          };
        };
      };
    }>;
  };
}

function mapShopifyCart(raw: RawShopifyCart, catalog: Product[] = [], shippingFee = 0): CartState {
  const byVariant = new Map<string, Product>();
  for (const p of catalog) {
    if (p.shopify_variant_id) byVariant.set(p.shopify_variant_id, p);
    for (const v of p.shopify_variants || []) {
      byVariant.set(v.id, p);
    }
  }
  const byHandle = new Map(catalog.map((p) => [p.slug.toLowerCase(), p]));

  const items: CartItem[] = (raw.lines?.edges || []).map(({ node }, idx) => {
    const merch = node.merchandise;
    const localProd =
      byVariant.get(merch.id) || byHandle.get(merch.product.handle.toLowerCase());
    const price = Math.round(Number(merch.price.amount || localProd?.price || 0));
    const oldPrice = merch.compareAtPrice?.amount
      ? Math.round(Number(merch.compareAtPrice.amount))
      : localProd?.old_price || null;
    const prodId = localProd?.id ?? stableNumericId(merch.product.id, 1000 + idx);
    const cleanVariantTitle =
      merch.title && merch.title !== 'Default Title' ? merch.title : undefined;

    return {
      id: stableNumericId(node.id, prodId + idx),
      product_id: prodId,
      quantity: node.quantity,
      name: merch.product.title || localProd?.name || 'Item',
      slug: localProd?.slug || merch.product.handle,
      variant_title: cleanVariantTitle,
      price,
      old_price: oldPrice,
      stock: localProd?.stock ?? 15,
      category_name: localProd?.category_name || merch.product.productType || 'Collection',
      image_url:
        merch.image?.url ||
        merch.product.featuredImage?.url ||
        localProd?.primary_image ||
        '/assets/perfumes/deep-ember-bottle.jpg',
      shopify_variant_id: merch.id,
      shopify_line_id: node.id,
    };
  });

  const subtotal = Math.round(
    Number(
      raw.cost?.subtotalAmount?.amount ||
        items.reduce((sum, i) => sum + i.price * i.quantity, 0)
    )
  );
  const count = raw.totalQuantity || items.reduce((sum, i) => sum + i.quantity, 0);
  const effShipping = items.length > 0 ? shippingFee : 0;
  const total = subtotal + effShipping;

  return {
    items,
    subtotal,
    shipping_fee: effShipping,
    total: total > 0 ? total : subtotal + effShipping,
    count,
    shopify_cart_id: raw.id,
    shopify_checkout_url: isSafeHttpsUrl(raw.checkoutUrl) ? raw.checkoutUrl : null,
    shopify_discount_codes: raw.discountCodes || [],
  };
}

function readStoredCartId(): string | null {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveStoredCartId(cartId: string | null) {
  try {
    if (cartId) window.localStorage.setItem(CART_STORAGE_KEY, cartId);
    else window.localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function fetchShopifyCart(catalog: Product[] = [], shippingFee = 0): Promise<CartState | null> {
  if (!isShopifyStorefrontConfigured()) return null;
  const cartId = readStoredCartId();
  if (!cartId) {
    return {
      items: [],
      subtotal: 0,
      shipping_fee: 0,
      total: 0,
      count: 0,
      shopify_cart_id: null,
      shopify_checkout_url: null,
      shopify_discount_codes: [],
    };
  }
  try {
    const data = await storefrontGraphql<{ cart?: RawShopifyCart | null }>(
      `${CART_FRAGMENT} query GetCart($id: ID!) { cart(id: $id) { ...CartFields } }`,
      { id: cartId }
    );
    if (!data.cart) {
      saveStoredCartId(null);
      return {
        items: [],
        subtotal: 0,
        shipping_fee: 0,
        total: 0,
        count: 0,
        shopify_cart_id: null,
        shopify_checkout_url: null,
        shopify_discount_codes: [],
      };
    }
    return mapShopifyCart(data.cart, catalog, shippingFee);
  } catch (err) {
    logShopifyDiagnostic('fetchShopifyCart', err);
    return null;
  }
}

export async function addShopifyCartLine(
  variantId: string,
  quantity: number,
  catalog: Product[] = [],
  shippingFee = 0,
  _retried = false
): Promise<CartState> {
  const existingCartId = readStoredCartId();
  if (!existingCartId) {
    const data = await storefrontGraphql<{
      cartCreate?: { cart?: RawShopifyCart; userErrors?: Array<{ message: string }> };
    }>(
      `${CART_FRAGMENT}
       mutation CreateCart($input: CartInput!) {
         cartCreate(input: $input) {
           cart { ...CartFields }
           userErrors { message }
         }
       }`,
      { input: { lines: [{ merchandiseId: variantId, quantity }] } }
    );
    const err = data.cartCreate?.userErrors?.[0]?.message;
    if (err) throw new Error(err);
    const created = data.cartCreate?.cart;
    if (!created) throw new Error('Unable to create Shopify cart.');
    saveStoredCartId(created.id);
    return mapShopifyCart(created, catalog, shippingFee);
  }

  const data = await storefrontGraphql<{
    cartLinesAdd?: { cart?: RawShopifyCart; userErrors?: Array<{ message: string }> };
  }>(
    `${CART_FRAGMENT}
     mutation AddLines($cartId: ID!, $lines: [CartLineInput!]!) {
       cartLinesAdd(cartId: $cartId, lines: $lines) {
         cart { ...CartFields }
         userErrors { message }
       }
     }`,
    { cartId: existingCartId, lines: [{ merchandiseId: variantId, quantity }] }
  );
  const err = data.cartLinesAdd?.userErrors?.[0]?.message;
  if (err) {
    const isStaleCart = /does not exist|not found|invalid.*cart|expired/i.test(err);
    if (isStaleCart && !_retried) {
      saveStoredCartId(null);
      return addShopifyCartLine(variantId, quantity, catalog, shippingFee, true);
    }
    throw new Error(err);
  }
  const updated = data.cartLinesAdd?.cart;
  if (!updated) {
    if (!_retried) {
      saveStoredCartId(null);
      return addShopifyCartLine(variantId, quantity, catalog, shippingFee, true);
    }
    throw new Error('Unable to add item to Shopify cart.');
  }
  return mapShopifyCart(updated, catalog, shippingFee);
}

function pickAvailableVariantId(
  prod: Product,
  preferredSku?: string
): { variantId: string | null; unavailable: boolean } {
  const variants = (prod.shopify_variants || []).filter((v) => isValidVariantGid(v.id));
  if (variants.length > 0) {
    if (preferredSku) {
      const skuKey = normalizeMatchText(preferredSku);
      const exactSkuVariant = variants.find(
        (v) => v.sku && normalizeMatchText(v.sku) === skuKey
      );
      if (exactSkuVariant) {
        return exactSkuVariant.availableForSale
          ? { variantId: exactSkuVariant.id, unavailable: false }
          : { variantId: null, unavailable: true };
      }
    }
    const available = variants.find((v) => v.availableForSale);
    if (available) return { variantId: available.id, unavailable: false };
    return { variantId: null, unavailable: true };
  }
  if (isValidVariantGid(prod.shopify_variant_id)) {
    return prod.shopify_available === false
      ? { variantId: null, unavailable: true }
      : { variantId: prod.shopify_variant_id, unavailable: false };
  }
  return { variantId: null, unavailable: false };
}

function findExactShopifyProductMatch(
  item: { slug?: string; name?: string; sku?: string },
  candidates: Product[]
): Product | null {
  const realShopifyCandidates = candidates.filter(
    (p) =>
      Boolean(p.shopify_product_id) ||
      isValidVariantGid(p.shopify_variant_id) ||
      (p.shopify_variants || []).some((v) => isValidVariantGid(v.id))
  );
  if (realShopifyCandidates.length === 0) return null;

  const targetHandle = normalizeMatchText(item.slug);
  const targetSku = normalizeMatchText(item.sku);
  const targetTitle = normalizeMatchText(item.name);

  if (targetHandle) {
    const byHandle = realShopifyCandidates.find(
      (p) =>
        normalizeMatchText(p.shopify_handle) === targetHandle ||
        normalizeMatchText(p.slug) === targetHandle
    );
    if (byHandle) return byHandle;
  }

  if (targetSku) {
    const bySku = realShopifyCandidates.find(
      (p) =>
        normalizeMatchText(p.sku) === targetSku ||
        (p.shopify_variants || []).some((v) => normalizeMatchText(v.sku) === targetSku)
    );
    if (bySku) return bySku;
  }

  if (targetTitle) {
    const byTitle = realShopifyCandidates.find(
      (p) => normalizeMatchText(p.name) === targetTitle
    );
    if (byTitle) return byTitle;
  }

  return null;
}

export function clearShopifyCartAfterOrder(): void {
  saveStoredCartId(null);
}

export async function resolveShopifyVariantLinesForCart(
  items: CartItem[],
  catalog: Product[] = []
): Promise<Array<{ variantId: string; quantity: number }>> {
  if (!isShopifyStorefrontConfigured()) {
    throw new Error(
      'Shopify Storefront API is not configured yet. Add VITE_SHOPIFY_STORE_DOMAIN and VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN in your deployment environment variables.'
    );
  }
  if (items.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }

  const lines: Array<{ variantId: string; quantity: number }> = [];
  const missingProducts: string[] = [];
  const unavailableProducts: string[] = [];
  let lookupErrorDetail: string | null = null;
  let liveCatalogPromise: Promise<Product[] | null> | null = null;
  let liveCatalogCount: number | null = null;

  const catalogHasRealShopifyProducts = catalog.some(
    (p) =>
      Boolean(p.shopify_product_id) ||
      isValidVariantGid(p.shopify_variant_id) ||
      (p.shopify_variants || []).some((v) => isValidVariantGid(v.id))
  );

  const loadLiveCatalogOnce = async (): Promise<Product[] | null> => {
    if (!liveCatalogPromise) {
      liveCatalogPromise = fetchShopifyProducts(catalog).then((res) => {
        liveCatalogCount = res ? res.length : 0;
        if (!res && lastShopifyError) {
          lookupErrorDetail = lookupErrorDetail || lastShopifyError;
        }
        return res;
      });
    }
    return liveCatalogPromise;
  };

  for (const item of items) {
    let variantId: string | null = isValidVariantGid(item.shopify_variant_id)
      ? item.shopify_variant_id
      : null;

    const localMeta = catalog.find(
      (p) =>
        (item.slug && normalizeMatchText(p.slug) === normalizeMatchText(item.slug)) ||
        (item.name && normalizeMatchText(p.name) === normalizeMatchText(item.name)) ||
        p.id === item.product_id
    );
    const preferredSku = localMeta?.sku || undefined;

    if (!variantId) {
      const matchedInCatalog = findExactShopifyProductMatch(
        { slug: item.slug, name: item.name, sku: preferredSku },
        catalog
      );
      if (matchedInCatalog) {
        const picked = pickAvailableVariantId(matchedInCatalog, preferredSku);
        if (picked.unavailable) {
          unavailableProducts.push(item.name || item.slug);
          continue;
        }
        variantId = picked.variantId;
      }
    }

    if (!variantId && item.slug) {
      const liveByHandle = await fetchShopifyProductByHandle(item.slug, catalog);
      if (!liveByHandle && lastShopifyError) {
        lookupErrorDetail = lookupErrorDetail || lastShopifyError;
      }
      if (liveByHandle) {
        const picked = pickAvailableVariantId(liveByHandle, preferredSku);
        if (picked.unavailable) {
          unavailableProducts.push(item.name || item.slug);
          continue;
        }
        variantId = picked.variantId;
      }
    }

    if (!variantId && (item.name || preferredSku)) {
      const searchQueries = Array.from(
        new Set(
          [
            item.name ? item.name.trim() : '',
            preferredSku ? preferredSku.trim() : '',
            preferredSku ? `sku:${preferredSku.trim()}` : '',
          ].filter(Boolean)
        )
      );
      for (const q of searchQueries) {
        const candidates = await searchShopifyProducts(q, catalog);
        if (candidates.length === 0 && lastShopifyError) {
          lookupErrorDetail = lookupErrorDetail || lastShopifyError;
        }
        const matched = findExactShopifyProductMatch(
          { slug: item.slug, name: item.name, sku: preferredSku },
          candidates
        );
        if (matched) {
          const picked = pickAvailableVariantId(matched, preferredSku);
          if (picked.unavailable) {
            unavailableProducts.push(item.name || item.slug);
          } else {
            variantId = picked.variantId;
          }
          break;
        }
      }
    }

    if (!variantId && !unavailableProducts.includes(item.name || item.slug) && !catalogHasRealShopifyProducts) {
      const liveCatalog = await loadLiveCatalogOnce();
      if (liveCatalog && liveCatalog.length > 0) {
        const matched = findExactShopifyProductMatch(
          { slug: item.slug, name: item.name, sku: preferredSku },
          liveCatalog
        );
        if (matched) {
          const picked = pickAvailableVariantId(matched, preferredSku);
          if (picked.unavailable) {
            unavailableProducts.push(item.name || item.slug);
            continue;
          }
          variantId = picked.variantId;
        }
      }
    }

    if (unavailableProducts.includes(item.name || item.slug)) {
      continue;
    }

    if (!variantId || !isValidVariantGid(variantId)) {
      missingProducts.push(item.name || item.slug);
      continue;
    }
    lines.push({ variantId, quantity: Math.max(1, Math.min(20, Math.round(item.quantity || 1))) });
  }

  if (unavailableProducts.length > 0) {
    throw new Error(
      `The following item(s) are currently sold out in Shopify: ${unavailableProducts.join(', ')}. Please remove them from your bag or check back when restocked.`
    );
  }

  if (missingProducts.length > 0) {
    const countInfo =
      liveCatalogCount !== null ? ` (${liveCatalogCount} published product(s) returned by Shopify)` : '';
    const reasonSuffix = lookupErrorDetail
      ? ` (Storefront API error: ${lookupErrorDetail})`
      : `${countInfo} Ensure each product is Active, published to your Headless sales channel, and matches by handle, SKU, or title.`;
    throw new Error(
      `Could not match the following item(s) to a Shopify product variant: ${missingProducts.join(', ')}.${reasonSuffix}`
    );
  }

  return lines;
}

export async function createShopifyCheckoutFromCartItems(
  items: CartItem[],
  catalog: Product[] = [],
  shippingFee = 0,
  buyerInfo?: { email?: string; phone?: string }
): Promise<CartState> {
  const resolved = await resolveShopifyVariantLinesForCart(items, catalog);
  const lines = resolved.map((l) => ({ merchandiseId: l.variantId, quantity: l.quantity }));

  const input: Record<string, unknown> = { lines };
  const cleanEmail = String(buyerInfo?.email || '').trim();
  const buyerIdentity: Record<string, string> = {};
  if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    buyerIdentity.email = cleanEmail;
  }
  if (Object.keys(buyerIdentity).length > 0) {
    input.buyerIdentity = buyerIdentity;
  }

  const data = await storefrontGraphql<{
    cartCreate?: { cart?: RawShopifyCart; userErrors?: Array<{ message: string }> };
  }>(
    `${CART_FRAGMENT}
     mutation CreateCheckoutCart($input: CartInput!) {
       cartCreate(input: $input) {
         cart { ...CartFields }
         userErrors { message }
       }
     }`,
    { input }
  );

  const err = data.cartCreate?.userErrors?.[0]?.message;
  if (err) throw new Error(err);
  const created = data.cartCreate?.cart;
  if (!created) {
    throw new Error('Unable to create Shopify checkout session.');
  }
  saveStoredCartId(created.id);
  const mapped = mapShopifyCart(created, catalog, shippingFee);
  if (!mapped.shopify_checkout_url || !isSafeHttpsUrl(mapped.shopify_checkout_url)) {
    throw new Error('Shopify did not return a valid hosted checkout URL.');
  }
  return mapped;
}

export interface ShopifyCartAttributeInput {
  key: string;
  value: string;
}

export interface ShopifyBuyerIdentityInput {
  email?: string;
  phone?: string;
  countryCode?: string;
}

function normalizePakistanE164(raw?: string): string | null {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0092') && digits.length === 14) return `+${digits.slice(2)}`;
  if (digits.startsWith('92') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('03') && digits.length === 11) return `+92${digits.slice(1)}`;
  if (digits.startsWith('3') && digits.length === 10) return `+92${digits}`;
  return null;
}

export async function updateShopifyCartBuyerIdentity(
  cartId: string,
  buyerInfo: ShopifyBuyerIdentityInput,
  catalog: Product[] = [],
  shippingFee = 0
): Promise<CartState | null> {
  if (!isShopifyStorefrontConfigured() || !cartId) return null;
  const buyerIdentity: Record<string, string> = {};
  const cleanEmail = String(buyerInfo.email || '').trim();
  if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    buyerIdentity.email = cleanEmail;
  }
  const e164Phone = normalizePakistanE164(buyerInfo.phone);
  if (e164Phone) {
    buyerIdentity.phone = e164Phone;
  }
  if (buyerInfo.countryCode && /^[A-Z]{2}$/.test(buyerInfo.countryCode)) {
    buyerIdentity.countryCode = buyerInfo.countryCode;
  }
  if (Object.keys(buyerIdentity).length === 0) return null;

  try {
    const data = await storefrontGraphql<{
      cartBuyerIdentityUpdate?: {
        cart?: RawShopifyCart;
        userErrors?: Array<{ message: string }>;
      };
    }>(
      `${CART_FRAGMENT}
       mutation UpdateCartBuyerIdentity($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
         cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
           cart { ...CartFields }
           userErrors { message }
         }
       }`,
      { cartId, buyerIdentity }
    );
    const err = data.cartBuyerIdentityUpdate?.userErrors?.[0]?.message;
    if (err) {
      logShopifyDiagnostic('updateShopifyCartBuyerIdentity', err);
      return null;
    }
    const updated = data.cartBuyerIdentityUpdate?.cart;
    return updated ? mapShopifyCart(updated, catalog, shippingFee) : null;
  } catch (err) {
    logShopifyDiagnostic('updateShopifyCartBuyerIdentity', err);
    return null;
  }
}

export async function updateShopifyCartAttributes(
  cartId: string,
  attributes: ShopifyCartAttributeInput[],
  catalog: Product[] = [],
  shippingFee = 0
): Promise<CartState | null> {
  if (!isShopifyStorefrontConfigured() || !cartId) return null;
  const cleanAttributes = attributes
    .map((a) => ({ key: String(a.key || '').trim(), value: String(a.value ?? '') }))
    .filter((a) => a.key.length > 0 && a.key.length <= 64 && a.value.length <= 255);
  try {
    const data = await storefrontGraphql<{
      cartAttributesUpdate?: {
        cart?: RawShopifyCart;
        userErrors?: Array<{ message: string }>;
      };
    }>(
      `${CART_FRAGMENT}
       mutation UpdateCartAttributes($cartId: ID!, $attributes: [AttributeInput!]!) {
         cartAttributesUpdate(cartId: $cartId, attributes: $attributes) {
           cart { ...CartFields }
           userErrors { message }
         }
       }`,
      { cartId, attributes: cleanAttributes }
    );
    const err = data.cartAttributesUpdate?.userErrors?.[0]?.message;
    if (err) {
      logShopifyDiagnostic('updateShopifyCartAttributes', err);
      return null;
    }
    const updated = data.cartAttributesUpdate?.cart;
    return updated ? mapShopifyCart(updated, catalog, shippingFee) : null;
  } catch (err) {
    logShopifyDiagnostic('updateShopifyCartAttributes', err);
    return null;
  }
}

export async function clearShopifyCartClaimAttribute(): Promise<void> {
  const cartId = readStoredCartId();
  if (!cartId || !isShopifyStorefrontConfigured()) return;
  await updateShopifyCartAttributes(cartId, [{ key: 'hr_claim_id', value: '' }]).catch(() => {});
}

export async function getOrCreateShopifyCheckoutUrl(
  cart: CartState,
  catalog: Product[] = [],
  shippingFee = 0,
  buyerInfo?: ShopifyBuyerIdentityInput,
  claimId?: string | null
): Promise<{ checkoutUrl: string; cart: CartState | null }> {
  const allItemsSynced =
    cart.items.length > 0 &&
    cart.items.every((i) => Boolean(i.shopify_line_id && isValidVariantGid(i.shopify_variant_id)));

  let activeCart: CartState;
  let updatedCart: CartState | null = null;

  if (
    allItemsSynced &&
    cart.shopify_cart_id &&
    cart.shopify_checkout_url &&
    isSafeHttpsUrl(cart.shopify_checkout_url)
  ) {
    activeCart = cart;
  } else {
    const created = await createShopifyCheckoutFromCartItems(
      cart.items,
      catalog,
      shippingFee,
      buyerInfo
    );
    activeCart = created;
    updatedCart = created;
  }

  if (activeCart.shopify_cart_id) {
    if (buyerInfo?.email || buyerInfo?.phone || buyerInfo?.countryCode) {
      const withBuyer = await updateShopifyCartBuyerIdentity(
        activeCart.shopify_cart_id,
        buyerInfo,
        catalog,
        shippingFee
      );
      if (withBuyer) {
        activeCart = withBuyer;
        updatedCart = withBuyer;
      }
    }
    if (claimId && activeCart.shopify_cart_id) {
      const withClaim = await updateShopifyCartAttributes(
        activeCart.shopify_cart_id,
        [{ key: 'hr_claim_id', value: claimId }],
        catalog,
        shippingFee
      );
      if (withClaim) {
        activeCart = withClaim;
        updatedCart = withClaim;
      }
    }
  }

  if (!activeCart.shopify_checkout_url || !isSafeHttpsUrl(activeCart.shopify_checkout_url)) {
    throw new Error('Shopify did not return a valid hosted checkout URL.');
  }
  return { checkoutUrl: activeCart.shopify_checkout_url, cart: updatedCart };
}

export async function updateShopifyCartLine(
  lineId: string,
  quantity: number,
  catalog: Product[] = [],
  shippingFee = 0
): Promise<CartState> {
  const cartId = readStoredCartId();
  if (!cartId) {
    return { items: [], subtotal: 0, shipping_fee: 0, total: 0, count: 0 };
  }
  if (quantity <= 0) {
    return removeShopifyCartLine(lineId, catalog, shippingFee);
  }
  const data = await storefrontGraphql<{
    cartLinesUpdate?: { cart?: RawShopifyCart; userErrors?: Array<{ message: string }> };
  }>(
    `${CART_FRAGMENT}
     mutation UpdateLines($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
       cartLinesUpdate(cartId: $cartId, lines: $lines) {
         cart { ...CartFields }
         userErrors { message }
       }
     }`,
    { cartId, lines: [{ id: lineId, quantity }] }
  );
  const err = data.cartLinesUpdate?.userErrors?.[0]?.message;
  if (err) throw new Error(err);
  if (!data.cartLinesUpdate?.cart) throw new Error('Unable to update Shopify cart item.');
  return mapShopifyCart(data.cartLinesUpdate.cart, catalog, shippingFee);
}

export async function removeShopifyCartLine(
  lineId: string,
  catalog: Product[] = [],
  shippingFee = 0
): Promise<CartState> {
  const cartId = readStoredCartId();
  if (!cartId) {
    return { items: [], subtotal: 0, shipping_fee: 0, total: 0, count: 0 };
  }
  const data = await storefrontGraphql<{
    cartLinesRemove?: { cart?: RawShopifyCart; userErrors?: Array<{ message: string }> };
  }>(
    `${CART_FRAGMENT}
     mutation RemoveLines($cartId: ID!, $lineIds: [ID!]!) {
       cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
         cart { ...CartFields }
         userErrors { message }
       }
     }`,
    { cartId, lineIds: [lineId] }
  );
  const err = data.cartLinesRemove?.userErrors?.[0]?.message;
  if (err) throw new Error(err);
  if (!data.cartLinesRemove?.cart) throw new Error('Unable to remove Shopify cart item.');
  return mapShopifyCart(data.cartLinesRemove.cart, catalog, shippingFee);
}

export async function applyShopifyDiscountCodes(
  codes: string[],
  catalog: Product[] = [],
  shippingFee = 0
): Promise<CartState> {
  const cartId = readStoredCartId();
  if (!cartId) {
    throw new Error('Add an item to your bag before applying a discount code.');
  }
  const cleanCodes = codes.map((c) => c.trim().toUpperCase()).filter(Boolean);
  const data = await storefrontGraphql<{
    cartDiscountCodesUpdate?: {
      cart?: RawShopifyCart;
      userErrors?: Array<{ message: string }>;
    };
  }>(
    `${CART_FRAGMENT}
     mutation UpdateDiscountCodes($cartId: ID!, $discountCodes: [String!]!) {
       cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
         cart { ...CartFields }
         userErrors { message }
       }
     }`,
    { cartId, discountCodes: cleanCodes }
  );
  const err = data.cartDiscountCodesUpdate?.userErrors?.[0]?.message;
  if (err) throw new Error(err);
  if (!data.cartDiscountCodesUpdate?.cart) {
    throw new Error('Unable to update discount code.');
  }
  return mapShopifyCart(data.cartDiscountCodesUpdate.cart, catalog, shippingFee);
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function filterShopifyExportableProducts(products: Product[]): {
  products: Product[];
  skippedSample: number;
  skippedDuplicate: number;
} {
  const seenHandles = new Set<string>();
  const seenSkus = new Set<string>();
  const filtered: Product[] = [];
  let skippedSample = 0;
  let skippedDuplicate = 0;

  for (const p of products) {
    if (Number(p.is_sample || 0) === 1) {
      skippedSample += 1;
      continue;
    }
    const handle = String(p.slug || '').trim().toLowerCase();
    const sku = String(p.sku || '').trim().toLowerCase();
    if (!handle || seenHandles.has(handle) || (sku && seenSkus.has(sku))) {
      skippedDuplicate += 1;
      continue;
    }
    seenHandles.add(handle);
    if (sku) seenSkus.add(sku);
    filtered.push(p);
  }

  return { products: filtered, skippedSample, skippedDuplicate };
}

export function buildShopifyCsvFromCatalog(
  products: Product[],
  origin = 'https://houseofrashid.store'
): string {
  const headers = [
    'Handle',
    'Title',
    'Body (HTML)',
    'Vendor',
    'Product Category',
    'Type',
    'Tags',
    'Published',
    'Option1 Name',
    'Option1 Value',
    'Variant SKU',
    'Variant Grams',
    'Variant Inventory Tracker',
    'Variant Inventory Qty',
    'Variant Inventory Policy',
    'Variant Fulfillment Service',
    'Variant Price',
    'Variant Compare At Price',
    'Variant Requires Shipping',
    'Variant Taxable',
    'Image Src',
    'Image Position',
    'Image Alt Text',
    'Status',
  ];

  const { products: exportableProducts } = filterShopifyExportableProducts(products);
  const cleanOrigin = origin.replace(/\/+$/, '');
  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const p of exportableProducts) {
    const tags = [p.category_name, p.sub_collection, p.gender, p.color, 'House of Rashid']
      .filter((t) => Boolean(t && String(t).trim()))
      .join(', ');
    const safeDesc = String(p.description || p.short_description || p.name)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const bodyHtml = p.scent_notes
      ? `<p>${safeDesc}</p><p><strong>Highlights:</strong> ${String(p.scent_notes)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</p>`
      : `<p>${safeDesc}</p>`;
    const grams =
      p.category_slug === 'decor'
        ? 1800
        : p.category_slug === 'bags'
          ? 900
          : p.category_slug === 'watches'
            ? 350
            : 450;

    const rawImages =
      p.images && p.images.length > 0
        ? p.images.map((i) => i.image_url)
        : [p.primary_image];
    const uniqueImages = Array.from(
      new Set(rawImages.map((u) => String(u || '').trim()).filter(Boolean))
    );
    const images = uniqueImages.length > 0 ? uniqueImages : [''];

    images.forEach((rawUrl, idx) => {
      const absUrl = rawUrl
        ? /^https?:\/\//i.test(rawUrl)
          ? rawUrl
          : `${cleanOrigin}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`
        : '';
      if (idx === 0) {
        rows.push(
          [
            p.slug.trim().toLowerCase(),
            p.name,
            bodyHtml,
            p.brand || 'House of Rashid',
            '',
            p.category_name,
            tags,
            'TRUE',
            'Title',
            'Default Title',
            p.sku || `HR-${p.id}`,
            grams,
            'shopify',
            Math.max(0, Number(p.stock || 0)),
            'deny',
            'manual',
            Math.round(Number(p.price || 0)),
            p.old_price && p.old_price > p.price ? Math.round(Number(p.old_price)) : '',
            'TRUE',
            'FALSE',
            absUrl,
            1,
            p.name,
            'active',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      } else if (absUrl) {
        rows.push(
          [
            p.slug.trim().toLowerCase(),
            '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
            absUrl,
            idx + 1,
            `${p.name} - View ${idx + 1}`,
            '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    });
  }

  return rows.join('\r\n');
}

export function triggerShopifyCsvDownload(products: Product[]): {
  exportedCount: number;
  skippedSample: number;
  skippedDuplicate: number;
} {
  const origin =
    typeof window !== 'undefined' &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.includes('127.0.0.1')
      ? window.location.origin
      : 'https://houseofrashid.store';
  const summary = filterShopifyExportableProducts(products);
  const csv = buildShopifyCsvFromCatalog(summary.products, origin);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'house-of-rashid-shopify-products.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return {
    exportedCount: summary.products.length,
    skippedSample: summary.skippedSample,
    skippedDuplicate: summary.skippedDuplicate,
  };
}

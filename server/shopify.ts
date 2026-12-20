import crypto from 'node:crypto';

const MYSHOPIFY_DOMAIN_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i;
const API_VERSION_RE = /^\d{4}-\d{2}$/;
const DEFAULT_API_VERSION = '2026-10';

export interface ShopifyServerConfig {
  storeDomain: string;
  adminAccessToken: string;
  webhookSecret: string;
  apiVersion: string;
  storefrontConfigured: boolean;
  adminConfigured: boolean;
  webhookConfigured: boolean;
}

export function normalizeShopifyDomain(raw: string | undefined): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  if (!cleaned) return '';
  if (!MYSHOPIFY_DOMAIN_RE.test(cleaned)) {
    return '';
  }
  return cleaned;
}

export function getShopifyServerConfig(): ShopifyServerConfig {
  const storeDomain = normalizeShopifyDomain(
    process.env.SHOPIFY_STORE_DOMAIN || process.env.VITE_SHOPIFY_STORE_DOMAIN
  );
  const adminAccessToken = String(process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || '').trim();
  const webhookSecret = String(process.env.SHOPIFY_WEBHOOK_SECRET || '').trim();
  const rawVersion = String(
    process.env.SHOPIFY_API_VERSION || process.env.VITE_SHOPIFY_API_VERSION || DEFAULT_API_VERSION
  ).trim();
  const apiVersion = API_VERSION_RE.test(rawVersion) ? rawVersion : DEFAULT_API_VERSION;
  const storefrontToken = String(
    process.env.VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN ||
      process.env.VITE_SHOPIFY_STOREFRONT_TOKEN ||
      ''
  ).trim();

  return {
    storeDomain,
    adminAccessToken,
    webhookSecret,
    apiVersion,
    storefrontConfigured: Boolean(storeDomain && storefrontToken),
    adminConfigured: Boolean(storeDomain && adminAccessToken),
    webhookConfigured: Boolean(webhookSecret),
  };
}

export function getPublicShopifyStatus() {
  const cfg = getShopifyServerConfig();
  return {
    storefrontConfigured: cfg.storefrontConfigured,
    adminConfigured: cfg.adminConfigured,
    webhookConfigured: cfg.webhookConfigured,
    storeDomain: cfg.storeDomain || null,
    apiVersion: cfg.apiVersion,
    primaryDomain: 'houseofrashid.store',
  };
}

export function verifyShopifyWebhookHmac(
  rawBody: Buffer,
  hmacHeader: string | undefined,
  secret: string
): boolean {
  if (!secret || !hmacHeader || !Buffer.isBuffer(rawBody)) return false;
  try {
    const digest = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('base64');
    const expected = Buffer.from(digest, 'utf8');
    const received = Buffer.from(hmacHeader.trim(), 'utf8');
    if (expected.length !== received.length) return false;
    return crypto.timingSafeEqual(expected, received);
  } catch {
    return false;
  }
}

export async function shopifyAdminGraphql<T = Record<string, unknown>>(
  query: string,
  variables: Record<string, unknown> = {}
): Promise<T> {
  const cfg = getShopifyServerConfig();
  if (!cfg.adminConfigured) {
    throw new Error(
      'Shopify Admin API is not configured. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN on the server.'
    );
  }

  const endpoint = `https://${cfg.storeDomain}/admin/api/${cfg.apiVersion}/graphql.json`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': cfg.adminAccessToken,
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });

    const json = (await resp.json().catch(() => null)) as {
      data?: T;
      errors?: Array<{ message?: string }> | string;
    } | null;

    if (!resp.ok) {
      const errText =
        typeof json?.errors === 'string'
          ? json.errors
          : Array.isArray(json?.errors)
            ? json.errors.map((e) => e.message).filter(Boolean).join('; ')
            : `Shopify Admin API error (${resp.status})`;
      throw new Error(errText || `Shopify Admin API error (${resp.status})`);
    }

    if (json?.errors) {
      const errText = Array.isArray(json.errors)
        ? json.errors.map((e) => e.message).filter(Boolean).join('; ')
        : String(json.errors);
      if (errText) throw new Error(errText);
    }

    return (json?.data || {}) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function shopifyAdminRest<T = Record<string, unknown>>(
  apiPath: string,
  init: { method?: string; body?: unknown } = {}
): Promise<T> {
  const cfg = getShopifyServerConfig();
  if (!cfg.adminConfigured) {
    throw new Error(
      'Shopify Admin API is not configured. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN on the server.'
    );
  }
  const safePath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (safePath.includes('..') || /^\/\//.test(safePath)) {
    throw new Error('Invalid Shopify API path.');
  }

  const endpoint = `https://${cfg.storeDomain}/admin/api/${cfg.apiVersion}${safePath}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const resp = await fetch(endpoint, {
      method: init.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': cfg.adminAccessToken,
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
    const data = (await resp.json().catch(() => ({}))) as T & { errors?: unknown };
    if (!resp.ok) {
      const detail =
        typeof data.errors === 'string'
          ? data.errors
          : data.errors
            ? JSON.stringify(data.errors)
            : `Shopify Admin REST error (${resp.status})`;
      throw new Error(detail);
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export interface ExportableCatalogProduct {
  id: number;
  name: string;
  slug: string;
  brand: string;
  sku: string;
  price: number;
  old_price: number | null;
  stock: number;
  category_name: string;
  sub_collection?: string;
  gender?: string;
  color?: string;
  scent_notes?: string;
  short_description?: string;
  description?: string;
  is_sample?: number;
  images: Array<{ image_url: string }>;
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection while preserving plain text/numbers
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function resolveAbsoluteImageUrl(origin: string, rawUrl: string): string {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${origin.replace(/\/+$/, '')}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

export function generateShopifyProductsCsv(
  products: ExportableCatalogProduct[],
  origin: string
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

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];
  const seenHandles = new Set<string>();
  const seenSkus = new Set<string>();

  for (const p of products) {
    if (Number(p.is_sample || 0) === 1) continue;
    const handle = String(p.slug || '').trim().toLowerCase();
    const sku = String(p.sku || '').trim().toLowerCase();
    if (!handle || seenHandles.has(handle) || (sku && seenSkus.has(sku))) continue;
    seenHandles.add(handle);
    if (sku) seenSkus.add(sku);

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
      p.category_name.toLowerCase() === 'decor'
        ? 1800
        : p.category_name.toLowerCase() === 'bags'
          ? 900
          : p.category_name.toLowerCase() === 'watches'
            ? 350
            : 450;

    const uniqueImgUrls = Array.from(
      new Set((p.images || []).map((i) => String(i.image_url || '').trim()).filter(Boolean))
    );
    const images = uniqueImgUrls.length > 0 ? uniqueImgUrls : [''];

    images.forEach((rawImg, idx) => {
      const absImg = resolveAbsoluteImageUrl(origin, rawImg);
      if (idx === 0) {
        rows.push(
          [
            handle,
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
            absImg,
            1,
            p.name,
            'active',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      } else if (absImg) {
        rows.push(
          [
            handle,
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            absImg,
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

export async function fetchShopifyOverview() {
  const query = `
    query AdminOverview {
      shop {
        name
        myshopifyDomain
        currencyCode
        primaryDomain {
          url
          host
        }
      }
      productsCount { count }
      ordersCount { count }
      customersCount { count }
      orders(first: 25, sortKey: CREATED_AT, reverse: true) {
        edges {
          node {
            id
            name
            createdAt
            displayFinancialStatus
            displayFulfillmentStatus
            totalPriceSet {
              shopMoney { amount currencyCode }
            }
            customer {
              displayName
              email
              phone
            }
            shippingAddress {
              address1
              city
              province
              phone
            }
            fulfillments(first: 5) {
              status
              trackingInfo {
                number
                company
                url
              }
            }
            lineItems(first: 10) {
              edges {
                node {
                  title
                  quantity
                  originalUnitPriceSet {
                    shopMoney { amount }
                  }
                }
              }
            }
          }
        }
      }
      products(first: 30, sortKey: UPDATED_AT, reverse: true) {
        edges {
          node {
            id
            title
            handle
            status
            productType
            totalInventory
            featuredImage { url }
            variants(first: 1) {
              edges {
                node {
                  id
                  sku
                  price
                  compareAtPrice
                  inventoryQuantity
                  inventoryItem { id }
                }
              }
            }
          }
        }
      }
      customers(first: 20, sortKey: UPDATED_AT, reverse: true) {
        edges {
          node {
            id
            displayName
            email
            phone
            numberOfOrders
            amountSpent { amount currencyCode }
            defaultAddress { city }
            createdAt
          }
        }
      }
      codeDiscountNodes(first: 15, sortKey: CREATED_AT, reverse: true) {
        edges {
          node {
            id
            codeDiscount {
              ... on DiscountCodeBasic {
                title
                status
                codes(first: 1) { edges { node { code } } }
                asyncUsageCount
              }
            }
          }
        }
      }
    }
  `;

  return shopifyAdminGraphql(query);
}

export async function createShopifyFulfillmentWithTracking(params: {
  orderGid: string;
  trackingNumber: string;
  trackingCompany?: string;
  trackingUrl?: string;
  notifyCustomer?: boolean;
}) {
  const orderQuery = `
    query FulfillmentOrders($id: ID!) {
      order(id: $id) {
        id
        name
        fulfillmentOrders(first: 5) {
          edges {
            node {
              id
              status
              supportedActions { action }
            }
          }
        }
      }
    }
  `;
  const orderRes = await shopifyAdminGraphql<{
    order?: {
      id: string;
      name: string;
      fulfillmentOrders?: {
        edges: Array<{
          node: {
            id: string;
            status: string;
            supportedActions: Array<{ action: string }>;
          };
        }>;
      };
    };
  }>(orderQuery, { id: params.orderGid });

  const openFOs = (orderRes.order?.fulfillmentOrders?.edges || [])
    .map((e) => e.node)
    .filter((fo) =>
      fo.supportedActions?.some((a) => a.action === 'CREATE_FULFILLMENT')
    );

  if (openFOs.length === 0) {
    throw new Error('This Shopify order has no open fulfillment orders left to fulfill.');
  }

  const company = params.trackingCompany || 'TCS';
  const cleanCn = params.trackingNumber.trim();
  const safeTrackingUrl =
    params.trackingUrl && /^https:\/\//i.test(params.trackingUrl)
      ? params.trackingUrl
      : `https://www.tcsexpress.com/track/${encodeURIComponent(cleanCn)}`;

  const mutation = `
    mutation CreateFulfillment($fulfillment: FulfillmentInput!) {
      fulfillmentCreate(fulfillment: $fulfillment) {
        fulfillment {
          id
          status
          trackingInfo {
            company
            number
            url
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const result = await shopifyAdminGraphql<{
    fulfillmentCreate?: {
      fulfillment?: { id: string; status: string; trackingInfo: unknown[] };
      userErrors?: Array<{ field?: string[]; message: string }>;
    };
  }>(mutation, {
    fulfillment: {
      notifyCustomer: params.notifyCustomer !== false,
      trackingInfo: {
        company,
        number: cleanCn,
        url: safeTrackingUrl,
      },
      lineItemsByFulfillmentOrder: openFOs.map((fo) => ({
        fulfillmentOrderId: fo.id,
      })),
    },
  });

  const errs = result.fulfillmentCreate?.userErrors || [];
  if (errs.length > 0) {
    throw new Error(errs.map((e) => e.message).join('; '));
  }
  return result.fulfillmentCreate?.fulfillment || null;
}

export async function trackShopifyOrderSafe(orderNumber: string, phoneOrEmail: string) {
  const cleanName = orderNumber.trim().replace(/^#?/, '#');
  const query = `
    query TrackOrder($q: String!) {
      orders(first: 5, query: $q) {
        edges {
          node {
            name
            createdAt
            displayFinancialStatus
            displayFulfillmentStatus
            totalPriceSet { shopMoney { amount currencyCode } }
            customer { displayName email phone }
            shippingAddress { city province phone }
            fulfillments(first: 5) {
              status
              trackingInfo { company number url }
            }
            lineItems(first: 15) {
              edges {
                node {
                  title
                  quantity
                  originalUnitPriceSet { shopMoney { amount } }
                }
              }
            }
          }
        }
      }
    }
  `;
  const data = await shopifyAdminGraphql<{
    orders?: {
      edges: Array<{
        node: {
          name: string;
          createdAt: string;
          displayFinancialStatus: string;
          displayFulfillmentStatus: string;
          totalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } };
          customer?: { displayName?: string; email?: string; phone?: string };
          shippingAddress?: { city?: string; province?: string; phone?: string };
          fulfillments?: Array<{
            status?: string;
            trackingInfo?: Array<{ company?: string; number?: string; url?: string }>;
          }>;
          lineItems?: {
            edges: Array<{
              node: {
                title: string;
                quantity: number;
                originalUnitPriceSet?: { shopMoney?: { amount?: string } };
              };
            }>;
          };
        };
      }>;
    };
  }>(query, { q: `name:${cleanName}` });

  const normalizedPhone = phoneOrEmail.replace(/\D/g, '').slice(-10);
  const normalizedEmail = phoneOrEmail.trim().toLowerCase();

  const match = (data.orders?.edges || [])
    .map((e) => e.node)
    .find((o) => {
      const orderPhones = [o.customer?.phone || '', o.shippingAddress?.phone || '']
        .map((p) => p.replace(/\D/g, '').slice(-10))
        .filter((p) => p.length >= 7);
      const emailMatch =
        normalizedEmail.includes('@') &&
        String(o.customer?.email || '').trim().toLowerCase() === normalizedEmail;
      const phoneMatch =
        normalizedPhone.length >= 7 && orderPhones.includes(normalizedPhone);
      return emailMatch || phoneMatch;
    });

  if (!match) return null;

  const firstTracking = match.fulfillments
    ?.flatMap((f) => f.trackingInfo || [])
    .find((t) => Boolean(t.number));

  const statusMap: Record<string, string> = {
    UNFULFILLED: 'Order Placed',
    IN_PROGRESS: 'Processing',
    PARTIALLY_FULFILLED: 'Shipped',
    FULFILLED: 'Shipped',
    SCHEDULED: 'Processing',
    ON_HOLD: 'Processing',
  };

  return {
    order: {
      id: 0,
      order_number: match.name,
      full_name: (match.customer?.displayName || 'Valued Patron').split(' ')[0],
      phone: '',
      email: '',
      address: '',
      city: match.shippingAddress?.city || '',
      province: match.shippingAddress?.province || '',
      payment_method: 'Shopify Checkout',
      payment_status: match.displayFinancialStatus || 'PENDING',
      order_status: statusMap[match.displayFulfillmentStatus] || 'Order Placed',
      subtotal: Number(match.totalPriceSet?.shopMoney?.amount || 0),
      shipping_fee: 0,
      total_amount: Number(match.totalPriceSet?.shopMoney?.amount || 0),
      notes: '',
      created_at: match.createdAt,
      tcs_tracking_number: firstTracking?.number || null,
      tcs_courier: firstTracking?.company || null,
      shopify_fulfillment_status: match.displayFulfillmentStatus,
      shopify_tracking_url: firstTracking?.url || null,
    },
    items: (match.lineItems?.edges || []).map((e, idx) => {
      const unit = Number(e.node.originalUnitPriceSet?.shopMoney?.amount || 0);
      return {
        id: idx + 1,
        product_id: idx + 1,
        product_name: e.node.title,
        unit_price: unit,
        quantity: e.node.quantity,
        line_total: unit * e.node.quantity,
      };
    }),
  };
}

export async function createShopifyDiscountCode(params: {
  code: string;
  title: string;
  type: 'percentage' | 'fixed';
  value: number;
}) {
  const cleanCode = params.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 3) {
    throw new Error('Discount code must be at least 3 alphanumeric characters.');
  }
  if (!Number.isFinite(params.value) || params.value <= 0) {
    throw new Error('Discount value must be greater than zero.');
  }
  if (params.type === 'percentage' && params.value > 95) {
    throw new Error('Percentage discount cannot exceed 95%.');
  }

  const mutation = `
    mutation CreateDiscount($basicCodeDiscount: DiscountCodeBasicInput!) {
      discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
        codeDiscountNode {
          id
          codeDiscount {
            ... on DiscountCodeBasic {
              title
              status
              codes(first: 1) { edges { node { code } } }
            }
          }
        }
        userErrors { field message }
      }
    }
  `;

  const customerGetsValue =
    params.type === 'percentage'
      ? { percentage: Number((params.value / 100).toFixed(4)) }
      : {
          discountAmount: {
            amount: String(Math.round(params.value)),
            appliesOnEachItem: false,
          },
        };

  const res = await shopifyAdminGraphql<{
    discountCodeBasicCreate?: {
      codeDiscountNode?: unknown;
      userErrors?: Array<{ message: string }>;
    };
  }>(mutation, {
    basicCodeDiscount: {
      title: params.title.trim() || `${cleanCode} Discount`,
      code: cleanCode,
      startsAt: new Date().toISOString(),
      customerSelection: { all: true },
      customerGets: {
        value: customerGetsValue,
        items: { all: true },
      },
      appliesOncePerCustomer: false,
    },
  });

  const errs = res.discountCodeBasicCreate?.userErrors || [];
  if (errs.length > 0) {
    throw new Error(errs.map((e) => e.message).join('; '));
  }
  return res.discountCodeBasicCreate?.codeDiscountNode;
}

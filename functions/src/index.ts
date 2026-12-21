import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

const PROJECT_ID = 'house-of-rashid';
const ADMIN_EMAILS = new Set([
  'argamers3341@gmail.com',
  'salesrashidpk@gmail.com',
]);
const REQUEST_TIMEOUT_MS = 15000;
const CITIES_CACHE_TTL_MS = 30 * 60 * 1000;

const tcsUsername = defineSecret('TCS_USERNAME');
const tcsPassword = defineSecret('TCS_PASSWORD');
const tcsClientId = defineSecret('TCS_CLIENT_ID');
const tcsCostCenterCode = defineSecret('TCS_COST_CENTER_CODE');

const firestoreDatabaseId = defineString('FIRESTORE_DATABASE_ID', {
  default: '(default)',
});
const tcsApiBaseUrl = defineString('TCS_API_BASE_URL', {
  default: 'https://apis.tcscourier.com/production/v1/cod',
});
const tcsOriginCity = defineString('TCS_ORIGIN_CITY', {
  default: 'LAHORE',
});

const shopifyAdminAccessToken = defineSecret('SHOPIFY_ADMIN_ACCESS_TOKEN');
const shopifyStoreDomain = defineString('SHOPIFY_STORE_DOMAIN', {
  default: '',
});
const shopifyApiVersion = defineString('SHOPIFY_API_VERSION', {
  default: '2026-10',
});
const codShippingFeePkr = defineString('COD_SHIPPING_FEE_PKR', {
  default: '300',
});
const codDeliveryEstimate = defineString('COD_DELIVERY_ESTIMATE', {
  default: '2–4 business days across Pakistan',
});

const MYSHOPIFY_DOMAIN_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i;
const SHOPIFY_API_VERSION_RE = /^\d{4}-\d{2}$/;
const SHOPIFY_VARIANT_GID_RE = /^gid:\/\/shopify\/ProductVariant\/\d+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const IDEMPOTENCY_KEY_RE = /^[a-zA-Z0-9_-]{12,128}$/;
const COD_LOCK_TTL_MS = 2 * 60 * 1000;
const MAX_LINE_ITEMS = 30;
const MAX_QTY_PER_LINE = 20;

interface BookTcsRequestData {
  orderId?: unknown;
  weight?: unknown;
  pieces?: unknown;
  fragile?: unknown;
  remarks?: unknown;
}

interface TcsCityRecord {
  cityName: string;
  cityCode: string;
}

interface OrderRecord {
  userId?: string;
  order_number?: string;
  full_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  province?: string;
  payment_method?: string;
  payment_status?: string;
  order_status?: string;
  total_amount?: number;
  notes?: string;
  tcs_tracking_number?: string | null;
  tcs_booking_status?: string | null;
}

let cachedCities: { expiresAt: number; items: TcsCityRecord[] } | null = null;

function getAdminFirestore(): Firestore {
  const app = getApps().length ? getApp() : initializeApp({ projectId: PROJECT_ID });
  const dbId = firestoreDatabaseId.value().trim();
  if (dbId && dbId !== '(default)') {
    return getFirestore(app, dbId);
  }
  return getFirestore(app);
}

const CITY_ALIASES: Record<string, string> = {
  lhr: 'lahore',
  khi: 'karachi',
  isb: 'islamabad',
  rwp: 'rawalpindi',
  pindi: 'rawalpindi',
  fsd: 'faisalabad',
  lyallpur: 'faisalabad',
  mlt: 'multan',
  pew: 'peshawar',
  psh: 'peshawar',
  qta: 'quetta',
  uet: 'quetta',
  grw: 'gujranwala',
  gjt: 'gujrat',
  skt: 'sialkot',
  skp: 'sheikhupura',
  swl: 'sahiwal',
  bwp: 'bahawalpur',
  ryk: 'rahim yar khan',
  hyd: 'hyderabad',
  skz: 'sukkur',
  sgd: 'sargodha',
  abt: 'abbottabad',
  mrd: 'mardan',
  mzf: 'muzaffarabad',
  mirpur: 'mirpur ajk',
  wah: 'wah cantt',
  dhk: 'dera ghazi khan',
  dgk: 'dera ghazi khan',
  dik: 'dera ismail khan',
};

function normalizeCityToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePakistaniPhone(raw: unknown): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return null;

  let normalized = digits;
  if (normalized.startsWith('0092')) {
    normalized = `0${normalized.slice(4)}`;
  } else if (normalized.startsWith('92') && normalized.length >= 12) {
    normalized = `0${normalized.slice(2)}`;
  } else if (normalized.startsWith('3') && normalized.length === 10) {
    normalized = `0${normalized}`;
  }

  if (normalized.length < 10 || normalized.length > 13) {
    return null;
  }
  return normalized;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new HttpsError(
        'deadline-exceeded',
        'TCS Courier API request timed out. Please try again in a moment.'
      );
    }
    throw new HttpsError(
      'unavailable',
      `Unable to reach TCS Courier API: ${err instanceof Error ? err.message : 'Network error'}`
    );
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonSafely(text: string): Record<string, unknown> | unknown[] | null {
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as Record<string, unknown> | unknown[];
  } catch {
    return null;
  }
}

async function fetchTcsCities(baseUrl: string, clientId: string): Promise<TcsCityRecord[]> {
  if (cachedCities && cachedCities.expiresAt > Date.now() && cachedCities.items.length > 0) {
    return cachedCities.items;
  }

  const res = await fetchWithTimeout(`${baseUrl}/cities`, {
    method: 'GET',
    headers: {
      'X-IBM-Client-Id': clientId,
      Accept: 'application/json',
    },
  });

  const rawText = await res.text();
  const parsed = parseJsonSafely(rawText);

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new HttpsError(
        'failed-precondition',
        'TCS API authentication rejected X-IBM-Client-Id. Verify TCS_CLIENT_ID secret.'
      );
    }
    throw new HttpsError(
      'unavailable',
      `TCS cities lookup failed (HTTP ${res.status}). ${extractTcsErrorMessage(parsed) || ''}`.trim()
    );
  }

  const listSource = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray((parsed as Record<string, unknown>).allCities)
      ? ((parsed as Record<string, unknown>).allCities as unknown[])
      : parsed && Array.isArray((parsed as Record<string, unknown>).cities)
        ? ((parsed as Record<string, unknown>).cities as unknown[])
        : [];

  const records: TcsCityRecord[] = [];
  for (const item of listSource) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const cityName = String(obj.cityName ?? obj.CITY_NAME ?? obj.name ?? '').trim();
    const cityCode = String(obj.cityCode ?? obj.CITY_CODE ?? obj.code ?? '').trim();
    if (cityName) {
      records.push({ cityName, cityCode });
    }
  }

  if (records.length === 0) {
    throw new HttpsError(
      'unavailable',
      'TCS Courier returned an empty city directory. Unable to validate destination city.'
    );
  }

  cachedCities = {
    expiresAt: Date.now() + CITIES_CACHE_TTL_MS,
    items: records,
  };
  return records;
}

function resolveTcsCity(inputCity: string, cities: TcsCityRecord[]): TcsCityRecord | null {
  const token = normalizeCityToken(inputCity);
  if (!token || token.length < 2) return null;

  const expanded = CITY_ALIASES[token] || token;

  // 1. Exact cityName or cityCode match
  for (const c of cities) {
    if (normalizeCityToken(c.cityName) === expanded || c.cityCode.toLowerCase() === token) {
      return c;
    }
  }

  // 2. Strip "city" / "cantt" suffix if needed, or prefix match
  const compact = expanded.replace(/\b(city|cantt)\b/g, '').trim();
  for (const c of cities) {
    const candidate = normalizeCityToken(c.cityName).replace(/\b(city|cantt)\b/g, '').trim();
    if (candidate === compact) {
      return c;
    }
  }

  // 3. Unique word-boundary match (for strings like "Lahore, Punjab")
  const matches = cities.filter((c) => {
    const candidate = normalizeCityToken(c.cityName);
    return candidate.length >= 3 && (expanded.includes(candidate) || candidate.startsWith(expanded));
  });
  if (matches.length === 1) {
    return matches[0];
  }

  return null;
}

function extractTcsErrorMessage(parsed: Record<string, unknown> | unknown[] | null): string {
  if (!parsed || Array.isArray(parsed)) return '';
  const returnStatus = parsed.returnStatus as Record<string, unknown> | undefined;
  const bookingReply = parsed.bookingReply as Record<string, unknown> | undefined;
  const candidates = [
    returnStatus?.message,
    parsed.message,
    parsed.moreInformation,
    parsed.error,
    bookingReply?.result,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim();
    }
  }
  return '';
}

function extractTrackingNumber(parsed: Record<string, unknown>): string | null {
  const bookingReply = parsed.bookingReply as Record<string, unknown> | undefined;
  const rawCandidates = [
    bookingReply?.result,
    bookingReply?.consignmentNumber,
    bookingReply?.consignmentNo,
    bookingReply?.CN,
    parsed.consignmentNumber,
    parsed.consignmentNo,
    parsed.trackingNumber,
    parsed.CN,
    parsed.cn,
  ];

  for (const candidate of rawCandidates) {
    if (typeof candidate !== 'string' && typeof candidate !== 'number') continue;
    const str = String(candidate).trim();
    if (!str) continue;

    // If TCS embeds CN inside a sentence like "CN # 778899001122"
    const cnMatch = str.match(/(?:CN\s*(?:#|:|No\.?)?\s*[:#-]?\s*)([A-Z0-9-]{6,32})/i);
    if (cnMatch?.[1]) {
      return cnMatch[1].trim();
    }

    // Standard standalone CN (digits or alphanumeric code without spaces)
    if (/^[A-Z0-9-]{5,32}$/i.test(str)) {
      return str;
    }
  }
  return null;
}

export const bookTcsShipment = onCall<BookTcsRequestData>(
  {
    region: 'us-central1',
    timeoutSeconds: 30,
    cors: true,
    secrets: [tcsUsername, tcsPassword, tcsClientId, tcsCostCenterCode],
  },
  async (request) => {
    // 1. Verify authenticated, verified admin caller
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'You must be signed in as an administrator to book TCS shipments.'
      );
    }
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError(
        'permission-denied',
        'A verified administrator Google account is required.'
      );
    }

    const db = getAdminFirestore();
    const callerEmail = String(request.auth.token.email || '').trim().toLowerCase();
    const isPrimaryAdmin = ADMIN_EMAILS.has(callerEmail);
    if (!isPrimaryAdmin) {
      const adminSnap = await db.collection('admins').doc(request.auth.uid).get();
      if (!adminSnap.exists) {
        throw new HttpsError(
          'permission-denied',
          'Access denied: only authorized store administrators can dispatch orders to TCS.'
        );
      }
    }

    // 2. Validate request arguments
    const orderId = typeof request.data?.orderId === 'string' ? request.data.orderId.trim() : '';
    if (!orderId || orderId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(orderId)) {
      throw new HttpsError('invalid-argument', 'A valid Firestore order ID is required.');
    }

    const username = tcsUsername.value().trim();
    const password = tcsPassword.value().trim();
    const clientId = tcsClientId.value().trim();
    const costCenterCode = tcsCostCenterCode.value().trim();
    if (!username || !password || !clientId || !costCenterCode) {
      throw new HttpsError(
        'failed-precondition',
        'TCS API secrets are not configured in Firebase Secret Manager.'
      );
    }

    const orderRef = db.collection('orders').doc(orderId);

    // 3. Acquire atomic booking lock & validate order data before external API call
    const lockedOrder = await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', `Order "${orderId}" was not found in Firestore.`);
      }
      const data = (snap.data() || {}) as OrderRecord;

      if (data.tcs_tracking_number) {
        throw new HttpsError(
          'already-exists',
          `Order ${data.order_number || orderId} already has TCS tracking number ${data.tcs_tracking_number}.`
        );
      }
      if (data.tcs_booking_status === 'Booking') {
        throw new HttpsError(
          'aborted',
          `A TCS booking request is already in progress for ${data.order_number || orderId}.`
        );
      }
      if (data.order_status === 'Cancelled') {
        throw new HttpsError(
          'failed-precondition',
          'Cancelled orders cannot be dispatched to TCS.'
        );
      }

      const fullName = String(data.full_name || '').trim();
      const phone = normalizePakistaniPhone(data.phone);
      const address = String(data.address || '').trim();
      const city = String(data.city || '').trim();

      if (fullName.length < 2) {
        throw new HttpsError('invalid-argument', 'Order is missing a valid customer name.');
      }
      if (!phone) {
        throw new HttpsError(
          'invalid-argument',
          'Order has a missing or invalid Pakistani phone number.'
        );
      }
      if (address.length < 4) {
        throw new HttpsError('invalid-argument', 'Order is missing a complete delivery address.');
      }
      if (city.length < 2) {
        throw new HttpsError('invalid-argument', 'Order is missing a destination city.');
      }

      tx.update(orderRef, {
        tcs_booking_status: 'Booking',
        tcs_last_error: null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        ...data,
        full_name: fullName,
        normalizedPhone: phone,
        address,
        city,
        orderNumber: String(data.order_number || orderId).trim(),
      };
    });

    try {
      // 4. Read order line items from Firestore subcollection
      const itemsSnap = await orderRef.collection('items').limit(50).get();
      let computedPieces = 0;
      const itemLabels: string[] = [];
      for (const itemDoc of itemsSnap.docs) {
        const itemData = itemDoc.data();
        const qty = Math.max(1, Math.round(Number(itemData.quantity) || 1));
        const name = String(itemData.product_name || 'Luxury Item').trim();
        computedPieces += qty;
        itemLabels.push(`${name} x${qty}`);
      }

      const requestedPieces = Number(request.data?.pieces);
      const pieces =
        Number.isFinite(requestedPieces) && requestedPieces > 0
          ? Math.round(requestedPieces)
          : Math.max(1, computedPieces);

      const requestedWeight = Number(request.data?.weight);
      const weight =
        Number.isFinite(requestedWeight) && requestedWeight > 0
          ? Number(requestedWeight.toFixed(2))
          : Number(Math.max(0.5, pieces * 0.5).toFixed(2));

      const productDetails = (
        itemLabels.join(', ') ||
        String(lockedOrder.notes || '').trim() ||
        'House of Rashid Luxury Order'
      ).slice(0, 250);

      const isPaid = lockedOrder.payment_status === 'Paid';
      const totalAmount = Math.max(0, Math.round(Number(lockedOrder.total_amount) || 0));
      const codAmount = isPaid ? '0' : String(totalAmount);

      const baseUrl = tcsApiBaseUrl.value().replace(/\/+$/, '');

      // 5. Validate destination city & origin city against official TCS /cities API
      const tcsCities = await fetchTcsCities(baseUrl, clientId);
      const destinationCity = resolveTcsCity(lockedOrder.city, tcsCities);
      if (!destinationCity) {
        throw new HttpsError(
          'invalid-argument',
          `Invalid TCS destination city "${lockedOrder.city}". Please verify the city name against TCS service areas.`
        );
      }

      const configuredOrigin = tcsOriginCity.value().trim() || 'LAHORE';
      const originCity = resolveTcsCity(configuredOrigin, tcsCities);
      const originCityName = originCity ? originCity.cityName : configuredOrigin;

      const fragile =
        request.data?.fragile === true || request.data?.fragile === 'Yes' ? 'Yes' : 'No';
      const remarks =
        typeof request.data?.remarks === 'string' && request.data.remarks.trim()
          ? request.data.remarks.trim().slice(0, 200)
          : String(lockedOrder.notes || 'Handle with care - House of Rashid').slice(0, 200);

      // 6. Send form-encoded (application/x-www-form-urlencoded) request to TCS /create-order
      const formBody = new URLSearchParams({
        userName: username,
        password,
        costCenterCode,
        consigneeName: lockedOrder.full_name.slice(0, 100),
        consigneeAddress: lockedOrder.address.slice(0, 250),
        consigneeMobNo: lockedOrder.normalizedPhone,
        consigneeEmail: String(lockedOrder.email || '').trim().slice(0, 120),
        originCityName,
        destinationCityName: destinationCity.cityName,
        weight: String(weight),
        pieces: String(pieces),
        codAmount,
        customerReferenceNo: lockedOrder.orderNumber.slice(0, 32),
        services: 'O',
        productDetails,
        fragile,
        remarks,
        insuranceValue: '0',
      });

      const response = await fetchWithTimeout(`${baseUrl}/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-IBM-Client-Id': clientId,
          Accept: 'application/json',
        },
        body: formBody.toString(),
      });

      const responseText = await response.text();
      const parsed = parseJsonSafely(responseText);

      if (!response.ok) {
        const msg = extractTcsErrorMessage(parsed) || `TCS API rejected booking (HTTP ${response.status}).`;
        throw new HttpsError('failed-precondition', msg);
      }

      if (!parsed || Array.isArray(parsed)) {
        throw new HttpsError(
          'internal',
          'TCS Courier API returned an unexpected non-JSON response.'
        );
      }

      const returnStatus = (parsed.returnStatus || {}) as Record<string, unknown>;
      const statusCode = String(returnStatus.code ?? '').trim();
      const statusText = String(returnStatus.status ?? '').trim().toUpperCase();
      const statusMessage = String(
        returnStatus.message ?? 'Shipment booked with TCS Express.'
      ).trim();

      const isSuccess =
        statusCode === '0200' || statusCode === '200' || statusText === 'SUCCESS';
      if (!isSuccess) {
        throw new HttpsError(
          'failed-precondition',
          `TCS Booking Error${statusCode ? ` (${statusCode})` : ''}: ${statusMessage || 'Request failed.'}`
        );
      }

      const trackingNumber = extractTrackingNumber(parsed);
      if (!trackingNumber) {
        throw new HttpsError(
          'internal',
          'TCS responded with success but did not return a valid tracking (CN) number.'
        );
      }

      // 7. Save tracking number and booking status back to Firestore
      const nextOrderStatus =
        lockedOrder.order_status === 'Order Placed' || lockedOrder.order_status === 'Processing'
          ? 'Shipped'
          : lockedOrder.order_status || 'Shipped';

      const batch = db.batch();
      batch.update(orderRef, {
        tcs_tracking_number: trackingNumber,
        tcs_booking_status: 'Booked',
        tcs_booked_at: FieldValue.serverTimestamp(),
        tcs_destination_city: destinationCity.cityName,
        tcs_courier: 'TCS COD',
        tcs_booking_message: statusMessage.slice(0, 300),
        tcs_last_error: null,
        order_status: nextOrderStatus,
        updatedAt: FieldValue.serverTimestamp(),
      });

      const trackingRef = db.collection('orderTracking').doc(lockedOrder.orderNumber);
      const trackingSnap = await trackingRef.get();
      if (trackingSnap.exists) {
        batch.update(trackingRef, {
          order_status: nextOrderStatus,
          tcs_tracking_number: trackingNumber,
          courier_name: 'TCS COD',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      await batch.commit();

      return {
        trackingNumber,
        bookingStatus: 'Booked',
        destinationCity: destinationCity.cityName,
        orderStatus: nextOrderStatus,
        message: statusMessage,
      };
    } catch (error) {
      const errorMessage =
        error instanceof HttpsError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Unexpected TCS booking failure.';

      // Release the 'Booking' lock cleanly so admin can retry after fixing the issue
      await orderRef
        .update({
          tcs_booking_status: 'Failed',
          tcs_last_error: errorMessage.slice(0, 300),
          updatedAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {});

      if (error instanceof HttpsError) {
        throw error;
      }
      throw new HttpsError('internal', errorMessage);
    }
  }
);

// ---------------------------------------------------------------------------
// Headless Shopify Custom COD Checkout (Server-Side Admin GraphQL orderCreate)
// ---------------------------------------------------------------------------

interface CreateShopifyCodOrderRequest {
  idempotencyKey?: unknown;
  firstName?: unknown;
  lastName?: unknown;
  phone?: unknown;
  email?: unknown;
  city?: unknown;
  address?: unknown;
  apartment?: unknown;
  postalCode?: unknown;
  notes?: unknown;
  items?: unknown;
}

export interface ShopifyCodOrderItemSummary {
  variantId: string;
  productId: string;
  title: string;
  variantTitle: string | null;
  sku: string | null;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ShopifyCodOrderConfirmation {
  shopifyOrderId: string;
  orderNumber: string;
  financialStatus: string;
  customerName: string;
  city: string;
  country: string;
  addressSummary: string;
  paymentMethod: string;
  shippingMethod: string;
  deliveryEstimate: string;
  currencyCode: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  items: ShopifyCodOrderItemSummary[];
  createdAt: string;
}

function redactSensitiveText(raw: string, secretToHide?: string): string {
  let clean = String(raw || '').replace(/shpat_[A-Za-z0-9_-]+/gi, '[REDACTED_TOKEN]');
  if (secretToHide && secretToHide.length >= 8) {
    clean = clean.split(secretToHide).join('[REDACTED_TOKEN]');
  }
  return clean.slice(0, 300);
}

function toCleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizePakistaniPhoneForShopify(raw: unknown): { local: string; e164: string } | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return null;

  let local = digits;
  if (local.startsWith('0092')) {
    local = `0${local.slice(4)}`;
  } else if (local.startsWith('92') && local.length === 12) {
    local = `0${local.slice(2)}`;
  } else if (local.startsWith('3') && local.length === 10) {
    local = `0${local}`;
  }

  // Pakistani mobile (03XXXXXXXXX = 11 digits) or landline (0XXXXXXXXX = 10–11 digits)
  if (!/^0[1-9]\d{8,9}$/.test(local)) {
    return null;
  }

  return {
    local,
    e164: `+92${local.slice(1)}`,
  };
}

function getNormalizedShopifyDomain(): string {
  const cleaned = shopifyStoreDomain
    .value()
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
  if (!cleaned || !MYSHOPIFY_DOMAIN_RE.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function getNormalizedShopifyApiVersion(): string {
  const ver = shopifyApiVersion.value().trim();
  return SHOPIFY_API_VERSION_RE.test(ver) ? ver : '2026-10';
}

function getConfiguredCodShippingFee(): number {
  const parsed = Number(codShippingFeePkr.value().trim());
  if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 50000) {
    return Math.round(parsed);
  }
  return 300;
}

async function shopifyAdminGraphqlRequest<T>(
  storeDomain: string,
  apiVersion: string,
  adminToken: string,
  query: string,
  variables: Record<string, unknown>
): Promise<T> {
  const endpoint = `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': adminToken,
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });

    const rawText = await resp.text();
    const parsed = parseJsonSafely(rawText) as {
      data?: T;
      errors?: Array<{ message?: string }> | string;
    } | null;

    if (!resp.ok) {
      const msg =
        typeof parsed?.errors === 'string'
          ? parsed.errors
          : Array.isArray(parsed?.errors)
            ? parsed.errors.map((e) => e.message).filter(Boolean).join('; ')
            : `Shopify Admin API request failed (HTTP ${resp.status}).`;
      throw new HttpsError(
        resp.status === 401 || resp.status === 403 ? 'failed-precondition' : 'unavailable',
        redactSensitiveText(msg, adminToken)
      );
    }

    if (parsed?.errors) {
      const errText = Array.isArray(parsed.errors)
        ? parsed.errors.map((e) => e.message).filter(Boolean).join('; ')
        : String(parsed.errors);
      if (errText) {
        throw new HttpsError('unavailable', redactSensitiveText(errText, adminToken));
      }
    }

    return (parsed?.data || {}) as T;
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new HttpsError(
        'deadline-exceeded',
        'Shopify order service timed out. Please try again in a moment.'
      );
    }
    throw new HttpsError(
      'unavailable',
      redactSensitiveText(
        `Unable to reach Shopify Admin API: ${err instanceof Error ? err.message : 'Network error'}`,
        adminToken
      )
    );
  } finally {
    clearTimeout(timer);
  }
}

interface VerifiedVariantNode {
  id?: string;
  title?: string;
  sku?: string | null;
  price?: string;
  availableForSale?: boolean;
  inventoryPolicy?: 'DENY' | 'CONTINUE' | string;
  inventoryQuantity?: number | null;
  inventoryItem?: {
    tracked?: boolean;
    requiresShipping?: boolean;
  } | null;
  image?: { url?: string } | null;
  product?: {
    id?: string;
    title?: string;
    handle?: string;
    status?: string;
    featuredImage?: { url?: string } | null;
  } | null;
}

export const createShopifyCodOrder = onCall<CreateShopifyCodOrderRequest>(
  {
    region: 'us-central1',
    timeoutSeconds: 30,
    cors: true,
    secrets: [shopifyAdminAccessToken],
  },
  async (request): Promise<ShopifyCodOrderConfirmation> => {
    const storeDomain = getNormalizedShopifyDomain();
    const apiVersion = getNormalizedShopifyApiVersion();
    const adminToken = shopifyAdminAccessToken.value().trim();

    if (!storeDomain || !adminToken) {
      throw new HttpsError(
        'failed-precondition',
        'Shopify COD checkout backend is not configured yet. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN secret in Firebase Functions.'
      );
    }

    // 1. Validate untrusted request inputs strictly on the server
    const data = request.data || {};
    const idempotencyKey = toCleanText(data.idempotencyKey, 128);
    if (!IDEMPOTENCY_KEY_RE.test(idempotencyKey)) {
      throw new HttpsError('invalid-argument', 'Missing or invalid checkout request key.');
    }

    const firstName = toCleanText(data.firstName, 80);
    const lastName = toCleanText(data.lastName, 80);
    const phoneInfo = normalizePakistaniPhoneForShopify(data.phone);
    const emailRaw = toCleanText(data.email, 160).toLowerCase();
    const city = toCleanText(data.city, 80);
    const address = toCleanText(data.address, 250);
    const apartment = toCleanText(data.apartment, 120);
    const postalCode = toCleanText(data.postalCode, 20);
    const notes = toCleanText(data.notes, 250);

    if (firstName.length < 1) {
      throw new HttpsError('invalid-argument', 'Please enter your first name.');
    }
    if (lastName.length < 1) {
      throw new HttpsError('invalid-argument', 'Please enter your last name.');
    }
    if (!phoneInfo) {
      throw new HttpsError(
        'invalid-argument',
        'Please enter a valid Pakistani phone number (e.g., 0300-1234567).'
      );
    }
    if (emailRaw && !EMAIL_RE.test(emailRaw)) {
      throw new HttpsError('invalid-argument', 'Please enter a valid email address or leave it blank.');
    }
    if (city.length < 2) {
      throw new HttpsError('invalid-argument', 'Please enter your delivery city.');
    }
    if (address.length < 5) {
      throw new HttpsError('invalid-argument', 'Please enter your complete delivery address.');
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new HttpsError('invalid-argument', 'Your shopping bag is empty.');
    }
    if (data.items.length > MAX_LINE_ITEMS) {
      throw new HttpsError('invalid-argument', 'Too many distinct items in one order.');
    }

    // Merge duplicate variant IDs and ignore any client-supplied prices or totals
    const qtyByVariant = new Map<string, number>();
    for (const rawItem of data.items) {
      if (!rawItem || typeof rawItem !== 'object') {
        throw new HttpsError('invalid-argument', 'Invalid item in shopping bag.');
      }
      const itemObj = rawItem as Record<string, unknown>;
      const variantId = toCleanText(itemObj.variantId, 120);
      const qtyNum = Number(itemObj.quantity);
      if (!SHOPIFY_VARIANT_GID_RE.test(variantId)) {
        throw new HttpsError(
          'invalid-argument',
          'One or more items are not linked to a valid Shopify product variant.'
        );
      }
      if (!Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > MAX_QTY_PER_LINE) {
        throw new HttpsError(
          'invalid-argument',
          `Item quantity must be between 1 and ${MAX_QTY_PER_LINE}.`
        );
      }
      const mergedQty = (qtyByVariant.get(variantId) || 0) + qtyNum;
      if (mergedQty > MAX_QTY_PER_LINE) {
        throw new HttpsError(
          'invalid-argument',
          `Maximum quantity per item is ${MAX_QTY_PER_LINE}.`
        );
      }
      qtyByVariant.set(variantId, mergedQty);
    }

    const variantIds = Array.from(qtyByVariant.keys());
    const db = getAdminFirestore();
    const lockRef = db.collection('shopifyCodRequests').doc(idempotencyKey);

    // 2. Acquire atomic idempotency lock to prevent duplicate Shopify orders
    const lockResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(lockRef);
      if (snap.exists) {
        const existing = (snap.data() || {}) as {
          status?: string;
          startedAtMs?: number;
          confirmation?: ShopifyCodOrderConfirmation;
        };
        if (existing.status === 'completed' && existing.confirmation) {
          return { alreadyCompleted: true as const, confirmation: existing.confirmation };
        }
        if (
          existing.status === 'processing' &&
          typeof existing.startedAtMs === 'number' &&
          Date.now() - existing.startedAtMs < COD_LOCK_TTL_MS
        ) {
          throw new HttpsError(
            'aborted',
            'Your order is already being placed. Please wait a moment.'
          );
        }
      }

      tx.set(lockRef, {
        status: 'processing',
        startedAtMs: Date.now(),
        itemCount: variantIds.length,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { alreadyCompleted: false as const, confirmation: null };
    });

    if (lockResult.alreadyCompleted && lockResult.confirmation) {
      return lockResult.confirmation;
    }

    let orderCreatedInShopify = false;

    try {
      // 3. Server-side verification of live Shopify prices, active status & inventory
      const verifyQuery = `
        query VerifyVariantsForCod($ids: [ID!]!) {
          shop {
            currencyCode
          }
          nodes(ids: $ids) {
            ... on ProductVariant {
              id
              title
              sku
              price
              availableForSale
              inventoryPolicy
              inventoryQuantity
              inventoryItem {
                tracked
                requiresShipping
              }
              image { url }
              product {
                id
                title
                handle
                status
                featuredImage { url }
              }
            }
          }
        }
      `;

      const verifyData = await shopifyAdminGraphqlRequest<{
        shop?: { currencyCode?: string };
        nodes?: Array<VerifiedVariantNode | null>;
      }>(storeDomain, apiVersion, adminToken, verifyQuery, { ids: variantIds });

      const currencyCode = String(verifyData.shop?.currencyCode || 'PKR').trim().toUpperCase();
      const variantMap = new Map<string, VerifiedVariantNode>();
      for (const node of verifyData.nodes || []) {
        if (node?.id) variantMap.set(node.id, node);
      }

      const verifiedItems: ShopifyCodOrderItemSummary[] = [];
      let subtotal = 0;

      for (const variantId of variantIds) {
        const qty = qtyByVariant.get(variantId)!;
        const variant = variantMap.get(variantId);
        if (!variant || !variant.product) {
          throw new HttpsError(
            'not-found',
            'One of the selected products is no longer available in our Shopify catalog. Please update your bag.'
          );
        }
        const productTitle = String(variant.product.title || 'Item').trim();
        if (variant.product.status && variant.product.status !== 'ACTIVE') {
          throw new HttpsError(
            'failed-precondition',
            `"${productTitle}" is currently unavailable for purchase.`
          );
        }

        const isTracked = variant.inventoryItem?.tracked !== false;
        const denyOversell = String(variant.inventoryPolicy || 'DENY').toUpperCase() === 'DENY';
        const availQty =
          typeof variant.inventoryQuantity === 'number' ? variant.inventoryQuantity : null;

        if (variant.availableForSale === false) {
          throw new HttpsError(
            'failed-precondition',
            `"${productTitle}" is currently sold out. Please remove it from your bag to continue.`
          );
        }
        if (isTracked && denyOversell && availQty !== null && availQty < qty) {
          throw new HttpsError(
            'failed-precondition',
            availQty <= 0
              ? `"${productTitle}" is currently sold out. Please remove it from your bag.`
              : `Only ${availQty} unit(s) of "${productTitle}" are currently in stock.`
          );
        }

        const unitPrice = Number(variant.price);
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          throw new HttpsError(
            'failed-precondition',
            `Unable to verify the current price for "${productTitle}".`
          );
        }

        const roundedUnit = Math.round(unitPrice * 100) / 100;
        const lineTotal = Math.round(roundedUnit * qty * 100) / 100;
        subtotal = Math.round((subtotal + lineTotal) * 100) / 100;

        const rawVariantTitle = String(variant.title || '').trim();
        verifiedItems.push({
          variantId,
          productId: String(variant.product.id || ''),
          title: productTitle,
          variantTitle: rawVariantTitle && rawVariantTitle !== 'Default Title' ? rawVariantTitle : null,
          sku: variant.sku || null,
          imageUrl: variant.image?.url || variant.product.featuredImage?.url || null,
          quantity: qty,
          unitPrice: roundedUnit,
          lineTotal,
        });
      }

      const shippingFee = getConfiguredCodShippingFee();
      const total = Math.round((subtotal + shippingFee) * 100) / 100;
      const deliveryEstimate = codDeliveryEstimate.value().trim() || '2–4 business days across Pakistan';

      const orderNoteParts = [
        'Payment Method: Cash on Delivery (COD) — Collect in cash upon delivery',
        'Delivery Method: TCS Express (All Pakistan)',
        `Shipping Fee: ${currencyCode} ${shippingFee}`,
        'Source: House of Rashid Custom Website Checkout',
      ];
      if (notes) {
        orderNoteParts.push(`Customer Note: ${notes}`);
      }

      // 4. Create genuine Shopify order with pending COD status & policy-obeying inventory deduction
      const createMutation = `
        mutation CreateCodOrder($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
          orderCreate(order: $order, options: $options) {
            order {
              id
              name
              createdAt
              displayFinancialStatus
              totalPriceSet {
                shopMoney {
                  amount
                  currencyCode
                }
              }
              totalShippingPriceSet {
                shopMoney {
                  amount
                  currencyCode
                }
              }
            }
            userErrors {
              field
              message
            }
          }
        }
      `;

      const orderInput: Record<string, unknown> = {
        currency: currencyCode,
        financialStatus: 'PENDING',
        phone: phoneInfo.e164,
        note: orderNoteParts.join('\n'),
        tags: ['COD', 'TCS', 'HouseOfRashid', 'CustomCheckout'],
        lineItems: verifiedItems.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
          requiresShipping: true,
        })),
        shippingAddress: {
          firstName,
          lastName,
          address1: address,
          ...(apartment ? { address2: apartment } : {}),
          city,
          ...(postalCode ? { zip: postalCode } : {}),
          countryCode: 'PK',
          phone: phoneInfo.e164,
        },
        shippingLines: [
          {
            title: 'TCS Express Delivery (All Pakistan)',
            code: 'TCS_COD',
            priceSet: {
              shopMoney: {
                amount: shippingFee.toFixed(2),
                currencyCode,
              },
            },
          },
        ],
        transactions: [
          {
            kind: 'SALE',
            status: 'PENDING',
            gateway: 'Cash on Delivery (COD)',
            amountSet: {
              shopMoney: {
                amount: total.toFixed(2),
                currencyCode,
              },
            },
          },
        ],
      };

      if (emailRaw) {
        orderInput.email = emailRaw;
      }

      const createData = await shopifyAdminGraphqlRequest<{
        orderCreate?: {
          order?: {
            id?: string;
            name?: string;
            createdAt?: string;
            displayFinancialStatus?: string;
            totalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } };
            totalShippingPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } };
          } | null;
          userErrors?: Array<{ field?: string[]; message?: string }>;
        };
      }>(storeDomain, apiVersion, adminToken, createMutation, {
        order: orderInput,
        options: {
          inventoryBehaviour: 'DECREMENT_OBEYING_POLICY',
          sendReceipt: Boolean(emailRaw),
          sendFulfillmentReceipt: false,
        },
      });

      const userErrors = createData.orderCreate?.userErrors || [];
      if (userErrors.length > 0) {
        const msg = userErrors
          .map((e) => e.message)
          .filter(Boolean)
          .join('; ');
        throw new HttpsError(
          'failed-precondition',
          redactSensitiveText(msg || 'Shopify could not create your order. Please try again.', adminToken)
        );
      }

      const createdOrder = createData.orderCreate?.order;
      if (!createdOrder?.id || !createdOrder?.name) {
        throw new HttpsError(
          'internal',
          'Shopify did not return an order confirmation number. Please verify before retrying.'
        );
      }

      orderCreatedInShopify = true;

      const authoritativeTotal = Number(createdOrder.totalPriceSet?.shopMoney?.amount ?? total);
      const authoritativeShipping = Number(
        createdOrder.totalShippingPriceSet?.shopMoney?.amount ?? shippingFee
      );
      const authoritativeCurrency =
        createdOrder.totalPriceSet?.shopMoney?.currencyCode || currencyCode;

      const confirmation: ShopifyCodOrderConfirmation = {
        shopifyOrderId: createdOrder.id,
        orderNumber: createdOrder.name,
        financialStatus: createdOrder.displayFinancialStatus || 'PENDING',
        customerName: `${firstName} ${lastName}`.trim(),
        city,
        country: 'Pakistan',
        addressSummary: [address, apartment, city, postalCode, 'Pakistan'].filter(Boolean).join(', '),
        paymentMethod: 'Cash on Delivery (COD)',
        shippingMethod: 'TCS Express Delivery (All Pakistan)',
        deliveryEstimate,
        currencyCode: authoritativeCurrency,
        subtotal: Math.round(subtotal),
        shippingFee: Math.round(authoritativeShipping),
        total: Math.round(authoritativeTotal),
        items: verifiedItems,
        createdAt: createdOrder.createdAt || new Date().toISOString(),
      };

      console.info('[Shopify COD Order] Created', {
        orderNumber: confirmation.orderNumber,
        itemCount: confirmation.items.length,
        total: confirmation.total,
        currencyCode: confirmation.currencyCode,
        financialStatus: confirmation.financialStatus,
      });

      // 5. Save idempotency completion + Firestore mirror for existing Admin TCS booking workflow
      const numericShopifyId = createdOrder.id.match(/(\d+)$/)?.[1] || idempotencyKey;
      const mirrorOrderId = `shopify_${numericShopifyId}`;
      const fullName = `${firstName} ${lastName}`.trim();
      const fullAddress = apartment ? `${address}, ${apartment}` : address;

      try {
        const batch = db.batch();
        batch.set(lockRef, {
          status: 'completed',
          shopifyOrderId: createdOrder.id,
          orderNumber: createdOrder.name,
          confirmation,
          completedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        const orderDocRef = db.collection('orders').doc(mirrorOrderId);
        batch.set(
          orderDocRef,
          {
            order_number: createdOrder.name,
            shopify_order_id: createdOrder.id,
            source: 'shopify_cod',
            full_name: fullName,
            phone: phoneInfo.local,
            email: emailRaw || '',
            address: fullAddress,
            city,
            province: '',
            postal_code: postalCode || '',
            country: 'Pakistan',
            payment_method: 'Cash on Delivery',
            payment_status: 'Pending',
            order_status: 'Order Placed',
            subtotal: confirmation.subtotal,
            shipping_fee: confirmation.shippingFee,
            total_amount: confirmation.total,
            notes: notes || '',
            tcs_booking_status: 'Pending',
            tcs_courier: 'TCS',
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        verifiedItems.forEach((item, idx) => {
          const itemRef = orderDocRef.collection('items').doc(`line_${idx + 1}`);
          batch.set(itemRef, {
            product_name: item.variantTitle ? `${item.title} (${item.variantTitle})` : item.title,
            sku: item.sku || '',
            shopify_variant_id: item.variantId,
            unit_price: item.unitPrice,
            quantity: item.quantity,
            line_total: item.lineTotal,
          });
        });

        batch.set(
          db.collection('orderTracking').doc(createdOrder.name),
          {
            order_number: createdOrder.name,
            order_status: 'Order Placed',
            payment_status: 'Pending',
            city,
            courier_name: 'TCS',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        await batch.commit();
      } catch (mirrorErr) {
        // Shopify order already succeeded — do NOT fail checkout or encourage a duplicate order
        console.warn('[Shopify COD Order] Firestore mirror write warning', {
          orderNumber: confirmation.orderNumber,
          error: redactSensitiveText(
            mirrorErr instanceof Error ? mirrorErr.message : String(mirrorErr),
            adminToken
          ),
        });
      }

      return confirmation;
    } catch (err) {
      const safeError = redactSensitiveText(
        err instanceof HttpsError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to create Shopify COD order.',
        adminToken
      );

      console.warn('[Shopify COD Order] Failed', {
        orderCreatedInShopify,
        message: safeError,
      });

      if (!orderCreatedInShopify) {
        await lockRef
          .set(
            {
              status: 'failed',
              lastError: safeError,
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          )
          .catch(() => {});
      }

      if (err instanceof HttpsError) throw err;
      throw new HttpsError('internal', safeError);
    }
  }
);

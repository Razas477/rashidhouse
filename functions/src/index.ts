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

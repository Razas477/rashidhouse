export interface Env {
  FIREBASE_PROJECT_ID: string;
  FIRESTORE_DATABASE_ID?: string;
  ALLOWED_ORIGINS?: string;
  CLAIM_TTL_MINUTES?: string;
  SHOPIFY_WEBHOOK_SECRET: string;
  FIREBASE_SERVICE_ACCOUNT_JSON: string;
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

interface JwkKey extends JsonWebKey {
  kid?: string;
}

interface CachedAccessToken {
  token: string;
  expiresAtMs: number;
}

interface CachedJwks {
  keys: JwkKey[];
  expiresAtMs: number;
}

const CLAIM_ID_RE = /^[a-zA-Z0-9_-]{16,128}$/;
const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedOAuthToken: CachedAccessToken | null = null;
let cachedFirebaseJwks: CachedJwks | null = null;

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeJson(obj: unknown): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(obj)));
}

function base64UrlDecodeToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64ToBytes(input: string): Uint8Array {
  const binary = atob(input.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const bytes = base64ToBytes(cleaned);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function getCorsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const allowlist = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const isAllowed = origin && allowlist.includes(origin);
  return {
    ...(isAllowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

async function getFirebaseJwks(): Promise<JwkKey[]> {
  if (cachedFirebaseJwks && Date.now() < cachedFirebaseJwks.expiresAtMs) {
    return cachedFirebaseJwks.keys;
  }
  const resp = await fetch(FIREBASE_JWKS_URL, { headers: { Accept: 'application/json' } });
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase JWKS (${resp.status})`);
  }
  const data = (await resp.json()) as { keys?: JwkKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cachedFirebaseJwks = { keys, expiresAtMs: Date.now() + 60 * 60 * 1000 };
  return keys;
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<{ uid: string; email: string }> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const header = JSON.parse(new TextDecoder().decode(base64UrlDecodeToBytes(parts[0]))) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecodeToBytes(parts[1]))) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }

  const jwks = await getFirebaseJwks();
  const jwk = jwks.find((k) => k.kid === header.kid);
  if (!jwk) {
    throw new Error('Signing key not found.');
  }

  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlDecodeToBytes(parts[2]);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    signature as unknown as BufferSource,
    signingInput
  );
  if (!valid) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) throw new Error('Invalid token audience.');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid token issuer.');
  }
  if (!payload.exp || payload.exp <= nowSec) throw new Error('Token expired.');
  if (!payload.iat || payload.iat > nowSec + 60) throw new Error('Invalid token issued-at.');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('Missing user ID.');
  if (payload.email_verified !== true || !payload.email) {
    throw new Error('Verified email address required.');
  }

  return { uid: payload.sub, email: payload.email.trim().toLowerCase() };
}

async function getFirestoreAccessToken(env: Env): Promise<string> {
  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAtMs) {
    return cachedOAuthToken.token;
  }
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccount;
  if (!sa.client_email || !sa.private_key) {
    throw new Error('Invalid FIREBASE_SERVICE_ACCOUNT_JSON secret.');
  }
  const tokenUri = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const nowSec = Math.floor(Date.now() / 1000);
  const headerB64 = base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT' });
  const claimB64 = base64UrlEncodeJson({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: tokenUri,
    iat: nowSec,
    exp: nowSec + 3600,
  });
  const unsigned = `${headerB64}.${claimB64}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(unsigned)
  );
  const jwt = `${unsigned}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;

  const resp = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!resp.ok) {
    throw new Error(`Google OAuth token exchange failed (${resp.status}).`);
  }
  const data = (await resp.json()) as { access_token: string; expires_in?: number };
  cachedOAuthToken = {
    token: data.access_token,
    expiresAtMs: Date.now() + Math.max(300, (data.expires_in || 3600) - 300) * 1000,
  };
  return data.access_token;
}

function firestoreDocBase(env: Env): string {
  const dbId = (env.FIRESTORE_DATABASE_ID || '(default)').trim();
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    env.FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

function toFsValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  return { stringValue: String(val) };
}

function toFsFields(obj: Record<string, unknown>): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = toFsValue(v);
  }
  return out;
}

function readFsString(doc: FirestoreDoc | null, field: string): string | null {
  const f = doc?.fields?.[field];
  if (!f) return null;
  if (typeof f.stringValue === 'string') return f.stringValue;
  return null;
}

function readFsBool(doc: FirestoreDoc | null, field: string): boolean {
  return doc?.fields?.[field]?.booleanValue === true;
}

function readFsTimestampMs(doc: FirestoreDoc | null, field: string): number {
  const raw = doc?.fields?.[field]?.timestampValue;
  if (typeof raw !== 'string') return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

interface FirestoreDoc {
  name?: string;
  updateTime?: string;
  fields?: Record<string, { stringValue?: string; booleanValue?: boolean; timestampValue?: string; integerValue?: string; doubleValue?: number }>;
}

async function fsGetDoc(env: Env, accessToken: string, path: string): Promise<FirestoreDoc | null> {
  const resp = await fetch(`${firestoreDocBase(env)}/${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`Firestore GET ${path} failed (${resp.status}).`);
  }
  return (await resp.json()) as FirestoreDoc;
}

async function fsCreateDoc(
  env: Env,
  accessToken: string,
  collectionPath: string,
  docId: string,
  fields: Record<string, unknown>
): Promise<boolean> {
  const url = `${firestoreDocBase(env)}/${collectionPath}?documentId=${encodeURIComponent(docId)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: toFsFields(fields) }),
  });
  if (resp.status === 409) return false;
  if (!resp.ok) {
    throw new Error(`Firestore CREATE ${collectionPath}/${docId} failed (${resp.status}).`);
  }
  return true;
}

async function fsPatchDoc(
  env: Env,
  accessToken: string,
  path: string,
  fields: Record<string, unknown>,
  updateTimePrecondition?: string
): Promise<boolean> {
  const maskParams = Object.keys(fields)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');
  const precond = updateTimePrecondition
    ? `&currentDocument.updateTime=${encodeURIComponent(updateTimePrecondition)}`
    : '';
  const url = `${firestoreDocBase(env)}/${path}?${maskParams}${precond}`;
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: toFsFields(fields) }),
  });
  if (updateTimePrecondition && (resp.status === 409 || resp.status === 412)) {
    return false;
  }
  if (!resp.ok) {
    throw new Error(`Firestore PATCH ${path} failed (${resp.status}).`);
  }
  return true;
}

async function verifyShopifyWebhookHmac(
  rawBody: ArrayBuffer,
  hmacHeader: string,
  secret: string
): Promise<boolean> {
  if (!hmacHeader || !secret) return false;
  let providedBytes: Uint8Array;
  try {
    providedBytes = base64ToBytes(hmacHeader);
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  return crypto.subtle.verify(
    'HMAC',
    key,
    providedBytes as unknown as BufferSource,
    rawBody
  );
}

function mapShopifyOrderStatus(order: Record<string, unknown>): string {
  if (order.cancelled_at) return 'Cancelled';
  const fulfillment = String(order.fulfillment_status || '').toLowerCase();
  if (fulfillment === 'fulfilled') return 'Shipped';
  if (fulfillment === 'partial') return 'Shipped';
  return 'Order Placed';
}

function mapShopifyPaymentStatus(financialRaw: string): string {
  const f = financialRaw.toLowerCase();
  if (f === 'paid') return 'Paid';
  if (f === 'refunded' || f === 'voided') return 'Refunded';
  return 'Pending';
}

function extractClaimIdFromOrder(order: Record<string, unknown>): string | null {
  const attrs = Array.isArray(order.note_attributes)
    ? (order.note_attributes as Array<{ name?: unknown; value?: unknown }>)
    : [];
  const found = attrs.find((a) => String(a?.name || '').trim() === 'hr_claim_id');
  const raw = found ? String(found.value || '').trim() : '';
  return CLAIM_ID_RE.test(raw) ? raw : null;
}

function generateOpaqueClaimId(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `hrc_${base64UrlEncodeBytes(bytes)}`;
}

async function handleCheckoutClaim(req: Request, env: Env): Promise<Response> {
  const cors = getCorsHeaders(req, env);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, cors);
  }
  const authHeader = req.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return jsonResponse({ error: 'Missing Firebase ID token.' }, 401, cors);
  }

  try {
    const user = await verifyFirebaseIdToken(match[1].trim(), env.FIREBASE_PROJECT_ID);
    const accessToken = await getFirestoreAccessToken(env);
    const ttlMinutes = Math.max(15, Math.min(1440, Number(env.CLAIM_TTL_MINUTES || 120)));
    const claimId = generateOpaqueClaimId();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

    const created = await fsCreateDoc(env, accessToken, 'checkoutClaims', claimId, {
      uid: user.uid,
      email: user.email,
      consumed: false,
      createdAt: now,
      expiresAt,
    });
    if (!created) {
      return jsonResponse({ error: 'Please retry checkout.' }, 409, cors);
    }

    return jsonResponse({ claimId, expiresAt: expiresAt.toISOString() }, 200, cors);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    return jsonResponse({ error: message }, 401, cors);
  }
}

async function handleShopifyOrderWebhook(
  env: Env,
  accessToken: string,
  payload: Record<string, unknown>
): Promise<void> {
  const shopifyOrderId = String(payload.id || '').replace(/\D/g, '');
  if (!shopifyOrderId) return;

  const orderDocId = `shopify_${shopifyOrderId}`;
  const orderPath = `orders/${orderDocId}`;
  const existingOrder = await fsGetDoc(env, accessToken, orderPath);
  const existingUserId = readFsString(existingOrder, 'userId');

  let resolvedUserId: string | null = existingUserId;
  if (!resolvedUserId) {
    const claimId = extractClaimIdFromOrder(payload);
    if (claimId) {
      const claimDoc = await fsGetDoc(env, accessToken, `checkoutClaims/${claimId}`);
      const claimUid = readFsString(claimDoc, 'uid');
      const consumed = readFsBool(claimDoc, 'consumed');
      const expiresAtMs = readFsTimestampMs(claimDoc, 'expiresAt');
      if (claimDoc && claimUid && !consumed && expiresAtMs > Date.now()) {
        const locked = await fsPatchDoc(
          env,
          accessToken,
          `checkoutClaims/${claimId}`,
          {
            consumed: true,
            consumedAt: new Date(),
            shopifyOrderId,
          },
          claimDoc.updateTime
        );
        if (locked) {
          resolvedUserId = claimUid;
        }
      }
    }
  }

  const shippingAddr = (payload.shipping_address || {}) as Record<string, unknown>;
  const customer = (payload.customer || {}) as Record<string, unknown>;
  const rawOrderName = String(payload.name || `#${shopifyOrderId}`).trim();
  const cleanTrackingId = rawOrderName.toUpperCase().replace(/[^A-Z0-9-]/g, '') || shopifyOrderId;
  const fullName =
    `${String(shippingAddr.first_name || customer.first_name || '').trim()} ${String(
      shippingAddr.last_name || customer.last_name || ''
    ).trim()}`.trim() || 'House of Rashid Patron';
  const phone = String(shippingAddr.phone || payload.phone || customer.phone || '').trim();
  const email = String(payload.email || customer.email || '').trim().toLowerCase();
  const city = String(shippingAddr.city || '').trim();
  const province = String(shippingAddr.province || '').trim();
  const address = [shippingAddr.address1, shippingAddr.address2].filter(Boolean).join(', ');

  const subtotal = Math.round(Number(payload.subtotal_price || 0));
  const totalAmount = Math.round(Number(payload.total_price || subtotal));
  const shippingFee = Math.max(0, totalAmount - subtotal);
  const financialRaw = String(payload.financial_status || 'pending');
  const fulfillmentRaw = String(payload.fulfillment_status || 'unfulfilled').toUpperCase();
  const fulfillments = Array.isArray(payload.fulfillments)
    ? (payload.fulfillments as Array<Record<string, unknown>>)
    : [];
  const firstFulfillment = fulfillments.find(
    (f) => f.tracking_number || f.tracking_url
  ) || null;
  const shopifyTrackingUrl =
    typeof firstFulfillment?.tracking_url === 'string' &&
    /^https:\/\//i.test(firstFulfillment.tracking_url)
      ? firstFulfillment.tracking_url
      : null;

  const gateways = Array.isArray(payload.payment_gateway_names)
    ? (payload.payment_gateway_names as string[])
    : [];
  const paymentMethod =
    gateways.find((g) => /cash on delivery|cod/i.test(g)) || gateways[0] || 'Cash on Delivery (COD)';

  const orderFields: Record<string, unknown> = {
    source: 'shopify_native',
    shopify_order_id: shopifyOrderId,
    order_number: rawOrderName,
    full_name: fullName,
    phone,
    email,
    address,
    city,
    province,
    payment_method: paymentMethod,
    payment_status: mapShopifyPaymentStatus(financialRaw),
    order_status: mapShopifyOrderStatus(payload),
    subtotal,
    shipping_fee: shippingFee,
    total_amount: totalAmount,
    notes: String(payload.note || ''),
    shopify_fulfillment_status: fulfillmentRaw,
    updatedAt: new Date(),
  };

  if (resolvedUserId) {
    orderFields.userId = resolvedUserId;
  }
  if (shopifyTrackingUrl) {
    orderFields.shopify_tracking_url = shopifyTrackingUrl;
  }
  if (!existingOrder) {
    orderFields.createdAt = payload.created_at ? new Date(String(payload.created_at)) : new Date();
    orderFields.tcs_booking_status = 'Pending';
  }
  // Never overwrite existing manual TCS booking fields on subsequent Shopify updates
  if (!readFsString(existingOrder, 'tcs_tracking_number') && firstFulfillment?.tracking_number) {
    orderFields.tcs_tracking_number = String(firstFulfillment.tracking_number);
    orderFields.tcs_courier = String(firstFulfillment.tracking_company || 'TCS');
  }

  await fsPatchDoc(env, accessToken, orderPath, orderFields);

  const lineItems = Array.isArray(payload.line_items)
    ? (payload.line_items as Array<Record<string, unknown>>)
    : [];
  const itemSummaryParts: string[] = [];
  for (const [idx, li] of lineItems.entries()) {
    const liId = String(li.id || idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
    const title = String(li.name || li.title || 'Item');
    const qty = Math.max(1, Math.round(Number(li.quantity || 1)));
    const unitPrice = Math.round(Number(li.price || 0));
    itemSummaryParts.push(`${title} x${qty}`);
    await fsPatchDoc(env, accessToken, `${orderPath}/items/${liId}`, {
      orderId: orderDocId,
      product_id: idx + 1,
      product_name: title,
      unit_price: unitPrice,
      quantity: qty,
      line_total: unitPrice * qty,
    });
  }

  const digits = phone.replace(/\D/g, '');
  const phoneLast4 = digits.slice(-4).padStart(4, '0');
  const trackingFields: Record<string, unknown> = {
    orderId: orderDocId,
    order_number: rawOrderName,
    phone_last4: phoneLast4,
    city,
    province,
    payment_status: orderFields.payment_status,
    order_status: orderFields.order_status,
    total_amount: totalAmount,
    item_summary: itemSummaryParts.join(', '),
    updatedAt: new Date(),
  };
  if (resolvedUserId) trackingFields.userId = resolvedUserId;
  if (!existingOrder) trackingFields.createdAt = orderFields.createdAt;
  if (orderFields.tcs_tracking_number) {
    trackingFields.tcs_tracking_number = orderFields.tcs_tracking_number;
    trackingFields.courier_name = orderFields.tcs_courier || 'TCS';
  }
  await fsPatchDoc(env, accessToken, `orderTracking/${cleanTrackingId}`, trackingFields);
}

async function handleShopifyFulfillmentWebhook(
  env: Env,
  accessToken: string,
  payload: Record<string, unknown>
): Promise<void> {
  const shopifyOrderId = String(payload.order_id || '').replace(/\D/g, '');
  if (!shopifyOrderId) return;
  const orderDocId = `shopify_${shopifyOrderId}`;
  const orderPath = `orders/${orderDocId}`;
  const existingOrder = await fsGetDoc(env, accessToken, orderPath);
  if (!existingOrder) return;

  const updates: Record<string, unknown> = {
    shopify_fulfillment_status: String(payload.status || 'FULFILLED').toUpperCase(),
    order_status: 'Shipped',
    updatedAt: new Date(),
  };
  if (typeof payload.tracking_url === 'string' && /^https:\/\//i.test(payload.tracking_url)) {
    updates.shopify_tracking_url = payload.tracking_url;
  }
  if (!readFsString(existingOrder, 'tcs_tracking_number') && payload.tracking_number) {
    updates.tcs_tracking_number = String(payload.tracking_number);
    updates.tcs_courier = String(payload.tracking_company || 'TCS');
  }
  await fsPatchDoc(env, accessToken, orderPath, updates);
}

async function handleShopifyWebhook(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const rawBody = await req.arrayBuffer();
  const hmacHeader = req.headers.get('X-Shopify-Hmac-Sha256') || '';
  const verified = await verifyShopifyWebhookHmac(rawBody, hmacHeader, env.SHOPIFY_WEBHOOK_SECRET);
  if (!verified) {
    return jsonResponse({ error: 'Invalid webhook signature' }, 401);
  }

  const topic = (req.headers.get('X-Shopify-Topic') || '').toLowerCase();
  const payload = JSON.parse(new TextDecoder().decode(rawBody)) as Record<string, unknown>;
  const accessToken = await getFirestoreAccessToken(env);

  if (topic === 'orders/create' || topic === 'orders/updated') {
    await handleShopifyOrderWebhook(env, accessToken, payload);
  } else if (topic === 'fulfillments/create' || topic === 'fulfillments/update') {
    await handleShopifyFulfillmentWebhook(env, accessToken, payload);
  }

  return jsonResponse({ ok: true, topic }, 200);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/checkout-claim') {
      return handleCheckoutClaim(req, env);
    }
    if (url.pathname === '/webhooks/shopify') {
      return handleShopifyWebhook(req, env);
    }
    return jsonResponse({ error: 'Not found' }, 404);
  },
};

import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import compression from 'compression';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, initDatabase } from './server/db.ts';
import {
  createShopifyDiscountCode,
  createShopifyFulfillmentWithTracking,
  fetchShopifyOverview,
  generateShopifyProductsCsv,
  getPublicShopifyStatus,
  getShopifyServerConfig,
  shopifyAdminGraphql,
  shopifyAdminRest,
  trackShopifyOrderSafe,
  verifyShopifyWebhookHmac,
  type ExportableCatalogProduct,
} from './server/shopify.ts';

initDatabase();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(compression({ threshold: 1024 }));

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#130D0A"/><rect x="3" y="3" width="58" height="58" rx="8" fill="none" stroke="#C49A59" stroke-width="2"/><text x="32" y="41" text-anchor="middle" font-family="Georgia,serif" font-size="26" font-weight="bold" fill="#C49A59">HR</text></svg>`;
app.get('/favicon.ico', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.send(FAVICON_SVG);
});

const publicAssetsDir = path.resolve('public', 'assets');
if (fs.existsSync(publicAssetsDir)) {
  app.use('/assets', express.static(publicAssetsDir, { maxAge: '7d', etag: true }));
}

const uploadsDir = path.resolve('public', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', etag: true }));

const FIREBASE_PROJECT_ID = 'house-of-rashid';
const FIREBASE_ADMIN_EMAILS = new Set([
  'argamers3341@gmail.com',
  'salesrashidpk@gmail.com',
]);
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > Date.now()) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheHeader = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheHeader.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;
  cachedGoogleCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseAdminBearer(req: Request): Promise<boolean> {
  const token = getBearerToken(req);
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    if (header.alg !== 'RS256' || !header.kid) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 120 ||
      payload.email_verified !== true ||
      !FIREBASE_ADMIN_EMAILS.has(String(payload.email || '').trim().toLowerCase())
    ) {
      return false;
    }
    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) return false;
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    return verifier.verify(cert, sigB64, 'base64url');
  } catch {
    return false;
  }
}

async function requireAnyAdmin(req: Request, res: Response, next: NextFunction) {
  const session = getAuthSession(req, 'admin');
  if (session) {
    (req as Request & { adminId?: number }).adminId = session.subjectId;
    next();
    return;
  }
  const fbOk = await verifyFirebaseAdminBearer(req);
  if (fbOk) {
    next();
    return;
  }
  res.status(401).json({ error: 'Admin authentication required.' });
}

const MEDIA_MIME_MAP: Record<string, { ext: string; mediaType: 'image' | 'video'; maxBytes: number }> = {
  'image/png': { ext: '.png', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  'image/jpeg': { ext: '.jpg', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  'image/jpg': { ext: '.jpg', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  'image/webp': { ext: '.webp', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  'image/svg+xml': { ext: '.svg', mediaType: 'image', maxBytes: 2 * 1024 * 1024 },
  'video/mp4': { ext: '.mp4', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/x-m4v': { ext: '.mp4', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/webm': { ext: '.webm', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/quicktime': { ext: '.mov', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/ogg': { ext: '.ogv', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/x-matroska': { ext: '.mkv', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
};

const MEDIA_EXT_MAP: Record<string, { ext: string; mediaType: 'image' | 'video'; maxBytes: number }> = {
  '.png': { ext: '.png', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  '.jpg': { ext: '.jpg', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  '.jpeg': { ext: '.jpg', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  '.webp': { ext: '.webp', mediaType: 'image', maxBytes: 5 * 1024 * 1024 },
  '.svg': { ext: '.svg', mediaType: 'image', maxBytes: 2 * 1024 * 1024 },
  '.mp4': { ext: '.mp4', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  '.m4v': { ext: '.mp4', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  '.webm': { ext: '.webm', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  '.mov': { ext: '.mov', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  '.ogv': { ext: '.ogv', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
  '.mkv': { ext: '.mkv', mediaType: 'video', maxBytes: 100 * 1024 * 1024 },
};

function resolveMediaSpec(mime: string, filename: string) {
  const cleanMime = mime.split(';')[0].trim().toLowerCase();
  if (MEDIA_MIME_MAP[cleanMime]) return MEDIA_MIME_MAP[cleanMime];
  const ext = path.extname(filename).toLowerCase();
  return MEDIA_EXT_MAP[ext] || null;
}

const chunksRootDir = path.resolve(uploadsDir, '.chunks');
fs.mkdirSync(chunksRootDir, { recursive: true });

app.post(
  '/api/admin/upload-chunk',
  requireAnyAdmin,
  express.raw({ type: '*/*', limit: '2mb' }),
  (req, res) => {
    const uploadId = String(req.query.uploadId || '').trim();
    const index = Number(req.query.index);
    const total = Number(req.query.total);
    const filename = String(req.query.filename || 'media');
    const mime = String(req.query.mime || '');

    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(uploadId)) {
      res.status(400).json({ error: 'Invalid upload session identifier.' });
      return;
    }
    if (!Number.isInteger(total) || total < 1 || total > 110 || !Number.isInteger(index) || index < 0 || index >= total) {
      res.status(400).json({ error: 'Invalid chunk index or count.' });
      return;
    }

    const spec = resolveMediaSpec(mime, filename);
    if (!spec) {
      res.status(400).json({ error: 'Unsupported media format. Upload PNG/JPG/WEBP images or MP4/WEBM/MOV videos.' });
      return;
    }

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Invalid media chunk size.' });
      return;
    }

    const sessionDir = path.resolve(chunksRootDir, uploadId);
    if (!sessionDir.startsWith(chunksRootDir + path.sep)) {
      res.status(400).json({ error: 'Invalid chunk directory.' });
      return;
    }
    fs.mkdirSync(sessionDir, { recursive: true });
    fs.writeFileSync(path.join(sessionDir, `part_${String(index).padStart(4, '0')}`), buffer);

    if (index < total - 1) {
      res.status(202).json({ received: index, complete: false });
      return;
    }

    let totalBytes = 0;
    const buffers: Buffer[] = [];
    for (let i = 0; i < total; i += 1) {
      const partPath = path.join(sessionDir, `part_${String(i).padStart(4, '0')}`);
      if (!fs.existsSync(partPath)) {
        res.status(400).json({ error: `Missing chunk ${i + 1} of ${total}. Please retry upload.` });
        return;
      }
      const partBuf = fs.readFileSync(partPath);
      totalBytes += partBuf.length;
      if (totalBytes > spec.maxBytes) {
        fs.rmSync(sessionDir, { recursive: true, force: true });
        res.status(400).json({ error: `File exceeds maximum size (${Math.round(spec.maxBytes / (1024 * 1024))}MB).` });
        return;
      }
      buffers.push(partBuf);
    }

    const safeBase =
      path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) ||
      spec.mediaType;
    const finalName = `${safeBase}-${Date.now()}${spec.ext}`;
    const target = path.resolve(uploadsDir, finalName);
    if (!target.startsWith(uploadsDir + path.sep)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(target, Buffer.concat(buffers));
    fs.rmSync(sessionDir, { recursive: true, force: true });
    res.status(201).json({ url: `/uploads/${finalName}`, mediaType: spec.mediaType });
  }
);

app.post(
  '/api/admin/upload-media',
  requireAnyAdmin,
  express.raw({ type: '*/*', limit: '25mb' }),
  (req, res) => {
    const rawName = String(req.headers['x-file-name'] || req.query.filename || 'media');
    let filename = rawName;
    try {
      filename = decodeURIComponent(rawName);
    } catch {
      filename = rawName;
    }
    const contentType = String(req.headers['content-type'] || '');
    const spec = resolveMediaSpec(contentType, filename);
    if (!spec) {
      res.status(400).json({ error: 'Unsupported media format. Upload PNG/JPG/WEBP images or MP4/WEBM/MOV videos.' });
      return;
    }

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buffer.length === 0) {
      res.status(400).json({ error: 'Empty upload payload.' });
      return;
    }
    if (buffer.length > spec.maxBytes) {
      res.status(400).json({ error: `File exceeds maximum size (${Math.round(spec.maxBytes / (1024 * 1024))}MB).` });
      return;
    }

    const safeBase =
      path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) ||
      spec.mediaType;
    const finalName = `${safeBase}-${Date.now()}${spec.ext}`;
    const target = path.resolve(uploadsDir, finalName);
    if (!target.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(target, buffer);
    res.status(201).json({ url: `/uploads/${finalName}`, mediaType: spec.mediaType });
  }
);

// Shopify Webhook receiver — registered before express.json() so HMAC verifies raw bytes
app.post(
  '/api/shopify/webhooks/:topic',
  express.raw({ type: 'application/json', limit: '2mb' }),
  (req, res) => {
    const cfg = getShopifyServerConfig();
    if (!cfg.webhookConfigured) {
      res.status(503).json({ error: 'Shopify webhook secret is not configured.' });
      return;
    }
    const hmacHeader = String(req.headers['x-shopify-hmac-sha256'] || '');
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!verifyShopifyWebhookHmac(rawBody, hmacHeader, cfg.webhookSecret)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const topic = String(req.headers['x-shopify-topic'] || req.params.topic || '').slice(0, 80);
    try {
      const payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      if (topic === 'orders/create' || topic === 'orders/updated') {
        const orderName = String(payload.name || '');
        const email = String(payload.email || '');
        if (orderName) {
          console.log(`[Shopify Webhook] ${topic} received for order ${orderName} (${email ? 'with email' : 'no email'})`);
        }
      }
      res.status(200).json({ ok: true, topic });
    } catch {
      res.status(400).json({ error: 'Malformed webhook payload.' });
    }
  }
);

app.use(express.json({ limit: '8mb' }));

// Password hashing helpers using scrypt + timingSafeEqual
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(kind: 'user' | 'admin', subjectId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7;
  db.prepare('INSERT INTO sessions (token, kind, subject_id, expires_at) VALUES (?, ?, ?, ?)').run(
    token,
    kind,
    subjectId,
    expiresAt
  );
  return token;
}

function getBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function getAuthSession(req: Request, expectedKind: 'user' | 'admin'): { subjectId: number; token: string } | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const row = db
    .prepare('SELECT subject_id, kind, expires_at FROM sessions WHERE token = ?')
    .get(token) as { subject_id: number; kind: string; expires_at: number } | undefined;
  if (!row || row.kind !== expectedKind || row.expires_at < Date.now()) {
    return null;
  }
  return { subjectId: row.subject_id, token };
}

function requireUser(req: Request, res: Response, next: NextFunction) {
  const session = getAuthSession(req, 'user');
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { userId?: number }).userId = session.subjectId;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = getAuthSession(req, 'admin');
  if (!session) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  (req as Request & { adminId?: number }).adminId = session.subjectId;
  next();
}

function getClientSessionId(req: Request): string {
  const raw = String(req.headers['x-cart-session'] || 'guest-default').replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, 64) || 'guest-default';
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

function hydrateProducts(rows: Record<string, unknown>[]) {
  const imgStmt = db.prepare(
    'SELECT id, image_url, is_primary, sort_order FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC, id ASC'
  );
  return rows.map((row) => {
    const images = imgStmt.all(row.id as number) as Array<{ id: number; image_url: string; is_primary: number; sort_order: number }>;
    return {
      ...row,
      images,
      primary_image: images[0]?.image_url || '/assets/perfumes/deep-ember-bottle.jpg',
    };
  });
}

// ---------- PUBLIC STOREFRONT ENDPOINTS ----------

app.get('/api/storefront/bootstrap', (_req, res) => {
  const settingsRows = db.prepare('SELECT setting_key, setting_value FROM website_settings').all() as Array<{
    setting_key: string;
    setting_value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const row of settingsRows) {
    settings[row.setting_key] = row.setting_value;
  }

  const categories = db
    .prepare('SELECT id, name, slug, description, banner_image, display_order FROM categories ORDER BY display_order ASC')
    .all();

  const bestSellers = hydrateProducts(
    db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.is_best_seller = 1 ORDER BY p.id ASC LIMIT 5`
      )
      .all() as Record<string, unknown>[]
  );

  const featuredProducts = hydrateProducts(
    db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.featured = 1 ORDER BY p.id ASC LIMIT 30`
      )
      .all() as Record<string, unknown>[]
  );

  const reviews = db
    .prepare(
      `SELECT r.id, r.product_id, p.name as product_name, r.reviewer_name, r.reviewer_city, r.rating, r.comment, r.created_at
       FROM product_reviews r JOIN products p ON p.id = r.product_id
       WHERE r.is_approved = 1 ORDER BY r.id DESC LIMIT 8`
    )
    .all();

  res.json({ settings, categories, bestSellers, featuredProducts, reviews });
});

app.get('/api/products', (req, res) => {
  const category = String(req.query.category || '').trim();
  const gender = String(req.query.gender || '').trim();
  const brand = String(req.query.brand || '').trim();
  const family = String(req.query.fragrance_family || '').trim();
  const style = String(req.query.watch_style || '').trim();
  const bagType = String(req.query.bag_type || '').trim();
  const color = String(req.query.color || '').trim();
  const sub = String(req.query.sub_collection || '').trim();
  const search = String(req.query.q || '').trim();
  const minPrice = Number(req.query.min_price || 0);
  const maxPrice = Number(req.query.max_price || 0);
  const sort = String(req.query.sort || 'popular');

  const where: string[] = ['1=1'];
  const params: Array<string | number> = [];

  if (category) {
    where.push('c.slug = ?');
    params.push(category);
  }
  if (gender) {
    where.push('p.gender = ?');
    params.push(gender);
  }
  if (brand) {
    where.push('p.brand = ?');
    params.push(brand);
  }
  if (family) {
    where.push('p.fragrance_family = ?');
    params.push(family);
  }
  if (style) {
    where.push('p.watch_style = ?');
    params.push(style);
  }
  if (bagType) {
    where.push('p.bag_type = ?');
    params.push(bagType);
  }
  if (color) {
    where.push('p.color = ?');
    params.push(color);
  }
  if (sub) {
    where.push('p.sub_collection = ?');
    params.push(sub);
  }
  if (search) {
    where.push('(p.name LIKE ? OR p.brand LIKE ? OR p.short_description LIKE ? OR p.scent_notes LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (minPrice > 0) {
    where.push('p.price >= ?');
    params.push(minPrice);
  }
  if (maxPrice > 0) {
    where.push('p.price <= ?');
    params.push(maxPrice);
  }

  let orderBy = 'p.is_best_seller DESC, p.review_count DESC, p.id ASC';
  if (sort === 'newest') orderBy = 'p.is_new_arrival DESC, p.id DESC';
  if (sort === 'price_asc') orderBy = 'p.price ASC';
  if (sort === 'price_desc') orderBy = 'p.price DESC';

  const sql = `
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  const products = hydrateProducts(db.prepare(sql).all(...params) as Record<string, unknown>[]);
  res.json({ products });
});

app.get('/api/products/:slug', (req, res) => {
  const row = db
    .prepare(
      `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ? OR CAST(p.id AS TEXT) = ?`
    )
    .get(req.params.slug, req.params.slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const [product] = hydrateProducts([row]);
  const reviews = db
    .prepare('SELECT id, reviewer_name, reviewer_city, rating, comment, created_at FROM product_reviews WHERE product_id = ? AND is_approved = 1 ORDER BY id DESC')
    .all(row.id as number);

  const related = hydrateProducts(
    db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.category_id = ? AND p.id != ? LIMIT 4`
      )
      .all(row.category_id as number, row.id as number) as Record<string, unknown>[]
  );

  res.json({ product, reviews, related });
});

app.post('/api/products/:id/reviews', (req, res) => {
  const productId = Number(req.params.id);
  const { reviewer_name, reviewer_city, rating, comment } = req.body as Record<string, unknown>;
  const numRating = Math.min(5, Math.max(1, Number(rating || 5)));

  if (!reviewer_name || !comment) {
    res.status(400).json({ error: 'Name and review comment are required.' });
    return;
  }

  const userSession = getAuthSession(req, 'user');
  db.prepare(
    'INSERT INTO product_reviews (product_id, user_id, reviewer_name, reviewer_city, rating, comment, is_approved) VALUES (?, ?, ?, ?, ?, ?, 1)'
  ).run(
    productId,
    userSession?.subjectId || null,
    String(reviewer_name).trim().slice(0, 100),
    String(reviewer_city || 'Pakistan').trim().slice(0, 60),
    numRating,
    String(comment).trim().slice(0, 1000)
  );

  const stats = db
    .prepare('SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM product_reviews WHERE product_id = ? AND is_approved = 1')
    .get(productId) as { avg_rating: number; cnt: number };

  db.prepare('UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?').run(
    Number((stats.avg_rating || 5).toFixed(2)),
    stats.cnt,
    productId
  );

  res.status(201).json({ ok: true });
});

// ---------- CART & WISHLIST ----------

function loadCart(sessionId: string, userId: number | null) {
  const rows = db
    .prepare(
      `SELECT ci.id, ci.product_id, ci.quantity, p.name, p.slug, p.price, p.old_price, p.stock, c.name as category_name,
              (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) as image_url
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE ${userId ? '(ci.user_id = ? OR ci.session_id = ?)' : 'ci.session_id = ?'}
       ORDER BY ci.id DESC`
    )
    .all(...(userId ? [userId, sessionId] : [sessionId])) as Array<Record<string, unknown>>;

  const subtotal = rows.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const setting = db.prepare("SELECT setting_value FROM website_settings WHERE setting_key = 'shipping_fee_pkr'").get() as
    | { setting_value: string }
    | undefined;
  const shippingFee = rows.length > 0 ? Number(setting?.setting_value || 0) : 0;

  return {
    items: rows,
    subtotal,
    shipping_fee: shippingFee,
    total: subtotal + shippingFee,
    count: rows.reduce((sum, item) => sum + Number(item.quantity), 0),
  };
}

app.get('/api/cart', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  res.json(loadCart(sessionId, userSession?.subjectId || null));
});

app.post('/api/cart', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  const productId = Number(req.body.product_id);
  const quantity = Math.max(1, Math.min(20, Number(req.body.quantity || 1)));

  const product = db.prepare('SELECT id, stock FROM products WHERE id = ?').get(productId) as
    | { id: number; stock: number }
    | undefined;
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE session_id = ? AND product_id = ?')
    .get(sessionId, productId) as { id: number; quantity: number } | undefined;

  if (existing) {
    const newQty = Math.min(product.stock, existing.quantity + quantity);
    db.prepare('UPDATE cart_items SET quantity = ?, user_id = COALESCE(user_id, ?) WHERE id = ?').run(
      newQty,
      userSession?.subjectId || null,
      existing.id
    );
  } else {
    db.prepare('INSERT INTO cart_items (session_id, user_id, product_id, quantity) VALUES (?, ?, ?, ?)').run(
      sessionId,
      userSession?.subjectId || null,
      productId,
      Math.min(product.stock, quantity)
    );
  }

  res.json(loadCart(sessionId, userSession?.subjectId || null));
});

app.patch('/api/cart/:id', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  const id = Number(req.params.id);
  const quantity = Number(req.body.quantity);

  if (quantity <= 0) {
    db.prepare('DELETE FROM cart_items WHERE id = ? AND session_id = ?').run(id, sessionId);
  } else {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND session_id = ?').run(
      Math.min(20, quantity),
      id,
      sessionId
    );
  }

  res.json(loadCart(sessionId, userSession?.subjectId || null));
});

app.delete('/api/cart/:id', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  db.prepare('DELETE FROM cart_items WHERE id = ? AND session_id = ?').run(Number(req.params.id), sessionId);
  res.json(loadCart(sessionId, userSession?.subjectId || null));
});

app.get('/api/wishlist', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  const rows = db
    .prepare(
      `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM wishlist w
       JOIN products p ON p.id = w.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE ${userSession ? '(w.user_id = ? OR w.session_id = ?)' : 'w.session_id = ?'}
       GROUP BY p.id`
    )
    .all(...(userSession ? [userSession.subjectId, sessionId] : [sessionId])) as Record<string, unknown>[];

  res.json({ items: hydrateProducts(rows) });
});

app.post('/api/wishlist/toggle', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  const productId = Number(req.body.product_id);

  const existing = db
    .prepare('SELECT id FROM wishlist WHERE session_id = ? AND product_id = ?')
    .get(sessionId, productId) as { id: number } | undefined;

  if (existing) {
    db.prepare('DELETE FROM wishlist WHERE id = ?').run(existing.id);
  } else {
    db.prepare('INSERT INTO wishlist (session_id, user_id, product_id) VALUES (?, ?, ?)').run(
      sessionId,
      userSession?.subjectId || null,
      productId
    );
  }

  const ids = db
    .prepare('SELECT DISTINCT product_id FROM wishlist WHERE session_id = ?')
    .all(sessionId) as Array<{ product_id: number }>;

  res.json({ wishlistedIds: ids.map((r) => r.product_id) });
});

// ---------- CHECKOUT & ORDER TRACKING ----------

app.post('/api/orders', (req, res) => {
  const sessionId = getClientSessionId(req);
  const userSession = getAuthSession(req, 'user');
  const { full_name, phone, email, address, city, province, payment_method, notes } = req.body as Record<string, string>;

  if (!full_name || !phone || !email || !address || !city || !province) {
    res.status(400).json({ error: 'All shipping fields are required.' });
    return;
  }

  const allowedPayments = ['Cash on Delivery', 'Bank Transfer', 'JazzCash', 'Easypaisa'];
  const chosenPayment = allowedPayments.includes(payment_method) ? payment_method : 'Cash on Delivery';
  const cart = loadCart(sessionId, userSession?.subjectId || null);

  if (cart.items.length === 0) {
    res.status(400).json({ error: 'Your shopping bag is empty.' });
    return;
  }

  const orderNumber = `HR-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const paymentStatus = chosenPayment === 'Cash on Delivery' ? 'Pending' : 'Awaiting Verification';

  const result = db
    .prepare(
      `INSERT INTO orders (
        order_number, user_id, full_name, phone, email, address, city, province,
        payment_method, payment_status, order_status, subtotal, shipping_fee, total_amount, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Order Placed', ?, ?, ?, ?)`
    )
    .run(
      orderNumber,
      userSession?.subjectId || null,
      full_name.trim(),
      phone.trim(),
      email.trim(),
      address.trim(),
      city.trim(),
      province.trim(),
      chosenPayment,
      paymentStatus,
      cart.subtotal,
      cart.shipping_fee,
      cart.total,
      (notes || '').trim()
    );

  const orderId = Number(result.lastInsertRowid);
  const insertItem = db.prepare(
    'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const decStock = db.prepare('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?');

  for (const item of cart.items) {
    const qty = Number(item.quantity);
    const price = Number(item.price);
    insertItem.run(orderId, Number(item.product_id), String(item.name), price, qty, price * qty);
    decStock.run(qty, Number(item.product_id));
  }

  db.prepare('DELETE FROM cart_items WHERE session_id = ?').run(sessionId);

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
  res.status(201).json({ order, items });
});

app.post('/api/orders/track', (req, res) => {
  const orderNumber = String(req.body.order_number || '').trim().toUpperCase();
  const phone = normalizePhone(String(req.body.phone || ''));

  if (!orderNumber || phone.length < 7) {
    res.status(400).json({ error: 'Enter both your order number and registered phone number.' });
    return;
  }

  const order = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?')
    .get(orderNumber) as Record<string, unknown> | undefined;

  if (!order || normalizePhone(String(order.phone || '')) !== phone) {
    res.status(404).json({ error: 'No matching order found for that order number and phone number.' });
    return;
  }

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id as number);
  res.json({ order, items });
});

// ---------- CONTACT & NEWSLETTER ----------

app.post('/api/contact', (req, res) => {
  const { full_name, email, phone, subject, message } = req.body as Record<string, string>;
  if (!full_name || !email || !subject || !message) {
    res.status(400).json({ error: 'Please complete all required fields.' });
    return;
  }
  db.prepare('INSERT INTO contact_messages (full_name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)').run(
    full_name.trim(),
    email.trim(),
    (phone || '').trim(),
    subject.trim(),
    message.trim()
  );
  res.status(201).json({ ok: true, message: 'Thank you. Your message has been received by our concierge.' });
});

app.post('/api/newsletter', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email);
  res.status(201).json({ ok: true, message: 'Subscribed to House of Rashid private dispatches.' });
});

// ---------- CUSTOMER AUTHENTICATION & ACCOUNT ----------

app.post('/api/auth/register', (req, res) => {
  const { full_name, email, phone, password } = req.body as Record<string, string>;
  if (!full_name || !email || !phone || !password || password.length < 8) {
    res.status(400).json({ error: 'All fields are required and password must be at least 8 characters.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const passwordHash = hashPassword(password);
  const result = db
    .prepare('INSERT INTO users (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)')
    .run(full_name.trim(), cleanEmail, phone.trim(), passwordHash);
  const userId = Number(result.lastInsertRowid);
  const token = createSessionToken('user', userId);
  const user = db.prepare('SELECT id, full_name, email, phone, address, city, province FROM users WHERE id = ?').get(userId);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as Record<string, string>;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
    | Record<string, unknown>
    | undefined;
  if (!user || !verifyPassword(password, String(user.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = createSessionToken('user', Number(user.id));
  res.json({
    token,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      city: user.city,
      province: user.province,
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  if (!user) {
    res.json({ ok: true, message: 'If an account matches this email, password reset instructions have been issued.' });
    return;
  }
  const resetCode = crypto.randomBytes(4).toString('hex').toUpperCase();
  const expires = new Date(Date.now() + 1000 * 60 * 30).toISOString();
  db.prepare('UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE id = ?').run(
    hashPassword(resetCode),
    expires,
    user.id
  );
  res.json({
    ok: true,
    message: 'Password reset verified for demo mode. Use the generated reset code below within 30 minutes.',
    demo_reset_code: resetCode,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { email, reset_code, new_password } = req.body as Record<string, string>;
  if (!email || !reset_code || !new_password || new_password.length < 8) {
    res.status(400).json({ error: 'Valid email, reset code, and 8+ character password are required.' });
    return;
  }
  const user = db.prepare('SELECT id, reset_token_hash, reset_expires_at FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
    | { id: number; reset_token_hash: string | null; reset_expires_at: string | null }
    | undefined;
  if (!user || !user.reset_token_hash || !user.reset_expires_at || new Date(user.reset_expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Invalid or expired reset code.' });
    return;
  }
  if (!verifyPassword(reset_code.trim().toUpperCase(), user.reset_token_hash)) {
    res.status(400).json({ error: 'Incorrect reset code.' });
    return;
  }
  db.prepare('UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ?').run(
    hashPassword(new_password),
    user.id
  );
  res.json({ ok: true });
});

app.get('/api/account/me', requireUser, (req, res) => {
  const userId = (req as Request & { userId: number }).userId;
  const user = db.prepare('SELECT id, full_name, email, phone, address, city, province, created_at FROM users WHERE id = ?').get(userId);
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(userId) as Array<Record<string, unknown>>;
  const ordersWithItems = orders.map((o) => ({
    ...o,
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(o.id)),
  }));
  res.json({ user, orders: ordersWithItems });
});

app.patch('/api/account/profile', requireUser, (req, res) => {
  const userId = (req as Request & { userId: number }).userId;
  const { full_name, phone, address, city, province } = req.body as Record<string, string>;
  db.prepare(
    'UPDATE users SET full_name = ?, phone = ?, address = ?, city = ?, province = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(
    (full_name || '').trim(),
    (phone || '').trim(),
    (address || '').trim(),
    (city || '').trim(),
    (province || '').trim(),
    userId
  );
  const user = db.prepare('SELECT id, full_name, email, phone, address, city, province FROM users WHERE id = ?').get(userId);
  res.json({ user });
});

// ---------- ADMIN AUTHENTICATION & MANAGEMENT ----------

app.get('/api/admin/status', (req, res) => {
  const countRow = db.prepare('SELECT COUNT(*) as c FROM admins').get() as { c: number };
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const session = getAuthSession(req, 'admin');
  res.json({
    needsSetup: countRow.c === 0 && !envPasscodeSet,
    authenticated: Boolean(session),
    envPasscodeConfigured: envPasscodeSet,
  });
});

app.post('/api/admin/bootstrap', (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const countRow = db.prepare('SELECT COUNT(*) as c FROM admins').get() as { c: number };
  if (countRow.c > 0 || envPasscode) {
    res.status(403).json({ error: 'Admin account has already been claimed.' });
    return;
  }
  const { name, email, password } = req.body as Record<string, string>;
  if (!name || !email || !password || password.length < 8) {
    res.status(400).json({ error: 'Name, email, and a password of at least 8 characters are required.' });
    return;
  }
  const result = db
    .prepare("INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, 'super_admin')")
    .run(name.trim(), email.trim().toLowerCase(), hashPassword(password));
  const adminId = Number(result.lastInsertRowid);
  const token = createSessionToken('admin', adminId);
  res.status(201).json({ token, admin: { id: adminId, name: name.trim(), email: email.trim().toLowerCase() } });
});

app.post('/api/admin/login', (req, res) => {
  const { email, password } = req.body as Record<string, string>;
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();

  if (envPasscode && password === envPasscode) {
    let admin = db.prepare('SELECT id, name, email FROM admins LIMIT 1').get() as
      | { id: number; name: string; email: string }
      | undefined;
    if (!admin) {
      const r = db
        .prepare("INSERT INTO admins (name, email, password_hash, role) VALUES ('Store Administrator', ?, ?, 'super_admin')")
        .run((email || 'admin@houseofrashid.example').trim().toLowerCase(), hashPassword(envPasscode));
      admin = { id: Number(r.lastInsertRowid), name: 'Store Administrator', email: 'admin@houseofrashid.example' };
    }
    const token = createSessionToken('admin', admin.id);
    res.json({ token, admin });
    return;
  }

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email.trim().toLowerCase()) as
    | Record<string, unknown>
    | undefined;
  if (!admin || !verifyPassword(password, String(admin.password_hash))) {
    res.status(401).json({ error: 'Invalid admin credentials.' });
    return;
  }
  const token = createSessionToken('admin', Number(admin.id));
  res.json({ token, admin: { id: admin.id, name: admin.name, email: admin.email } });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totals = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN total_amount ELSE 0 END), 0) as total_revenue,
        COUNT(*) as total_orders,
        SUM(CASE WHEN order_status IN ('Order Placed', 'Processing') THEN 1 ELSE 0 END) as pending_orders
       FROM orders`
    )
    .get() as Record<string, number>;

  const totalCustomers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const totalProducts = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  const recentOrders = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 10').all();
  const allOrders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const orders = allOrders.map((o) => ({
    ...o,
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(o.id)),
  }));
  const products = hydrateProducts(
    db
      .prepare('SELECT p.*, c.name as category_name FROM products p JOIN categories c ON c.id = p.category_id ORDER BY p.id DESC')
      .all() as Record<string, unknown>[]
  );
  const categories = db.prepare('SELECT * FROM categories ORDER BY display_order ASC').all();
  const customers = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.city, u.created_at, COUNT(o.id) as order_count, COALESCE(SUM(o.total_amount), 0) as total_spent
       FROM users u LEFT JOIN orders o ON o.user_id = u.id
       GROUP BY u.id ORDER BY u.id DESC`
    )
    .all();
  const reviews = db
    .prepare('SELECT r.*, p.name as product_name FROM product_reviews r JOIN products p ON p.id = r.product_id ORDER BY r.id DESC')
    .all();
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all();
  const subscribers = db.prepare('SELECT * FROM newsletter_subscribers ORDER BY id DESC').all();
  const settingsRows = db.prepare('SELECT setting_key, setting_value FROM website_settings').all() as Array<{
    setting_key: string;
    setting_value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const r of settingsRows) settings[r.setting_key] = r.setting_value;

  res.json({
    metrics: {
      total_revenue: totals.total_revenue || 0,
      total_orders: totals.total_orders || 0,
      pending_orders: totals.pending_orders || 0,
      total_customers: totalCustomers,
      total_products: totalProducts,
    },
    recentOrders,
    orders,
    products,
    categories,
    customers,
    reviews,
    messages,
    subscribers,
    settings,
  });
});

app.post('/api/admin/upload', requireAnyAdmin, (req, res) => {
  const { filename, dataUrl } = req.body as { filename?: string; dataUrl?: string };
  if (!filename || !dataUrl) {
    res.status(400).json({ error: 'File payload required.' });
    return;
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Only PNG, JPG, WEBP, or SVG images are permitted.' });
    return;
  }
  const extMap: Record<string, string> = {
    png: '.png',
    jpeg: '.jpg',
    jpg: '.jpg',
    webp: '.webp',
    'svg+xml': '.svg',
  };
  const ext = extMap[match[1]];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image must be 5MB or smaller.' });
    return;
  }
  const safeBase = path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'asset';
  const finalName = `${safeBase}-${Date.now()}${ext}`;
  const target = path.resolve(uploadsDir, finalName);
  if (!target.startsWith(uploadsDir + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(target, buffer);
  res.status(201).json({ url: `/uploads/${finalName}` });
});

app.post('/api/admin/products', requireAnyAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const name = String(b.name || '').trim();
  const categoryId = Number(b.category_id || 1);
  const price = Number(b.price || 0);
  if (!name || price <= 0) {
    res.status(400).json({ error: 'Product name and valid PKR price are required.' });
    return;
  }
  const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;
  const sku = String(b.sku || `HR-${Date.now().toString().slice(-6)}`);
  const oldPrice = b.old_price ? Number(b.old_price) : null;
  const discount = Number(b.discount_percent || 0);

  const result = db
    .prepare(
      `INSERT INTO products (
        category_id, name, slug, brand, sku, price, old_price, discount_percent, stock,
        gender, sub_collection, fragrance_family, watch_style, bag_type, color, scent_notes,
        short_description, description, featured, is_best_seller, is_new_arrival, video_url, is_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      categoryId,
      name,
      slug,
      String(b.brand || 'House of Rashid'),
      sku,
      price,
      oldPrice,
      discount,
      Math.max(0, Number(b.stock ?? 20)),
      String(b.gender || 'Unisex'),
      String(b.sub_collection || ''),
      String(b.fragrance_family || ''),
      String(b.watch_style || ''),
      String(b.bag_type || ''),
      String(b.color || ''),
      String(b.scent_notes || ''),
      String(b.short_description || name),
      String(b.description || name),
      b.featured ? 1 : 0,
      b.is_best_seller ? 1 : 0,
      b.is_new_arrival ? 1 : 0,
      String(b.video_url || '').trim().slice(0, 500)
    );

  const productId = Number(result.lastInsertRowid);
  const images = Array.isArray(b.images) && b.images.length > 0 ? b.images : ['/assets/perfumes/deep-ember-bottle.jpg'];
  const insertImg = db.prepare('INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)');
  images.forEach((url, idx) => {
    insertImg.run(productId, String(url), idx === 0 ? 1 : 0, idx + 1);
  });

  res.status(201).json({ id: productId });
});

app.put('/api/admin/products/:id', requireAnyAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body as Record<string, unknown>;
  const name = String(b.name || '').trim();
  const price = Number(b.price || 0);
  if (!Number.isFinite(id) || id <= 0 || !name || !Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: 'Valid product ID, name, and positive PKR price are required.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  db.prepare(
    `UPDATE products SET
      category_id = ?, name = ?, brand = ?, price = ?, old_price = ?, discount_percent = ?,
      stock = ?, gender = ?, sub_collection = ?, fragrance_family = ?, watch_style = ?, bag_type = ?,
      color = ?, scent_notes = ?, short_description = ?, description = ?,
      featured = ?, is_best_seller = ?, is_new_arrival = ?, video_url = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(
    Number(b.category_id || 1),
    name,
    String(b.brand || 'House of Rashid').trim() || 'House of Rashid',
    Math.round(price),
    b.old_price !== null && b.old_price !== undefined && b.old_price !== '' ? Math.round(Number(b.old_price)) : null,
    Math.max(0, Math.min(95, Math.round(Number(b.discount_percent || 0)))),
    Math.max(0, Math.round(Number(b.stock ?? 0))),
    String(b.gender || 'Unisex'),
    String(b.sub_collection || ''),
    String(b.fragrance_family || ''),
    String(b.watch_style || ''),
    String(b.bag_type || ''),
    String(b.color || ''),
    String(b.scent_notes || ''),
    String(b.short_description || name),
    String(b.description || b.short_description || name),
    b.featured ? 1 : 0,
    b.is_best_seller ? 1 : 0,
    b.is_new_arrival ? 1 : 0,
    String(b.video_url || '').trim().slice(0, 500),
    id
  );
  if (Array.isArray(b.images) && b.images.length > 0) {
    db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
    const insertImg = db.prepare('INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)');
    b.images.forEach((url, idx) => {
      insertImg.run(id, String(url), idx === 0 ? 1 : 0, idx + 1);
    });
  }
  res.json({ ok: true });
});

app.delete('/api/admin/products/:id', requireAnyAdmin, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const { order_status, payment_status } = req.body as Record<string, string>;
  db.prepare('UPDATE orders SET order_status = COALESCE(?, order_status), payment_status = COALESCE(?, payment_status), updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    order_status || null,
    payment_status || null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const { name, description, banner_image } = req.body as Record<string, string>;
  db.prepare('UPDATE categories SET name = ?, description = ?, banner_image = ? WHERE id = ?').run(
    name,
    description,
    banner_image,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.patch('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE product_reviews SET is_approved = ? WHERE id = ?').run(req.body.is_approved ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});

app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM product_reviews WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.patch('/api/admin/messages/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(String(req.body.status || 'Read'), Number(req.params.id));
  res.json({ ok: true });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const entries = Object.entries(req.body as Record<string, string>);
  for (const [k, v] of entries) {
    if (k === 'campaign_video_url' || k === 'hero_video_url') {
      const lines = String(v || '')
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const url of lines) {
        const isSafe =
          /^https:\/\/[^\s]+$/i.test(url) ||
          (!url.includes('..') && /^\/(uploads|assets)\/[a-zA-Z0-9._\-/]+$/.test(url));
        if (!isSafe) {
          res.status(400).json({
            error: 'Invalid video URL. Use an https:// link or a local /uploads/... or /assets/... path.',
          });
          return;
        }
      }
    }
  }
  const stmt = db.prepare(
    'INSERT INTO website_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = CURRENT_TIMESTAMP'
  );
  for (const [k, v] of entries) {
    stmt.run(k, String(v));
  }
  res.json({ ok: true });
});

// ---------- SHOPIFY HEADLESS & ADMIN INTEGRATION ENDPOINTS ----------

app.get('/api/shopify/status', (_req, res) => {
  res.json(getPublicShopifyStatus());
});

app.get('/api/shopify/overview', requireAnyAdmin, async (_req, res) => {
  try {
    const cfg = getShopifyServerConfig();
    if (!cfg.adminConfigured) {
      res.json({
        configured: false,
        status: getPublicShopifyStatus(),
      });
      return;
    }
    const overview = await fetchShopifyOverview();
    res.json({
      configured: true,
      status: getPublicShopifyStatus(),
      data: overview,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach Shopify Admin API.',
    });
  }
});

app.post('/api/shopify/orders/fulfill', requireAnyAdmin, async (req, res) => {
  const { orderGid, trackingNumber, trackingCompany, trackingUrl, notifyCustomer } = req.body as {
    orderGid?: string;
    trackingNumber?: string;
    trackingCompany?: string;
    trackingUrl?: string;
    notifyCustomer?: boolean;
  };
  if (!orderGid || !/^gid:\/\/shopify\/Order\/\d+$/.test(String(orderGid).trim())) {
    res.status(400).json({ error: 'Valid Shopify order ID (gid://shopify/Order/...) is required.' });
    return;
  }
  const cleanCn = String(trackingNumber || '').trim();
  if (cleanCn.length < 3) {
    res.status(400).json({ error: 'Enter a valid TCS tracking number (CN).' });
    return;
  }
  try {
    const fulfillment = await createShopifyFulfillmentWithTracking({
      orderGid: String(orderGid).trim(),
      trackingNumber: cleanCn,
      trackingCompany: String(trackingCompany || 'TCS').trim().slice(0, 40),
      trackingUrl: trackingUrl ? String(trackingUrl).trim() : undefined,
      notifyCustomer: notifyCustomer !== false,
    });
    res.json({ ok: true, fulfillment });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to create Shopify fulfillment.',
    });
  }
});

app.post('/api/shopify/variants/update', requireAnyAdmin, async (req, res) => {
  const { variantGid, price, compareAtPrice, productGid } = req.body as {
    productGid?: string;
    variantGid?: string;
    price?: number;
    compareAtPrice?: number | null;
  };
  if (
    !productGid ||
    !/^gid:\/\/shopify\/Product\/\d+$/.test(String(productGid).trim()) ||
    !variantGid ||
    !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(String(variantGid).trim())
  ) {
    res.status(400).json({ error: 'Valid Shopify product and variant IDs are required.' });
    return;
  }
  const numPrice = Number(price);
  if (!Number.isFinite(numPrice) || numPrice <= 0) {
    res.status(400).json({ error: 'Enter a valid positive PKR price.' });
    return;
  }
  try {
    const mutation = `
      mutation UpdateVariantPrice($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants { id price compareAtPrice }
          userErrors { field message }
        }
      }
    `;
    const variantInput: Record<string, unknown> = {
      id: String(variantGid).trim(),
      price: String(Math.round(numPrice)),
    };
    if (compareAtPrice !== undefined && compareAtPrice !== null && Number(compareAtPrice) > 0) {
      variantInput.compareAtPrice = String(Math.round(Number(compareAtPrice)));
    }
    const result = await shopifyAdminGraphql<{
      productVariantsBulkUpdate?: {
        productVariants?: unknown[];
        userErrors?: Array<{ message: string }>;
      };
    }>(mutation, { productId: String(productGid).trim(), variants: [variantInput] });

    const errs = result.productVariantsBulkUpdate?.userErrors || [];
    if (errs.length > 0) {
      res.status(400).json({ error: errs.map((e) => e.message).join('; ') });
      return;
    }
    res.json({ ok: true, variants: result.productVariantsBulkUpdate?.productVariants || [] });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to update Shopify variant price.',
    });
  }
});

app.post('/api/shopify/discounts', requireAnyAdmin, async (req, res) => {
  const { code, title, type, value } = req.body as {
    code?: string;
    title?: string;
    type?: 'percentage' | 'fixed';
    value?: number;
  };
  if (!code) {
    res.status(400).json({ error: 'Discount code is required.' });
    return;
  }
  try {
    const discount = await createShopifyDiscountCode({
      code: String(code),
      title: String(title || code),
      type: type === 'fixed' ? 'fixed' : 'percentage',
      value: Number(value),
    });
    res.status(201).json({ ok: true, discount });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to create discount code.',
    });
  }
});

app.post('/api/shopify/sync-catalog', requireAnyAdmin, async (req, res) => {
  try {
    const cfg = getShopifyServerConfig();
    if (!cfg.adminConfigured) {
      res.status(400).json({
        error: 'Optional Express Admin API is not configured. Add SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_ACCESS_TOKEN on the server to use direct catalog sync.',
      });
      return;
    }

    const origin = resolvePublicOrigin(req);
    const localRows = hydrateProducts(
      db
        .prepare(
          `SELECT p.*, c.name as category_name, c.slug as category_slug
           FROM products p JOIN categories c ON c.id = p.category_id
           WHERE p.is_sample = 0
           ORDER BY p.id ASC`
        )
        .all() as Record<string, unknown>[]
    ) as unknown as ExportableCatalogProduct[];

    const existingHandles = new Set<string>();
    const existingSkus = new Set<string>();
    let cursor: string | null = null;
    for (let page = 0; page < 4; page += 1) {
      const existingRes: {
        products?: {
          pageInfo?: { hasNextPage: boolean; endCursor: string | null };
          edges: Array<{
            node: {
              handle: string;
              variants?: { edges: Array<{ node: { sku?: string | null } }> };
            };
          }>;
        };
      } = await shopifyAdminGraphql(
        `query ExistingProducts($after: String) {
          products(first: 250, after: $after) {
            pageInfo { hasNextPage endCursor }
            edges {
              node {
                handle
                variants(first: 10) { edges { node { sku } } }
              }
            }
          }
        }`,
        { after: cursor }
      );
      for (const edge of existingRes.products?.edges || []) {
        existingHandles.add(edge.node.handle.trim().toLowerCase());
        for (const ve of edge.node.variants?.edges || []) {
          const sku = String(ve.node.sku || '').trim().toLowerCase();
          if (sku) existingSkus.add(sku);
        }
      }
      if (!existingRes.products?.pageInfo?.hasNextPage || !existingRes.products.pageInfo.endCursor) {
        break;
      }
      cursor = existingRes.products.pageInfo.endCursor;
    }

    const seenLocalHandles = new Set<string>();
    const seenLocalSkus = new Set<string>();
    let created = 0;
    let skipped = 0;
    const errors: Array<{ name: string; error: string }> = [];

    for (const p of localRows) {
      if (Number(p.is_sample || 0) === 1) {
        skipped += 1;
        continue;
      }
      const handle = String(p.slug || '').trim().toLowerCase();
      const sku = String(p.sku || '').trim().toLowerCase();
      if (
        !handle ||
        seenLocalHandles.has(handle) ||
        (sku && seenLocalSkus.has(sku)) ||
        existingHandles.has(handle) ||
        (sku && existingSkus.has(sku))
      ) {
        skipped += 1;
        continue;
      }
      seenLocalHandles.add(handle);
      if (sku) seenLocalSkus.add(sku);

      const images = Array.from(
        new Set((p.images || []).map((img) => toAbsoluteAsset(origin, img.image_url)))
      )
        .filter((u) => /^https?:\/\//i.test(u) && !u.includes('localhost') && !u.includes('127.0.0.1'))
        .map((src) => ({ src, alt: p.name }));

      const tags = [p.category_name, p.sub_collection, p.gender, p.color, 'House of Rashid']
        .filter(Boolean)
        .join(', ');

      try {
        await shopifyAdminRest('/products.json', {
          method: 'POST',
          body: {
            product: {
              title: p.name,
              handle,
              body_html: `<p>${escHtml(p.description || p.short_description || p.name)}</p>`,
              vendor: p.brand || 'House of Rashid',
              product_type: p.category_name,
              tags,
              status: 'active',
              variants: [
                {
                  price: String(Math.round(Number(p.price || 0))),
                  compare_at_price:
                    p.old_price && p.old_price > p.price ? String(Math.round(Number(p.old_price))) : null,
                  sku: p.sku || `HR-${p.id}`,
                  inventory_management: 'shopify',
                  inventory_quantity: Math.max(0, Number(p.stock || 0)),
                },
              ],
              ...(images.length > 0 ? { images } : {}),
            },
          },
        });
        existingHandles.add(handle);
        if (sku) existingSkus.add(sku);
        created += 1;
      } catch (err) {
        errors.push({
          name: p.name,
          error: err instanceof Error ? err.message : 'Failed to create product.',
        });
      }
    }

    res.json({ ok: true, created, skipped, errors, total: localRows.length });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Shopify catalog sync failed.',
    });
  }
});

app.get('/api/shopify/export-csv', requireAnyAdmin, (req, res) => {
  const origin = resolvePublicOrigin(req);
  const effectiveOrigin =
    origin.includes('localhost') || origin.includes('127.0.0.1')
      ? 'https://houseofrashid.store'
      : origin;
  const localRows = hydrateProducts(
    db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.is_sample = 0
         ORDER BY p.category_id ASC, p.id ASC`
      )
      .all() as Record<string, unknown>[]
  ) as unknown as ExportableCatalogProduct[];

  const csv = generateShopifyProductsCsv(localRows, effectiveOrigin);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="house-of-rashid-shopify-products.csv"');
  res.send(csv);
});

app.post('/api/shopify/orders/track', async (req, res) => {
  const cfg = getShopifyServerConfig();
  if (!cfg.adminConfigured) {
    res.status(404).json({ error: 'Shopify tracking is not connected yet.' });
    return;
  }
  const orderNumber = String(req.body?.order_number || '').trim();
  const phoneOrEmail = String(req.body?.phone || req.body?.email || '').trim();
  if (!orderNumber || phoneOrEmail.length < 5) {
    res.status(400).json({ error: 'Enter both your order number and phone or email.' });
    return;
  }
  try {
    const result = await trackShopifyOrderSafe(orderNumber, phoneOrEmail);
    if (!result) {
      res.status(404).json({ error: 'No matching Shopify order found for those details.' });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to look up Shopify order.',
    });
  }
});

// ---------- SEO, SITEMAP, ROBOTS & VITE / STATIC MOUNT ----------

interface SitemapProductRow {
  id: number;
  slug: string;
  name: string;
  price: number;
  stock: number;
  short_description: string;
  description: string;
  brand: string;
  sku: string;
  rating_avg: number;
  review_count: number;
  updated_at: string | null;
  category_name: string;
  category_slug: string;
  primary_image: string;
}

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

function resolvePublicOrigin(req: Request): string {
  const configured = (process.env.SITE_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').trim();
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return `${proto}://${host}`;
  }
  if (configured) return configured;
  return host
    ? `${proto}://${host}`
    : 'https://ais-pre-r54eulqjq5af5n67jb5tqe-380120836201.asia-east1.run.app';
}

function toAbsoluteAsset(origin: string, urlOrPath: string): string {
  if (!urlOrPath) {
    return `${origin}/assets/perfumes/sharp-horizon-set.jpg`;
  }
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  return `${origin}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

function getSitemapProducts(): SitemapProductRow[] {
  return db
    .prepare(
      `SELECT p.id, p.slug, p.name, p.price, p.stock, p.short_description, p.description, p.brand, p.sku,
              p.rating_avg, p.review_count, p.updated_at, c.name AS category_name, c.slug AS category_slug,
              COALESCE(
                (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1),
                ''
              ) AS primary_image
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.category_id ASC, p.id ASC`
    )
    .all() as unknown as SitemapProductRow[];
}

app.get('/robots.txt', (req, res) => {
  const origin = resolvePublicOrigin(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /cart\nDisallow: /checkout\nDisallow: /account\nDisallow: /login\nDisallow: /register\n\nSitemap: ${origin}/sitemap.xml\n`
  );
});

function handleSitemapXml(req: Request, res: Response) {
  const origin = resolvePublicOrigin(req);
  const products = getSitemapProducts();
  const today = new Date().toISOString().slice(0, 10);

  const staticRoutes = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/perfumes', priority: '0.9', changefreq: 'daily' },
    { path: '/watches', priority: '0.9', changefreq: 'daily' },
    { path: '/bags', priority: '0.9', changefreq: 'daily' },
    { path: '/decor', priority: '0.9', changefreq: 'daily' },
    { path: '/about', priority: '0.7', changefreq: 'monthly' },
    { path: '/contact', priority: '0.7', changefreq: 'monthly' },
    { path: '/track-order', priority: '0.6', changefreq: 'weekly' },
    { path: '/sitemap', priority: '0.6', changefreq: 'weekly' },
  ];

  const entries: string[] = staticRoutes.map(
    (r) => `  <url>
    <loc>${escXml(`${origin}${r.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  );

  for (const prod of products) {
    const lastmod = (prod.updated_at || today).slice(0, 10);
    const imgUrl = toAbsoluteAsset(origin, prod.primary_image);
    entries.push(`  <url>
    <loc>${escXml(`${origin}/product/${prod.slug}`)}</loc>
    <lastmod>${escXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
    <image:image>
      <image:loc>${escXml(imgUrl)}</image:loc>
      <image:title>${escXml(prod.name)}</image:title>
    </image:image>
  </url>`);
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join('\n')}\n</urlset>\n`
  );
}

app.get('/sitemap.xml', handleSitemapXml);
app.get('/sitemap.mel', handleSitemapXml);

function injectServerSeo(template: string, rawPath: string, origin: string): string {
  const clean =
    rawPath
      .split('?')[0]
      .split('#')[0]
      .replace(/\/+$/, '')
      .replace(/\.html$/i, '') || '/';

  const normalizedPath = clean === '/index' ? '/' : clean === '/track' ? '/track-order' : clean;
  const canonicalUrl = `${origin}${normalizedPath}`;
  const defaultImg = toAbsoluteAsset(
    origin,
    '/assets/perfumes/sharp-horizon-set.jpg'
  );

  let title = 'House of Rashid — Luxury Perfumes, Watches & Bags';
  let description =
    'Shop long-lasting extrait perfumes, precision watches, and leather handbags in Pakistan at House of Rashid. Enjoy free delivery and Cash on Delivery.';
  let robots = 'index, follow, max-image-preview:large';
  let ogType = 'website';
  let image = defaultImg;
  let jsonLd: unknown = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'House of Rashid',
    url: origin,
    image: defaultImg,
    description,
    priceRange: 'PKR 3,599 - PKR 24,999',
    address: { '@type': 'PostalAddress', addressCountry: 'PK' },
  };

  if (normalizedPath === '/perfumes') {
    title = 'Luxury Perfumes in Pakistan — Deep Ember & More | House of Rashid';
    description =
      'Shop long-lasting extrait perfumes for men, women, and unisex patrons in Pakistan. Explore Deep Ember, Sharp Horizon, Roseveil, Prism Dew & Royal Ridge.';
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'House of Rashid Luxury Perfumes',
      url: canonicalUrl,
      description,
    };
  } else if (normalizedPath === '/watches') {
    title = 'Luxury & Dress Watches in Pakistan | House of Rashid Horology';
    description =
      'Discover precision dress, automatic, two-tone gold, ceramic, and silicone watches in Pakistan starting PKR 5,000 with Cash on Delivery.';
    image = toAbsoluteAsset(origin, '/assets/images/showcase-watch-banner.jpg');
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'House of Rashid Watches Collection',
      url: canonicalUrl,
      description,
    };
  } else if (normalizedPath === '/bags') {
    title = 'Designer Leather Handbags & Totes in Pakistan | House of Rashid';
    description =
      'Shop knotted-handle crossbody bags, espresso winged totes, taupe satchels, burgundy tassel bags, and black work totes starting PKR 3,999.';
    image = toAbsoluteAsset(origin, '/assets/bags/knot-handle-navy-bag.jpg');
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'House of Rashid Leather Bags',
      url: canonicalUrl,
      description,
    };
  } else if (normalizedPath === '/decor') {
    title = 'Bespoke Decor & House of Rashid Signature Board | House of Rashid';
    description =
      'Explore bespoke interior decor, illuminated House of Rashid walnut & brass wall boards, marble bakhoor burners, and vanity trays across Pakistan.';
    image = toAbsoluteAsset(origin, '/assets/decor/rashid-board.jpg');
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'House of Rashid Decor Collection',
      url: canonicalUrl,
      description,
    };
  } else if (normalizedPath === '/about') {
    title = 'About House of Rashid — Luxury Perfumes, Watches & Bags Atelier';
    description =
      'Learn about House of Rashid devotion to fine perfumery, precision horology, leathercraft, and 7-day easy returns across Pakistan.';
    image = toAbsoluteAsset(origin, '/assets/images/showcase-about.jpg');
  } else if (normalizedPath === '/contact') {
    title = 'Contact House of Rashid Concierge | Customer Support Pakistan';
    description =
      'Reach House of Rashid for fragrance consultations, gift hampers, WhatsApp support, or order inquiries across Pakistan.';
  } else if (normalizedPath === '/track-order') {
    title = 'Track Your Order | House of Rashid Pakistan';
    description =
      'Check live courier and dispatch updates for your House of Rashid order using your order number and phone number.';
  } else if (normalizedPath === '/sitemap') {
    title = 'HTML Sitemap — All Pages & Products | House of Rashid';
    description =
      'Browse every category, concierge page, and signature perfume, watch, and leather handbag at House of Rashid.';
  } else if (
    ['/cart', '/checkout', '/login', '/register', '/account', '/wishlist', '/admin'].includes(
      normalizedPath
    )
  ) {
    robots = 'noindex, nofollow';
    title = `${normalizedPath.slice(1).charAt(0).toUpperCase() + normalizedPath.slice(2)} | House of Rashid`;
  } else if (normalizedPath.startsWith('/product/')) {
    const slug = decodeURIComponent(normalizedPath.slice('/product/'.length)).trim();
    const row = db
      .prepare(
        `SELECT p.id, p.slug, p.name, p.price, p.stock, p.short_description, p.description, p.brand, p.sku,
                p.rating_avg, p.review_count, p.updated_at, c.name AS category_name, c.slug AS category_slug,
                COALESCE(
                  (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1),
                  ''
                ) AS primary_image
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.slug = ?
         LIMIT 1`
      )
      .get(slug) as unknown as SitemapProductRow | undefined;

    if (row) {
      title = `${row.name} (${row.category_name}) | House of Rashid`;
      description = `${row.short_description} Now PKR ${Math.round(row.price).toLocaleString('en-PK')} with free shipping and Cash on Delivery across Pakistan.`.slice(
        0,
        160
      );
      ogType = 'product';
      image = toAbsoluteAsset(origin, row.primary_image);
      const imgs = (
        db
          .prepare('SELECT image_url FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
          .all(row.id) as unknown as Array<{ image_url: string }>
      ).map((i) => toAbsoluteAsset(origin, i.image_url));

      jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: row.name,
          image: imgs.length > 0 ? imgs : [image],
          description: row.description || row.short_description,
          sku: row.sku,
          brand: { '@type': 'Brand', name: row.brand || 'House of Rashid' },
          category: row.category_name,
          offers: {
            '@type': 'Offer',
            url: canonicalUrl,
            priceCurrency: 'PKR',
            price: Math.round(row.price),
            availability: row.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
          ...(row.review_count > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: Number(row.rating_avg || 4.9).toFixed(1),
                  reviewCount: row.review_count,
                },
              }
            : {}),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: row.category_name, item: `${origin}/${row.category_slug}` },
            { '@type': 'ListItem', position: 3, name: row.name, item: canonicalUrl },
          ],
        },
      ];
    }
  }

  const headBlock = `    <title>${escHtml(title)}</title>
    <meta name="description" content="${escHtml(description)}" />
    <meta name="robots" content="${escHtml(robots)}" />
    <link rel="canonical" href="${escHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="House of Rashid" />
    <meta property="og:locale" content="en_PK" />
    <meta property="og:type" content="${escHtml(ogType)}" />
    <meta property="og:title" content="${escHtml(title)}" />
    <meta property="og:description" content="${escHtml(description)}" />
    <meta property="og:url" content="${escHtml(canonicalUrl)}" />
    <meta property="og:image" content="${escHtml(image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escHtml(title)}" />
    <meta name="twitter:description" content="${escHtml(description)}" />
    <meta name="twitter:image" content="${escHtml(image)}" />
    <script id="hr-jsonld" type="application/ld+json">${JSON.stringify(jsonLd)}</script>`;

  let html = template;
  const titleMatch = html.match(/<title>[\s\S]*?<\/title>/i);
  if (!titleMatch) return html;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, headBlock);
  const blockStart = html.indexOf(headBlock);
  const blockEnd = blockStart + headBlock.length;
  const headEnd = html.indexOf('</head>');
  if (blockStart !== -1 && headEnd !== -1) {
    let tailHead = html.slice(blockEnd, headEnd);
    const stripPatterns = [
      /<meta\s+name="description"[^>]*>\s*/gi,
      /<meta\s+name="robots"[^>]*>\s*/gi,
      /<link\s+rel="canonical"[^>]*>\s*/gi,
      /<meta\s+property="og:[^"]*"[^>]*>\s*/gi,
      /<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi,
      /<script\s+id="hr-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi,
    ];
    for (const pat of stripPatterns) {
      tailHead = tailHead.replace(pat, '');
    }
    html = html.slice(0, blockEnd) + '\n' + tailHead + html.slice(headEnd);
  }
  return html;
}

const PORT = 3000;

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve('dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true })
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      })
    );
    const prodTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const origin = resolvePublicOrigin(req);
      const html = injectServerSeo(prodTemplate, req.path, origin);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(html);
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const ext = path.extname(req.path).toLowerCase();
      if (ext && ext !== '.html') {
        next();
        return;
      }
      try {
        const rawTemplate = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const origin = resolvePublicOrigin(req);
        const html = injectServerSeo(transformed, req.path, origin);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`House of Rashid preview server listening on http://localhost:${PORT}`);
  });
}

startServer();

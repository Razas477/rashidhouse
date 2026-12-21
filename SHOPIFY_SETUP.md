# House of Rashid — Headless Shopify, Vercel & GoDaddy Setup Guide

## Architecture
- **Frontend**: Existing React + Vite + TypeScript app hosted on **Vercel** at `https://houseofrashid.store` (exact approved design preserved — NOT a Liquid theme).
- **E-commerce Backend**: **Shopify** via Storefront GraphQL API (`2026-10`) for products, collections, variants, search, cart, discount codes, and Shopify-hosted checkout.
- **Customer Accounts**: Official Shopify Customer Accounts discovered via:
  - `https://<your-store>.myshopify.com/.well-known/openid-configuration`
  - `https://<your-store>.myshopify.com/.well-known/customer-account-api`
  *(A full in-app OAuth PKCE flow also requires registering a Headless Customer Account Client ID and callback URI `https://houseofrashid.store/...` inside Shopify Admin → Headless → Customer Account API.)*
- **Shopify Admin**: Source of truth for products, images, prices, inventory, collections, orders, discounts, customers, shipping, payments, and fulfillment.
- **Security**:
  - Only the **public** Storefront API token is exposed via `VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN`, and it is sent exclusively to `https://<store>.myshopify.com/api/2026-10/graphql.json`.
  - No private token, Admin API token, or webhook secret is ever placed in frontend code or `VITE_*` variables.

## 1. Shopify Storefront & Catalog Import Setup
1. **Export clean product CSV** (demo entries and duplicates excluded):
   - Open `/admin` → **Shopify** tab → **Download Products CSV** (or `GET /api/shopify/export-csv` if running the Express server).
   - Both exporters automatically exclude sample/demo products (`is_sample = 1`) and deduplicate by normalized **Handle** (`slug`) and **SKU**, and skip duplicate image URLs.
   - Before importing, verify the CSV contains only approved House of Rashid products and ensure image URLs resolve publicly over `https://houseofrashid.store`.
   - Import in Shopify Admin → **Products → Import**. If re-importing an updated CSV, check **Overwrite products with matching handles** so Shopify updates existing products instead of creating duplicates.
2. **Create collections** matching your category handles (`perfumes`, `watches`, `bags`, `decor`) in Shopify Admin → **Products → Collections** and publish them to the **Headless** channel.
3. **Storefront API (Headless channel)**:
   - Copy your **Public access token** (NOT the Private access token).
   - Enable minimum permissions: `unauthenticated_read_product_listings`, `unauthenticated_read_product_inventory`, `unauthenticated_read_checkouts`, `unauthenticated_write_checkouts`, `unauthenticated_read_collection_listings`.
   - **Important**: Rotate the private access token (`shpat_...`) in Shopify Admin immediately if it was ever exposed or shared in a screenshot.
4. **Optional Express Backend (NOT required for Vercel Storefront)**:
   - The React storefront works completely on Vercel using **only** the public Storefront API (`VITE_SHOPIFY_*`).
   - Do **not** configure `SHOPIFY_ADMIN_ACCESS_TOKEN` or `SHOPIFY_WEBHOOK_SECRET` unless you are hosting the optional Express server (`server.ts`) for `/api/shopify/overview`, `/api/shopify/sync-catalog`, `/api/shopify/orders/fulfill` (uses `fulfillmentCreate` with `FulfillmentInput`), `/api/shopify/orders/track`, `/api/shopify/discounts`, or HMAC-verified webhooks (`/api/shopify/webhooks/:topic`).
   - If you do enable the optional Express server, create a Custom App under **Settings → Apps and sales channels → Develop apps** with scopes: `read_products`, `write_products`, `read_inventory`, `write_inventory`, `read_orders`, `write_orders`, `read_assigned_fulfillment_orders`, `write_merchant_managed_fulfillment_orders`, `read_customers`, `read_discounts`, `write_discounts`.

## 2. Vercel Deployment Configuration
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Configured in `vercel.json` so refreshing `/perfumes`, `/product/...`, `/cart`, `/track-order`, `/admin`, etc. works cleanly.
- **Required Environment Variables** (Vercel → Project → Settings → Environment Variables):
  ```env
  VITE_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
  VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN=your_public_storefront_token
  VITE_SHOPIFY_API_VERSION=2026-10
  VITE_SHOPIFY_CUSTOMER_ACCOUNT_URL=https://your-store.myshopify.com/account
  ```
  *(Leave `SHOPIFY_ADMIN_ACCESS_TOKEN` and `SHOPIFY_WEBHOOK_SECRET` unset on Vercel unless running a separate Node/Express backend server.)*

## 3. GoDaddy DNS Records (for `houseofrashid.store` → Vercel)
In Vercel → **Project → Settings → Domains**, add `houseofrashid.store` and `www.houseofrashid.store`. Standard GoDaddy DNS records are:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| `A` | `@` | `76.76.21.21` | Default / 1 Hour |
| `CNAME` | `www` | `cname.vercel-dns.com` | Default / 1 Hour |

*(Verify the exact IP/CNAME values shown in your Vercel Domains dashboard before saving in GoDaddy. Keep Shopify on `*.myshopify.com` or an optional subdomain like `checkout.houseofrashid.store` — do NOT point `@` to Shopify.)*

## 4. Native Shopify Checkout, Customer Accounts & TCS Preservation
- **Checkout**: Customer Cart Checkout, Cart Drawer Checkout, and Product **Buy Now** redirect directly to Shopify's official hosted `checkoutUrl` returned by the Storefront API (`2026-10`). Customer-facing calls to `createShopifyCodOrder` have been removed.
- **Payment & Shipping**: Configure **Cash on Delivery (COD)** inside Shopify Admin → **Settings → Payments → Manual payment methods**, and configure the flat **PKR 300** Pakistan shipping rate inside Shopify Admin → **Settings → Shipping and delivery → General shipping rates**. Do not hardcode conflicting totals on the storefront.
- **Customer Login & Google Sign-In**: Enable Shopify's official **Customer Accounts** (and Google Sign-In inside Shopify Admin → **Settings → Customer accounts**). Set `VITE_SHOPIFY_CUSTOMER_ACCOUNT_URL` in Vercel to your official Shopify Customer Account URL (and optionally `VITE_SHOPIFY_CUSTOMER_ORDERS_URL` if using a dedicated `/orders` path). If `VITE_SHOPIFY_CUSTOMER_ORDERS_URL` is omitted, **Orders** opens `VITE_SHOPIFY_CUSTOMER_ACCOUNT_URL` to avoid 404s on classic `/account` stores.
- **Return to Store (`https://houseofrashid.store`)**: Shopify's Storefront API `cartCreate` mutation does **not** accept a `returnUrl` or `continueShoppingUrl`. Because `houseofrashid.store` points to Vercel (GoDaddy DNS), Shopify's **Return to store / Continue shopping** link points to the Shopify Online Store primary domain by default. Safest configuration options:
  1. Keep your `@` and `www` DNS records pointed to Vercel (do **not** repoint root DNS to Shopify).
  2. In Shopify Admin → **Online Store → Themes**, configure a minimal Online Store redirect / storefront banner pointing visitors back to `https://houseofrashid.store`.
  3. Configure **Checkout branding / Order status page** links to point customers back to `https://houseofrashid.store` as permitted by your Shopify plan.
  4. *(Optional, with explicit approval only)* Connect a subdomain such as `checkout.houseofrashid.store` in Shopify Domains while keeping `houseofrashid.store` on Vercel.
- **Firebase & TCS Preserved**: Firebase Auth, Firestore, the Admin Dashboard (`/admin`), and `functions/src/index.ts` (including `bookTcsShipment` and manual TCS booking) remain intact and untouched.

## 5. Firebase Google Sign-In Gate + My Orders Attribution (`worker/`)
Firebase Authentication remains the **primary** customer login (no Shopify Multipass required — compatible with Shopify Basic):
1. Clicking **Checkout** or **Buy Now** triggers Firebase Google Sign-In directly inside the click handler if the shopper is not signed in.
2. When `VITE_ORDER_CLAIM_WORKER_URL` is configured, the frontend sends the verified Firebase ID token to `POST /checkout-claim`, which stores a one-time opaque nonce in Firestore `checkoutClaims/{claimId}` (default-deny to clients) and attaches `hr_claim_id` + prefilled `buyerIdentity.email` to the Shopify cart before redirecting to `checkoutUrl`.
3. Shopify sends HMAC-signed webhooks (`orders/create`, `orders/updated`, `fulfillments/create`, `fulfillments/update`) to `POST /webhooks/shopify`, which verifies `X-Shopify-Hmac-Sha256`, consumes the claim atomically, and mirrors orders into Firestore `orders/shopify_<id>` (never overwriting existing `userId` or manual TCS booking fields).
4. **My Orders** (`/account`) reads strictly from Firestore `orders` filtered by `where('userId', '==', auth.uid)` (enforced by `firestore.rules`).

### Deploy the Cloudflare Worker (Free Plan — Firebase Spark Compatible)
```bash
cd worker && npm install
npx wrangler login
npx wrangler secret put SHOPIFY_WEBHOOK_SECRET
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON
npx wrangler deploy
```
Then set `VITE_ORDER_CLAIM_WORKER_URL=https://<worker-name>.<subdomain>.workers.dev` in Vercel and register `orders/create`, `orders/updated`, `fulfillments/create`, and `fulfillments/update` in Shopify Admin → **Settings → Notifications → Webhooks** pointing to `https://<worker-name>.<subdomain>.workers.dev/webhooks/shopify`.

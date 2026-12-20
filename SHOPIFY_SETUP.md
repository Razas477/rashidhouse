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


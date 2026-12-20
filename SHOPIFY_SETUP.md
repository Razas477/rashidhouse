# House of Rashid — Headless Shopify, Vercel & GoDaddy Setup Guide

## Architecture
- **Frontend**: Existing React + Vite + TypeScript app hosted on **Vercel** at `https://houseofrashid.store` (exact approved design preserved — NOT a Liquid theme).
- **E-commerce Backend**: **Shopify** via Storefront GraphQL API (products, collections, variants, search, cart, discount codes, hosted checkout, official customer accounts).
- **Shopify Admin**: Source of truth for products, images, prices, inventory, collections, orders, discounts, customers, shipping, payments, and fulfillment.
- **Security**: Private Admin API tokens and webhook secrets stay strictly server-side (`process.env`). Only public Storefront API credentials use `VITE_*`.

## 1. Shopify Storefront & Admin API Setup
1. **Import existing products**: Open `/admin` → **Shopify** tab → **Download Products CSV**, then import it in Shopify Admin → **Products → Import**.
2. **Create collections** matching your category handles (`perfumes`, `watches`, `bags`, `decor`) in Shopify Admin → **Products → Collections** and publish them to the **Headless** channel.
3. **Storefront API (Headless channel)**:
   - Copy your **Public access token** (NOT the Private access token).
   - Enable permissions: `unauthenticated_read_product_listings`, `unauthenticated_read_product_inventory`, `unauthenticated_read_checkouts`, `unauthenticated_write_checkouts`, `unauthenticated_read_collection_listings`.
   - **Important**: Rotate the private access token (`shpat_...`) if it was ever shared in a screenshot.
4. **Admin API (Optional, server-only for TCS fulfillment sync & webhooks)**:
   - Create a Custom App under **Settings → Apps and sales channels → Develop apps**.
   - Scopes: `read_products`, `write_products`, `read_inventory`, `write_inventory`, `read_orders`, `write_orders`, `read_assigned_fulfillment_orders`, `write_merchant_managed_fulfillment_orders`, `read_customers`, `read_discounts`, `write_discounts`.

## 2. Vercel Deployment Configuration
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Already configured in `vercel.json` so refreshing `/perfumes`, `/product/...`, `/cart`, `/track-order`, `/admin`, etc. works cleanly.
- **Environment Variables** (Vercel → Project → Settings → Environment Variables):
  ```env
  VITE_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
  VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN=your_public_storefront_token
  VITE_SHOPIFY_API_VERSION=2025-01
  VITE_SHOPIFY_CUSTOMER_ACCOUNT_URL=https://your-store.myshopify.com/account
  ```
  *(If also deploying an Express/Node server for Admin API features, add server-only secrets `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ADMIN_ACCESS_TOKEN`, `SHOPIFY_API_VERSION`, and `SHOPIFY_WEBHOOK_SECRET` on the server — NEVER prefixed with `VITE_`.)*

## 3. GoDaddy DNS Records (for `houseofrashid.store` → Vercel)
In Vercel → **Project → Settings → Domains**, add `houseofrashid.store` and `www.houseofrashid.store`. Vercel displays your exact required DNS records; standard GoDaddy settings are:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| `A` | `@` | `76.76.21.21` | Default / 1 Hour |
| `CNAME` | `www` | `cname.vercel-dns.com` | Default / 1 Hour |

*(Verify the exact IP/CNAME values shown in your Vercel Domains dashboard before saving in GoDaddy. Do NOT point the root `@` domain to Shopify's IP — Shopify stays on `*.myshopify.com` or optionally `checkout.houseofrashid.store`.)*

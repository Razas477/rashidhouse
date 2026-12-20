import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  ShoppingBag,
  Tag,
  Truck,
  AlertCircle,
} from 'lucide-react';
import type { Product } from '../types';
import { formatPKR, getAdminToken } from '../lib/api';
import {
  filterShopifyExportableProducts,
  isShopifyStorefrontConfigured,
  SHOPIFY_API_VERSION_DEFAULT,
  triggerShopifyCsvDownload,
} from '../lib/shopify';

interface ShopifyStatus {
  storefrontConfigured: boolean;
  adminConfigured: boolean;
  webhookConfigured: boolean;
  storeDomain: string | null;
  apiVersion: string;
  primaryDomain: string;
}

interface ShopifyOrderNode {
  id: string;
  name: string;
  createdAt: string;
  displayFinancialStatus: string;
  displayFulfillmentStatus: string;
  totalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } };
  customer?: { displayName?: string; email?: string; phone?: string };
  shippingAddress?: { address1?: string; city?: string; province?: string; phone?: string };
  fulfillments?: Array<{
    status?: string;
    trackingInfo?: Array<{ number?: string; company?: string; url?: string }>;
  }>;
  lineItems?: {
    edges: Array<{
      node: {
        title: string;
        quantity: number;
      };
    }>;
  };
}

interface ShopifyProductNode {
  id: string;
  title: string;
  handle: string;
  status: string;
  productType: string;
  totalInventory: number;
  featuredImage?: { url: string } | null;
  variants: {
    edges: Array<{
      node: {
        id: string;
        sku?: string | null;
        price: string;
        compareAtPrice?: string | null;
        inventoryQuantity?: number;
      };
    }>;
  };
}

interface ShopifyCustomerNode {
  id: string;
  displayName: string;
  email?: string;
  phone?: string;
  numberOfOrders: string | number;
  amountSpent?: { amount?: string; currencyCode?: string };
  defaultAddress?: { city?: string };
}

interface ShopifyDiscountNode {
  id: string;
  codeDiscount?: {
    title?: string;
    status?: string;
    asyncUsageCount?: number;
    codes?: { edges: Array<{ node: { code: string } }> };
  };
}

interface ShopifyOverviewPayload {
  configured: boolean;
  status: ShopifyStatus;
  data?: {
    shop?: {
      name: string;
      myshopifyDomain: string;
      currencyCode: string;
      primaryDomain?: { url?: string; host?: string };
    };
    productsCount?: { count: number };
    ordersCount?: { count: number };
    customersCount?: { count: number };
    orders?: { edges: Array<{ node: ShopifyOrderNode }> };
    products?: { edges: Array<{ node: ShopifyProductNode }> };
    customers?: { edges: Array<{ node: ShopifyCustomerNode }> };
    codeDiscountNodes?: { edges: Array<{ node: ShopifyDiscountNode }> };
  };
}

interface ShopifyAdminPanelProps {
  firebaseUser?: User | null;
  catalogProducts: Product[];
}

export function ShopifyAdminPanel({ firebaseUser, catalogProducts }: ShopifyAdminPanelProps) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<ShopifyOverviewPayload | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [syncing, setSyncing] = useState(false);

  // Fulfillment tracking state
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);

  // Variant price update state
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);

  // Discount creation state
  const [discCode, setDiscCode] = useState('');
  const [discTitle, setDiscTitle] = useState('');
  const [discType, setDiscType] = useState<'percentage' | 'fixed'>('percentage');
  const [discValue, setDiscValue] = useState('10');
  const [creatingDisc, setCreatingDisc] = useState(false);

  const clientStorefrontReady = isShopifyStorefrontConfigured();

  async function buildAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const localToken = getAdminToken();
    if (localToken) {
      headers.Authorization = `Bearer ${localToken}`;
    } else if (firebaseUser) {
      const idToken = await firebaseUser.getIdToken();
      headers.Authorization = `Bearer ${idToken}`;
    }
    return headers;
  }

  async function loadShopifyOverview() {
    setLoading(true);
    setError('');
    try {
      const headers = await buildAuthHeaders();
      const resp = await fetch('/api/shopify/overview', { headers });
      const json = (await resp.json().catch(() => ({}))) as ShopifyOverviewPayload & {
        error?: string;
      };
      if (!resp.ok) {
        if (resp.status === 404 || resp.status === 405) {
          setOverview({
            configured: false,
            status: {
              storefrontConfigured: clientStorefrontReady,
              adminConfigured: false,
              webhookConfigured: false,
              storeDomain: null,
              apiVersion: SHOPIFY_API_VERSION_DEFAULT,
              primaryDomain: 'houseofrashid.store',
            },
          });
          return;
        }
        throw new Error(json.error || `Unable to load Shopify status (${resp.status})`);
      }
      setOverview(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Shopify endpoint.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadShopifyOverview();
  }, [firebaseUser]);

  async function handleSyncCatalog() {
    setSyncing(true);
    setNotice('');
    setError('');
    try {
      const headers = await buildAuthHeaders();
      const resp = await fetch('/api/shopify/sync-catalog', { method: 'POST', headers });
      const json = (await resp.json().catch(() => ({}))) as {
        created?: number;
        skipped?: number;
        errors?: Array<{ name: string; error: string }>;
        error?: string;
      };
      if (!resp.ok) throw new Error(json.error || 'Catalog sync failed.');
      setNotice(
        `Sync complete: ${json.created || 0} created, ${json.skipped || 0} already existed${
          json.errors && json.errors.length > 0 ? `, ${json.errors.length} failed` : ''
        }.`
      );
      await loadShopifyOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catalog sync failed.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleFulfillOrder(orderGid: string, orderName: string) {
    const cn = (trackingInputs[orderGid] || '').trim();
    if (cn.length < 3) {
      setError(`Enter a valid TCS tracking number (CN) for ${orderName}.`);
      return;
    }
    setFulfillingId(orderGid);
    setError('');
    setNotice('');
    try {
      const headers = await buildAuthHeaders();
      const resp = await fetch('/api/shopify/orders/fulfill', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orderGid,
          trackingNumber: cn,
          trackingCompany: 'TCS',
          notifyCustomer: true,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) throw new Error(json.error || 'Failed to add tracking.');
      setNotice(`Order ${orderName} fulfilled in Shopify with TCS CN #${cn}.`);
      setTrackingInputs((prev) => ({ ...prev, [orderGid]: '' }));
      await loadShopifyOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fulfillment failed.');
    } finally {
      setFulfillingId(null);
    }
  }

  async function handleUpdateVariantPrice(productGid: string, variantGid: string, title: string) {
    const nextPrice = Number(priceDrafts[variantGid]);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      setError('Enter a valid positive PKR price.');
      return;
    }
    setSavingVariantId(variantGid);
    setError('');
    setNotice('');
    try {
      const headers = await buildAuthHeaders();
      const resp = await fetch('/api/shopify/variants/update', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productGid, variantGid, price: nextPrice }),
      });
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) throw new Error(json.error || 'Price update failed.');
      setNotice(`Updated "${title}" price in Shopify to ${formatPKR(nextPrice)}.`);
      await loadShopifyOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Price update failed.');
    } finally {
      setSavingVariantId(null);
    }
  }

  async function handleCreateDiscount(e: FormEvent) {
    e.preventDefault();
    setCreatingDisc(true);
    setError('');
    setNotice('');
    try {
      const headers = await buildAuthHeaders();
      const resp = await fetch('/api/shopify/discounts', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          code: discCode,
          title: discTitle || discCode,
          type: discType,
          value: Number(discValue),
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) throw new Error(json.error || 'Could not create discount code.');
      setNotice(`Discount code "${discCode.trim().toUpperCase()}" created in Shopify.`);
      setDiscCode('');
      setDiscTitle('');
      await loadShopifyOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discount creation failed.');
    } finally {
      setCreatingDisc(false);
    }
  }

  const orders = (overview?.data?.orders?.edges || []).map((e) => e.node);
  const products = (overview?.data?.products?.edges || []).map((e) => e.node);
  const customers = (overview?.data?.customers?.edges || []).map((e) => e.node);
  const discounts = (overview?.data?.codeDiscountNodes?.edges || []).map((e) => e.node);
  const shopDomain = overview?.data?.shop?.myshopifyDomain || overview?.status.storeDomain;
  const exportableSummary = filterShopifyExportableProducts(catalogProducts);

  function handleDownloadCleanCsv() {
    const res = triggerShopifyCsvDownload(catalogProducts);
    const notes: string[] = [];
    if (res.skippedSample > 0) notes.push(`${res.skippedSample} demo skipped`);
    if (res.skippedDuplicate > 0) notes.push(`${res.skippedDuplicate} duplicate skipped`);
    setNotice(
      `Exported ${res.exportedCount} clean catalog products${
        notes.length > 0 ? ` (${notes.join(', ')})` : ''
      }. When re-importing in Shopify Admin, enable "Overwrite products with matching handles".`
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Connection Status */}
      <div className="bg-white border border-[#130D0A]/10 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019] flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Headless Shopify Suite · houseofrashid.store</span>
            </p>
            <h2 className="font-serif text-2xl font-semibold">Shopify Integration Hub</h2>
            <p className="text-xs text-[#130D0A]/65 max-w-2xl">
              Manage your Shopify catalog, live orders, TCS fulfillment tracking, customer directory, and discount codes while keeping the exact House of Rashid storefront design.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadCleanCsv}
              className="px-4 py-2 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#DFBA7C]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Products CSV ({exportableSummary.products.length})</span>
            </button>
            <button
              type="button"
              onClick={loadShopifyOverview}
              disabled={loading}
              className="px-3.5 py-2 border border-[#130D0A]/20 bg-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#F7F0E6] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {shopDomain && (
              <a
                href={`https://${shopDomain}/admin`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#130D0A] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#2a1e18]"
              >
                <span>Open Shopify Admin</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Status Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="border border-[#130D0A]/10 p-3.5 flex items-center gap-2.5 bg-[#FAF5EE]">
            {clientStorefrontReady || overview?.status.storefrontConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <div>
              <p className="font-semibold uppercase tracking-wider">Storefront API (Cart &amp; Checkout)</p>
              <p className="text-[#130D0A]/65">
                {clientStorefrontReady || overview?.status.storefrontConfigured
                  ? 'Connected — Live catalog & checkout'
                  : 'Pending VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN'}
              </p>
            </div>
          </div>
          <div className="border border-[#130D0A]/10 p-3.5 flex items-center gap-2.5 bg-[#FAF5EE]">
            {overview?.configured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <div>
              <p className="font-semibold uppercase tracking-wider">Admin API (Optional Server Sync)</p>
              <p className="text-[#130D0A]/65">
                {overview?.configured
                  ? `Connected to ${shopDomain}`
                  : 'Optional — Express server only'}
              </p>
            </div>
          </div>
          <div className="border border-[#130D0A]/10 p-3.5 flex items-center gap-2.5 bg-[#FAF5EE]">
            {overview?.status.webhookConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <div>
              <p className="font-semibold uppercase tracking-wider">Order Webhooks (Optional HMAC)</p>
              <p className="text-[#130D0A]/65">
                {overview?.status.webhookConfigured
                  ? 'Secret configured'
                  : 'Optional — Express server only'}
              </p>
            </div>
          </div>
        </div>

        {notice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 text-xs">
            {notice}
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-2.5 text-xs">
            {error}
          </div>
        )}
      </div>

      {/* Not Connected Setup Checklist */}
      {!loading && !overview?.configured && (
        <div className="bg-[#130D0A] text-[#F7F0E6] border border-[#C49A59]/50 p-6 space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-[#C49A59]">
            Ready to Connect — houseofrashid.store
          </p>
          <p className="text-sm text-[#F7F0E6]/85 max-w-3xl leading-relaxed">
            All Shopify integration routes, cart/checkout sync, TCS fulfillment tracking sync, HMAC-verified webhooks, and CSV exporter are installed. Once you finish your Shopify store setup, add these environment variables in your host (Vercel / server settings):
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white/5 border border-white/10 p-4 space-y-1.5 font-mono">
              <p className="text-[#C49A59] font-sans font-semibold uppercase tracking-wider mb-1">
                Required on Vercel (Public Storefront API)
              </p>
              <p>VITE_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com</p>
              <p>VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN=&lt;public-storefront-token&gt;</p>
              <p>VITE_SHOPIFY_API_VERSION={SHOPIFY_API_VERSION_DEFAULT}</p>
              <p>VITE_SHOPIFY_CUSTOMER_ACCOUNT_URL=https://your-store.myshopify.com/account</p>
            </div>
            <div className="bg-white/5 border border-white/10 p-4 space-y-1.5 font-mono">
              <p className="text-[#C49A59] font-sans font-semibold uppercase tracking-wider mb-1">
                Optional — Express Server Only (NEVER prefix with VITE_)
              </p>
              <p>SHOPIFY_STORE_DOMAIN=your-store.myshopify.com</p>
              <p>SHOPIFY_API_VERSION={SHOPIFY_API_VERSION_DEFAULT}</p>
              <p>SHOPIFY_ADMIN_ACCESS_TOKEN=&lt;optional-server-only-token&gt;</p>
              <p>SHOPIFY_WEBHOOK_SECRET=&lt;optional-webhook-secret&gt;</p>
            </div>
          </div>
          <p className="text-xs text-[#F7F0E6]/70">
            Customer Account API discovery uses <code className="text-[#C49A59]">/.well-known/openid-configuration</code> and <code className="text-[#C49A59]">/.well-known/customer-account-api</code> on your Shopify store domain.
          </p>
          <p className="text-xs text-[#F7F0E6]/70">
            Tip: Click <strong>Download Products CSV</strong> above to export {exportableSummary.products.length} clean House of Rashid products (demo entries and duplicate handles/SKUs are excluded automatically) for Shopify Admin → Products → Import.
          </p>
        </div>
      )}

      {/* Live Shopify Dashboard when Admin API is connected */}
      {overview?.configured && overview.data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            {[
              { label: 'Shopify Products', val: String(overview.data.productsCount?.count ?? products.length) },
              { label: 'Shopify Orders', val: String(overview.data.ordersCount?.count ?? orders.length) },
              { label: 'Shopify Customers', val: String(overview.data.customersCount?.count ?? customers.length) },
              {
                label: 'Unfulfilled Orders',
                val: String(
                  orders.filter((o) => o.displayFulfillmentStatus === 'UNFULFILLED').length
                ),
              },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#130D0A]/10 p-5">
                <p className="text-xs uppercase tracking-wider text-[#130D0A]/60">{kpi.label}</p>
                <p className="font-serif text-2xl font-bold mt-2 tabular-nums">{kpi.val}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncCatalog}
              className="px-5 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50"
            >
              {syncing
                ? 'Syncing Catalog to Shopify...'
                : 'Push Missing House of Rashid Products to Shopify'}
            </button>
          </div>

          {/* Orders & TCS Fulfillment Sync */}
          <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-semibold">
                Shopify Orders &amp; TCS Fulfillment Tracking
              </h3>
              <p className="text-xs text-[#130D0A]/60">
                Attach a TCS tracking CN to automatically mark the order fulfilled &amp; notify the customer.
              </p>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-[#130D0A]/60">No Shopify orders yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => {
                  const existingTracking = o.fulfillments
                    ?.flatMap((f) => f.trackingInfo || [])
                    .find((t) => Boolean(t.number));
                  return (
                    <div key={o.id} className="border border-[#130D0A]/10 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold tabular-nums">{o.name}</span>
                          <span className="text-xs px-2 py-0.5 border border-[#130D0A]/15 bg-[#FAF5EE] uppercase">
                            {o.displayFinancialStatus}
                          </span>
                          <span className="text-xs px-2 py-0.5 border border-[#130D0A]/15 bg-white uppercase">
                            {o.displayFulfillmentStatus}
                          </span>
                        </div>
                        <p className="text-xs text-[#130D0A]/65">
                          {o.customer?.displayName || 'Guest'} · {o.shippingAddress?.city || 'Pakistan'} ·{' '}
                          <strong className="text-[#130D0A]">
                            {formatPKR(Number(o.totalPriceSet?.shopMoney?.amount || 0))}
                          </strong>
                        </p>
                      </div>

                      {existingTracking?.number ? (
                        <a
                          href={
                            existingTracking.url && /^https:\/\//i.test(existingTracking.url)
                              ? existingTracking.url
                              : `https://www.tcsexpress.com/track/${encodeURIComponent(existingTracking.number)}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 border border-[#C49A59] bg-[#FAF5EE] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>
                            {existingTracking.company || 'TCS'} CN #{existingTracking.number}
                          </span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="TCS CN #"
                            value={trackingInputs[o.id] || ''}
                            onChange={(e) =>
                              setTrackingInputs((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            className="border border-[#130D0A]/20 px-2.5 py-1.5 text-xs w-36"
                          />
                          <button
                            type="button"
                            disabled={fulfillingId === o.id}
                            onClick={() => handleFulfillOrder(o.id, o.name)}
                            className="px-3 py-1.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-50"
                          >
                            {fulfillingId === o.id ? 'Fulfilling...' : 'Fulfill & Track'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Inventory & Price Quick Management */}
          <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold">Shopify Products &amp; Inventory</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b text-xs uppercase text-[#130D0A]/60">
                  <tr>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Stock</th>
                    <th className="py-2 pr-3">Price (PKR)</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {products.map((p) => {
                    const v = p.variants.edges[0]?.node;
                    const draft = v ? priceDrafts[v.id] ?? v.price : '';
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-medium">{p.title}</td>
                        <td className="py-2.5 pr-3 text-xs text-[#130D0A]/65">{p.productType || '—'}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{p.totalInventory ?? 0}</td>
                        <td className="py-2.5 pr-3">
                          {v && (
                            <input
                              type="number"
                              min={1}
                              value={draft}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({ ...prev, [v.id]: e.target.value }))
                              }
                              className="border border-[#130D0A]/20 px-2 py-1 text-xs w-28 tabular-nums"
                            />
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {v && (
                            <button
                              type="button"
                              disabled={savingVariantId === v.id}
                              onClick={() => handleUpdateVariantPrice(p.id, v.id, p.title)}
                              className="px-3 py-1 bg-[#130D0A] text-[#F7F0E6] text-[11px] font-semibold uppercase tracking-wider disabled:opacity-50"
                            >
                              {savingVariantId === v.id ? 'Saving...' : 'Save Price'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Discounts */}
          <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#4A1019]" />
              <span>Shopify Discount Codes</span>
            </h3>
            <form onSubmit={handleCreateDiscount} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <input
                type="text"
                required
                placeholder="CODE (e.g. RASHID10)"
                value={discCode}
                onChange={(e) => setDiscCode(e.target.value.toUpperCase())}
                className="border border-[#130D0A]/20 px-3 py-2 text-xs uppercase"
              />
              <input
                type="text"
                placeholder="Campaign Title"
                value={discTitle}
                onChange={(e) => setDiscTitle(e.target.value)}
                className="border border-[#130D0A]/20 px-3 py-2 text-xs"
              />
              <select
                value={discType}
                onChange={(e) => setDiscType(e.target.value as 'percentage' | 'fixed')}
                className="border border-[#130D0A]/20 px-3 py-2 text-xs bg-white"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (PKR)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={discValue}
                onChange={(e) => setDiscValue(e.target.value)}
                className="border border-[#130D0A]/20 px-3 py-2 text-xs tabular-nums"
              />
              <button
                type="submit"
                disabled={creatingDisc}
                className="px-4 py-2 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider disabled:opacity-50"
              >
                {creatingDisc ? 'Creating...' : 'Create Code'}
              </button>
            </form>
            {discounts.length > 0 && (
              <div className="divide-y text-xs">
                {discounts.map((d) => {
                  const code = d.codeDiscount?.codes?.edges[0]?.node.code;
                  if (!code) return null;
                  return (
                    <div key={d.id} className="py-2 flex justify-between">
                      <span className="font-semibold">
                        {code} — {d.codeDiscount?.title}
                      </span>
                      <span className="text-[#130D0A]/60">
                        {d.codeDiscount?.status} · Used {d.codeDiscount?.asyncUsageCount || 0}×
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

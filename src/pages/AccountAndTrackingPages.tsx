import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { PackageCheck, LogOut, ShieldCheck } from 'lucide-react';
import type { AppRoute, Order, OrderItem, Product, UserProfile } from '../types';
import { apiFetch, formatPKR, setUserToken } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import {
  registerWithEmail,
  sendFirebasePasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
} from '../firebase';
import {
  ensureUserPrivateProfile,
  fetchUserOrdersFromFirestore,
  trackFirestoreOrder,
  updateUserPrivateProfile,
} from '../lib/firebaseStore';
import { ProductCard } from '../components/ProductCard';

function formatAuthError(err: unknown, fallback: string): string {
  const code =
    typeof (err as { code?: unknown })?.code === 'string'
      ? (err as { code: string }).code
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled in Firebase Console yet. Please use Continue with Google or enable Email/Password in Firebase Authentication.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed. Please try again.';
    default: {
      const msg = err instanceof Error ? err.message : '';
      return msg && !msg.includes('Request failed (404)') ? msg : fallback;
    }
  }
}

interface AuthPagesProps {
  mode: 'login' | 'register';
  onAuthSuccess: (user: UserProfile, token: string) => void;
  navigate: (route: AppRoute) => void;
}

export function AuthPages({ mode, onAuthSuccess, navigate }: AuthPagesProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState<'none' | 'request'>('none');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function buildAndSyncProfile(fbUser: User, extraPhone = '', extraName = ''): Promise<UserProfile> {
    const fallbackProfile: UserProfile = {
      id: 1,
      uid: fbUser.uid,
      full_name: extraName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Patron',
      email: fbUser.email || '',
      phone: extraPhone,
      address: '',
      city: '',
      province: 'Punjab',
    };
    if (!fbUser.emailVerified) {
      return fallbackProfile;
    }
    try {
      const profile = await ensureUserPrivateProfile(fbUser);
      if (extraPhone && !profile.phone) {
        await updateUserPrivateProfile(fbUser.uid, {
          full_name: extraName || profile.full_name,
          phone: extraPhone,
          address: profile.address,
          city: profile.city,
          province: profile.province || 'Punjab',
        }).catch(() => {});
        return { ...profile, full_name: extraName || profile.full_name, phone: extraPhone };
      }
      return profile;
    } catch {
      return fallbackProfile;
    }
  }

  async function handleGoogleLogin() {
    setError('');
    setMessage('');
    setGoogleLoading(true);
    try {
      const fbUser = await signInWithGoogle();
      const profile = await buildAndSyncProfile(fbUser);
      onAuthSuccess(profile, '');
      navigate({ page: 'account' });
    } catch (err) {
      setError(formatAuthError(err, 'Google sign-in failed. Please try again.'));
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const fbUser = await registerWithEmail(fullName.trim(), email.trim(), password);
        const profile = await buildAndSyncProfile(fbUser, phone.trim(), fullName.trim());
        onAuthSuccess(profile, '');
        navigate({ page: 'account' });
      } else {
        const fbUser = await signInWithEmail(email.trim(), password);
        const profile = await buildAndSyncProfile(fbUser);
        onAuthSuccess(profile, '');
        navigate({ page: 'account' });
      }
    } catch (err) {
      setError(
        formatAuthError(
          err,
          mode === 'register'
            ? 'Unable to create your account. Please try again.'
            : 'Unable to sign in. Please check your email and password.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      await sendFirebasePasswordReset(email.trim());
      setForgotMode('none');
      setMessage('A password reset link has been sent to your email address. Please check your inbox and spam folder.');
    } catch (err) {
      setError(formatAuthError(err, 'Unable to send password reset email.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#130D0A]/15 p-8 space-y-6">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#4A1019] mb-1">
            House of Rashid Patronage
          </p>
          <h1 className="font-serif text-3xl font-semibold">
            {forgotMode !== 'none'
              ? 'Reset Password'
              : mode === 'register'
              ? 'Create Account'
              : 'Sign In'}
          </h1>
        </div>

        {forgotMode === 'none' && (
          <div className="space-y-4">
            <button
              type="button"
              disabled={googleLoading || submitting}
              onClick={handleGoogleLogin}
              className="w-full py-3 border border-[#130D0A]/25 bg-[#F7F0E6] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:border-[#4A1019] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50"
            >
              <span>{googleLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#130D0A]/45">
              <span className="h-px flex-1 bg-[#130D0A]/15" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-[#130D0A]/15" />
            </div>
          </div>
        )}

        {forgotMode === 'request' ? (
          <form onSubmit={handleForgot} className="space-y-4">
            <p className="text-xs text-[#130D0A]/70">
              Enter your registered email address and we will send you a secure password reset link.
            </p>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered Email Address"
              className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider disabled:opacity-55"
            >
              {submitting ? 'Sending...' : 'Send Reset Link'}
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setForgotMode('none');
              }}
              className="text-xs text-[#130D0A]/70 hover:underline"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {message && <p className="text-xs text-[#4A1019] bg-[#F7F0E6] p-3">{message}</p>}
            {mode === 'register' && (
              <>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="tel"
                  required
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone Number (03XX-XXXXXXX)"
                  className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
                />
              </>
            )}
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full py-3.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11] disabled:opacity-55"
            >
              {submitting
                ? mode === 'register'
                  ? 'Creating Account...'
                  : 'Signing In...'
                : mode === 'register'
                ? 'Create Account'
                : 'Sign In'}
            </button>

            <div className="flex items-center justify-between text-xs pt-2">
              {mode === 'login' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setMessage('');
                      setForgotMode('request');
                    }}
                    className="text-[#4A1019] hover:underline"
                  >
                    Forgot Password?
                  </button>
                  <a
                    href={routeToPath({ page: 'register' })}
                    onClick={(e) => handleLinkClick(e, { page: 'register' }, navigate)}
                    className="text-[#130D0A] font-semibold hover:underline"
                  >
                    Create Account
                  </a>
                </>
              ) : (
                <a
                  href={routeToPath({ page: 'login' })}
                  onClick={(e) => handleLinkClick(e, { page: 'login' }, navigate)}
                  className="text-[#4A1019] font-semibold hover:underline"
                >
                  Already have an account? Sign In
                </a>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface AccountPageProps {
  user: UserProfile | null;
  firebaseUser?: User | null;
  isAdmin?: boolean;
  firestoreSeeded?: boolean;
  onUserUpdated: (user: UserProfile | null) => void;
  navigate: (route: AppRoute) => void;
}

export function AccountPage({
  user,
  firebaseUser,
  isAdmin = false,
  firestoreSeeded,
  onUserUpdated,
  navigate,
}: AccountPageProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [province, setProvince] = useState(user?.province || '');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!user && !firebaseUser) return;

    if (firebaseUser) {
      setFullName(user?.full_name || firebaseUser.displayName || '');
      setPhone(user?.phone || '');
      setAddress(user?.address || '');
      setCity(user?.city || '');
      setProvince(user?.province || 'Punjab');
      if (firebaseUser.emailVerified && firestoreSeeded) {
        fetchUserOrdersFromFirestore(firebaseUser.uid).then(setOrders);
      }
      return;
    }

    if (user && !firebaseUser) {
      apiFetch<{ user: UserProfile; orders: Order[] }>('/api/account/me', { authKind: 'user' })
        .then((res) => {
          setOrders(res.orders);
          setFullName(res.user.full_name);
          setPhone(res.user.phone);
          setAddress(res.user.address || '');
          setCity(res.user.city || '');
          setProvince(res.user.province || '');
        })
        .catch(() => {});
    }
  }, [user, firebaseUser, firestoreSeeded]);

  if (!user && !firebaseUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold">My Account</h1>
        <p className="text-sm text-[#130D0A]/70">
          Sign in with Google or your patron credentials to view your orders, wishlist, and saved address.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={async () => {
              const fbUser = await signInWithGoogle();
              const profile = await ensureUserPrivateProfile(fbUser).catch(() => ({
                id: 1,
                uid: fbUser.uid,
                full_name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Patron',
                email: fbUser.email || '',
                phone: '',
                address: '',
                city: '',
                province: 'Punjab',
              }));
              onUserUpdated(profile);
            }}
            className="px-6 py-3 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C]"
          >
            Sign In with Google
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'login' })}
            className="px-6 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
          >
            Email Sign In
          </button>
        </div>
      </div>
    );
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setSavedMsg('');
    if (firebaseUser && !firebaseUser.emailVerified) {
      setSavedMsg('Please verify your email address using the link we sent you before saving profile details.');
      return;
    }

    if (firebaseUser && firebaseUser.emailVerified) {
      await updateUserPrivateProfile(firebaseUser.uid, {
        full_name: fullName,
        phone,
        address,
        city,
        province,
      });
      onUserUpdated({
        id: user?.id || 1,
        uid: firebaseUser.uid,
        full_name: fullName,
        email: firebaseUser.email || user?.email || '',
        phone,
        address,
        city,
        province,
      });
      setSavedMsg('Profile saved to your private vault.');
      return;
    }

    const res = await apiFetch<{ user: UserProfile }>('/api/account/profile', {
      method: 'PATCH',
      authKind: 'user',
      body: JSON.stringify({ full_name: fullName, phone, address, city, province }),
    });
    onUserUpdated(res.user);
    setSavedMsg('Profile saved.');
  }

  async function logout() {
    if (firebaseUser) {
      await signOutFirebase().catch(() => {});
    } else {
      await apiFetch('/api/auth/logout', { method: 'POST', authKind: 'user' }).catch(() => {});
    }
    setUserToken(null);
    onUserUpdated(null);
    navigate({ page: 'home' });
  }

  const displayName = user?.full_name || firebaseUser?.displayName || 'Patron';

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#130D0A]/10 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019]">
            {isAdmin ? 'Administrator & Patron Portal' : 'Customer Portal'}
          </p>
          <h1 className="font-serif text-3xl font-semibold">Welcome, {displayName}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 self-start">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate({ page: 'admin' })}
              className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] inline-flex items-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Admin Panel</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="px-5 py-2.5 border border-[#130D0A]/25 text-xs font-semibold uppercase tracking-wider hover:bg-white inline-flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form onSubmit={saveProfile} className="lg:col-span-5 bg-white border border-[#130D0A]/10 p-6 space-y-4 h-fit">
          <h2 className="font-serif text-xl font-semibold">Profile Details</h2>
          {firebaseUser && !firebaseUser.emailVerified && (
            <p className="text-xs text-[#4A1019] bg-[#FAF5EE] border border-[#C49A59]/35 px-3 py-2">
              Please verify your email address ({firebaseUser.email}) using the link we sent to unlock saved profile details and order history.
            </p>
          )}
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="w-full border border-[#130D0A]/20 px-3.5 py-2 text-sm"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone"
            className="w-full border border-[#130D0A]/20 px-3.5 py-2 text-sm"
          />
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street Address"
            className="w-full border border-[#130D0A]/20 px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="w-full border border-[#130D0A]/20 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              placeholder="Province"
              className="w-full border border-[#130D0A]/20 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
          >
            Save Profile
          </button>
          {savedMsg && <p className="text-xs text-[#4A1019]">{savedMsg}</p>}
        </form>

        <div className="lg:col-span-7 bg-white border border-[#130D0A]/10 p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold">My Orders ({orders.length})</h2>
          {orders.length === 0 ? (
            <p className="text-sm text-[#130D0A]/65">
              You have not placed any orders linked to this account yet. Orders completed after signing in with Google appear here automatically once confirmed.
            </p>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const trackingUrl =
                  order.shopify_tracking_url && /^https:\/\//i.test(order.shopify_tracking_url)
                    ? order.shopify_tracking_url
                    : order.tcs_tracking_number
                    ? `https://www.tcsexpress.com/track/${encodeURIComponent(order.tcs_tracking_number)}`
                    : null;
                return (
                  <div
                    key={order.docId || order.id}
                    className="border border-[#130D0A]/12 p-4 space-y-3 bg-[#FAF5EE]/35"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-serif font-semibold tabular-nums text-[#130D0A]">
                        {order.order_number || 'Order'}
                      </span>
                      <span className="text-[11px] text-[#4A1019] font-semibold uppercase tracking-wider px-2 py-0.5 bg-[#4A1019]/10">
                        {order.order_status}
                      </span>
                      <span className="font-semibold tabular-nums text-[#130D0A]">
                        {formatPKR(order.total_amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#130D0A]/65">
                      <span>
                        {[
                          order.payment_method,
                          order.payment_status,
                          order.city,
                          order.created_at ? order.created_at.slice(0, 10) : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {order.shopify_fulfillment_status && (
                        <span className="uppercase tracking-wider text-[10px] font-medium">
                          {order.shopify_fulfillment_status.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>

                    {order.items && order.items.length > 0 && (
                      <div className="border-t border-[#130D0A]/10 pt-2 space-y-1">
                        {order.items.map((item) => (
                          <div
                            key={item.docId || item.id}
                            className="flex justify-between gap-2 text-xs text-[#130D0A]/80"
                          >
                            <span className="truncate">
                              {item.product_name} × {item.quantity}
                            </span>
                            {item.line_total > 0 && (
                              <span className="tabular-nums shrink-0 font-medium">
                                {formatPKR(item.line_total)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {(order.tcs_tracking_number || trackingUrl) && (
                      <div className="border-t border-[#130D0A]/10 pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#130D0A]/70">
                          Courier Tracking ({order.tcs_courier || 'TCS'})
                          {order.tcs_tracking_number ? `: CN #${order.tcs_tracking_number}` : ''}
                        </span>
                        {trackingUrl && (
                          <a
                            href={trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#4A1019] uppercase tracking-wider hover:underline"
                          >
                            Track Parcel
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface WishlistPageProps {
  wishlistedIds: number[];
  allProducts?: Product[];
  firestoreSeeded?: boolean;
  onToggleWishlist: (id: number) => void;
  onAddToCart: (id: number) => void;
  navigate: (route: AppRoute) => void;
}

export function WishlistPage({
  wishlistedIds,
  allProducts,
  firestoreSeeded,
  onToggleWishlist,
  onAddToCart,
  navigate,
}: WishlistPageProps) {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    if (firestoreSeeded && allProducts && allProducts.length > 0) {
      setItems(allProducts.filter((p) => wishlistedIds.includes(p.id)));
      return;
    }
    apiFetch<{ items: Product[] }>('/api/wishlist')
      .then((res) => setItems(res.items))
      .catch(() => setItems((allProducts || []).filter((p) => wishlistedIds.includes(p.id))));
  }, [wishlistedIds, allProducts, firestoreSeeded]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold mb-8">My Wishlist</h1>
      {items.length === 0 ? (
        <div className="bg-white border border-[#130D0A]/10 p-10 text-center space-y-4">
          <p className="font-serif text-xl">Your wishlist is empty</p>
          <a
            href={routeToPath({ page: 'perfumes' })}
            onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
            className="inline-block px-6 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider"
          >
            Explore Perfumes
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((p, idx) => (
            <ProductCard
              key={p.id}
              product={p}
              isWishlisted={wishlistedIds.includes(p.id)}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
              navigate={navigate}
              animateIndex={idx}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const ORDER_STAGES = ['Order Placed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

export function TrackOrderPage({ firestoreSeeded }: { firestoreSeeded?: boolean }) {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState<{ order: Order; items: OrderItem[] } | null>(null);
  const [error, setError] = useState('');

  async function handleTrack(e: FormEvent) {
    e.preventDefault();
    setError('');
    setResult(null);
    try {
      if (firestoreSeeded) {
        const fsOrder = await trackFirestoreOrder(orderNumber, phone);
        if (fsOrder) {
          setResult(fsOrder);
          return;
        }
      }
      try {
        const shopifyData = await apiFetch<{ order: Order; items: OrderItem[] }>(
          '/api/shopify/orders/track',
          {
            method: 'POST',
            body: JSON.stringify({ order_number: orderNumber, phone }),
          }
        );
        if (shopifyData?.order) {
          setResult(shopifyData);
          return;
        }
      } catch {
        // Fall back to local server order lookup when Shopify is not connected
      }
      const data = await apiFetch<{ order: Order; items: OrderItem[] }>('/api/orders/track', {
        method: 'POST',
        body: JSON.stringify({ order_number: orderNumber, phone }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    }
  }

  const stageIdx = result ? ORDER_STAGES.indexOf(result.order.order_status) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 py-14 space-y-8">
      <div className="bg-white border border-[#130D0A]/10 p-8 space-y-5">
        <div className="flex items-center gap-3">
          <PackageCheck className="w-7 h-7 text-[#4A1019]" />
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019]">Dispatch Status</p>
            <h1 className="font-serif text-3xl font-semibold">Track Your Order</h1>
          </div>
        </div>
        <p className="text-sm text-[#130D0A]/70">
          Enter both your House of Rashid order number and the phone number provided at checkout.
        </p>

        <form onSubmit={handleTrack} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order # (e.g. HR-2026-4821)"
            className="border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (03XX-XXXXXXX)"
            className="border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
          >
            Track Order
          </button>
        </form>
        {error && <p className="text-xs text-red-700 font-medium">{error}</p>}
      </div>

      {result && (
        <div className="bg-white border border-[#130D0A]/10 p-8 space-y-6">
          <div className="flex flex-wrap justify-between gap-4 pb-4 border-b border-[#130D0A]/10">
            <div>
              <p className="text-xs text-[#130D0A]/60">Order Number</p>
              <p className="font-serif text-xl font-semibold tabular-nums">
                {result.order.order_number}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#130D0A]/60">Destination</p>
              <p className="text-sm font-medium">
                {result.order.city}, {result.order.province}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#130D0A]/60">Total</p>
              <p className="text-base font-bold tabular-nums">
                {formatPKR(result.order.total_amount)}
              </p>
            </div>
            {result.order.tcs_tracking_number && (
              <div>
                <p className="text-xs text-[#130D0A]/60">
                  Courier Tracking ({result.order.tcs_courier || 'TCS'})
                </p>
                <a
                  href={
                    result.order.shopify_tracking_url &&
                    /^https:\/\//i.test(result.order.shopify_tracking_url)
                      ? result.order.shopify_tracking_url
                      : `https://www.tcsexpress.com/track/${encodeURIComponent(result.order.tcs_tracking_number)}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-[#4A1019] underline tabular-nums"
                >
                  CN #{result.order.tcs_tracking_number}
                </a>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {ORDER_STAGES.map((stage, i) => {
              const reached = i <= stageIdx;
              return (
                <div
                  key={stage}
                  className={`p-3 border text-center ${
                    reached
                      ? 'bg-[#4A1019] text-[#F7F0E6] border-[#4A1019]'
                      : 'bg-[#F7F0E6] text-[#130D0A]/55 border-[#130D0A]/10'
                  }`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider">{stage}</p>
                </div>
              );
            })}
          </div>

          <div className="divide-y divide-[#130D0A]/10">
            {result.items.map((item) => (
              <div key={item.id} className="py-2.5 flex justify-between text-sm">
                <span>
                  {item.product_name} × {item.quantity}
                </span>
                <span className="font-semibold tabular-nums">
                  {item.line_total > 0 ? formatPKR(item.line_total) : 'Included'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

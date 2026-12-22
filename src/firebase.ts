import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDrsTxSihY4-dNqMolcJGacE8kNWGykFOI',
  authDomain: 'house-of-rashid.firebaseapp.com',
  projectId: 'house-of-rashid',
  storageBucket: 'house-of-rashid.firebasestorage.app',
  messagingSenderId: '20202900410',
  appId: '1:20202900410:web:7b4802971fa793616c2b83',
  measurementId: 'G-6QH2X4FG4C',
};

const app = initializeApp(firebaseConfig);

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {});
}

export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, 'us-central1');
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const PRIMARY_ADMIN_EMAIL = 'argamers3341@gmail.com';
export const ADMIN_EMAILS = [
  'argamers3341@gmail.com',
  'salesrashidpk@gmail.com',
] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isFirestoreOfflineError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code.toLowerCase()
      : '';
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();
  if (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    lower.includes('client is offline') ||
    lower.includes('failed to get document') ||
    lower.includes('permission denied on the service') ||
    lower.includes('service firestore.googleapis.com') ||
    lower.includes('could not reach cloud firestore backend') ||
    lower.includes('network-request-failed')
  ) {
    return true;
  }
  if (message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as { error?: unknown };
      if (typeof parsed.error === 'string') {
        const inner = parsed.error.toLowerCase();
        return (
          inner.includes('client is offline') ||
          inner.includes('failed to get document') ||
          inner.includes('permission denied on the service') ||
          inner.includes('service firestore.googleapis.com') ||
          inner.includes('could not reach cloud firestore backend') ||
          inner.includes('unavailable')
        );
      }
    } catch {
      // Ignore non-JSON error strings
    }
  }
  return false;
}

export const FIRESTORE_SERVICE_DISABLED_MESSAGE =
  'Cloud Firestore API is currently disabled or blocked for project house-of-rashid (HTTP 403 PERMISSION_DENIED). Enable Cloud Firestore API and create the (default) database in Firebase Console (house-of-rashid → Build → Firestore Database), then try again.';

export const FIRESTORE_OFFLINE_MESSAGE =
  'Cloud Firestore is currently unreachable. Please check your internet connection and verify the (default) Firestore database is enabled in Firebase Console (house-of-rashid), then try again.';

function isFirestoreServiceDisabledError(error: unknown): boolean {
  if (!error) return false;
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    message.includes('permission denied on the service') ||
    message.includes('service firestore.googleapis.com') ||
    message.includes('cloud firestore api has not been used') ||
    message.includes('access_denied')
  );
}

export function formatFirestoreUserError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isFirestoreServiceDisabledError(error)) {
    return FIRESTORE_SERVICE_DISABLED_MESSAGE;
  }
  if (isFirestoreOfflineError(error)) {
    return FIRESTORE_OFFLINE_MESSAGE;
  }
  const raw = error instanceof Error ? error.message : String(error || '').trim();
  if (!raw) return fallback;
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        const inner = parsed.error.trim();
        if (inner.toLowerCase().includes('missing or insufficient permissions')) {
          return 'Permission denied by Firestore rules. Ensure your admin Google account is verified and firestore.rules are deployed.';
        }
        return inner;
      }
    } catch {
      // Fall through to fallback
    }
    return fallback;
  }
  if (raw.toLowerCase().includes('missing or insufficient permissions')) {
    return 'Permission denied by Firestore rules. Ensure your admin Google account is verified and firestore.rules are deployed.';
  }
  return raw;
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      console.warn(
        'Cloud Firestore (house-of-rashid) is currently unreachable or not yet enabled. Using local storefront fallback until the (default) Firestore database and Cloud Firestore API are enabled.'
      );
    }
  }
}
testConnection();

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const trimmedName = fullName.trim();
  if (trimmedName) {
    await updateProfile(credential.user, { displayName: trimmedName }).catch(() => {});
  }
  await sendEmailVerification(credential.user).catch(() => {});
  return credential.user;
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

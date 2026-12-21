import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { auth, storage } from '../firebase';

const CART_KEY_NAME = 'hr_cart_session_id';

function getCartSessionId(): string {
  try {
    let id = window.localStorage.getItem(CART_KEY_NAME);
    if (!id) {
      id = `hr_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
      window.localStorage.setItem(CART_KEY_NAME, id);
    }
    return id;
  } catch {
    return 'hr_guest_session';
  }
}

let inMemoryUserToken: string | null = null;
let inMemoryAdminToken: string | null = null;

export function setUserToken(token: string | null) {
  inMemoryUserToken = token;
}

export function getUserToken(): string | null {
  return inMemoryUserToken;
}

export function setAdminToken(token: string | null) {
  inMemoryAdminToken = token;
}

export function getAdminToken(): string | null {
  return inMemoryAdminToken;
}

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit & { authKind?: 'user' | 'admin' } = {}
): Promise<T> {
  const { authKind, headers, ...rest } = options;
  const reqHeaders = new Headers(headers || {});
  reqHeaders.set('X-Cart-Session', getCartSessionId());
  if (!(rest.body instanceof FormData) && !reqHeaders.has('Content-Type')) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  const token = authKind === 'admin' ? inMemoryAdminToken : authKind === 'user' ? inMemoryUserToken : inMemoryUserToken;
  if (token && !reqHeaders.has('Authorization')) {
    reqHeaders.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...rest, headers: reqHeaders });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

function resolveUploadContentType(file: File, isVideo: boolean): string {
  const rawType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (rawType && (rawType.startsWith('video/') || rawType.startsWith('image/'))) {
    return rawType;
  }
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.webm')) return 'video/webm';
  if (lowerName.endsWith('.mov')) return 'video/quicktime';
  if (lowerName.endsWith('.m4v') || lowerName.endsWith('.mp4')) return 'video/mp4';
  if (lowerName.endsWith('.ogv')) return 'video/ogg';
  if (lowerName.endsWith('.mkv')) return 'video/x-matroska';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return isVideo ? 'video/mp4' : 'image/jpeg';
}

function formatStorageUploadError(err: unknown, isVideo: boolean): string {
  const fbErr = err as {
    code?: string;
    message?: string;
    customData?: { serverResponse?: string };
  };
  const code = String(fbErr?.code || '');
  const serverResponse = String(fbErr?.customData?.serverResponse || '');
  const mediaLabel = isVideo ? 'video' : 'file';

  console.error('Firebase Storage upload failed:', {
    code: code || 'unknown',
    statusHint: serverResponse.slice(0, 240) || undefined,
  });

  const urlTip = isVideo
    ? ' For an instant fix right now, upload the video to Google Drive (Anyone with link), YouTube (Unlisted), or your Shopify Files / CDN and paste the link in the URL box.'
    : ' You can also paste a direct https:// image URL instead.';

  if (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    serverResponse.includes('404')
  ) {
    return (
      `Firebase Storage could not accept this ${mediaLabel} upload (${code || 'storage/unknown'}). ` +
      `This usually means the Firebase Storage bucket is not yet enabled in Firebase Console (house-of-rashid → Storage → Get Started) or storage.rules has not been deployed.` +
      urlTip
    );
  }

  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return (
      `Permission denied by Firebase Storage (${code}). Make sure you are signed in with a verified admin Google account and that storage.rules is deployed.` +
      urlTip
    );
  }

  if (code === 'storage/retry-limit-exceeded') {
    return (
      `Upload timed out because Firebase Storage did not respond (storage/retry-limit-exceeded). Check that Storage is enabled and CORS allows this domain.` +
      urlTip
    );
  }

  if (code === 'storage/quota-exceeded') {
    return `Firebase Storage quota exceeded (storage/quota-exceeded). Upgrade your Firebase plan or free up storage space.${urlTip}`;
  }

  return `${fbErr?.message || `Unable to upload ${mediaLabel}.`}${urlTip}`;
}

async function uploadToFirebaseStorage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  const isVideo =
    file.type.startsWith('video/') ||
    /\.(mp4|m4v|webm|mov|ogv|mkv)$/i.test(file.name);
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    throw new Error(
      `File exceeds maximum size (${Math.round(maxBytes / (1024 * 1024))}MB).`
    );
  }

  if (!auth.currentUser) {
    throw new Error(
      'Direct file upload requires signing in with your verified admin Google account. Click "Sign In with Google" or paste a direct video URL instead.'
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 60) || 'media';
  const folder = isVideo ? 'catalog-videos' : 'catalog-images';
  const storageRef = ref(storage, `${folder}/${Date.now()}-${safeName}`);
  const contentType = resolveUploadContentType(file, isVideo);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType,
    });
    task.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        reject(new Error(formatStorageUploadError(err, isVideo)));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, mediaType: isVideo ? 'video' : 'image' });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not get uploaded video URL.'));
        }
      }
    );
  });
}

const CLOUDINARY_CLOUD_NAME = String(
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || ''
).trim();
const CLOUDINARY_UPLOAD_PRESET = String(
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || ''
).trim();

async function uploadToCloudinary(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  const isVideo =
    file.type.startsWith('video/') ||
    /\.(mp4|m4v|webm|mov|ogv|mkv)$/i.test(file.name);
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    throw new Error(
      `File exceeds maximum size (${Math.round(maxBytes / (1024 * 1024))}MB).`
    );
  }

  const resourceType = isVideo ? 'video' : 'image';
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    CLOUDINARY_CLOUD_NAME
  )}/${resourceType}/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', isVideo ? 'house-of-rashid/videos' : 'house-of-rashid/images');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && payload.secure_url) {
          resolve({ url: payload.secure_url, mediaType: resourceType });
          return;
        }
        reject(
          new Error(
            payload.error?.message ||
              `Cloudinary upload failed (${xhr.status}). Check your unsigned upload preset.`
          )
        );
      } catch {
        reject(new Error(`Cloudinary upload failed (${xhr.status}).`));
      }
    };
    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Cloudinary.'));
    };
    xhr.send(formData);
  });
}

export async function uploadMediaFile(
  file: File,
  firebaseIdToken?: string | null,
  onProgress?: (percent: number) => void
): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  const token = inMemoryAdminToken || firebaseIdToken;
  const CHUNK_SIZE = 1024 * 1024; // 1MB chunks to avoid proxy request limits
  const total = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  const uploadId = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  let finalResult: { url: string; mediaType: 'image' | 'video' } | null = null;

  for (let index = 0; index < total; index += 1) {
    const start = index * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const slice = file.slice(start, end);
    const chunkBuf = await slice.arrayBuffer();

    const params = new URLSearchParams({
      uploadId,
      index: String(index),
      total: String(total),
      filename: file.name,
      mime: file.type || '',
    });

    const headers: Record<string, string> = {
      'Content-Type': 'application/octet-stream',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`/api/admin/upload-chunk?${params.toString()}`, {
      method: 'POST',
      headers,
      body: chunkBuf,
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    // On static Vercel deployments without Express /api/admin/upload-chunk:
    // prefer Cloudinary if configured, otherwise fall back to Firebase Storage.
    if (
      index === 0 &&
      (res.status === 404 || res.status === 405 || (res.ok && !parsed.url && parsed.complete === undefined))
    ) {
      if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET) {
        return uploadToCloudinary(file, onProgress);
      }
      return uploadToFirebaseStorage(file, onProgress);
    }

    if (!res.ok) {
      const nestedErr = parsed.error as { message?: string } | string | undefined;
      const msg =
        typeof nestedErr === 'string'
          ? nestedErr
          : nestedErr?.message || rawText.slice(0, 180) || `Upload failed (${res.status})`;
      throw new Error(msg);
    }

    if (onProgress) {
      onProgress(Math.round(((index + 1) / total) * 100));
    }

    if (parsed.url) {
      finalResult = parsed as { url: string; mediaType: 'image' | 'video' };
    }
  }

  if (!finalResult) {
    throw new Error('Upload did not return a media URL.');
  }
  return finalResult;
}


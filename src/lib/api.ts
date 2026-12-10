import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../firebase';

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

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 60) || 'media';
  const folder = isVideo ? 'catalog-videos' : 'catalog-images';
  const storageRef = ref(storage, `${folder}/${Date.now()}-${safeName}`);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
    });
    task.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        const msg = err?.message || 'Firebase Storage upload failed.';
        if (msg.includes('storage/unauthorized') || msg.includes('404') || msg.includes('retry-limit')) {
          reject(
            new Error(
              'Video file upload requires Express server or Firebase Storage rules. You can also paste a YouTube / Google Drive / MP4 link to save directly to Firebase.'
            )
          );
          return;
        }
        reject(new Error(msg));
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

    // On static Vercel deployments without Express /api/admin/upload-chunk, fall back to Firebase Storage
    if (
      index === 0 &&
      (res.status === 404 || res.status === 405 || (res.ok && !parsed.url && parsed.complete === undefined))
    ) {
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


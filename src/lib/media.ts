export type ParsedMediaVideo =
  | { kind: 'native'; src: string; raw: string }
  | { kind: 'embed'; src: string; raw: string }
  | null;

export function isSafeMediaUrl(raw: string | undefined | null): boolean {
  const val = String(raw || '').trim();
  if (!val || val.length > 500) return false;
  if (val.startsWith('/') && !val.startsWith('//')) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseProductVideo(raw: string | undefined | null): ParsedMediaVideo {
  const val = String(raw || '').trim();
  if (!isSafeMediaUrl(val)) return null;

  if (val.startsWith('/')) {
    return { kind: 'native', src: val, raw: val };
  }

  try {
    const url = new URL(val);
    const host = url.hostname.toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${id}`, raw: val };
      }
    }

    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
        return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${vParam}`, raw: val };
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && parts[1] && /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1])) {
        return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${parts[1]}`, raw: val };
      }
    }

    if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
      const id = url.pathname.split('/').filter(Boolean).pop();
      if (id && /^\d{4,15}$/.test(id)) {
        return { kind: 'embed', src: `https://player.vimeo.com/video/${id}`, raw: val };
      }
    }

    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const fileMatch = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
      const idParam = url.searchParams.get('id');
      const driveId = fileMatch?.[1] || (idParam && /^[a-zA-Z0-9_-]{10,80}$/.test(idParam) ? idParam : '');
      if (driveId) {
        return { kind: 'embed', src: `https://drive.google.com/file/d/${driveId}/preview`, raw: val };
      }
    }
  } catch {
    return null;
  }

  return { kind: 'native', src: val, raw: val };
}

export function buildEmbedSrc(
  embedUrl: string,
  opts?: { autoplay?: boolean; muted?: boolean; loop?: boolean }
): string {
  try {
    const u = new URL(embedUrl);
    const host = u.hostname.toLowerCase();

    // Google Drive /preview iframes use clean /preview URL with allow="autoplay" attribute
    if (host === 'drive.google.com' || host === 'docs.google.com') {
      return u.toString();
    }

    if (opts?.autoplay !== false) {
      u.searchParams.set('autoplay', '1');
    }
    const isMuted = opts?.muted ?? true;
    if (host.includes('vimeo.com')) {
      u.searchParams.set('muted', isMuted ? '1' : '0');
      u.searchParams.set('playsinline', '1');
      if (opts?.loop) u.searchParams.set('loop', '1');
    } else {
      u.searchParams.set('mute', isMuted ? '1' : '0');
      u.searchParams.set('playsinline', '1');
      u.searchParams.set('rel', '0');
      if (opts?.loop && host.includes('youtube')) {
        const videoId = u.pathname.split('/').filter(Boolean).pop() || '';
        if (videoId) {
          u.searchParams.set('loop', '1');
          u.searchParams.set('playlist', videoId);
        }
      }
    }
    return u.toString();
  } catch {
    return embedUrl;
  }
}

export function extractCampaignVideoUrls(raw: string | undefined | null): string[] {
  const text = String(raw || '').trim();
  if (!text) return [];
  let candidates: string[] = [];
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        candidates = parsed.map((item) => String(item || '').trim());
      }
    } catch {
      candidates = [text];
    }
  } else {
    candidates = text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return candidates.filter((u) => isSafeMediaUrl(u));
}

export function serializeCampaignVideoUrls(urls: string[]): string {
  const clean = urls.map((u) => u.trim()).filter((u) => isSafeMediaUrl(u));
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  return JSON.stringify(clean);
}

export function parseCampaignVideos(raw: string | undefined | null): NonNullable<ParsedMediaVideo>[] {
  return extractCampaignVideoUrls(raw)
    .map((u) => parseProductVideo(u))
    .filter((v): v is NonNullable<ParsedMediaVideo> => v !== null);
}

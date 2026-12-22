import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { buildEmbedSrc, parseCampaignVideos } from '../lib/media';
import { BrandMonogram } from './BrandLogo';

export const DEFAULT_CAMPAIGN_VIDEO_URL = '/assets/aistudio/WhatsApp_Video_2026-12-20_at_8.00.06_PM_c1c46721.mp4';
const LEGACY_CAMPAIGN_VIDEO_URLS = [
  '/assets/aistudio/1796659589322626_35f34a26.mp4',
  '/assets/aistudio/1796802781306369_9e705fe4.mp4',
];

interface CinematicCampaignProps {
  videoUrl?: string;
}

export function CinematicCampaign({ videoUrl }: CinematicCampaignProps) {
  const normalizedUrl = videoUrl
    ? LEGACY_CAMPAIGN_VIDEO_URLS.reduce(
        (acc, legacy) => acc.replaceAll(legacy, DEFAULT_CAMPAIGN_VIDEO_URL),
        videoUrl
      )
    : undefined;
  const configured = parseCampaignVideos(normalizedUrl);
  const videos =
    configured.length > 0 ? configured : parseCampaignVideos(DEFAULT_CAMPAIGN_VIDEO_URL);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [nearViewport, setNearViewport] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setActiveIndex(0);
  }, [videoUrl]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const safeIndex = videos.length > 0 ? activeIndex % videos.length : 0;
  const current = videos[safeIndex] || null;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !nearViewport || current?.kind !== 'native') return;
    el.muted = muted;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Retry muted if browser blocked unmuted playback
        el.muted = true;
        setMuted(true);
        el.play().catch(() => {});
      });
    }
  }, [nearViewport, safeIndex, current?.src, current?.kind, muted]);

  function handleNext() {
    if (videos.length <= 1) return;
    setActiveIndex((i) => (i + 1) % videos.length);
  }

  function handlePrev() {
    if (videos.length <= 1) return;
    setActiveIndex((i) => (i - 1 + videos.length) % videos.length);
  }

  function getEmbedAutoplaySrc(embedUrl: string, singleItem: boolean): string {
    return buildEmbedSrc(embedUrl, { autoplay: true, muted, loop: singleItem });
  }

  return (
    <section
      ref={sectionRef}
      className="relative w-full aspect-video bg-black overflow-hidden group"
      aria-label="Campaign video showcase"
    >
      {current?.kind === 'native' && (
        <video
          ref={videoRef}
          key={`${current.src}-${safeIndex}`}
          src={nearViewport ? current.src : undefined}
          poster="/assets/perfumes/sharp-horizon-set.jpg"
          autoPlay={nearViewport}
          muted={muted}
          playsInline
          loop={videos.length === 1}
          onEnded={handleNext}
          preload={nearViewport ? 'metadata' : 'none'}
          className="w-full h-full object-cover bg-black"
        />
      )}

      {current?.kind === 'embed' && (
        <iframe
          key={`${current.src}-${safeIndex}-${muted ? 'm' : 'u'}`}
          src={getEmbedAutoplaySrc(current.src, videos.length === 1)}
          title={`House of Rashid Campaign Video ${safeIndex + 1}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0 bg-black"
        />
      )}

      {/* Subtle black shade & vignette overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[5] pointer-events-none bg-black/30 bg-gradient-to-t from-black/55 via-black/15 to-black/35"
      />

      {/* Corner HR Logo Watermark */}
      <div
        aria-hidden="true"
        className="absolute top-3.5 left-3.5 sm:top-6 sm:left-6 z-10 pointer-events-none select-none flex items-center gap-2 bg-[#130D0A]/65 backdrop-blur-sm border border-[#C49A59]/45 px-2.5 py-1.5 shadow-lg"
      >
        <BrandMonogram className="w-8 h-6 sm:w-10 sm:h-8" />
        <span className="hidden sm:inline font-serif text-[11px] font-semibold tracking-[0.22em] text-[#F7F0E6] uppercase">
          House of Rashid
        </span>
      </div>

      {current && (
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          {videos.length > 1 && (
            <div className="flex items-center gap-1.5 bg-[#130D0A]/75 backdrop-blur-sm border border-[#C49A59]/35 px-2.5 py-1.5 text-[#F7F0E6]">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous campaign video"
                className="p-0.5 hover:text-[#C49A59]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-medium tabular-nums px-1">
                {safeIndex + 1} / {videos.length}
              </span>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next campaign video"
                className="p-0.5 hover:text-[#C49A59]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {current.kind === 'native' && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              className="p-2 bg-[#130D0A]/75 backdrop-blur-sm border border-[#C49A59]/35 text-[#F7F0E6] hover:text-[#C49A59]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

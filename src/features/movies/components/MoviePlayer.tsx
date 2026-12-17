import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PlaybackSource, SubtitleTrack } from '../model/movie.ts';

interface MoviePlayerProps {
  source?: PlaybackSource;
  title: string;
  subtitles?: SubtitleTrack[];
}

type WebkitElement = HTMLDivElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type ScreenOrientationWithLock = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

type IOSVideoElement = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

const DIRECT_VIDEO_PATTERN = /\.(mp4|webm|ogg|m3u8)(?:[?#]|$)/i;

const isPortrait = () => window.matchMedia('(orientation: portrait)').matches;

const MoviePlayer: React.FC<MoviePlayerProps> = ({ source, title, subtitles = [] }) => {
  const containerRef = useRef<WebkitElement>(null);
  const videoRef = useRef<IOSVideoElement>(null);
  const [isLoading, setIsLoading] = useState(Boolean(source));
  const [isSlow, setIsSlow] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [subtitleState, setSubtitleState] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [resolution, setResolution] = useState(0);
  const subtitleSignature = JSON.stringify(subtitles.map(({ src, language, label, default: enabled }) => [src, language, label, enabled]));

  const videoUrl = source?.kind === 'direct' ? source.url : '';
  const isDirectVideo = useMemo(
    () => source?.kind === 'direct' && DIRECT_VIDEO_PATTERN.test(source.url),
    [source],
  );
  const isHls = isDirectVideo && /\.m3u8(?:[?#]|$)/i.test(videoUrl);
  const embedUrl = useMemo(() => {
    if (source?.kind === 'drive') {
      return `https://drive.google.com/file/d/${source.fileId}/preview`;
    }
    return source?.kind === 'direct' ? source.url : '';
  }, [source]);

  useEffect(() => {
    setIsLoading(Boolean(videoUrl || embedUrl));
    setIsSlow(false);
    setMediaError(null);
    setResolution(0);
  }, [source?.kind, videoUrl, embedUrl, reloadKey]);

  useEffect(() => {
    setSubtitleState(isDirectVideo && subtitles.length > 0 ? 'loading' : 'idle');
  }, [videoUrl, isDirectVideo, subtitles.length, subtitleSignature, reloadKey]);

  useEffect(() => {
    if (!(videoUrl || embedUrl) || !isLoading) return;
    const timer = window.setTimeout(() => {
      setIsLoading(false);
      setIsSlow(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [videoUrl, embedUrl, isLoading, reloadKey]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const webkitDocument = document as WebkitDocument;
      const fullscreenElement = document.fullscreenElement || webkitDocument.webkitFullscreenElement;
      const isFull = Boolean(fullscreenElement && containerRef.current?.contains(fullscreenElement));
      setIsNativeFullscreen(isFull);
      if (!isFull) releaseLandscape();
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      releaseLandscape();
    };
  }, []);

  useEffect(() => {
    if (!isTheaterMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsTheaterMode(false);
        releaseLandscape();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      releaseLandscape();
    };
  }, [isTheaterMode]);

  const markReady = () => {
    setMediaError(null);
    setIsLoading(false);
    setIsSlow(false);
  };

  const requestLandscape = async () => {
    if (!isPortrait()) return;
    try {
      await (screen.orientation as ScreenOrientationWithLock | undefined)?.lock?.('landscape');
    } catch {
      // Lock không khả dụng — xem dọc, gợi ý xoay ngang ở theater mode.
    }
  };

  const releaseLandscape = () => {
    try {
      screen.orientation?.unlock?.();
    } catch {
      return;
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const begin = () => setIsNativeFullscreen(true);
    const end = () => {
      setIsNativeFullscreen(false);
      releaseLandscape();
    };
    video.addEventListener('webkitbeginfullscreen', begin);
    video.addEventListener('webkitendfullscreen', end);
    return () => {
      video.removeEventListener('webkitbeginfullscreen', begin);
      video.removeEventListener('webkitendfullscreen', end);
    };
  }, [isDirectVideo, videoUrl, reloadKey]);

  const toggleFullscreen = async () => {
    const video = videoRef.current;
    if (video?.webkitDisplayingFullscreen && video.webkitExitFullscreen) {
      try {
        video.webkitExitFullscreen();
      } catch {
        // Native player may already be closing.
      } finally {
        releaseLandscape();
      }
      return;
    }
    const webkitDocument = document as WebkitDocument;
    const fullscreenElement = document.fullscreenElement || webkitDocument.webkitFullscreenElement;
    if (fullscreenElement && containerRef.current?.contains(fullscreenElement)) {
      const exit =
        document.exitFullscreen?.bind(document) ||
        webkitDocument.webkitExitFullscreen?.bind(document);
      try {
        await exit?.();
      } catch {
        // Native fullscreen may already have been dismissed by the browser.
      } finally {
        releaseLandscape();
      }
      return;
    }

    if (isTheaterMode) {
      setIsTheaterMode(false);
      releaseLandscape();
      return;
    }

    const container = containerRef.current;
    try {
      const request =
        container?.requestFullscreen?.bind(container) ||
        container?.webkitRequestFullscreen?.bind(container);
      if (request) {
        await request();
        await requestLandscape();
        return;
      }

      if (isDirectVideo && videoRef.current?.webkitEnterFullscreen) {
        videoRef.current.webkitEnterFullscreen();
        return;
      }
    } catch {
      // iPhone Safari rejects element fullscreen for cross-origin iframes.
    }

    if (isDirectVideo && videoRef.current?.webkitEnterFullscreen) {
      try {
        videoRef.current.webkitEnterFullscreen();
        return;
      } catch {
        // Fall back to theater mode.
      }
    }
    setIsTheaterMode(true);
    void requestLandscape();
  };

  const subtitleLabel = (() => {
    if (!subtitles.length) return 'Phụ đề: chưa có';
    if (!isDirectVideo) return 'CC: dùng nút phụ đề trong nguồn phát';
    if (subtitleState === 'loading') return 'Đang nạp phụ đề…';
    if (subtitleState === 'ready') return `Phụ đề: ${subtitles[0].label}`;
    if (subtitleState === 'error') return 'Phụ đề tải lỗi';
    return `Phụ đề: ${subtitles[0].label}`;
  })();

  const isFullscreen = isTheaterMode || isNativeFullscreen;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isHls) return;
    if (video.canPlayType('application/vnd.apple.mpegurl') || video.canPlayType('application/x-mpegURL')) return;
    setIsLoading(false);
    setIsSlow(false);
    setMediaError('Trình duyệt chưa hỗ trợ HLS trực tiếp. Hãy thử Safari hoặc chọn nguồn MP4 nếu có.');
  }, [isHls, videoUrl, reloadKey]);

  return (
    <div
      ref={containerRef}
      className={
        isTheaterMode
          ? 'fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col bg-black'
          : 'w-full overflow-hidden rounded-2xl border border-border bg-black shadow-2xl'
      }
      aria-label={`Trình phát ${title}`}
    >
      <div
        className={
          isTheaterMode ? 'relative min-h-0 flex-1' : 'relative aspect-video'
        }
      >
        {source ? (
          isDirectVideo ? (
            <video
              key={`${videoUrl}-${reloadKey}`}
              ref={videoRef}
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              onLoadedMetadata={(event) => setResolution(event.currentTarget.videoHeight)}
              onResize={(event) => setResolution(event.currentTarget.videoHeight)}
              onCanPlay={markReady}
              onWaiting={(event) => {
                if (event.currentTarget.paused || event.currentTarget.ended || event.currentTarget.error) return;
                setIsSlow(false);
                setIsLoading(true);
              }}
              onSeeked={(event) => {
                if (event.currentTarget.readyState >= 3 || event.currentTarget.paused) markReady();
              }}
              onPause={() => {
                setIsLoading(false);
                setIsSlow(false);
              }}
              onEnded={() => {
                setIsLoading(false);
                setIsSlow(false);
              }}
              onPlaying={markReady}
              onStalled={(event) => {
                const video = event.currentTarget;
                if (!video.paused && !video.ended && !video.error && video.readyState < 3) {
                  setIsLoading(true);
                }
              }}
              onError={(event) => {
                const video = event.currentTarget;
                if (isHls && !video.canPlayType('application/vnd.apple.mpegurl') && !video.canPlayType('application/x-mpegURL')) {
                  setIsLoading(false);
                  setIsSlow(false);
                  setMediaError('Trình duyệt chưa hỗ trợ HLS trực tiếp. Hãy thử Safari hoặc chọn nguồn MP4 nếu có.');
                  return;
                }
                const code = video.error?.code;
                setIsLoading(false);
                setIsSlow(false);
                setMediaError(code === 4 ? 'Định dạng hoặc nguồn video không được trình duyệt hỗ trợ.' : code === 3 ? 'Không thể giải mã video.' : code === 2 ? 'Lỗi mạng khi tải video.' : 'Không thể phát video.');
              }}
              className="h-full w-full bg-black object-contain"
            >
              {subtitles.map((track) => (
                <track
                  key={`${track.language}-${track.src}`}
                  kind="subtitles"
                  src={track.src}
                  srcLang={track.language}
                  label={track.label}
                  default={track.default}
                  onLoad={() => setSubtitleState('ready')}
                  onError={() => setSubtitleState('error')}
                />
              ))}
            </video>
          ) : (
            <iframe
              key={`${embedUrl}-${reloadKey}`}
              title={title}
              src={embedUrl}
              className="h-full w-full border-0 bg-black"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={markReady}
            />
          )
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-slate-300">
            Phim này chưa có nguồn phát.
          </div>
        )}

        {mediaError ? (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/90 px-6 text-center text-sm text-white" role="alert">
            <span>{mediaError}</span>
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-lg bg-white/15 px-4 py-3 font-semibold">Thử lại</button>
          </div>
        ) : null}

        {isLoading ? (
          <div
            className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/80 text-white"
            role="status"
          >
            <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/25 border-t-purple-500" />
            <span className="text-sm font-medium">Đang kết nối nguồn phát…</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={toggleFullscreen}
          className="absolute right-3 top-3 z-30 flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-black/75 px-3 py-2 text-xs font-bold text-white shadow-lg backdrop-blur hover:bg-black/90"
          style={
            isTheaterMode
              ? {
                  top: 'max(0.75rem, env(safe-area-inset-top))',
                  right: 'max(0.75rem, env(safe-area-inset-right))',
                }
              : undefined
          }
          aria-label={isFullscreen ? 'Thu nhỏ trình phát' : 'Mở trình phát toàn màn hình'}
          aria-pressed={isFullscreen}
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            {isFullscreen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 9H4V4m11 5h5V4M9 15H4v5m11-5h5v5"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"
              />
            )}
          </svg>
          <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
        </button>
      </div>

      <div
        className={
          isTheaterMode
            ? 'flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black px-4 py-3 text-xs text-slate-300'
            : 'flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-slate-950 px-4 py-3 text-xs text-slate-300'
        }
        style={
          isTheaterMode ? { paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' } : undefined
        }
      >
        <span role="status">{subtitleLabel}</span>
        {isDirectVideo && resolution > 0 ? <span>{resolution}p{isHls ? " · HLS" : ""}</span> : isHls ? <span>HLS</span> : null}
        <div className="flex items-center gap-3">
          {isTheaterMode ? (
            <span className="hidden sm:inline">Xoay ngang để xem rộng hơn</span>
          ) : null}
          {isSlow ? (
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="font-semibold text-amber-300 underline underline-offset-4"
            >
              Nguồn chậm — tải lại
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default MoviePlayer;

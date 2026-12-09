import { deviceKind, networkHints, constrainedDevice } from '../../../shared/lib/deviceProfile.ts';
import { getPlaybackEngine, highestStartLevel, hlsBufferPolicy, isHlsUrl, shouldDeferPlayback } from '../lib/hlsPolicy.ts';
import { frameSample } from '../../../shared/lib/watchStartup.ts';
import { recordMetric } from '../../../shared/lib/performance.ts';
import { captureResume, resumePosition, type ResumeState } from '../lib/playbackSelection.ts';
﻿import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PlaybackSource, SubtitleTrack } from '../model/movie.ts';

interface MoviePlayerProps {
  source?: PlaybackSource;
  title: string;
  subtitles?: SubtitleTrack[];
  autoPlay?: boolean;
  watchRequestedAt?: number;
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
};

const DIRECT_VIDEO_PATTERN = /\.(mp4|webm|ogg|m3u8)(?:[?#]|$)/i;

const isPortrait = () => window.matchMedia('(orientation: portrait)').matches;

const ActiveMoviePlayer: React.FC<MoviePlayerProps> = ({ source, title, subtitles = [], autoPlay = false, watchRequestedAt }) => {
  const containerRef = useRef<WebkitElement>(null);
  const videoRef = useRef<IOSVideoElement>(null);
  const startedAt = useRef(performance.now());
  const firstReady = useRef(false);
  const firstFrame = useRef(false);
  const playRequestedAt = useRef<number | null>(null);
  const resume = useRef<ResumeState | null>(null);
  const stallAt = useRef<number | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(source));
  const [isSlow, setIsSlow] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [subtitleState, setSubtitleState] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  );
  const [reloadKey, setReloadKey] = useState(0);

  const [failedHlsUrl, setFailedHlsUrl] = useState('');
  const videoUrl = source?.kind === 'direct' ? (failedHlsUrl === source.url && source.fallbackUrl ? source.fallbackUrl : source.url) : '';
  const isDirectVideo = useMemo(
    () => source?.kind === 'direct' && (Boolean(source.format) || DIRECT_VIDEO_PATTERN.test(source.url)),
    [source],
  );
  const isHls = Boolean(videoUrl && source?.kind === 'direct' && (isHlsUrl(videoUrl) || (videoUrl === source.url && source.format === 'hls')));
  const nativeHls = useMemo(() => typeof document !== 'undefined' && Boolean(document.createElement('video').canPlayType('application/vnd.apple.mpegurl')), []);
  const engine = getPlaybackEngine(isHls, nativeHls);
  const embedUrl = useMemo(() => {
    if (source?.kind === 'drive') {
      return `https://drive.google.com/file/d/${source.fileId}/preview`;
    }
    return source?.kind === 'direct' ? source.url : '';
  }, [source]);

  useEffect(() => {
    startedAt.current = performance.now();
    firstReady.current = false;
    firstFrame.current = false;
    playRequestedAt.current = null;
    stallAt.current = null;
    setIsLoading(Boolean(source));
    setIsSlow(false);
    setSubtitleState(isDirectVideo && subtitles.length > 0 ? 'loading' : 'idle');
  }, [source, videoUrl, isDirectVideo, subtitles.length, reloadKey]);

  useEffect(() => {
    if (!isDirectVideo || engine !== 'mse' || !videoUrl) return;
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let destroy: (() => void) | undefined;
    const fail = () => {
      if (disposed) return;
      if (source?.kind === 'direct' && source.fallbackUrl && videoUrl === source.url) {
        recordMetric('video.hls_fallback', 1, 'count');
        resume.current = captureResume(videoRef.current);
        setFailedHlsUrl(source.url);
      } else {
        setIsLoading(false);
        setIsSlow(true);
      }
    };
    void import('hls.js').then(({ default: Hls }) => {
      if (disposed) return;
      if (!Hls.isSupported()) { fail(); return; }
      const hls = new Hls(hlsBufferPolicy(deviceKind, Boolean(networkHints()?.saveData || constrainedDevice)));
      destroy = () => hls.destroy();
      let recovered = false;
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal || disposed) return;
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
          recovered = true;
          hls.recoverMediaError();
          return;
        }
        fail();
        hls.destroy();
        destroy = undefined;
      });
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (disposed) return;
        hls.startLevel = highestStartLevel(hls.levels);
        hls.startLoad(-1);
      });
      hls.attachMedia(video);
      hls.loadSource(videoUrl);
      recordMetric('video.hls_mse', 1, 'count');
    }).catch(fail);
    return () => { disposed = true; destroy?.(); };
  }, [engine, isDirectVideo, reloadKey, source, videoUrl]);

  useEffect(() => {
    if (!source || !isLoading) return;
    const timer = window.setTimeout(() => {
      if (source.kind === 'direct' && source.fallbackUrl && videoUrl === source.url && !firstReady.current) {
        recordMetric('video.hls_timeout_fallback', 1, 'count');
        resume.current = captureResume(videoRef.current);
        setFailedHlsUrl(source.url);
        return;
      }
      setIsLoading(false);
      setIsSlow(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [source, videoUrl, isLoading, reloadKey]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const webkitDocument = document as WebkitDocument;
      const isFull = Boolean(
        document.fullscreenElement || webkitDocument.webkitFullscreenElement,
      );
      setIsNativeFullscreen(isFull);
      if (!isFull) releaseLandscape();
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isTheaterMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsTheaterMode(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTheaterMode]);

  const markReady = () => {
    if (!firstReady.current) {
      recordMetric(isDirectVideo ? 'video.canplay_ms' : 'iframe.load_ms', performance.now() - startedAt.current);
      firstReady.current = true;
    }
    if (stallAt.current !== null) {
      recordMetric('video.stall_ms', performance.now() - stallAt.current);
      stallAt.current = null;
    }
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

  const toggleFullscreen = async () => {
    const webkitDocument = document as WebkitDocument;
    if (document.fullscreenElement || webkitDocument.webkitFullscreenElement) {
      const exit =
        document.exitFullscreen?.bind(document) ||
        webkitDocument.webkitExitFullscreen?.bind(document);
      await exit?.();
      releaseLandscape();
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
              src={engine === 'native' ? videoUrl : undefined}
              controls
              autoPlay={resume.current ? resume.current.play : autoPlay}
              playsInline
              preload={autoPlay ? "auto" : "metadata"}
              onLoadedMetadata={(event) => {
                const state = resume.current;
                if (!state) return;
                const video = event.currentTarget;
                resume.current = null;
                const target = resumePosition(state.time, video.duration);
                if (target !== undefined) {
                  try { video.currentTime = target; } catch { /* seek not supported yet */ }
                }
                if (state.play) void video.play().catch(() => { /* browser requires manual playback */ });
                else video.pause();
              }}
              onPlay={() => { if (playRequestedAt.current === null) playRequestedAt.current = performance.now(); }}
              onCanPlay={markReady}
              onWaiting={() => {
                const video = videoRef.current;
                if (video?.paused || video?.seeking) return;
                if (firstReady.current && stallAt.current === null) stallAt.current = performance.now();
                setIsSlow(false);
                setIsLoading(true);
              }}
              onPlaying={() => {
                markReady();
                const video = videoRef.current;
                if (!firstFrame.current && video && typeof video.requestVideoFrameCallback === 'function') {
                  firstFrame.current = true;
                  const start = startedAt.current;
                  const playStart = playRequestedAt.current;
                  video.requestVideoFrameCallback((now, metadata) => {
                    if (videoRef.current !== video) return;
                    const sample = frameSample(now, start, playStart, metadata.width, metadata.height);
                    if (!sample) return;
                    recordMetric('video.frame_after_source_ms', sample.sourceMs);
                    if (sample.playMs !== null) recordMetric('video.frame_after_play_ms', sample.playMs);
                    recordMetric('video.first_frame_width', sample.width, 'px');
                    recordMetric('video.first_frame_height', sample.height, 'px');
                    recordMetric('video.first_frame_fullhd', Number(sample.fullHD), 'count');
                    if (watchRequestedAt !== undefined && now >= watchRequestedAt) {
                      recordMetric('video.frame_after_watch_click_ms', now - watchRequestedAt);
                    }
                  });
                }
              }}
              onError={() => {
                if (source.kind === 'direct' && source.fallbackUrl && videoUrl === source.url) {
                  recordMetric('video.hls_fallback', 1, 'count');
                  resume.current = captureResume(videoRef.current);
        setFailedHlsUrl(source.url);
                  return;
                }
                setIsLoading(false);
                setIsSlow(true);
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
        <div className="flex items-center gap-3">
          {isTheaterMode ? (
            <span className="hidden sm:inline">Xoay ngang để xem rộng hơn</span>
          ) : null}
          {isSlow ? (
            <button
              type="button"
              onClick={() => { resume.current = captureResume(videoRef.current); setFailedHlsUrl(''); setReloadKey((key) => key + 1); }}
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

const MoviePlayer: React.FC<MoviePlayerProps> = (props) => {
  const [started, setStarted] = useState<number | null>(null);
  if (props.source && shouldDeferPlayback(deviceKind, Boolean(props.autoPlay || started !== null))) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-xl bg-black p-4">
        <button type="button" className="min-h-11 rounded-lg bg-primary px-5 py-3 font-bold text-primary-foreground" onClick={() => setStarted(performance.now())}>
          Xem phim
        </button>
      </div>
    );
  }
  return <ActiveMoviePlayer {...props} autoPlay={Boolean(props.autoPlay || started !== null)} watchRequestedAt={started ?? props.watchRequestedAt} />;
};

export default MoviePlayer;

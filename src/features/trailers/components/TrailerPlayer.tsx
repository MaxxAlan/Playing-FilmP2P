import React from 'react';
import Spinner from '../../../shared/components/ui/Spinner.tsx';

interface TrailerPlayerProps {
  videoId: string | null;
  title: string;
  isLoading?: boolean;
  error?: string | null;
  searchUrl: string;
  searchLabel?: string;
  note?: string;
  loadingLabel?: string;
  autoplay?: boolean;
  containerClassName?: string;
}

const TrailerPlayer: React.FC<TrailerPlayerProps> = ({
  videoId,
  title,
  isLoading = false,
  error,
  searchUrl,
  searchLabel = 'Tìm trailer trên YouTube ↗',
  note = 'Không phát video mặc định sai phim.',
  loadingLabel,
  autoplay = false,
  containerClassName = '',
}) => (
  <div
    className={`aspect-video w-full rounded-2xl overflow-hidden border border-border shadow-lg bg-black relative ${containerClassName}`}
  >
    {isLoading ? (
      <div className="flex flex-col items-center justify-center gap-3 h-full">
        <Spinner />
        {loadingLabel && <p className="text-sm text-muted animate-pulse">{loadingLabel}</p>}
      </div>
    ) : videoId ? (
      <iframe
        src={`https://www.youtube.com/embed/${videoId}${autoplay ? '?autoplay=1&rel=0' : ''}`}
        title={`${title} - YouTube Trailer`}
        frameBorder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full h-full"
      />
    ) : (
      <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-4 bg-gradient-to-br from-black via-slate-950 to-black">
        <div className="text-4xl" aria-hidden="true">
          🎬
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Chưa có trailer được xác minh</p>
          <p className="text-xs text-slate-400 mt-1">{note}</p>
        </div>
        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl transition"
        >
          {searchLabel}
        </a>
        {error && (
          <p className="text-xs text-amber-400" role="status">
            {error}
          </p>
        )}
      </div>
    )}
  </div>
);

export default TrailerPlayer;
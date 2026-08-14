import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Movie } from '../model/movie.ts';
import LazyImage from '../../../shared/components/ui/LazyImage.tsx';
import StarIcon from '../../../shared/icons/StarIcon.tsx';
import TrailerModal from '../../trailers/components/TrailerModal.tsx';
import QuickPreviewModal from './QuickPreviewModal.tsx';
import { movieDetailPath } from '../lib/movieRoutes.ts';

interface MovieCardProps {
  movie: Movie;
  onOpenTrailer?: (movie: Movie) => void;
}

const MovieCard: React.FC<MovieCardProps> = ({ movie, onOpenTrailer }) => {
  const navigate = useNavigate();
  const [isTrailerOpen, setIsTrailerOpen] = useState(false);
  const [isQuickPreviewOpen, setIsQuickPreviewOpen] = useState(false);

  const movieLink = movieDetailPath(movie.id, true);

  const handleWatchNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsQuickPreviewOpen(false);
    navigate(movieLink, { state: { autoplay: true } });
  };

  const handleOpenDetail = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsQuickPreviewOpen(true);
  };

  const handleOpenTrailer = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsQuickPreviewOpen(false);

    if (onOpenTrailer) {
      onOpenTrailer(movie);
    } else {
      setIsTrailerOpen(true);
    }
  };

  const displayRating = movie.rating?.toFixed(1) || '—';
  const movieType = movie.episodes && movie.episodes.length > 0 ? 'PHIM BỘ' : 'PHIM LẺ';
  const durationText =
    movie.episodes && movie.episodes.length > 0
      ? `${movie.episodes.length} Tập`
      : movie.duration || 'Chưa rõ';

  return (
    <>
      <div className="group relative bg-card rounded-2xl overflow-hidden border border-border hover:border-purple-500/60 hover:shadow-2xl transition-all duration-300 cursor-pointer flex flex-col h-full">
        <button
          type="button"
          onClick={handleWatchNow}
          className="absolute inset-0 z-[15] cursor-pointer rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary"
          aria-label={`Xem ${movie.title}`}
        />
        {/* Poster Container */}
        <div className="relative w-full aspect-[2/3] overflow-hidden bg-black/40">
          <LazyImage
            placeholderClassName="w-full h-full"
            src={movie.posterUrl}
            alt={`Poster for ${movie.title}`}
            className="w-full h-full object-cover"
          />

          {/* Top Rating Badge */}
          <div className="absolute top-2.5 left-2.5 z-10 bg-black/75 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 border border-white/20 shadow">
            <StarIcon className="w-3.5 h-3.5 text-yellow-400" />
            <span>★ {displayRating}</span>
          </div>

          {/* Top Duration Badge */}
          <div className="absolute top-2.5 right-2.5 z-10 bg-black/75 backdrop-blur-md text-white/90 px-2 py-1 rounded-md text-[11px] font-medium border border-white/10 shadow">
            ⏱️ {durationText}
          </div>

          {/* Bottom Left Year Badge */}
          <div className="absolute bottom-2.5 left-2.5 z-10 bg-black/75 backdrop-blur-md text-slate-200 px-2 py-0.5 rounded text-[10px] font-semibold">
            {movie.year ?? ''}
          </div>

          {/* Bottom Right Purple Type Badge */}
          <div className="absolute bottom-2.5 right-2.5 z-10 bg-purple-600 text-white px-2 py-0.5 rounded text-[10px] font-bold shadow">
            {movieType}
          </div>

          {/* Quick Hover Overlay preview indicator */}
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end gap-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 opacity-0 transition-opacity duration-300 group-hover:pointer-events-auto group-hover:opacity-100">
            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-purple-400 font-extrabold">
                {movie.genre?.[0] || 'Phim Mới'}
              </span>
              <h4 className="text-xs font-bold text-white line-clamp-2 drop-shadow">
                {movie.title}
              </h4>
            </div>

            {/* Quick Action Buttons on Hover Overlay */}
            <div className="flex flex-col gap-1.5 pt-1">
              <button
                onClick={handleWatchNow}
                className="w-full py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-extrabold rounded-xl shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-1"
              >
                <span>▶ Xem Ngay</span>
              </button>

              <button
                onClick={handleOpenTrailer}
                className="w-full py-1 backdrop-blur-md bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold rounded-xl border border-white/30 transition flex items-center justify-center gap-1"
              >
                <span>🎬 Trailer</span>
              </button>
            </div>
          </div>
        </div>

        {/* Card Title & Info Footer */}
        <div className="relative z-20 p-3 bg-card flex flex-col justify-between flex-1">
          <div className="flex items-center gap-2">
            <h3
              className="min-w-0 flex-1 font-semibold text-xs text-card-foreground truncate group-hover:text-purple-400 transition-colors"
              title={movie.title}
            >
              {movie.title}
            </h3>
            <button
              type="button"
              onClick={handleOpenDetail}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-muted text-muted transition hover:border-foreground hover:text-foreground"
              aria-label={`Mở chi tiết ${movie.title}`}
              aria-expanded={isQuickPreviewOpen}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>
          <div className="flex items-center justify-between mt-1 text-[11px] text-muted">
            <span>{movie.year}</span>
            <span className="font-semibold text-yellow-500 flex items-center gap-0.5">
              ★ {displayRating}
            </span>
          </div>
        </div>
      </div>

      {/* Rich Hover Preview Card (Popup Xem Nhanh Phim XEMPHIMP2P) */}
      <QuickPreviewModal
        movie={movie}
        isOpen={isQuickPreviewOpen}
        onClose={() => setIsQuickPreviewOpen(false)}
      />

      {/* Internal Trailer Modal when needed */}
      {!onOpenTrailer && (
        <TrailerModal
          movie={movie}
          isOpen={isTrailerOpen}
          onClose={() => setIsTrailerOpen(false)}
          onWatchNow={(m) => {
            setIsTrailerOpen(false);
            navigate(movieDetailPath(m.id, true), { state: { autoplay: true } });
          }}
        />
      )}
    </>
  );
};

export default MovieCard;

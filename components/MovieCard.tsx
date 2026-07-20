import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Movie } from '../types';
import LazyImage from './LazyImage';
import StarIcon from './icons/StarIcon';
import TrailerModal from './TrailerModal';

interface MovieCardProps {
  movie: Movie;
  onOpenTrailer?: (movie: Movie) => void;
}

const MovieCard: React.FC<MovieCardProps> = ({ movie, onOpenTrailer }) => {
  const navigate = useNavigate();
  const [isTrailerOpen, setIsTrailerOpen] = useState(false);
  const movieLink = `/movie/${movie.id}?autoplay=1`;

  const handleWatchNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(movieLink, { state: { autoplay: true } });
  };

  const handleOpenTrailer = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onOpenTrailer) {
      onOpenTrailer(movie);
    } else {
      setIsTrailerOpen(true);
    }
  };

  const displayRating = movie.rating?.toFixed(1) || '8.5';
  const durationText = movie.episodes && movie.episodes.length > 0 
    ? `${movie.episodes.length} Tập` 
    : '120 phút';

  return (
    <>
      <div 
        onClick={handleWatchNow}
        className="group relative bg-card rounded-2xl overflow-hidden border border-border hover:border-primary/60 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 hover:scale-105 cursor-pointer flex flex-col h-full"
      >
        {/* Poster Container */}
        <div className="relative w-full aspect-[2/3] overflow-hidden bg-black/40">
          <LazyImage
            placeholderClassName="w-full h-full"
            src={movie.posterUrl}
            alt={`Poster for ${movie.title}`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />

          {/* Top Rating Badge */}
          <div className="absolute top-2.5 left-2.5 z-10 bg-black/70 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 border border-white/20 shadow">
            <StarIcon className="w-3.5 h-3.5 text-yellow-400" />
            <span>{displayRating}</span>
          </div>

          {/* Top Duration Badge */}
          <div className="absolute top-2.5 right-2.5 z-10 bg-black/70 backdrop-blur-md text-white/90 px-2 py-1 rounded-md text-[11px] font-medium border border-white/10 shadow">
            ⏱️ {durationText}
          </div>

          {/* Hover Tooltip Overlay with 2 CTA Buttons */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 p-4 flex flex-col justify-end gap-3 z-20">
            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-primary font-bold">
                {movie.genre?.[0] || 'Phim Mới'}
              </span>
              <h4 className="text-sm font-bold text-white line-clamp-2 drop-shadow">
                {movie.title}
              </h4>
              <div className="flex items-center gap-2 text-xs text-gray-300">
                <span>{movie.year}</span>
                <span>•</span>
                <span>⭐ {displayRating}/10</span>
              </div>
            </div>

            {/* 2 CTA Buttons */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={handleWatchNow}
                className="w-full py-2 bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white text-xs font-extrabold rounded-xl shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-1.5"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Xem Phim Ngay</span>
              </button>

              <button
                onClick={handleOpenTrailer}
                className="w-full py-1.5 backdrop-blur-md bg-white/20 hover:bg-white/30 text-white text-xs font-semibold rounded-xl border border-white/30 transition-all flex items-center justify-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                </svg>
                <span>Xem Trailer</span>
              </button>
            </div>
          </div>
        </div>

        {/* Card Title & Info Footer */}
        <div className="p-3 bg-card flex flex-col justify-between flex-1">
          <h3 
            className="font-semibold text-xs text-card-foreground truncate group-hover:text-primary transition-colors"
            title={movie.title}
          >
            {movie.title}
          </h3>
          <div className="flex items-center justify-between mt-1 text-[11px] text-muted">
            <span>{movie.year}</span>
            <span className="font-semibold text-yellow-500 flex items-center gap-0.5">
              ⭐ {displayRating}
            </span>
          </div>
        </div>
      </div>

      {/* Internal Trailer Modal when not using parent handler */}
      {!onOpenTrailer && (
        <TrailerModal
          movie={movie}
          isOpen={isTrailerOpen}
          onClose={() => setIsTrailerOpen(false)}
          onWatchNow={(m) => {
            setIsTrailerOpen(false);
            navigate(`/movie/${m.id}?autoplay=1`, { state: { autoplay: true } });
          }}
        />
      )}
    </>
  );
};

export default MovieCard;

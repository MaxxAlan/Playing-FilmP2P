import { posterSrcSet, selectVariant } from '../../../shared/lib/mediaVariants.ts';
import { deviceProfile } from '../../../shared/lib/deviceProfile.ts';
﻿import React, { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Movie } from '../model/movie.ts';
import StarIcon from '../../../shared/icons/StarIcon.tsx';
import LazyImage from '../../../shared/components/ui/LazyImage.tsx';
const TrailerModal = lazy(() => import('../../trailers/components/TrailerModal.tsx'));
import { movieDetailPath } from '../lib/movieRoutes.ts';

interface HeroProps {
  movie?: Movie;
  t?: (key: string) => string;
  onHoverChange?: (paused: boolean) => void;
}

const Hero: React.FC<HeroProps> = ({ movie, t = (key) => key, onHoverChange }) => {
  const navigate = useNavigate();
  const [isHovering, setIsHovering] = useState(false);
  const [isTrailerModalOpen, setIsTrailerModalOpen] = useState(false);

  if (!movie) {
    return (
      <section
        className="relative w-full min-h-[440px] h-[65svh] md:h-[70vh] rounded-2xl overflow-hidden my-8 shadow-2xl bg-gray-200 dark:bg-gray-800 animate-pulse"
        role="region"
        aria-label="Loading featured movie"
      />
    );
  }

  const handleInteractionStart = () => {
    setIsHovering(true);
    if (onHoverChange) onHoverChange(true);
  };

  const handleInteractionEnd = () => {
    setIsHovering(false);
    if (onHoverChange) onHoverChange(false);
  };

  const displayRating = movie.rating != null ? movie.rating.toFixed(1) : null;

  const handleWatchNow = (targetMovie?: Movie) => {
    const m = targetMovie || movie;
    navigate(movieDetailPath(m.id, true), { state: { autoplay: true } });
  };

  return (
    <>
      <section
        onMouseEnter={handleInteractionStart}
        onMouseLeave={handleInteractionEnd}
        onTouchStart={handleInteractionStart}
        onTouchEnd={handleInteractionEnd}
        onFocus={handleInteractionStart}
        onBlur={handleInteractionEnd}
        tabIndex={0}
        role="region"
        aria-label={`Featured movie: ${movie.title}`}
        className="relative w-full min-h-[440px] h-[65svh] md:h-[70vh] rounded-2xl overflow-hidden my-8 shadow-2xl group cursor-pointer"
      >
        {/* Background Poster */}
        <div className="absolute inset-0">
          <LazyImage
            fallbackSrc={movie.posterUrl} src={selectVariant(movie.posterVariants, deviceProfile.posterWidth) ?? movie.posterUrl} srcSet={posterSrcSet(movie.posterVariants, deviceProfile.posterWidth)} sizes="100vw"
            loading="eager"
            fetchPriority="high"
            alt={`Poster for ${movie.title}`}
            className={`w-full h-full object-cover object-center transition-transform duration-[5.999s] ease-linear ${
              deviceProfile.heroRotationMs === 0 ? 'scale-100' : isHovering ? 'scale-105' : 'scale-100 motion-safe:animate-[ken-burns_4s_ease-in-out_infinite]'
            }`}
            placeholderClassName="w-full h-full"
          />
        </div>

        {/* Gradient Overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />

        {/* Movie Info Content */}
        <div className="relative z-10 flex flex-col justify-end h-full p-6 md:p-12 text-white">
          <div className={`max-w-2xl ${deviceProfile.heroRotationMs > 0 ? 'motion-safe:animate-[fade-up_0.6s_ease-out]' : ''}`}>
            <h1 className="text-xl md:text-3xl lg:text-4xl font-extrabold mb-2 drop-shadow-lg">
              {movie.title}
            </h1>

            <div className="flex items-center gap-4 text-gray-200 mb-6">
              {movie.year ? <span className="text-lg font-semibold">{movie.year}</span> : null}
              {displayRating ? (
                <div className="flex items-center gap-1.5">
                  <StarIcon className="w-5 h-5 text-yellow-400" />
                  <span className="text-lg font-semibold">{displayRating}</span>
                </div>
              ) : null}
            </div>

            <p className="text-gray-100 text-base md:text-lg mb-6 line-clamp-3 leading-relaxed drop-shadow-md">
              {movie.summary}
            </p>

            <div className="flex flex-wrap gap-2 mb-8">
              {movie.genre?.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="text-xs md:text-sm bg-black/50 md:bg-white/20 md:backdrop-blur-sm px-3 py-1.5 rounded-full font-medium"
                >
                  {g}
                </span>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center flex-wrap gap-4">
              <button
                onClick={() => handleWatchNow(movie)}
                className="px-8 py-3.5 bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white font-bold rounded-xl transition-all duration-300 transform hover:scale-105 shadow-xl flex items-center gap-2"
              >
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>{t('Xem Phim Ngay')}</span>
              </button>

              <button
                onClick={() => setIsTrailerModalOpen(true)}
                className="px-6 py-3.5 bg-black/50 md:bg-white/20 md:backdrop-blur-md hover:bg-white/30 text-white font-semibold rounded-xl border border-white/30 transition-all duration-300 transform hover:scale-105 shadow-lg flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>Xem Trailer</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic YouTube Trailer Modal */}
      {isTrailerModalOpen && <Suspense fallback={<p role="status">Đang tải trailer…</p>}><TrailerModal
        movie={movie}
        isOpen={isTrailerModalOpen}
        onClose={() => setIsTrailerModalOpen(false)}
        onWatchNow={handleWatchNow}
      /></Suspense>}
    </>
  );
};

export default Hero;

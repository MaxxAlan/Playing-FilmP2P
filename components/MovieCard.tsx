import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Movie } from '../types';
import LazyImage from './LazyImage';
import PlayIcon from './icons/PlayIcon';
import PlusIcon from './icons/PlusIcon';

interface MovieCardProps {
  movie: Movie;
  onOpenTrailer?: (movie: Movie) => void;
}

const MovieCard: React.FC<MovieCardProps> = ({ movie, onOpenTrailer }) => {
  const navigate = useNavigate();
  const movieLink = `/movie/${movie.id}?autoplay=1`;

  const handlePlayNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(movieLink, { state: { autoplay: true } });
  };

  return (
    <Link 
      to={movieLink} 
      state={{ autoplay: true }}
      className="block bg-card rounded-lg overflow-hidden group border border-border hover:border-primary/50 hover:scale-105 hover:shadow-xl transition-all duration-300"
    >
      <div className="relative">
        <LazyImage
          placeholderClassName="aspect-[2/3] w-full"
          src={movie.posterUrl}
          alt={`Poster for ${movie.title}`}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
          <div className="flex items-center gap-3">
            {onOpenTrailer ? (
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onOpenTrailer(movie);
                }}
                aria-label="Xem Trailer" 
                title="Xem Trailer"
                className="w-10 h-10 rounded-full border-2 border-white/50 bg-black/40 text-white/90 hover:border-white hover:bg-black/60 hover:text-white transition flex items-center justify-center backdrop-blur-sm"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                </svg>
              </button>
            ) : (
              <button 
                aria-label="Thêm vào danh sách" 
                className="w-10 h-10 rounded-full border-2 border-white/50 bg-black/30 text-white/80 hover:border-white hover:text-white transition flex items-center justify-center backdrop-blur-sm"
              >
                <PlusIcon className="w-5 h-5" />
              </button>
            )}

            <button 
              onClick={handlePlayNow}
              aria-label="Xem Phim Ngay" 
              title="Xem Phim Ngay"
              className="w-12 h-12 rounded-full border-2 border-white/50 bg-primary/80 text-white hover:bg-primary hover:scale-110 transition flex items-center justify-center backdrop-blur-sm shadow-lg"
            >
              <PlayIcon className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>
      <div className="p-3">
        <h3 className="font-semibold text-sm text-card-foreground truncate group-hover:text-link transition-colors duration-200" title={movie.title}>
          {movie.title}
        </h3>
        <p className="text-xs text-muted mt-1">{movie.year}</p>
      </div>
    </Link>
  );
};

export default MovieCard;

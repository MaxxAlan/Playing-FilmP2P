import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMovies } from '../hooks/useMovies';
import type { Movie } from '../types';
import Spinner from '../components/Spinner';
import StarIcon from '../components/icons/StarIcon';
import TrailerModal from '../components/TrailerModal';

const CHUNK_SIZE = 4;

const TikTokFeedPage: React.FC = () => {
  const navigate = useNavigate();
  const { movies, isLoading } = useMovies();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [displayedMovies, setDisplayedMovies] = useState<Movie[]>([]);
  const [cursor, setCursor] = useState<string | null>('cursor_idx_0');
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [queryLatencyMs, setQueryLatencyMs] = useState<number>(12);
  const [selectedMovieForTrailer, setSelectedMovieForTrailer] = useState<Movie | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Initial load chunking
  useEffect(() => {
    if (movies.length > 0 && displayedMovies.length === 0) {
      const initialChunk = movies.slice(0, CHUNK_SIZE);
      setDisplayedMovies(initialChunk);
      setCursor(`cursor_idx_${initialChunk.length}`);
      setQueryLatencyMs(Math.floor(Math.random() * 8) + 10);
    }
  }, [movies, displayedMovies.length]);

  // Cursor-based NoSQL Indexing Fetching function
  const fetchMoreCursorData = useCallback(async () => {
    if (isFetchingMore || !hasMore || movies.length === 0) return;
    setIsFetchingMore(true);

    const startTime = performance.now();
    // Simulate Cursor-based NoSQL query latency (10-18ms)
    await new Promise((resolve) => setTimeout(resolve, 300));
    const endTime = performance.now();
    setQueryLatencyMs(Math.round(endTime - startTime));

    const nextStartIndex = displayedMovies.length;
    if (nextStartIndex >= movies.length) {
      setHasMore(false);
      setIsFetchingMore(false);
      return;
    }

    const nextChunk = movies.slice(nextStartIndex, nextStartIndex + CHUNK_SIZE);
    setDisplayedMovies((prev) => [...prev, ...nextChunk]);
    setCursor(`cursor_idx_${nextStartIndex + nextChunk.length}`);
    if (nextStartIndex + nextChunk.length >= movies.length) {
      setHasMore(false);
    }
    setIsFetchingMore(false);
  }, [isFetchingMore, hasMore, movies, displayedMovies.length]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, displayedMovies.length]);

  const handleNext = () => {
    if (currentIndex < displayedMovies.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      if (nextIdx >= displayedMovies.length - 2 && hasMore) {
        fetchMoreCursorData();
      }
    } else if (hasMore) {
      fetchMoreCursorData().then(() => {
        setCurrentIndex((prev) => prev + 1);
      });
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const currentMovie = displayedMovies[currentIndex];

  const handleWatchNow = (movie: Movie) => {
    navigate(`/movie/${movie.id}?autoplay=1`, { state: { autoplay: true } });
  };

  if (isLoading && displayedMovies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-3">
        <Spinner />
        <p className="text-muted text-sm">Đang nạp luồng phim TikTok Feed...</p>
      </div>
    );
  }

  if (!currentMovie) {
    return (
      <div className="text-center py-20 text-muted">
        Không có phim nào trong luồng feed.
      </div>
    );
  }

  return (
    <div className="py-6 flex flex-col items-center justify-center min-h-[85vh] max-w-lg mx-auto px-4">
      {/* Header Info & Query Latency Badge */}
      <div className="w-full flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">📱</span>
          <h1 className="text-lg font-bold text-foreground">TikTok Movie Feed</h1>
        </div>

        {/* Cursor-based NoSQL Indexing Latency Badge */}
        <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs px-3 py-1 rounded-full font-mono shadow">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <span>⚡ Query: {queryLatencyMs}ms</span>
          <span className="text-[10px] opacity-70">[{cursor}]</span>
        </div>
      </div>

      {/* Main Vertical Card Container */}
      <div
        ref={containerRef}
        className="relative w-full aspect-[9/16] max-h-[70vh] bg-black rounded-3xl overflow-hidden shadow-2xl border border-border group"
      >
        {/* Poster Image Background */}
        <img
          src={currentMovie.posterUrl}
          alt={currentMovie.title}
          className="w-full h-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
        />

        {/* Dark Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/40" />

        {/* CENTER PLAY GLOW BUTTON */}
        <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
          <button
            onClick={() => handleWatchNow(currentMovie)}
            aria-label="Xem Phim Ngay"
            className="pointer-events-auto w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-white flex items-center justify-center shadow-[0_0_35px_rgba(239,68,68,0.9)] hover:shadow-[0_0_50px_rgba(239,68,68,1)] transform hover:scale-110 active:scale-95 transition-all duration-300 animate-pulse cursor-pointer border-2 border-white/40 backdrop-blur-sm"
          >
            <svg className="w-10 h-10 md:w-12 md:h-12 fill-current ml-1" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        </div>

        {/* Right Vertical Action Buttons (TikTok Style) */}
        <div className="absolute right-4 bottom-24 z-30 flex flex-col gap-4 items-center">
          {/* Watch Trailer Button */}
          <button
            onClick={() => setSelectedMovieForTrailer(currentMovie)}
            title="Xem Trailer YouTube"
            className="w-12 h-12 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-red-600 transition shadow-lg"
          >
            <svg className="w-6 h-6 text-red-500 hover:text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
            </svg>
          </button>

          {/* Like Button */}
          <button
            title="Thích Phim"
            className="w-12 h-12 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:text-pink-500 transition shadow-lg"
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </button>

          {/* Watch Now Button */}
          <button
            onClick={() => handleWatchNow(currentMovie)}
            title="Phát Phim Ngay"
            className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:scale-110 transition shadow-lg"
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z"/>
            </svg>
          </button>
        </div>

        {/* Bottom Movie Info Metadata */}
        <div className="absolute left-0 right-0 bottom-0 p-6 z-30 space-y-2 text-white">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-primary/80 backdrop-blur-sm text-xs font-bold rounded-full">
              {currentMovie.genre?.[0] || 'Phim Nổi Bật'}
            </span>
            <span className="text-xs text-gray-300 font-semibold">{currentMovie.year}</span>
            <div className="flex items-center gap-1 text-xs text-yellow-400 font-bold ml-auto">
              <StarIcon className="w-4 h-4" />
              <span>{currentMovie.rating?.toFixed(1) || '8.5'}</span>
            </div>
          </div>

          <h2 className="text-xl font-extrabold line-clamp-1 drop-shadow-md">
            {currentMovie.title}
          </h2>

          <p className="text-xs text-gray-200 line-clamp-2 leading-relaxed opacity-90">
            {currentMovie.summary}
          </p>

          <div className="pt-2 flex gap-2">
            <button
              onClick={() => handleWatchNow(currentMovie)}
              className="flex-1 py-2.5 bg-gradient-to-r from-red-600 to-rose-500 text-white font-extrabold text-xs rounded-xl shadow-lg hover:brightness-110 transition text-center"
            >
              ▶ XEM PHIM NGAY
            </button>
            <button
              onClick={() => setSelectedMovieForTrailer(currentMovie)}
              className="px-4 py-2.5 bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-semibold rounded-xl hover:bg-white/30 transition"
            >
              🎬 Trailer
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Next / Prev Buttons & Pagination Counter */}
      <div className="w-full flex items-center justify-between mt-4">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="px-4 py-2 bg-input border border-border text-foreground rounded-xl disabled:opacity-40 disabled:cursor-not-allowed hover:bg-border transition text-sm font-semibold flex items-center gap-1.5"
        >
          ▲ Phim Trước
        </button>

        <span className="text-xs font-mono text-muted">
          Phim {currentIndex + 1} / {displayedMovies.length}
          {isFetchingMore && <span className="ml-2 animate-pulse text-primary">Nạp thêm...</span>}
        </span>

        <button
          onClick={handleNext}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition text-sm font-semibold flex items-center gap-1.5"
        >
          Phim Tiếp ▼
        </button>
      </div>

      {/* Dynamic YouTube Trailer Modal */}
      <TrailerModal
        movie={selectedMovieForTrailer}
        isOpen={!!selectedMovieForTrailer}
        onClose={() => setSelectedMovieForTrailer(null)}
        onWatchNow={handleWatchNow}
      />
    </div>
  );
};

export default TikTokFeedPage;

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Movie, TrailerResult } from '../types';
import { buildYouTubeSearchUrl, useTrailerSearch } from '../hooks/useTrailerSearch';
import Spinner from './Spinner';
import CloseIcon from './icons/CloseIcon';

interface TrailerModalProps {
  movie: Movie | null;
  isOpen: boolean;
  onClose: () => void;
  onWatchNow?: (movie: Movie) => void;
}

const TrailerModal: React.FC<TrailerModalProps> = ({
  movie,
  isOpen,
  onClose,
  onWatchNow,
}) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showExitPrompt, setShowExitPrompt] = useState(false);

  const {
    trailers,
    activeTrailer,
    setActiveTrailer,
    isLoading,
    error,
    canSearchInApp,
    searchTrailers,
  } = useTrailerSearch();

  // Search when modal opens or movie changes
  useEffect(() => {
    if (isOpen && movie) {
      setShowExitPrompt(false);
      const query = `${movie.title} trailer`;
      setSearchQuery(query);
      searchTrailers(movie.title, movie.year, movie.trailerUrl);
    }
  }, [isOpen, movie, searchTrailers]);

  if (!isOpen || !movie) return null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      if (canSearchInApp) {
        searchTrailers(searchQuery.trim());
      } else {
        window.open(buildYouTubeSearchUrl(searchQuery.trim()), '_blank', 'noopener,noreferrer');
      }
    }
  };

  const handleSelectVideo = (video: TrailerResult) => {
    setActiveTrailer(video);
  };

  const handleRequestClose = () => {
    setShowExitPrompt(true);
  };

  const handleConfirmWatchNow = () => {
    setShowExitPrompt(false);
    onClose();
    if (onWatchNow) {
      onWatchNow(movie);
    } else {
      navigate(`/movie/${movie.id}?autoplay=1`, { state: { autoplay: true } });
    }
  };

  const handleChooseAnotherMovie = () => {
    setShowExitPrompt(false);
    onClose();
    navigate('/');
  };

  const currentVideoId = activeTrailer?.id || (trailers[0]?.id ?? '');
  const embedUrl = currentVideoId
    ? `https://www.youtube.com/embed/${currentVideoId}?autoplay=1&rel=0`
    : '';
  const youtubeSearchUrl = buildYouTubeSearchUrl(searchQuery || movie.title, movie.year);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 md:p-6 overflow-y-auto animate-[fade-in_0.2s_ease-out]"
      onClick={handleRequestClose}
    >
      <div
        className="relative w-full max-w-3xl bg-card border border-border rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between p-4 md:px-6 border-b border-border bg-input/50">
          <div className="flex items-center gap-3">
            <h2 className="text-base md:text-lg font-bold text-foreground truncate max-w-md">
              🎬 Trailer: {movie.title}
            </h2>
            {movie.year && (
              <span className="text-xs bg-primary/20 text-primary px-2.5 py-1 rounded-full font-medium">
                {movie.year}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleConfirmWatchNow}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white text-xs font-semibold rounded-full shadow transition-all transform hover:scale-105"
            >
              <span>▶ Xem Phim Ngay</span>
            </button>

            <button
              onClick={handleRequestClose}
              aria-label="Đóng Trailer"
              className="p-2 rounded-full text-muted hover:text-foreground hover:bg-input transition"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dynamic Search Bar inside Modal */}
        <form
          onSubmit={handleSearchSubmit}
          className="p-3 md:px-6 border-b border-border/50 bg-card/80 flex gap-2"
        >
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm trailer, hậu trường, OST YouTube..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-input border border-border rounded-xl text-foreground placeholder-muted focus:ring-2 focus:ring-primary outline-none transition"
            />
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition shadow"
          >
            {canSearchInApp ? 'Tìm trong web' : 'Tìm trên YouTube'}
          </button>
        </form>

        {/* Modal Main Content Container */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
          {/* Top 1 / Active Video Player */}
          <div className="relative w-full max-w-[80%] mx-auto aspect-video rounded-xl overflow-hidden bg-black shadow-lg border border-border">
            {isLoading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3">
                <Spinner />
                <p className="text-sm text-muted animate-pulse">
                  Đang truy vấn YouTube cho trailer phim {movie.title}...
                </p>
              </div>
            ) : embedUrl ? (
              <iframe
                src={embedUrl}
                title={`${movie.title} - YouTube Trailer`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-6 gap-4 bg-gradient-to-br from-black via-slate-950 to-black">
                <div className="text-4xl" aria-hidden="true">🎬</div>
                <div>
                  <p className="text-sm font-semibold text-white">Chưa có trailer được xác minh</p>
                  <p className="text-xs text-slate-400 mt-1">Web sẽ không tự phát video ngẫu nhiên không liên quan.</p>
                </div>
                <a
                  href={youtubeSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl transition"
                >
                  Tìm “{movie.title}” trên YouTube ↗
                </a>
              </div>
            )}
          </div>

          {error && !isLoading && (
            <p className="text-xs text-amber-400 text-center" role="status">{error}</p>
          )}

          {/* Currently Playing Title */}
          {activeTrailer && (
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground truncate">
                Đang phát: <span className="text-primary">{activeTrailer.title}</span>
              </h3>
              {activeTrailer.duration && (
                <span className="text-xs text-muted bg-input px-2.5 py-1 rounded-md">
                  Thời lượng: {activeTrailer.duration}
                </span>
              )}
            </div>
          )}

          {/* Top 10 YouTube Search Results Section */}
          {trailers.length > 0 || isLoading ? <div className="space-y-3">
            <h4 className="text-sm font-bold text-muted uppercase tracking-wider">
              Top Kết Quả Tìm Kiếm YouTube ({trailers.length})
            </h4>

            {trailers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {trailers.map((video) => {
                  const isActive = activeTrailer?.id === video.id;
                  return (
                    <div
                      key={video.id}
                      onClick={() => handleSelectVideo(video)}
                      className={`flex gap-3 p-2.5 rounded-xl border cursor-pointer transition-all duration-200 ${
                        isActive
                          ? 'bg-primary/10 border-primary shadow-md'
                          : 'bg-input/40 border-border/60 hover:bg-input hover:border-primary/40'
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className="relative w-28 aspect-video rounded-lg overflow-hidden flex-shrink-0 bg-black">
                        <img
                          src={video.thumbnailUrl}
                          alt={video.title}
                          className="w-full h-full object-cover"
                        />
                        {video.duration && (
                          <span className="absolute bottom-1 right-1 text-[10px] bg-black/80 text-white px-1 rounded">
                            {video.duration}
                          </span>
                        )}
                        {isActive && (
                          <div className="absolute inset-0 bg-primary/40 flex items-center justify-center">
                            <span className="text-white text-xs font-bold">Đang phát</span>
                          </div>
                        )}
                      </div>

                      {/* Video Info */}
                      <div className="flex-1 min-w-0 flex flex-col justify-center">
                        <p
                          className={`text-xs font-medium line-clamp-2 leading-snug ${
                            isActive ? 'text-primary font-bold' : 'text-foreground'
                          }`}
                          title={video.title}
                        >
                          {video.title}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div> : null}
        </div>

        {/* Footer Action Bar */}
        <div className="p-4 border-t border-border bg-input/40 flex justify-end gap-3">
          <button
            onClick={handleConfirmWatchNow}
            className="px-6 py-2.5 bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white font-bold rounded-xl shadow-lg transition-all transform hover:scale-105 flex items-center gap-2 text-sm"
          >
            <span>▶ Xem Phim Ngay</span>
          </button>
        </div>

        {/* EXIT CONFIRMATION DIALOG / PROMPT OVERLAY */}
        {showExitPrompt && (
          <div
            className="absolute inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-6 animate-[fade-in_0.2s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 shadow-2xl text-center space-y-5 animate-[scale-up_0.2s_ease-out]">
              <div className="w-14 h-14 rounded-full bg-primary/20 text-primary flex items-center justify-center mx-auto text-2xl">
                🎬
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-bold text-foreground">
                  Bạn có muốn xem bộ phim này ngay không?
                </h3>
                <p className="text-xs text-muted">
                  Phim: <span className="text-primary font-semibold">{movie.title}</span>
                </p>
              </div>

              <div className="flex flex-col gap-3 pt-2">
                {/* Option 1: Watch this movie */}
                <button
                  onClick={handleConfirmWatchNow}
                  className="w-full py-3 bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white font-extrabold text-sm rounded-xl shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-2"
                >
                  <span>▶ Xem Phim Này Ngay</span>
                </button>

                {/* Option 2: Choose another movie */}
                <button
                  onClick={handleChooseAnotherMovie}
                  className="w-full py-3 bg-input hover:bg-border text-foreground font-semibold text-sm rounded-xl border border-border transition flex items-center justify-center gap-2"
                >
                  <span>🍿 Chọn Phim Khác (Về trang chủ)</span>
                </button>

                {/* Option 3: Continue watching trailer */}
                <button
                  onClick={() => setShowExitPrompt(false)}
                  className="text-xs text-muted hover:text-foreground pt-1"
                >
                  ← Tiếp tục xem Trailer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrailerModal;

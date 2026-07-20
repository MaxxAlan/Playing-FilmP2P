import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Movie } from '../types';
import LazyImage from './LazyImage';
import StarIcon from './icons/StarIcon';
import TrailerModal from './TrailerModal';

interface QuickPreviewModalProps {
  movie: Movie | null;
  isOpen: boolean;
  onClose: () => void;
  positionStyle?: React.CSSProperties;
}

const QuickPreviewModal: React.FC<QuickPreviewModalProps> = ({
  movie,
  isOpen,
  onClose,
  positionStyle,
}) => {
  const navigate = useNavigate();
  const [isTrailerModalOpen, setIsTrailerModalOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  if (!isOpen || !movie) return null;

  const displayRating = movie.rating?.toFixed(1) || '7.5';
  const movieType = (movie.episodes && movie.episodes.length > 0) ? 'PHIM BỘ' : 'PHIM LẺ';
  const durationText = (movie.episodes && movie.episodes.length > 0) 
    ? `${movie.episodes.length} Tập` 
    : '110 phút';

  const handleWatchNow = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClose();
    navigate(`/movie/${movie.id}?autoplay=1`, { state: { autoplay: true } });
  };

  const handleOpenTrailer = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsTrailerModalOpen(true);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(window.location.origin + `/#/movie/${movie.id}`);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleMouseLeaveModal = () => {
    if (!isTrailerModalOpen) {
      onClose();
    }
  };

  return (
    <>
      {/* Quick Preview Card Container - Hidden when Trailer Modal is active */}
      {!isTrailerModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/70 backdrop-blur-md animate-[fade-in_0.2s_ease-out]"
          onClick={onClose}
          onMouseLeave={handleMouseLeaveModal}
        >
          {/* Main Popup Container Expanded 2.6x */}
          <div
            style={positionStyle}
            className="relative w-full max-w-5xl bg-[#0f172a] border border-slate-700/80 rounded-3xl p-6 sm:p-10 shadow-2xl text-white my-auto overflow-hidden animate-[scale-up_0.2s_ease-out] ring-1 ring-purple-500/20"
            onClick={(e) => e.stopPropagation()}
            onMouseLeave={handleMouseLeaveModal}
          >
            {/* Close Button Top Right */}
            <button
              onClick={onClose}
              aria-label="Close Preview"
              className="absolute top-5 right-5 z-20 w-10 h-10 rounded-full bg-slate-800/80 hover:bg-purple-600 text-slate-300 hover:text-white flex items-center justify-center transition shadow-lg text-lg font-bold"
            >
              ✕
            </button>

            {/* 2-COLUMN LAYOUT */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              
              {/* LEFT COLUMN: Poster & Badges */}
              <div className="md:col-span-5 flex justify-center">
                <div className="relative w-full max-w-[280px] md:max-w-[320px] aspect-[2/3] rounded-2xl overflow-hidden border-2 border-slate-700/80 shadow-2xl bg-slate-900 group">
                  <LazyImage
                    src={movie.posterUrl}
                    alt={`Poster for ${movie.title}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    placeholderClassName="w-full h-full"
                  />

                  {/* Top-Left: Star Rating Badge */}
                  <div className="absolute top-3 left-3 bg-black/85 backdrop-blur-md text-white px-3 py-1 rounded-full text-sm font-extrabold flex items-center gap-1.5 border border-yellow-500/40 shadow-lg">
                    <StarIcon className="w-4 h-4 text-yellow-400" />
                    <span>★ {displayRating}</span>
                  </div>

                  {/* Bottom-Left: Release Year Badge */}
                  <div className="absolute bottom-3 left-3 bg-black/85 backdrop-blur-md text-slate-200 px-3 py-1 rounded-lg text-xs font-bold border border-white/20 shadow-lg">
                    {movie.year || 2014}
                  </div>

                  {/* Bottom-Right: Purple Movie Type Badge */}
                  <div className="absolute bottom-3 right-3 bg-purple-600 text-white font-extrabold text-xs uppercase px-3 py-1 rounded-lg shadow-lg tracking-wider">
                    {movieType}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Info & Action Buttons */}
              <div className="md:col-span-7 flex flex-col justify-between space-y-6">
                {/* Row 1: Title & Duration Badge */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <h3 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-white drop-shadow-md leading-tight" title={movie.title}>
                    {movie.title}
                  </h3>
                  <span className="text-sm font-bold text-purple-300 bg-purple-950/80 border border-purple-700/80 px-3.5 py-1.5 rounded-xl flex-shrink-0 shadow">
                    ⏱️ {durationText}
                  </span>
                </div>

                {/* Row 2: Genre Pills */}
                <div className="flex flex-wrap gap-2">
                  {(movie.genre || ['Hành Động', 'Trinh Thám', 'Tội Phạm', 'Giặt Gân']).map((g) => (
                    <span
                      key={g}
                      className="px-4 py-1.5 bg-slate-800/90 text-slate-200 text-xs md:text-sm rounded-full border border-slate-700 font-semibold shadow-sm"
                    >
                      {g}
                    </span>
                  ))}
                </div>

                {/* Row 3: Summary Description */}
                <p className="text-sm md:text-base text-slate-200 leading-relaxed line-clamp-4 drop-shadow">
                  {movie.summary || 'Bộ phim hấp dẫn mang đến những tình tiết kịch tính, mãn nhãn và đầy bất ngờ cho khán giả.'}
                </p>

                {/* Row 4: Satisfaction Rating Bar */}
                <div className="bg-slate-800/80 border border-slate-700/70 p-4 rounded-2xl space-y-2.5 shadow-md">
                  <div className="flex items-center justify-between text-xs md:text-sm font-bold">
                    <span className="text-emerald-400 flex items-center gap-1.5">
                      👍 98% Hài lòng <span className="text-slate-400 font-normal text-xs">(1,768 lượt thích)</span>
                    </span>
                    <span className="text-rose-400 font-bold">👎 28</span>
                  </div>
                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-slate-700 rounded-full overflow-hidden flex shadow-inner">
                    <div className="h-full bg-emerald-500 w-[98%]" />
                    <div className="h-full bg-rose-500 w-[2%]" />
                  </div>
                </div>

                {/* Row 5: Action Buttons Row */}
                <div className="pt-3 flex flex-wrap items-center gap-3">
                  {/* Primary Button: ▶ Xem Ngay */}
                  <button
                    onClick={handleWatchNow}
                    className="flex-1 min-w-[170px] py-3.5 px-6 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-sm md:text-base rounded-2xl shadow-xl shadow-purple-900/50 transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    <span>▶ Xem Ngay</span>
                  </button>

                  {/* Bordered Button: 🎬 Trailer */}
                  <button
                    onClick={handleOpenTrailer}
                    className="py-3.5 px-5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs md:text-sm font-bold rounded-2xl border border-slate-600 transition flex items-center gap-2 shadow"
                  >
                    <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    </svg>
                    <span>🎬 Trailer</span>
                  </button>

                  {/* Circular Icon Buttons */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsBookmarked(!isBookmarked);
                    }}
                    title={isBookmarked ? 'Đã lưu thư viện' : 'Lưu thư viện'}
                    className={`w-11 h-11 text-base rounded-2xl border transition flex items-center justify-center shadow ${
                      isBookmarked 
                        ? 'bg-purple-600 border-purple-500 text-white' 
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-purple-500 hover:text-white'
                    }`}
                  >
                    🔖
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      alert(`Đang khởi tạo tải xuống phim: ${movie.title}`);
                    }}
                    title="Tải phim"
                    className="w-11 h-11 text-base rounded-2xl bg-slate-800 border border-slate-700 text-slate-300 hover:border-purple-500 hover:text-white transition flex items-center justify-center shadow"
                  >
                    📥
                  </button>

                  <button
                    onClick={handleShare}
                    title={copiedShare ? 'Đã sao chép liên kết!' : 'Chia sẻ'}
                    className="w-11 h-11 text-base rounded-2xl bg-slate-800 border border-slate-700 text-slate-300 hover:border-purple-500 hover:text-white transition flex items-center justify-center relative shadow"
                  >
                    🔗
                    {copiedShare && (
                      <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-purple-600 text-white text-xs font-bold px-2.5 py-1 rounded shadow-lg whitespace-nowrap z-30">
                        Đã sao chép!
                      </span>
                    )}
                  </button>
                </div>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* Embedded YouTube Trailer Modal */}
      <TrailerModal
        movie={movie}
        isOpen={isTrailerModalOpen}
        onClose={() => {
          setIsTrailerModalOpen(false);
          onClose();
        }}
        onWatchNow={(m) => {
          setIsTrailerModalOpen(false);
          onClose();
          navigate(`/movie/${m.id}?autoplay=1`, { state: { autoplay: true } });
        }}
      />
    </>
  );
};

export default QuickPreviewModal;

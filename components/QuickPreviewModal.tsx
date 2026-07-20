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
    setIsTrailerModalOpen(true);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(window.location.origin + `/#/movie/${movie.id}`);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  return (
    <>
      {/* Modal Popup Wrapper with Backdrop Blur */}
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      >
        {/* Main Popup Container (bg-[#0f172a], rounded-2xl, shadow-2xl) */}
        <div
          style={positionStyle}
          className="relative w-full max-w-2xl bg-[#0f172a] border border-slate-700/60 rounded-2xl p-5 shadow-2xl text-white my-auto overflow-hidden animate-[scale-up_0.2s_ease-out]"
          onClick={(e) => e.stopPropagation()}
          onMouseLeave={onClose}
        >
          {/* Close Button Top Right */}
          <button
            onClick={onClose}
            aria-label="Close Preview"
            className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
          >
            ✕
          </button>

          {/* 2-COLUMN LAYOUT */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            
            {/* LEFT COLUMN: Poster & Badges */}
            <div className="md:col-span-4 flex justify-center">
              <div className="relative w-full max-w-[180px] aspect-[2/3] rounded-xl overflow-hidden border border-slate-700/60 shadow-xl bg-slate-900 group">
                <LazyImage
                  src={movie.posterUrl}
                  alt={`Poster for ${movie.title}`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  placeholderClassName="w-full h-full"
                />

                {/* Top-Left: Star Rating Badge */}
                <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-md text-white px-2 py-0.5 rounded-full text-xs font-bold flex items-center gap-1 border border-white/20 shadow">
                  <StarIcon className="w-3.5 h-3.5 text-yellow-400" />
                  <span>★ {displayRating}</span>
                </div>

                {/* Bottom-Left: Release Year Badge */}
                <div className="absolute bottom-2 left-2 bg-black/80 backdrop-blur-md text-slate-200 px-2 py-0.5 rounded-md text-[11px] font-medium border border-white/10 shadow">
                  {movie.year || 2014}
                </div>

                {/* Bottom-Right: Purple Movie Type Badge */}
                <div className="absolute bottom-2 right-2 bg-purple-600/95 text-white font-bold text-[10px] uppercase px-2 py-0.5 rounded shadow">
                  {movieType}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Info & Action Buttons */}
            <div className="md:col-span-8 flex flex-col justify-between space-y-3">
              {/* Row 1: Title & Duration Badge */}
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-xl font-bold text-white line-clamp-1 truncate drop-shadow" title={movie.title}>
                  {movie.title}
                </h3>
                <span className="text-xs font-semibold text-purple-300 bg-purple-950/60 border border-purple-800/60 px-2.5 py-1 rounded-md flex-shrink-0">
                  ⏱️ {durationText}
                </span>
              </div>

              {/* Row 2: Genre Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(movie.genre || ['Hành Động', 'Trinh Thám', 'Tội Phạm']).map((g) => (
                  <span
                    key={g}
                    className="px-2.5 py-0.5 bg-slate-800 text-slate-300 text-[11px] rounded-full border border-slate-700 font-medium"
                  >
                    {g}
                  </span>
                ))}
              </div>

              {/* Row 3: Summary Description */}
              <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                {movie.summary || 'Bộ phim hấp dẫn mang đến những tình tiết kịch tính, mãn nhãn và đầy bất ngờ cho khán giả.'}
              </p>

              {/* Row 4: Satisfaction Rating Bar */}
              <div className="bg-slate-800/60 border border-slate-700/50 p-2.5 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    👍 98% Hài lòng <span className="text-slate-400 font-normal">(1,768 lượt thích)</span>
                  </span>
                  <span className="text-rose-400 text-[11px] font-medium">👎 28</span>
                </div>
                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden flex">
                  <div className="h-full bg-emerald-500 w-[98%]" />
                  <div className="h-full bg-rose-500 w-[2%]" />
                </div>
              </div>

              {/* Row 5: Action Buttons Row */}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                {/* Primary Button: ▶ Xem Ngay */}
                <button
                  onClick={handleWatchNow}
                  className="flex-1 min-w-[130px] py-2.5 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-purple-900/40 transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  <span>▶ Xem Ngay</span>
                </button>

                {/* Bordered Button: 🎬 Trailer */}
                <button
                  onClick={handleOpenTrailer}
                  className="py-2.5 px-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-600 transition flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  </svg>
                  <span>🎬 Trailer</span>
                </button>

                {/* Circular Icon Buttons: Bookmark, Download, Share */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsBookmarked(!isBookmarked);
                  }}
                  title={isBookmarked ? 'Đã lưu thư viện' : 'Lưu thư viện'}
                  className={`w-9 h-9 rounded-full border transition flex items-center justify-center ${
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
                  className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:border-purple-500 hover:text-white transition flex items-center justify-center"
                >
                  📥
                </button>

                <button
                  onClick={handleShare}
                  title={copiedShare ? 'Đã sao chép liên kết!' : 'Chia sẻ'}
                  className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:border-purple-500 hover:text-white transition flex items-center justify-center relative"
                >
                  🔗
                  {copiedShare && (
                    <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-purple-600 text-white text-[10px] px-2 py-0.5 rounded shadow whitespace-nowrap">
                      Đã sao chép!
                    </span>
                  )}
                </button>
              </div>

            </div>

          </div>
        </div>
      </div>

      {/* Embedded YouTube Trailer Modal */}
      <TrailerModal
        movie={movie}
        isOpen={isTrailerModalOpen}
        onClose={() => setIsTrailerModalOpen(false)}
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

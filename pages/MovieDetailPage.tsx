import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useSearchParams, useLocation } from 'react-router-dom';
import { useMovies } from '../hooks/useMovies';
import Spinner from '../components/Spinner';
import type { Episode } from '../types';
import RecommendedMovies from '../components/RecommendedMovies';
import StarIcon from '../components/icons/StarIcon';
import LazyImage from '../components/LazyImage';
import { buildYouTubeSearchUrl, useTrailerSearch } from '../hooks/useTrailerSearch';
import TrailerModal from '../components/TrailerModal';

const MovieDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { movies, isLoading, error } = useMovies();
  const [selectedEpisode, setSelectedEpisode] = useState<Episode | null>(null);
  const [isTrailerModalOpen, setIsTrailerModalOpen] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);

  const { trailerId, isLoading: isTrailerLoading, error: trailerError, searchTrailer } = useTrailerSearch();

  const movie = useMemo(() => movies.find(m => String(m.id) === id), [movies, id]);

  useEffect(() => {
    if (movie) {
      if (movie.episodes && movie.episodes.length > 0) {
        setSelectedEpisode(movie.episodes[0]);
      } else {
        setSelectedEpisode(null);
      }

      searchTrailer(movie.title, movie.year, movie.trailerUrl);

      const isAutoplay = searchParams.get('autoplay') === '1' || (location.state as any)?.autoplay;
      if (isAutoplay) {
        const timer = setTimeout(() => {
          const el = document.getElementById('playerContainer') || playerRef.current;
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 150);
        return () => clearTimeout(timer);
      } else {
        window.scrollTo(0, 0);
      }
    }
  }, [movie, searchParams, location, searchTrailer]);
  
  const playerSrc = useMemo(() => {
    if (selectedEpisode?.driveUrl) {
      return `https://drive.google.com/file/d/${selectedEpisode.driveUrl}/preview`;
    }
    if (movie?.driveUrl) {
      return `https://drive.google.com/file/d/${movie.driveUrl}/preview`;
    }
    return '';
  }, [movie, selectedEpisode]);

  const activeTrailerYoutubeId = trailerId;
  const youtubeSearchUrl = movie ? buildYouTubeSearchUrl(movie.title, movie.year) : '';

  if (isLoading) return <Spinner />;
  if (error) return <p className="text-center text-red-500 mt-10">Error loading movies: {error.message}</p>;
  if (!movie) return <p className="text-center text-muted mt-10">Không tìm thấy phim.</p>;

  const scrollToPlayer = () => {
    const el = document.getElementById('playerContainer') || playerRef.current;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="py-8">
      {/* Khung Player Video #playerContainer - Tự động scroll center khi xem ngay */}
      <div 
        id="playerContainer"
        ref={playerRef} 
        className="w-full bg-input rounded-2xl overflow-hidden shadow-2xl border border-border aspect-video scroll-mt-24 transition-all"
      >
        {playerSrc ? (
            <iframe
                title={movie.title}
                src={playerSrc}
                className="w-full h-full border-0"
                allowFullScreen
                allow="autoplay"
                webkitallowfullscreen="true"
                mozallowfullscreen="true"
            ></iframe>
        ) : (
            <div className="w-full h-full flex items-center justify-center bg-black text-muted">
                Không có nguồn video HLS/Drive
            </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mt-8">
        <div className="md:col-span-3 lg:col-span-2">
            <LazyImage 
                placeholderClassName="aspect-[2/3] w-full rounded-lg shadow-lg"
                src={movie.posterUrl} 
                alt={`Poster for ${movie.title}`}
                className="object-cover rounded-lg"
            />
        </div>

        <div className="md:col-span-9 lg:col-span-10 text-foreground">
          <h1 className="text-3xl md:text-4xl font-bold">{movie.title}</h1>
          <div className="flex items-center flex-wrap gap-x-4 gap-y-2 text-muted text-sm mt-3">
            <span>{movie.year}</span>
            <div className="flex items-center gap-1">
                <StarIcon className="w-4 h-4 text-yellow-500"/>
                <span className="font-semibold">{movie.rating?.toFixed(1) || '8.5'}</span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
              {movie.genre?.map(g => (
                  <span key={g} className="text-xs bg-input text-muted px-3 py-1.5 rounded-full">{g}</span>
              ))}
          </div>
          <p className="mt-6 text-muted leading-relaxed">{movie.summary}</p>
        </div>
      </div>
      
      {movie.episodes && movie.episodes.length > 0 && (
        <div className="my-8">
          <h3 className="text-xl font-semibold mb-4 text-foreground">Danh sách tập</h3>
          <div className="flex flex-wrap gap-2">
            {movie.episodes.map((ep, index) => (
              <button
                key={ep.driveUrl || index}
                onClick={() => {
                  setSelectedEpisode(ep);
                  scrollToPlayer();
                }}
                className={`px-4 py-2 rounded-md text-sm font-medium border transition-colors ${selectedEpisode?.driveUrl === ep.driveUrl && selectedEpisode?.title === ep.title
                  ? 'bg-primary text-primary-foreground border-primary' 
                  : 'bg-input border-border hover:border-primary hover:text-link'}`}
              >
                {ep.title || `Tập ${index + 1}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dynamic YouTube Trailer Section */}
      <div className="my-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-foreground">Trailer Phim</h3>
          <button
            onClick={() => setIsTrailerModalOpen(true)}
            className="text-xs md:text-sm px-4 py-2 bg-input hover:bg-border text-foreground rounded-lg border border-border transition flex items-center gap-2"
          >
            <svg className="w-4 h-4 text-red-500" fill="currentColor" viewBox="0 0 24 24">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
            </svg>
            <span>Mở danh sách trailer</span>
          </button>
        </div>

        <div className="aspect-video w-full max-w-2xl mx-auto rounded-2xl overflow-hidden border border-border shadow-lg bg-black relative">
          {isTrailerLoading ? (
            <div className="flex items-center justify-center h-full">
              <Spinner />
            </div>
          ) : activeTrailerYoutubeId ? (
            <iframe
              src={`https://www.youtube.com/embed/${activeTrailerYoutubeId}`}
              title={`${movie.title} Dynamic Trailer`}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            ></iframe>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-4 bg-gradient-to-br from-black via-slate-950 to-black">
              <div className="text-4xl" aria-hidden="true">🎬</div>
              <div>
                <p className="text-sm font-semibold text-white">Chưa có trailer được xác minh</p>
                <p className="text-xs text-slate-400 mt-1">Không phát video mặc định sai phim.</p>
              </div>
              <a
                href={youtubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl transition"
              >
                Tìm trailer trên YouTube ↗
              </a>
              {trailerError && <p className="text-xs text-amber-400" role="status">{trailerError}</p>}
            </div>
          )}
        </div>
      </div>
      
      <RecommendedMovies currentMovie={movie} />

      {/* Trailer Modal */}
      <TrailerModal
        movie={movie}
        isOpen={isTrailerModalOpen}
        onClose={() => setIsTrailerModalOpen(false)}
        onWatchNow={() => {
          setIsTrailerModalOpen(false);
          scrollToPlayer();
        }}
      />
    </div>
  );
};

export default MovieDetailPage;

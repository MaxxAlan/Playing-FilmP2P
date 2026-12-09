import { posterSrcSet, selectVariant } from '../../../shared/lib/mediaVariants.ts';
import { deviceProfile } from '../../../shared/lib/deviceProfile.ts';
import React, { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Movie } from '../model/movie.ts';
import LazyImage from '../../../shared/components/ui/LazyImage.tsx';
import { movieDetailPath } from '../lib/movieRoutes.ts';

const TrailerModal = lazy(() => import('../../trailers/components/TrailerModal.tsx'));
const QuickPreviewModal = lazy(() => import('./QuickPreviewModal.tsx'));

interface MovieCardProps {
  movie: Movie;
  onOpenTrailer?: (movie: Movie) => void;
}

const MovieCard: React.FC<MovieCardProps> = ({ movie, onOpenTrailer }) => {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'trailer' | 'detail' | null>(null);
  const watchPath = movieDetailPath(movie.id, true);
  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <Link to={watchPath} aria-label={`Xem ${movie.title}`} className="relative block aspect-[2/3] overflow-hidden touch-manipulation">
        <LazyImage fallbackSrc={movie.posterUrl} src={selectVariant(movie.posterVariants, deviceProfile.posterWidth) ?? movie.posterUrl} srcSet={posterSrcSet(movie.posterVariants, deviceProfile.posterWidth)} sizes="(max-width: 600px) 45vw, (max-width: 1100px) 30vw, 16vw" alt={`Poster ${movie.title}`} placeholderClassName="h-full w-full" className="object-cover" />
        <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/80 px-2 py-1 text-xs text-white">★ {movie.rating?.toFixed(1) ?? '—'}</span>
        <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/80 px-2 py-1 text-xs text-white">{movie.episodes?.length ? `${movie.episodes.length} tập` : 'Phim lẻ'}</span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-2">
        <Link to={watchPath} className="line-clamp-2 text-sm font-semibold text-foreground">{movie.title}</Link>
        <span className="text-xs text-muted">{movie.year}</span>
        <Link to={watchPath} className="mt-auto flex min-h-11 items-center justify-center rounded-lg bg-primary px-2 text-sm font-bold text-primary-foreground touch-manipulation">Xem phim</Link>
        <div className="grid grid-cols-2 gap-1">
          <button type="button" className="min-h-11 rounded-lg bg-input text-xs touch-manipulation" onClick={() => setDialog('detail')}>Chi tiết</button>
          <button type="button" className="min-h-11 rounded-lg bg-input text-xs touch-manipulation" onClick={() => onOpenTrailer ? onOpenTrailer(movie) : setDialog('trailer')}>Trailer</button>
        </div>
      </div>
      {dialog && <Suspense fallback={<div role="status" className="fixed inset-0 z-[70] grid place-items-center bg-black/70 text-white"><button onClick={() => setDialog(null)}>Đang tải… (Đóng)</button></div>}>
        {dialog === 'detail' ? <QuickPreviewModal movie={movie} isOpen onClose={() => setDialog(null)} /> :
          <TrailerModal movie={movie} isOpen onClose={() => setDialog(null)} onWatchNow={(m) => { setDialog(null); navigate(movieDetailPath(m.id, true)); }} />}
      </Suspense>}
    </article>
  );
};
export default React.memo(MovieCard);

import React from 'react';
import MovieCard from './MovieCard.tsx';
import type { Movie } from '../model/movie.ts';

interface RecommendedMoviesProps {
  currentMovie: Movie;
  movies: Movie[];
}

const RecommendedMovies: React.FC<RecommendedMoviesProps> = ({ currentMovie, movies }) => {
  const recommended = React.useMemo(() => {
    const genres = new Set(currentMovie.genre ?? []);
    const matches: Movie[] = [];
    for (const movie of movies) {
      if (String(movie.id) === String(currentMovie.id)) continue;
      if (!movie.genre?.some((genre) => genres.has(genre))) continue;
      matches.push(movie);
      if (matches.length === 6) break;
    }
    return matches;
  }, [currentMovie, movies]);

  if (recommended.length === 0) return null;

  return (
    <div className="mt-12">
      <h2 className="text-2xl font-bold mb-6 text-foreground">Có thể bạn cũng thích</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 md:gap-6">
        {recommended.map((movie) => (
          <MovieCard key={movie.id} movie={movie} />
        ))}
      </div>
    </div>
  );
};

export default RecommendedMovies;

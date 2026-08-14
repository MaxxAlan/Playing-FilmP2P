import { useEffect, useState } from 'react';
import { fetchMovies } from '../api/movieApi.ts';
import type { Movie } from '../model/movie.ts';

export const useMovies = () => {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMovies()
      .then((data) => {
        if (!cancelled) {
          setMovies(data);
          setIsLoading(false);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e : new Error(String(e)));
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { movies, isLoading, error };
};
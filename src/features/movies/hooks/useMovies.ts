import { useEffect, useState } from 'react';
import { fetchMovies } from '../api/movieApi.ts';
import type { Movie } from '../model/movie.ts';

export const useMovies = () => {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const [attempt, setAttempt] = useState(0);

  const retry = () => {
    setError(null);
    setIsLoading(true);
    setAttempt((value) => value + 1);
  };

  useEffect(() => {
    let cancelled = false;
    fetchMovies(attempt > 0)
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
  }, [attempt]);

  return { movies, isLoading, error, retry };
};
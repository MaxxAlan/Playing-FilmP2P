import type { Movie } from '../model/movie.ts';
import { mapMovie, type RawMovie } from './movieMapper.ts';

const MOVIES_URL = 'https://raw.githubusercontent.com/crytals-sc/json-link/main/movies.json';

let cachedMovies: Movie[] = [];
let moviesPromise: Promise<Movie[]> | null = null;

export const fetchMovies = async (): Promise<Movie[]> => {
  if (cachedMovies.length > 0) return cachedMovies;
  if (!moviesPromise) {
    moviesPromise = (async () => {
      const response = await fetch(MOVIES_URL);
      if (!response.ok) {
        throw new Error('Failed to fetch movie data');
      }
      const rawData: RawMovie[] = await response.json();
      cachedMovies = rawData.map(mapMovie);
      return cachedMovies;
    })();
  }
  return moviesPromise;
};
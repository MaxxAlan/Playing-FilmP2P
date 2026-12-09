import { recordMetric } from '../../../shared/lib/performance.ts';
import type { Movie } from '../model/movie.ts';
import { mapMovie, type RawMovie } from './movieMapper.ts';

const MOVIES_URL = import.meta.env.VITE_CATALOG_URL?.trim() || 'https://raw.githubusercontent.com/crytals-sc/json-link/main/movies.json';
const REQUEST_TIMEOUT_MS = 15000;

let cachedMovies: Movie[] | null = null;
let moviesPromise: Promise<Movie[]> | null = null;

export const fetchMovies = (): Promise<Movie[]> => {
  if (cachedMovies !== null) return Promise.resolve(cachedMovies);
  if (!moviesPromise) {
    moviesPromise = (async () => {
      const started = performance.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(MOVIES_URL, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Không tải được danh sách phim (HTTP ${response.status}).`);
        }
        const rawData: unknown = await response.json();
        if (!Array.isArray(rawData)) {
          throw new Error('Dữ liệu danh sách phim không hợp lệ.');
        }
        cachedMovies = (rawData as RawMovie[]).map(mapMovie);
        recordMetric('catalog.total_ms', performance.now() - started);
        return cachedMovies;
      } catch (error) {
        if (controller.signal.aborted) {
          throw new Error('Kết nối quá thời gian. Vui lòng thử lại.');
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    })().finally(() => {
      moviesPromise = null;
    });
  }
  return moviesPromise;
};

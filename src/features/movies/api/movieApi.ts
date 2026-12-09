import { recordMetric } from '../../../shared/lib/performance.ts';
import type { Movie } from '../model/movie.ts';
import { mapMovie, type RawMovie } from './movieMapper.ts';

const MOVIES_URL = import.meta.env.VITE_CATALOG_URL?.trim() || 'https://raw.githubusercontent.com/crytals-sc/json-link/main/movies.json';
const FALLBACK_URL = import.meta.env.VITE_CATALOG_FALLBACK_URL?.trim();
const origins = [...new Set([MOVIES_URL, FALLBACK_URL].filter((url): url is string => Boolean(url)))];
let cachedMovies: Movie[] | null = null;
let moviesPromise: Promise<Movie[]> | null = null;

async function loadCatalog(url: string, timeoutMs: number): Promise<Movie[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const started = performance.now();
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Không tải được danh sách phim (HTTP ${response.status}).`);
    recordMetric('catalog.headers_ms', performance.now() - started);
    const parseStarted = performance.now();
    const rawData: unknown = await response.json();
    recordMetric('catalog.body_parse_ms', performance.now() - parseStarted);
    if (!Array.isArray(rawData)) throw new Error('Dữ liệu danh sách phim không hợp lệ.');
    const mapStarted = performance.now();
    const mapped = (rawData as RawMovie[]).map(mapMovie);
    recordMetric('catalog.map_ms', performance.now() - mapStarted);
    recordMetric('catalog.total_ms', performance.now() - started);
    return mapped;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Kết nối quá thời gian. Vui lòng thử lại.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export const fetchMovies = (): Promise<Movie[]> => {
  if (cachedMovies !== null) return Promise.resolve(cachedMovies);
  if (!moviesPromise) {
    moviesPromise = (async () => {
      let lastError: unknown;
      for (const [index, url] of origins.entries()) {
        try {
          cachedMovies = await loadCatalog(url, origins.length === 1 ? 15000 : index === 0 ? 5000 : 10000);
          if (index > 0) recordMetric('catalog.fallback', 1, 'count');
          return cachedMovies;
        } catch (error) { lastError = error; }
      }
      throw lastError;
    })().finally(() => { moviesPromise = null; });
  }
  return moviesPromise;
};

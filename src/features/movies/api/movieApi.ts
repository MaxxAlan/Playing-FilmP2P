import { recordMetric } from '../../../shared/lib/performance.ts';
import { CATALOG_TTL_MS, readCatalogCache, writeCatalogCache } from './catalogCache.ts';
import type { Movie } from '../model/movie.ts';
import { mapMovie } from './movieMapper.ts';
import { validateCatalog } from './catalogValidation.ts';
import { firstCatalog } from './catalogRace.ts';

const MOVIES_URL = import.meta.env.VITE_CATALOG_URL?.trim() || 'https://raw.githubusercontent.com/crytals-sc/json-link/main/movies.json';
const FALLBACK_URL = import.meta.env.VITE_CATALOG_FALLBACK_URL?.trim();
const origins = [...new Set([MOVIES_URL, FALLBACK_URL].filter((url): url is string => Boolean(url)))];
let cachedMovies: Movie[] | null = null;
let memoryExpiresAt = 0;
const persistentCacheEnabled = import.meta.env.VITE_CATALOG_CACHE === '1';
function cacheStorage(): CacheStorage | undefined {
  try { return persistentCacheEnabled && typeof window !== 'undefined' ? window.caches : undefined; } catch { return undefined; }
}

async function readWarmCatalog(): Promise<Movie[] | null> {
  const storage = cacheStorage();
  if (!storage) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await Promise.race([readCatalogCache(storage, window.location.origin, MOVIES_URL), new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 150); })]);
    return raw ? validateCatalog(raw).movies.map(mapMovie) : null;
  } catch { return null; }
  finally { if (timer !== undefined) clearTimeout(timer); }
}
let moviesPromise: Promise<Movie[]> | null = null;

async function loadCatalog(url: string, timeoutMs: number, signal: AbortSignal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) cancel();
  else signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, timeoutMs);
  try {
    const started = performance.now();
    const response = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    if (!response.ok) throw new Error(`Không tải được danh sách phim (HTTP ${response.status}).`);
    recordMetric('catalog.headers_ms', performance.now() - started);
    const parseStarted = performance.now();
    const rawData: unknown = await response.json();
    recordMetric('catalog.body_parse_ms', performance.now() - parseStarted);
    if (!Array.isArray(rawData)) throw new Error('Dữ liệu danh sách phim không hợp lệ.');
    const mapStarted = performance.now();
    const checked = validateCatalog(rawData);
    const mapped = checked.movies.map(mapMovie);
    recordMetric('catalog.rejected', checked.rejected + checked.duplicates, 'count');
    recordMetric('catalog.map_ms', performance.now() - mapStarted);
    return { mapped, raw: checked.movies, elapsed: performance.now() - started };
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Kết nối quá thời gian. Vui lòng thử lại.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

export const fetchMovies = (refresh = false): Promise<Movie[]> => {
  if (!refresh && cachedMovies !== null && Date.now() < memoryExpiresAt) return Promise.resolve(cachedMovies);
  if (!moviesPromise) {
    moviesPromise = (async () => {
      const warm = refresh ? null : await readWarmCatalog();
      if (warm !== null) {
        cachedMovies = warm;
        memoryExpiresAt = Date.now() + 60000;
        recordMetric('catalog.cache_hit', 1, 'count');
        return warm;
      }
      const { value, index } = await firstCatalog(origins, (url, signal) => loadCatalog(url, origins.length === 1 ? 15000 : url === origins[0] ? 5000 : 10000, signal));
      cachedMovies = value.mapped;
      memoryExpiresAt = Date.now() + CATALOG_TTL_MS;
      const storage = cacheStorage();
      if (storage) void writeCatalogCache(storage, window.location.origin, MOVIES_URL, value.raw);
      recordMetric('catalog.total_ms', value.elapsed);
      if (index > 0) recordMetric('catalog.fallback', 1, 'count');
      return cachedMovies;
    })().finally(() => { moviesPromise = null; });
  }
  return moviesPromise;
};

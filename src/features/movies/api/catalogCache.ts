const CACHE_NAME = 'film-catalog-v1';
export const MAX_CATALOG_BYTES = 4 * 1024 * 1024;
export const CATALOG_TTL_MS = 5 * 60 * 1000;
const key = (origin: string, url: string) => new URL('/__film_catalog_cache__?url=' + encodeURIComponent(url), origin).href;

export async function readCatalogCache(storage: CacheStorage, origin: string, url: string, now = Date.now()): Promise<unknown[] | null> {
  try {
    const cache = await storage.open(CACHE_NAME);
    const hit = await cache.match(key(origin, url));
    if (!hit) return null;
    const saved = Number(hit.headers.get('x-film-saved-at'));
    if (!saved || saved > now || now - saved >= CATALOG_TTL_MS) return null;
    const data: unknown = await hit.json();
    return Array.isArray(data) ? data : null;
  } catch { return null; }
}
export async function writeCatalogCache(storage: CacheStorage, origin: string, url: string, data: unknown[], now = Date.now()): Promise<void> {
  try {
    const body = JSON.stringify(data);
    if (new TextEncoder().encode(body).length > MAX_CATALOG_BYTES) return;
    const cache = await storage.open(CACHE_NAME);
    const request = key(origin, url);
    await cache.put(request, new Response(body, {headers: {'content-type':'application/json','x-film-saved-at':String(now)}}));
    for (const previous of await cache.keys()) if (previous.url !== request) await cache.delete(previous);
  } catch { /* cache is optional */ }
}

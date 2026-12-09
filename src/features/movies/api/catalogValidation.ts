import type { RawMovie, RawEpisode, RawSubtitleValue } from './movieMapper.ts';
import type { MediaVariant } from '../../../shared/lib/mediaVariants.ts';

const object = (v: unknown): Record<string, unknown> | undefined =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : undefined;
const str = (v: unknown): string | undefined => typeof v === 'string' && v.trim() ? v.trim() : undefined;
export function mediaUrl(v: unknown): string | undefined {
  const value = str(v);
  if (!value || /[\x00-\x20\x7f\\]/.test(value) || value.startsWith('//')) return undefined;
  if (/^https:\/\//i.test(value)) {
    try { const url = new URL(value); return url.username || url.password ? undefined : value; } catch { return undefined; }
  }
  // Allow local asset paths; reject schemes, protocol-relative and traversal.
  if (/^(?:\/)?[a-z0-9_%.-][a-z0-9_%./?=&+#-]*$/i.test(value) && !value.split(/[/?#]/).includes('..')) return value;
  return undefined;
}
export function posterLocation(v: unknown): string {
  const value = mediaUrl(v);
  if (!value) return '/poster-unavailable.svg';
  const github = /^https:\/\/github\.com\/crytals-sc\/json-link\/blob\/img\/([^?#]+)(?:[?#].*)?$/i.exec(value);
  return github ? 'https://raw.githubusercontent.com/crytals-sc/json-link/refs/heads/img/' + github[1] : value;
}
function playback(v: unknown): string | undefined {
  const value = str(v);
  return value && (/^[A-Za-z0-9_-]+$/.test(value) || /^https:\/\//i.test(value) && mediaUrl(value)) ? value : undefined;
}
function variants(v: unknown): MediaVariant[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const found = new Map<number, MediaVariant>();
  for (const row of v) {
    const item = object(row), url = mediaUrl(item?.url), size = item?.size;
    if (url && typeof size === 'number' && Number.isInteger(size) && size > 0 && size <= 8192 && !found.has(size)) found.set(size,{size,url});
  }
  return found.size ? [...found.values()] : undefined;
}
function hls(v: unknown): RawMovie['hls'] {
  const o = object(v);
  if (!o) return undefined;
  const result: NonNullable<RawMovie['hls']> = {};
  for (const profile of ['economy','low','phone','tablet','desktop','fullhd'] as const) {
    const url = mediaUrl(o[profile]); if (url) result[profile] = url;
  }
  return Object.keys(result).length ? result : undefined;
}
function subtitles(v: unknown): RawSubtitleValue | undefined {
  if (typeof v === 'string') return mediaUrl(v);
  if (!Array.isArray(v)) return undefined;
  return v.flatMap(row => {
    const o = object(row), src = mediaUrl(o?.src ?? o?.url ?? o?.file);
    return src ? [{src,label:str(o?.label ?? o?.name),language:str(o?.language ?? o?.lang),default:typeof o?.default==='boolean' ? o.default : undefined}] : [];
  });
}
export function validateCatalog(input: unknown): { movies: RawMovie[]; rejected: number; duplicates: number } {
  if (!Array.isArray(input)) throw new Error('Dữ liệu danh sách phim không hợp lệ.');
  const movies: RawMovie[] = [], seen = new Set<string>();
  let rejected = 0, duplicates = 0;
  for (const row of input) {
    const o = object(row), id = o?.id, title = str(o?.title);
    if (!o || !title || !(typeof id === 'string' && id.trim() || typeof id === 'number' && Number.isFinite(id))) { rejected++; continue; }
    const key = String(id);
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);
    const episodes: RawEpisode[] | undefined = Array.isArray(o.episodes) ? o.episodes.map((row,index) => {
      const e = object(row);
      return {name:str(e?.name) ?? 'Tập '+(index+1), driveId:playback(e?.driveId),videoVariants:variants(e?.videoVariants),hls:hls(e?.hls),subtitles:subtitles(e?.subtitles ?? e?.sub)};
    }) : undefined;
    movies.push({id:id as string | number,title,poster:posterLocation(o.poster),posterVariants:variants(o.posterVariants),videoVariants:variants(o.videoVariants),hls:hls(o.hls),desc:str(o.desc),genre:Array.isArray(o.genre)?o.genre.flatMap(g=>str(g)?[str(g)!]:[]):undefined,year:typeof o.year==='number'&&Number.isFinite(o.year)?o.year:undefined,driveId:playback(o.driveId),episodes,trailerUrl:mediaUrl(o.trailerUrl),rating:typeof o.rating==='number'&&Number.isFinite(o.rating)?o.rating:undefined,duration:str(o.duration),category:str(o.category),subtitles:subtitles(o.subtitles ?? o.sub)});
  }
  if (input.length && !movies.length) throw new Error('Dữ liệu danh sách phim không hợp lệ.');
  return {movies,rejected,duplicates};
}

import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, sep, dirname, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';

export async function verifyRelease(directory, releaseBase, {posterOnly=false} = {}) {
  const root = await realpath(directory);
  const base = new URL(releaseBase.replace(/\/$/, '') + '/');
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error('Invalid release URL');
  const raw = await readFile(resolve(root, 'catalog.json'));
  for (const [suffix, decode] of [['gz', gunzipSync], ['br', brotliDecompressSync]]) {
    if (!decode(await readFile(resolve(root, 'catalog.json.' + suffix))).equals(raw)) throw new Error('Catalog compression mismatch: ' + suffix);
  }
  const catalog = JSON.parse(raw);
  if (!Array.isArray(catalog)) throw new Error('Invalid catalog');
  const files = new Map(), visiting = new Set(), visited = new Set();
  let external = 0, migrated = 0, playlists = 0, segments = 0, variants = 0, posters = 0;
  async function file(path) {
    const absolute = resolve(root, path);
    if (!absolute.startsWith(root + sep)) throw new Error('Path escapes release: ' + path);
    const actual = await realpath(absolute);
    if (actual !== absolute) throw new Error('Symlink or alias not allowed: ' + path);
    const info = await stat(actual);
    if (!info.isFile() || info.size === 0) throw new Error('Empty or invalid file: ' + path);
    files.set(actual, info.size);
    return actual;
  }
  async function playlist(path, master = true) {
    const absolute = await file(path);
    if (visiting.has(absolute)) throw new Error('Cyclic playlist: ' + path);
    if (visited.has(absolute)) return;
    visiting.add(absolute);
    const lines = (await readFile(absolute, 'utf8')).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const refs = lines.filter(x => !x.startsWith('#'));
    if (lines[0] !== '#EXTM3U' || !refs.length) throw new Error('Empty or invalid playlist: ' + path);
    if (lines.some(x => /URI=/i.test(x))) throw new Error('Unsupported playlist URI attribute: ' + path);
    if (master ? lines.filter(x=>x.startsWith('#EXT-X-STREAM-INF:')).length !== refs.length : (!lines.includes('#EXT-X-ENDLIST') || lines.filter(x=>/^#EXTINF:[0-9]+(?:\.[0-9]+)?,/.test(x)).length !== refs.length)) throw new Error('Invalid playlist entries: ' + path);
    for (const ref of refs) {
      if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(?:m3u8|ts)$/.test(ref)) throw new Error('Unsupported playlist path: ' + ref);
      const target = resolve(dirname(absolute), ref);
      if (master && extname(target) === '.m3u8') await playlist(target, false);
      else if (!master && extname(target) === '.ts') { await file(target); segments++; }
      else throw new Error('Unexpected playlist child: ' + ref);
    }
    visiting.delete(absolute); visited.add(absolute); playlists++;
  }
  async function check(value, ext) {
    if (typeof value !== 'string' || !value) return false;
    let url;
    try { url = new URL(value); } catch { external++; return false; }
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) { external++; return false; }
    if (url.search || url.hash || url.username || url.password) throw new Error('Unexpected URL fields: ' + value);
    const path = decodeURIComponent(url.pathname.slice(base.pathname.length));
    if (extname(path) !== ext) throw new Error('Unexpected media type: ' + path);
    if (ext === '.m3u8') await playlist(path); else await file(path);
    return true;
  }
  for (const movie of catalog) {
    let localPoster = await check(movie.poster, '.webp');
    for (const row of movie.posterVariants ?? []) if(await check(row.url, '.webp')) localPoster=true;
    if(localPoster) posters++;
    for (const item of movie.episodes?.length ? movie.episodes : [movie]) {
      let current = false;
      for (const row of item.videoVariants ?? []) if (await check(row.url, '.mp4')) { variants++; current = true; }
      for (const url of Object.values(item.hls ?? {})) if (await check(url, '.m3u8')) current = true;
      if (current) migrated++;
    }
  }
  if (posterOnly ? !posters : !migrated) throw new Error(posterOnly ? 'No migrated posters in this release' : 'No migrated video entries in this release');
  return { migrated, posters, variants, playlists, segments, files: files.size, bytes: [...files.values()].reduce((a,b)=>a+b,0), externalReferences: external };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [root, base, option] = process.argv.slice(2);
  if(option!==undefined && option!=='--poster-only') throw new Error('Unknown option');
  if (!root || !base) throw new Error('Usage: verify-release.mjs RELEASE_ROOT RELEASE_BASE_URL');
  console.log(JSON.stringify(await verifyRelease(root, base, {posterOnly:option==='--poster-only'})));
}

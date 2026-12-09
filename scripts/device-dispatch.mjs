import { readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Inline only in the multi-build root HTML; dedicated pages never dispatch again.
export function dispatchDevice(location, navigator, screen) {
  if (!['/', '/index.html'].includes(location.pathname)) return;
  if (new URLSearchParams(location.search).get('build') === 'universal') return;
  const ua = navigator.userAgent || '';
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const width = Math.min(screen.width || Infinity, screen.height || Infinity);
  let mode;
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && touch)) mode = 'ipad';
  else if (/iPhone|iPod/i.test(ua)) mode = 'ios';
  else if (/Android/i.test(ua)) mode = !/Mobile/i.test(ua) || width >= 600 ? 'android-tablet' : 'android';
  if (mode) location.replace('/devices/' + mode + '/' + location.search + location.hash);
}
export const deviceScript = () => '<script>try{(' + dispatchDevice.toString() + ')(location,navigator,screen)}catch(_){}</script>';

export async function installDispatch(directory) {
  const root = resolve(directory);
  for (const mode of ['ios','android','ipad','android-tablet','desktop']) {
    const file = join(root,'devices',mode,'index.html');
    if (!(await stat(file)).isFile()) throw new Error('Missing build: ' + mode);
  }
  const path = join(root,'index.html');
  const html = await readFile(path,'utf8');
  if (!html.includes('<head>') || html.includes('dispatchDevice(')) throw new Error('Unexpected root HTML');
  await writeFile(path, html.replace('<head>', '<head>\n    ' + deviceScript()));
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await installDispatch(process.argv[2] || 'dist');
}

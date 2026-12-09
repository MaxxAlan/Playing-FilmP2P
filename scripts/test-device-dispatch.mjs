import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { deviceScript, installDispatch } from './device-dispatch.mjs';
const hash = '#/movie/a%20b?episode=3&autoplay=1';
function run(userAgent, maxTouchPoints, width, height, search='', pathname='/') {
  let destination;
  runInNewContext(deviceScript().slice(8,-9), {location:{pathname,search,hash,replace:value=>destination=value},navigator:{userAgent,maxTouchPoints},screen:{width,height},URLSearchParams});
  return destination;
}
const cases = [
  ['iPhone',5,390,844,'','/','ios'],
  ['iPad',5,820,1180,'','/','ipad'],
  ['Macintosh; Intel Mac OS X',5,1180,820,'','/','ipad'],
  ['Android Mobile',5,412,915,'','/','android'],
  ['Android',5,1280,800,'','/','android-tablet'],
  ['Android Mobile',5,800,1280,'','/','android-tablet'],
  ['Android Mobile',5,915,412,'?lang=vi','/index.html','android'],
  ['Macintosh',0,1920,1080,'','/',undefined],
  ['Windows',0,1920,1080,'','/',undefined],
  ['iPhone',5,390,844,'?build=universal','/',undefined],
  ['iPhone',5,390,844,'','/devices/ios/',undefined],
  ['Android Mobile',5,412,915,'','/other',undefined],
];
for (const [ua,t,w,h,q,p,mode] of cases) assert.equal(run(ua,t,w,h,q,p),mode?'/devices/'+mode+'/'+q+hash:undefined);
const root = await mkdtemp(join(tmpdir(),'film-dispatch-'));
try {
  const html = '<!doctype html><html><head><title>test</title></head><body></body></html>';
  await writeFile(join(root,'index.html'),html);
  await assert.rejects(installDispatch(root));
  for (const mode of ['ios','android','ipad','android-tablet','desktop']) {
    const d=join(root,'devices',mode);await mkdir(d,{recursive:true});await writeFile(join(d,'index.html'),html);
  }
  await installDispatch(root);
  const actual=await readFile(join(root,'index.html'),'utf8');assert.ok(actual.includes('<head>\n    <script>'));assert.ok(actual.includes('dispatchDevice('));
  for (const mode of ['ios','android','ipad','android-tablet','desktop']) assert.equal(await readFile(join(root,'devices',mode,'index.html'),'utf8'),html);
  await assert.rejects(installDispatch(root));
  console.log(JSON.stringify({dispatchCases:cases.length,buildChecks:8,inlineBytes:Buffer.byteLength(deviceScript()),status:'PASS'}));
} finally { await rm(root,{recursive:true,force:true}); }

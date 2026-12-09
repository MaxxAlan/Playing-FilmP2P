import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, realpath, stat, open } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { performance } from 'node:perf_hooks';

const [directory, releaseUrl, ...options] = process.argv.slice(2);
const posterOnly=options.includes('--poster-only');
const args=options.filter(x=>x!=='--poster-only');
if(args.length>1) throw new Error('Unexpected arguments');
const viewer=args[0] ?? 'https://xemphimonline.vercel.app';
if (!directory || !releaseUrl) throw new Error('Usage: verify-http.mjs RELEASE_ROOT RELEASE_URL [VIEWER_ORIGIN]');
const root = await realpath(directory);
const base = new URL(releaseUrl.replace(/\/$/, '') + '/');
if (base.username || base.password || base.search || base.hash || !(base.protocol === 'https:' || base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname))) throw new Error('HTTPS required except loopback');
if (new URL(viewer).origin !== viewer) throw new Error('Invalid viewer origin');
const types = {'.json':'application/json','.mp4':'video/mp4','.webp':'image/webp','.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t','.vtt':'text/vtt'};
let requests=0, checked=0, downloaded=0;
const timings=[];
function check(condition, message) { if (!condition) throw new Error(message); }
async function walk(rel='') {
  const files=[];
  for (const ent of await readdir(join(root,rel),{withFileTypes:true})) {
    const p=rel?rel+'/'+ent.name:ent.name;
    if (ent.isSymbolicLink()) throw new Error('Symlink: '+p);
    if (ent.name.startsWith('.')) continue;
    if (ent.isDirectory()) files.push(...await walk(p));
    else if (ent.isFile() && types[extname(p)]) files.push(p);
  }
  return files;
}
function url(path) { return new URL(path.split('/').map(encodeURIComponent).join('/'),base); }
async function request(path, method, headers={}) {
  const start=performance.now();
  const response=await fetch(url(path),{method,headers:{Origin:viewer,'Accept-Encoding':'identity',...headers},redirect:'error',signal:AbortSignal.timeout(15000)});
  requests++;timings.push(performance.now()-start);
  const cors=response.headers.get('access-control-allow-origin');
  check(cors==='*'||cors===viewer,'CORS: '+path);
  return response;
}
async function hash(stream) {
  const h=createHash('sha256');let bytes=0;
  for await(const chunk of stream){h.update(chunk);bytes+=chunk.length;}
  return {hash:h.digest('hex'),bytes};
}
async function compare(response,path) {
  check(response.status===200,'GET '+response.status+': '+path);
  const [a,b]=await Promise.all([hash(response.body),hash(createReadStream(join(root,path)))]);
  downloaded+=a.bytes;check(a.bytes===b.bytes&&a.hash===b.hash,'Body mismatch: '+path);
}
async function range(path,start,end,size) {
  const response=await request(path,'GET',{Range:'bytes='+start+'-'+end});
  check(response.status===206,'Range status: '+path);
  check(response.headers.get('content-range')==='bytes '+start+'-'+end+'/'+size,'Content-Range: '+path);
  const data=Buffer.from(await response.arrayBuffer());downloaded+=data.length;
  const fd=await open(join(root,path),'r');
  try{const expected=Buffer.alloc(end-start+1);const {bytesRead}=await fd.read(expected,0,expected.length,start);check(bytesRead===expected.length&&data.equals(expected),'Range mismatch: '+path);}finally{await fd.close();}
}
const files=await walk();
check(files.includes('catalog.json')&&(posterOnly?files.some(p=>p.endsWith('.webp')):files.some(p=>p.endsWith('.mp4'))&&files.some(p=>p.endsWith('.m3u8'))),'Incomplete release');
let next=0;
async function worker(){
  while(next<files.length){
    const path=files[next++], size=(await stat(join(root,path))).size;
    check(size>0,'Empty file: '+path);
    const head=await request(path,'HEAD');
    check(head.status===200&&Number(head.headers.get('content-length'))===size,'HEAD size/status: '+path);
    check(head.headers.get('content-type')?.split(';')[0]===types[extname(path)],'Content-Type: '+path);
    if(path.endsWith('.mp4')){
      await range(path,0,Math.min(4095,size-1),size);
      if(size>4096)await range(path,Math.max(4096,size-4096),size-1,size);
      const bad=await request(path,'GET',{Range:'bytes='+size+'-'});
      check(bad.status===416&&bad.headers.get('content-range')==='bytes */'+size,'Invalid range: '+path);await bad.body?.cancel();
    }else await compare(await request(path,'GET'),path);
    checked++;
  }
}
await Promise.all(Array.from({length:4},worker));
for(const encoding of ['gzip','br']){
  const response=await request('catalog.json','GET',{'Accept-Encoding':encoding});
  check(response.headers.get('content-encoding')===encoding,'Missing catalog '+encoding);
  await compare(response,'catalog.json');
}
const head=await request('catalog.json','HEAD');
const etag=head.headers.get('etag');check(etag,'Missing catalog ETag');
const conditional=await request('catalog.json','GET',{'If-None-Match':etag});check(conditional.status===304,'ETag conditional GET failed');await conditional.body?.cancel();
const preflight=await request('catalog.json','OPTIONS',{'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'range'});
check(preflight.status===204&&/\brange\b/i.test(preflight.headers.get('access-control-allow-headers')??''),'CORS preflight failed');
timings.sort((a,b)=>a-b);
console.log(JSON.stringify({checked,requests,downloadedBytes:downloaded,p95HeadersMs:+timings[Math.ceil(timings.length*.95)-1].toFixed(2),status:'PASS',mp4Coverage:posterOnly?'not required':'first/last 4 KiB only'}));

import { createPayloadCache } from './payload-cache.mjs';
import { integrityTags } from './integrity-etag.mjs';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
const root = await realpath(process.env.MEDIA_ROOT || 'media-output');
const contentTag=integrityTags(root);
const types = {'.mp4':'video/mp4','.webp':'image/webp','.json':'application/json','.vtt':'text/vtt','.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t','.m4s':'video/iso.segment'};
const origin = process.env.MEDIA_CORS_ORIGIN || '*';
// Opt in only for verified, immutable release directories on a trusted filesystem.
const immutable = process.env.MEDIA_IMMUTABLE_RELEASES === '1';
const limit = 4096, ttl = 60000;
const cacheMiB=Number(process.env.MEDIA_PAYLOAD_CACHE_MIB ?? 0);
if(!Number.isInteger(cacheMiB)||cacheMiB<0||cacheMiB>128)throw new Error('Invalid MEDIA_PAYLOAD_CACHE_MIB');
const payloads=createPayloadCache(cacheMiB*1024*1024);
const metadata = new Map();
const versioned = pathname => /^\/releases\/[A-Za-z0-9][A-Za-z0-9_-]{0,63}\//.test(pathname);
async function lookup(pathname) {
  const cacheable = immutable && versioned(pathname);
  const hit = cacheable && metadata.get(pathname);
  if (hit && hit.expires > Date.now()) {
    metadata.delete(pathname); metadata.set(pathname,hit);
    return hit;
  }
  const file = await realpath(resolve(root,'.'+pathname));
  if(!file.startsWith(root+sep)) throw Object.assign(new Error('Outside root'),{status:403});
  if(cacheable && file!==resolve(root,'.'+pathname)) throw Object.assign(new Error('Immutable release aliases are not allowed'),{status:403});
  const info=await stat(file);
  if(!info.isFile() || !types[extname(file).toLowerCase()]) throw new Error('Unsupported file');
  const value={file,info,expires:Date.now()+ttl};
  if(cacheable){metadata.delete(pathname);metadata.set(pathname,value);if(metadata.size>limit)metadata.delete(metadata.keys().next().value);}
  return value;
}
const server = createServer(async (req,res) => {
  const headers = {'Access-Control-Allow-Origin':origin,'Timing-Allow-Origin':origin,'Accept-Ranges':'bytes','Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges, ETag','X-Content-Type-Options':'nosniff'};
  const end = (status,extra={}) => {res.writeHead(status,{...headers,...extra});res.end();};
  if(req.method==='OPTIONS') return end(204,{'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'Range, If-None-Match, If-Range'});
  if(!['GET','HEAD'].includes(req.method)) return end(405,{Allow:'GET, HEAD, OPTIONS'});
  let file, info, pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname.split('/').some(part=>part.startsWith('.'))) return end(403);
    ({file,info}=await lookup(pathname));
  } catch (error) {return end(error.status===403?403:404);}
  if(res.destroyed)return;
  const ext=extname(file).toLowerCase();
  let encoding;
  if(ext==='.json' && !req.headers.range){
    const accepted = new Map(String(req.headers['accept-encoding']||'').split(',').map(part=>{
      const [name,...params]=part.trim().toLowerCase().split(';');
      const q=params.find(p=>p.trim().startsWith('q='));
      return [name.trim(),q?Number(q.trim().slice(2)):1];
    }));
    const choices=[['br','br'],['gzip','gz']].filter(([name])=>(accepted.get(name)??accepted.get('*')??0)>0).sort((a,b)=>(accepted.get(b[0])??accepted.get('*')??0)-(accepted.get(a[0])??accepted.get('*')??0));
    for(const [name,suffix] of choices){
      try{
        const candidate=await realpath(file+'.'+suffix);
        const compressed=await stat(candidate);
        if(candidate.startsWith(root+sep)&&compressed.isFile()&&compressed.mtimeMs>=info.mtimeMs){file=candidate;info=compressed;encoding=name;break;}
      }catch{/* use uncompressed representation */}
    }
  }
  const size=info.size;
  const tag=(immutable ? await contentTag(pathname,encoding,size) : undefined) ?? ('"'+size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'-'+(encoding||'identity')+'"');
  const base={...headers,'Content-Type':types[ext],'Cache-Control':immutable&&versioned(pathname)?'public, max-age=31536000, immutable':ext==='.json'||ext==='.m3u8'?'public, max-age=60':'public, max-age=86400',ETag:tag,...(ext==='.json'?{Vary:'Accept-Encoding'}:{}),...(encoding?{'Content-Encoding':encoding,'Accept-Ranges':'none'}:{})};
  if(req.headers['if-none-match']?.split(',').some(v=>v.trim()===tag||v.trim()==='*'))return end(304,base);
  let start=0, last=size-1, status=200;
  if(req.headers.range && (!req.headers['if-range']||req.headers['if-range']===tag)){
    const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(!m || (!m[1]&&!m[2]) || size===0) return end(416,{'Content-Range':'bytes */'+size});
    if(!m[1]) start=Math.max(0,size-Number(m[2]));
    else {start=Number(m[1]); if(m[2]) last=Math.min(last,Number(m[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(last)||start>last||start>=size) return end(416,{'Content-Range':'bytes */'+size});
    status=206;base['Content-Range']='bytes '+start+'-'+last+'/'+size;
  }
  if(immutable && versioned(pathname) && req.method==='GET' && status===200 && !req.headers.range && ['.webp','.m3u8','.ts','.json'].includes(ext)) {
    try {
      const data=await payloads.get(file,tag,size);
      if(res.destroyed)return;
      if(data){res.writeHead(200,{...base,'Content-Length':size});res.end(data);return;}
    } catch {if(!res.destroyed)end(500,{'Cache-Control':'no-store'});return;}
  }
  res.writeHead(status,{...base,'Content-Length':Math.max(0,last-start+1)});
  if(req.method==='HEAD'||size===0)return res.end();
  const stream=createReadStream(file,{start,end:last});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
});
server.listen(Number(process.env.MEDIA_PORT || 8081),process.env.MEDIA_HOST || '127.0.0.1',()=>console.log(server.address()));

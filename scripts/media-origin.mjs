import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
const root = await realpath(process.env.MEDIA_ROOT || 'media-output');
const types = {'.mp4':'video/mp4','.webp':'image/webp','.json':'application/json','.vtt':'text/vtt','.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t','.m4s':'video/iso.segment'};
const origin = process.env.MEDIA_CORS_ORIGIN || '*';
const server = createServer(async (req,res) => {
  const headers = {'Access-Control-Allow-Origin':origin,'Timing-Allow-Origin':origin,'Accept-Ranges':'bytes','Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges, ETag','X-Content-Type-Options':'nosniff'};
  const end = (status,extra={}) => {res.writeHead(status,{...headers,...extra});res.end();};
  if(req.method==='OPTIONS') return end(204,{'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','Access-Control-Allow-Headers':'Range, If-None-Match, If-Range'});
  if(!['GET','HEAD'].includes(req.method)) return end(405,{Allow:'GET, HEAD, OPTIONS'});
  let file, info;
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    file = await realpath(resolve(root,'.'+pathname));
    if(!file.startsWith(root+sep)) return end(403);
    info=await stat(file);
    if(!info.isFile() || !types[extname(file).toLowerCase()]) return end(404);
  } catch {return end(404);}
  if(res.destroyed)return;
  const size=info.size;
  const tag='"'+size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'"';
  const ext=extname(file).toLowerCase();
  const base={...headers,'Content-Type':types[ext],'Cache-Control':ext==='.json'||ext==='.m3u8'?'public, max-age=60':'public, max-age=86400',ETag:tag};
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
  res.writeHead(status,{...base,'Content-Length':Math.max(0,last-start+1)});
  if(req.method==='HEAD'||size===0)return res.end();
  const stream=createReadStream(file,{start,end:last});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
});
server.listen(Number(process.env.MEDIA_PORT || 8081),process.env.MEDIA_HOST || '127.0.0.1',()=>console.log(server.address()));

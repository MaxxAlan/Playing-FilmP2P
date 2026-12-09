import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
const counters=[0,0];
const servers=await Promise.all([0,1].map(async i=>{
  const s=createServer((req,res)=>{
    counters[i]++;
    setTimeout(()=>{if(!res.destroyed){res.writeHead(206,{'Content-Range':'bytes 0-3/4','Content-Length':'4'});res.end('test');}},req.url==='/slow'?200:10);
  });
  s.listen(0,'127.0.0.1');await once(s,'listening');return s;
}));
const child=spawn(process.execPath,[fileURLToPath(new URL('./media-gateway.mjs',import.meta.url))],{env:{...process.env,MEDIA_UPSTREAMS:servers.map(s=>'http://127.0.0.1:'+s.address().port).join(','),MEDIA_HOST:'127.0.0.1',MEDIA_MAX_SOCKETS:'2',MEDIA_GATEWAY_PORT:'0',MEDIA_CONNECT_TIMEOUT_MS:'1000',MEDIA_CORS_ORIGIN:'https://xemphimonline.vercel.app'},stdio:['ignore','pipe','inherit']});
try{
  const [chunk]=await once(child.stdout,'data');
  const port=Number(String(chunk).match(/port: (\d+)/)?.[1]);assert.ok(port);
  const get=async path=>{const r=await fetch('http://127.0.0.1:'+port+path,{headers:{Range:'bytes=0-3'},signal:AbortSignal.timeout(5000)});return {status:r.status,body:await r.text(),origin:r.headers.get('x-media-origin'),retry:r.headers.get('retry-after'),cors:r.headers.get('access-control-allow-origin')};};
  const burst=await Promise.all(Array.from({length:16},()=>get('/slow')));
  const ok=burst.filter(r=>r.status===206),busy=burst.filter(r=>r.status===503);
  assert.equal(ok.length,4);assert.equal(busy.length,12);assert.ok(ok.every(r=>r.body==='test'));assert.ok(busy.every(r=>r.retry==='2'&&r.cors==='https://xemphimonline.vercel.app'));assert.deepEqual(counters,[2,2]);
  console.log('burst',ok.length,'206',busy.length,'503',counters);
  const recovery=await Promise.all(Array.from({length:4},()=>get('/fast')));
  assert.ok(recovery.every(r=>r.status===206&&r.body==='test'));assert.deepEqual(counters,[4,4]);console.log('recovery',recovery.length,counters);
  await new Promise(r=>servers[0].close(r));
  const fallback=await get('/fast');assert.equal(fallback.status,206);assert.equal(fallback.origin,'2');console.log('failover',fallback);
  const after=await Promise.all([get('/fast'),get('/fast')]);assert.ok(after.every(r=>r.status===206&&r.origin==='2'));console.log('surviving',after.length);
}finally{child.kill();for(const s of servers){s.closeAllConnections();s.close();}}

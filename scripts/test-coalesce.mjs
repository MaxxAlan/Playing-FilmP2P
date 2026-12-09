import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
const data=Buffer.alloc(634124,5),tag='"sha256-'+createHash('sha256').update(data).digest('hex')+'"';
const path='/releases/test/movies/0123456789abcdef01234567/film/hls/1080/seg-';
let calls=0;
const origin=createServer((req,res)=>{
  calls++;
  const bad=req.url.includes('00001'), slow=req.url.includes('00002');
  setTimeout(()=>{if(res.destroyed)return;res.writeHead(200,{'Content-Length':data.length,'Content-Type':'video/mp2t','Cache-Control':'public, max-age=31536000, immutable',ETag:bad?'"invalid"':tag});res.end(data);},slow?1500:100);
});
origin.listen(0,'127.0.0.1');await once(origin,'listening');
const child=spawn(process.execPath,[fileURLToPath(new URL('./media-gateway.mjs',import.meta.url))],{env:{...process.env,MEDIA_UPSTREAMS:'http://127.0.0.1:'+origin.address().port,MEDIA_GATEWAY_PORT:'0',MEDIA_HOST:'127.0.0.1',MEDIA_GATEWAY_CACHE_MIB:'32',MEDIA_GATEWAY_CACHE_HITS:'256',MEDIA_GATEWAY_COALESCE:'1',MEDIA_CONNECT_TIMEOUT_MS:'3000'},stdio:['ignore','pipe','inherit']});
const exited=once(child,'exit');
try{
  const [chunk]=await once(child.stdout,'data');const port=Number(String(chunk).match(/port: (\d+)/)?.[1]);assert.ok(port);
  async function get(id,signal){const r=await fetch('http://127.0.0.1:'+port+path+id+'.ts',{signal:signal??AbortSignal.timeout(4000)});const body=Buffer.from(await r.arrayBuffer());if(r.status===200)assert.ok(body.equals(data));return r.status;}
  assert.deepEqual(await Promise.all(Array.from({length:24},()=>get('00000'))),Array(24).fill(200));assert.equal(calls,1);
  assert.equal(await get('00000'),200);assert.equal(calls,1);
  assert.deepEqual(await Promise.all(Array.from({length:4},()=>get('00001'))),Array(4).fill(200));assert.equal(calls,5);
  const leader=get('00002');await sleep(100);const controller=new AbortController();const cancelled=get('00002',controller.signal);const rejected=assert.rejects(cancelled);await sleep(50);controller.abort();await rejected;
  assert.equal(await get('00002'),503);assert.equal(await leader,200);assert.equal(await get('00002'),200);assert.equal(calls,6);
  console.log('PASS: one fetch per key, no invalid-tag caching, waiter cancellation and timeout, later cache hit');
}finally{child.kill();await exited;origin.closeAllConnections();origin.close();}

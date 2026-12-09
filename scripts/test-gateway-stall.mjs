import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
const counters=[0,0];
const servers=await Promise.all([0,1].map(async i=>{
  const s=createServer((req,res)=>{
    counters[i]++;
    res.writeHead(206,{'Content-Range':'bytes 0-3/4','Content-Length':'4'});
    if(i===0&&req.url==='/stall'){res.write('t');return;}
    if(req.url==='/cancel'){res.write('t');const timer=setTimeout(()=>res.end('est'),1000);res.on('close',()=>clearTimeout(timer));return;}
    res.end('test');
  });
  s.listen(0,'127.0.0.1');await once(s,'listening');return s;
}));
const child=spawn(process.execPath,[fileURLToPath(new URL('./media-gateway.mjs',import.meta.url))],{env:{...process.env,MEDIA_UPSTREAMS:servers.map(s=>'http://127.0.0.1:'+s.address().port).join(','),MEDIA_HOST:'127.0.0.1',MEDIA_MAX_SOCKETS:'1',MEDIA_GATEWAY_PORT:'0',MEDIA_CONNECT_TIMEOUT_MS:'1000',MEDIA_BODY_IDLE_TIMEOUT_MS:'250',MEDIA_COOLDOWN_MS:'5000'},stdio:['ignore','pipe','inherit']});
try{
  const [chunk]=await once(child.stdout,'data');
  const port=Number(String(chunk).match(/port: (\d+)/)?.[1]);assert.ok(port);
  const get=(path,signal=AbortSignal.timeout(3000))=>fetch('http://127.0.0.1:'+port+path,{signal,headers:{Range:'bytes=0-3'}});
  const start=performance.now();const stalled=await get('/stall');assert.equal(stalled.headers.get('x-media-origin'),'1');assert.equal(stalled.status,206);
  await assert.rejects(stalled.arrayBuffer());const elapsed=performance.now()-start;assert.ok(elapsed<2000);
  console.log('stalled response aborted in',Math.round(elapsed),'ms');
  for(let i=0;i<3;i++){const r=await get('/fast');assert.equal(r.headers.get('x-media-origin'),'2');assert.equal(await r.text(),'test');}
  const controller=new AbortController();const r=await get('/cancel',controller.signal);assert.equal(r.status,206);controller.abort();await assert.rejects(r.arrayBuffer());
  await new Promise(r=>setTimeout(r,100));
  const recovered=await get('/fast');assert.equal(recovered.status,206);assert.equal(await recovered.text(),'test');
  console.log('healthy mirror recovery 4/4; cancellation released slot',counters);
}finally{child.kill();for(const s of servers){s.closeAllConnections();s.close();}}

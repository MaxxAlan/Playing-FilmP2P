import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
const pending=new Set();
const servers=await Promise.all([0,1].map(async()=>{
  const server=createServer((req,res)=>{
    if(req.url.endsWith('.mp4')){
      res.writeHead(206,{'Content-Range':'bytes 0-3/4','Content-Length':'4'});res.write('t');
      pending.add(res);res.once('close',()=>pending.delete(res));
    }else{res.writeHead(200,{'Content-Length':'4'});res.end('test');}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');return server;
}));
async function run(reserved){
  const child=spawn(process.execPath,[fileURLToPath(new URL('./media-gateway.mjs',import.meta.url))],{env:{...process.env,MEDIA_UPSTREAMS:servers.map(s=>'http://127.0.0.1:'+s.address().port).join(','),MEDIA_HOST:'127.0.0.1',MEDIA_MAX_SOCKETS:'4',MEDIA_LIGHT_RESERVED:String(reserved),MEDIA_GATEWAY_PORT:'0',MEDIA_BODY_IDLE_TIMEOUT_MS:'5000'},stdio:['ignore','pipe','inherit']});
  try{
    const [chunk]=await once(child.stdout,'data');const port=Number(String(chunk).match(/port: (\d+)/)?.[1]);assert.ok(port);
    const get=path=>fetch('http://127.0.0.1:'+port+path,{signal:AbortSignal.timeout(3000)});
    const video=await Promise.all(Array.from({length:8},()=>get('/movie.mp4')));
    const accepted=video.filter(r=>r.status===206),busy=video.filter(r=>r.status===503);
    assert.equal(accepted.length,2*(4-reserved));assert.equal(busy.length,2*reserved);
    for(const r of busy){assert.equal(r.headers.get('retry-after'),'2');await r.text();}
    const times=[];
    for(let i=0;i<12;i++){
      const start=performance.now();const r=await get(['/poster.webp','/catalog.json','/master.m3u8'][i%3]);
      const body=await r.text();times.push(performance.now()-start);
      assert.equal(r.status,reserved?200:503);if(reserved)assert.equal(body,'test');
    }
    for(const res of pending)res.end('est');
    for(const r of accepted)assert.equal(await r.text(),'test');
    const restored=await get('/poster.webp');assert.equal(restored.status,200);assert.equal(await restored.text(),'test');
    times.sort((a,b)=>a-b);
    console.log(JSON.stringify({reserved,videoAccepted:accepted.length,videoBusy:busy.length,lightPassed:reserved?12:0,lightBusy:reserved?0:12,lightP95Ms:+times[Math.ceil(times.length*.95)-1].toFixed(2),recovery:true}));
  }finally{for(const res of pending)res.destroy();child.kill();await once(child,'exit');}
}
try{await run(0);await run(1);}finally{for(const s of servers){s.closeAllConnections();s.close();}}

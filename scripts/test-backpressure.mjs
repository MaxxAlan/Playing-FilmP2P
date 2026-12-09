import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
const script=process.argv[2] || './media-gateway.mjs';
const old=script==='./baseline.mjs';
let closed=false,selected=-1;
const block=Buffer.alloc(65536,7);
const servers=await Promise.all([0,1].map(async i=>{
  const s=createServer((req,res)=>{
    if(req.url==='/slow.mp4'){
      selected=i;
      res.writeHead(200,{'Content-Length':64*1024*1024});
      let left=1024;
      function send(){while(left>0&&!res.destroyed){left--;if(!res.write(block)){res.once('drain',send);return;}}if(!res.destroyed)res.end();}
      res.once('close',()=>{closed=true;});send();
    }else{res.writeHead(200,{'Content-Length':2});res.end('ok');}
  });
  s.listen(0,'127.0.0.1');await once(s,'listening');return s;
}));
const child=spawn(process.execPath,[fileURLToPath(new URL(script,import.meta.url))],{env:{...process.env,MEDIA_UPSTREAMS:servers.map(s=>'http://127.0.0.1:'+s.address().port).join(','),MEDIA_HOST:'127.0.0.1',MEDIA_GATEWAY_PORT:'0',MEDIA_MAX_SOCKETS:'4',MEDIA_LIGHT_RESERVED:'1',MEDIA_BODY_IDLE_TIMEOUT_MS:'200',MEDIA_COOLDOWN_MS:'20000'},stdio:['ignore','pipe','inherit']});
const exited=once(child,'exit');let client;
try{
  const [chunk]=await once(child.stdout,'data');const port=Number(String(chunk).match(/port: (\d+)/)?.[1]);assert.ok(port);
  client=connect(port,'127.0.0.1');await once(client,'connect');client.on('error',()=>{});
  client.write('GET /slow.mp4 HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
  await once(client,'data');client.pause();const start=performance.now();
  while(!closed&&performance.now()-start<5000)await sleep(20);
  assert.ok(closed,'blocked client must release upstream');assert.ok(selected>=0);
  const elapsed=Math.round(performance.now()-start);client.destroy();
  const origins=[];
  for(let i=0;i<8;i++){
    const r=await fetch('http://127.0.0.1:'+port+'/poster.webp',{signal:AbortSignal.timeout(2000)});
    assert.equal(r.status,200);assert.equal(await r.text(),'ok');origins.push(Number(r.headers.get('x-media-origin')));
  }
  assert.equal(origins.filter(i=>i===selected+1).length,old?0:4);
  console.log(JSON.stringify({mode:old?'baseline':'patched',blockedTransferClosedMs:elapsed,blockedOrigin:selected+1,lightRequests:origins.length,origins}));
}finally{client?.destroy();child.kill();await exited;for(const s of servers){s.closeAllConnections();s.close();}}

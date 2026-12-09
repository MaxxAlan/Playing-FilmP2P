import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
const big=Buffer.alloc(256*1024,7),small=Buffer.alloc(1024,3);
const servers=await Promise.all([0,1].map(async()=>{const s=createServer((req,res)=>{const body=req.url==='/video.ts'?big:small;res.writeHead(200,{'Content-Length':body.length});res.end(body);});s.listen(0,'127.0.0.1');await once(s,'listening');return s;}));
async function run(mode){
  const child=spawn(process.execPath,[fileURLToPath(new URL('./media-gateway.mjs',import.meta.url))],{env:{...process.env,MEDIA_UPSTREAMS:servers.map(s=>'http://127.0.0.1:'+s.address().port).join(','),MEDIA_HOST:'127.0.0.1',MEDIA_GATEWAY_PORT:'0',MEDIA_BALANCE_BYTES:mode},stdio:['ignore','pipe','inherit']});
  const done=once(child,'exit');
  try{const [chunk]=await once(child.stdout,'data');const port=Number(String(chunk).match(/port: (\d+)/)?.[1]);assert.ok(port);const bytes=[0,0],counts=[0,0];
    for(let i=0;i<40;i++){const expected=i%2===0?big:small;const r=await fetch('http://127.0.0.1:'+port+(i%2===0?'/video.ts':'/poster.webp'),{signal:AbortSignal.timeout(3000)});assert.equal(r.status,200);assert.ok(Buffer.from(await r.arrayBuffer()).equals(expected));const index=Number(r.headers.get('x-media-origin'))-1;assert.ok(index===0||index===1);bytes[index]+=expected.length;counts[index]++;}
    const imbalance=Math.abs(bytes[0]-bytes[1])/(bytes[0]+bytes[1]);assert.ok(mode==='0'?imbalance>0.9:imbalance<0.1);console.log(JSON.stringify({mode,requests:40,counts,bytes,imbalance}));
  }finally{child.kill();await done;}
}
try{await run('0');await run('1');}finally{for(const s of servers){s.closeAllConnections();s.close();}}

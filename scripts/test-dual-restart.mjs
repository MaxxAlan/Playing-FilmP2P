import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const root=await mkdtemp(join(tmpdir(),'dual-restart-'));
let child;
try{
  const roots=[join(root,'a'),join(root,'b')];
  for(const dir of roots){await mkdir(dir);await writeFile(join(dir,'catalog.json'),'[]');}
  const sockets=[];
  for(let i=0;i<3;i++){
    const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening');sockets.push(s);
  }
  const ports=sockets.map(s=>s.address().port);await Promise.all(sockets.map(s=>new Promise(r=>s.close(r))));
  child=spawn(process.execPath,[fileURLToPath(new URL('./start-dual-storage.mjs',import.meta.url)),...roots],{env:{...process.env,MEDIA_PORT_A:String(ports[0]),MEDIA_PORT_B:String(ports[1]),MEDIA_GATEWAY_PORT:String(ports[2]),MEDIA_RESTART_INITIAL_MS:'600',MEDIA_RESTART_MAX_MS:'2400',MEDIA_RESTART_STABLE_MS:'60000',MEDIA_COOLDOWN_MS:'100',MEDIA_CONNECT_TIMEOUT_MS:'200',MEDIA_IMMUTABLE_RELEASES:'0'},stdio:['ignore','pipe','pipe']});
  const closed=once(child,'close');
  const events=[];let buffer='';
  child.stdout.on('data',data=>{buffer+=data;let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);try{events.push(JSON.parse(line));}catch{}}});
  child.stderr.on('data',data=>process.stderr.write(data));
  async function until(check){const end=Date.now()+8000;while(Date.now()<end){const result=await check();if(result)return result;await sleep(20);}throw Error('Timed out');}
  const started=name=>events.filter(e=>e.name===name&&e.event==='start');
  const restart=name=>events.filter(e=>e.name===name&&e.event==='restart');
  async function request(port=ports[2]){try{const r=await fetch('http://127.0.0.1:'+port+'/catalog.json',{signal:AbortSignal.timeout(500)});return {status:r.status,body:await r.text(),origin:r.headers.get('x-media-origin')};}catch{return null;}}
  await until(async()=>started('origin-a').length&&started('origin-b').length&&started('gateway').length&&(await request(ports[0]))?.status===200&&(await request(ports[1]))?.status===200);
  const a=started('origin-a')[0].pid;
  process.kill(a,'SIGKILL');
  await until(()=>restart('origin-a').length===1);
  const first=await request();assert.equal(first?.status,200);assert.equal(first?.origin,'2');assert.equal(first?.body,'[]');
  const t=performance.now();
  await until(()=>started('origin-a').length===2);
  const second=started('origin-a')[1].pid;assert.notEqual(a,second);
  await until(async()=>(await request(ports[0]))?.status===200);
  const recoveryMs=Math.round(performance.now()-t);
  const origins=new Set();await until(async()=>{const r=await request();assert.equal(r?.status,200);assert.equal(r?.body,'[]');origins.add(r.origin);return origins.size===2;});
  process.kill(second,'SIGKILL');await until(()=>restart('origin-a').length===2);
  assert.equal(restart('origin-a')[0].delayMs,600);assert.equal(restart('origin-a')[1].delayMs,1200);
  child.kill('SIGTERM');const [code]=await closed;assert.equal(code,0);
  await sleep(1300);assert.equal(started('origin-a').length,2);
  for(const e of events.filter(e=>e.event==='start'))assert.throws(()=>process.kill(e.pid,0),{code:'ESRCH'});
  console.log(JSON.stringify({status:'PASS',failover:first.origin,recoveryMs,origins:[...origins],backoffMs:restart('origin-a').map(e=>e.delayMs),noOrphans:true}));
}finally{if(child&&child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');await rm(root,{recursive:true,force:true});}

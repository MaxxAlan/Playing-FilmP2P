import { spawn } from 'node:child_process';
import { realpath, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sep } from 'node:path';
const [a,b] = process.argv.slice(2);
if (!a || !b) throw new Error('Usage: npm run storage:dual -- MEDIA_ROOT_A MEDIA_ROOT_B');
const roots = await Promise.all([realpath(a),realpath(b)]);
if (roots[0] === roots[1] || roots.some((r,i)=>r.startsWith(roots[1-i]+sep))) throw new Error('Use two distinct non-nested mirrored roots');
for (const root of roots) if (!(await stat(root)).isDirectory()) throw new Error('Not a directory: '+root);
const ports = [Number(process.env.MEDIA_PORT_A || 8081),Number(process.env.MEDIA_PORT_B || 8082),Number(process.env.MEDIA_GATEWAY_PORT || 8080)];
if (new Set(ports).size !== 3 || ports.some(p=>!Number.isInteger(p)||p<1||p>65535)) throw new Error('Use three distinct valid ports');
function interval(name, fallback, min, max) {
  const value=Number(process.env[name]??fallback);
  if(!Number.isInteger(value)||value<min||value>max)throw new Error('Invalid '+name);
  return value;
}
const initial=interval('MEDIA_RESTART_INITIAL_MS',1000,100,60000);
const maximum=interval('MEDIA_RESTART_MAX_MS',30000,initial,300000);
const stable=interval('MEDIA_RESTART_STABLE_MS',60000,1000,3600000);
const children=new Set(), timers=new Set();
let stopping=false;
function stop(code=0){
  if(stopping)return;
  stopping=true;process.exitCode=code;
  for(const timer of timers)clearTimeout(timer);
  timers.clear();
  for(const child of children)child.kill('SIGTERM');
}
function start(script,env,name,critical=false,delay=initial){
  if(stopping)return;
  const child=spawn(process.execPath,[fileURLToPath(new URL(script,import.meta.url))],{env:{...process.env,...env},stdio:'inherit'});
  children.add(child);
  const began=Date.now();
  console.log(JSON.stringify({event:'start',name,pid:child.pid}));
  child.on('error',error=>console.error(name,error.message));
  // close follows exit or spawn error; one restart at most per child.
  child.once('close',(code,signal)=>{
    children.delete(child);
    if(stopping)return;
    if(critical){stop(code||1);return;}
    const wait=Date.now()-began>=stable?initial:delay;
    console.log(JSON.stringify({event:'restart',name,code,signal,delayMs:wait}));
    const timer=setTimeout(()=>{timers.delete(timer);start(script,env,name,false,Math.min(maximum,wait*2));},wait);
    timers.add(timer);
  });
}
process.on('SIGINT',()=>stop());
process.on('SIGTERM',()=>stop());
for(let i=0;i<2;i++)start('./media-origin.mjs',{MEDIA_ROOT:roots[i],MEDIA_PORT:String(ports[i]),MEDIA_HOST:'127.0.0.1'},i===0?'origin-a':'origin-b');
start('./media-gateway.mjs',{MEDIA_HOST:'127.0.0.1',MEDIA_GATEWAY_PORT:String(ports[2]),MEDIA_UPSTREAMS:ports.slice(0,2).map(p=>'http://127.0.0.1:'+p).join(',')},'gateway',true);

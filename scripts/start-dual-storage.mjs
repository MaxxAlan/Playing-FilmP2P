import { spawn } from 'node:child_process';
import { realpath, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const [a,b] = process.argv.slice(2);
if (!a || !b) throw new Error('Usage: npm run storage:dual -- MEDIA_ROOT_A MEDIA_ROOT_B');
const roots = await Promise.all([realpath(a),realpath(b)]);
if (roots[0] === roots[1]) throw new Error('Use two distinct mirrored roots');
for (const root of roots) if (!(await stat(root)).isDirectory()) throw new Error('Not a directory: '+root);
const ports = [Number(process.env.MEDIA_PORT_A || 8081),Number(process.env.MEDIA_PORT_B || 8082),Number(process.env.MEDIA_GATEWAY_PORT || 8080)];
if (new Set(ports).size !== 3 || ports.some(p=>!Number.isInteger(p)||p<1||p>65535)) throw new Error('Use three distinct valid ports');
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
}
function start(script,env,critical=false) {
  const child=spawn(process.execPath,[fileURLToPath(new URL(script,import.meta.url))],{env:{...process.env,...env},stdio:'inherit'});
  children.push(child);
  const failed = (code) => {
    if (stopping) return;
    if (critical) stop(code || 1);
    else console.error('Media origin stopped; gateway remains available through surviving mirrors:', script, env.MEDIA_PORT);
  };
  child.on('error',()=>failed(1));
  child.on('exit',(code)=>failed(code));
}
process.on('SIGINT',()=>stop());
process.on('SIGTERM',()=>stop());
for(let i=0;i<2;i++)start('./media-origin.mjs',{MEDIA_ROOT:roots[i],MEDIA_PORT:String(ports[i]),MEDIA_HOST:'127.0.0.1'});
start('./media-gateway.mjs',{MEDIA_HOST:'127.0.0.1',MEDIA_GATEWAY_PORT:String(ports[2]),MEDIA_UPSTREAMS:ports.slice(0,2).map(p=>'http://127.0.0.1:'+p).join(',')},true);

import { readdir, readFile, realpath } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
const [directory, releaseUrl, workersArg='8,24,48', countArg='192']=process.argv.slice(2);
if(!directory||!releaseUrl)throw new Error('Usage: bench-media.mjs RELEASE_ROOT LOOPBACK_RELEASE_URL [8,24,48] [192]');
const base=new URL(releaseUrl.replace(/\/$/,'')+'/');
if(!['127.0.0.1','localhost'].includes(base.hostname)||base.protocol!=='http:'||base.username||base.password||base.search||base.hash)throw new Error('Benchmark only local HTTP origins');
const counts=workersArg.split(',').map(Number), count=Number(countArg);
if(!Number.isInteger(count)||count<1||count>10000||counts.some(n=>!Number.isInteger(n)||n<1||n>128))throw new Error('Invalid load parameters');
const root=await realpath(directory);
async function walk(rel=''){
  const out=[];
  for(const e of await readdir(join(root,rel),{withFileTypes:true})){
    const p=rel?rel+'/'+e.name:e.name;
    if(e.isSymbolicLink())throw new Error('Symlink: '+p);
    if(e.name.startsWith('.'))continue;
    if(e.isDirectory())out.push(...await walk(p));else if(e.isFile())out.push(p);
  }return out;
}
const paths=(await walk()).sort();
const groups=['.webp','.mp4','.ts','.m3u8'].map(ext=>[ext,paths.filter(p=>extname(p)===ext)[0]]);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const cases=[];
for(const [ext,path] of groups){
  if(!path)throw new Error('Missing fixture '+ext);
  const raw=await readFile(join(root,path));
  const expected=ext==='.mp4'?raw.subarray(0,65536):raw;
  if(!expected.length)throw new Error('Empty fixture');
  cases.push({ext,path,bytes:expected.length,hash:hash(expected),range:ext==='.mp4'?'bytes=0-'+(expected.length-1):null});
}
function p95(v){return v.length?+v.sort((a,b)=>a-b)[Math.ceil(v.length*.95)-1].toFixed(2):null;}
async function run(workers,n){
  let cursor=0,bytes=0,passed=0,busy=0,failed=0;const byType={},origins={};const timings=[];
  const started=performance.now();
  async function worker(){while(cursor<n){
    const c=cases[cursor++%cases.length],start=performance.now();
    const t=byType[c.ext]??={passed:0,busy:0,failed:0,timings:[]};
    try{
      const r=await fetch(new URL(c.path.split('/').map(encodeURIComponent).join('/'),base),{headers:{'Accept-Encoding':'identity',...(c.range?{Range:c.range}:{})},redirect:'error',signal:AbortSignal.timeout(10000)});
      const data=Buffer.from(await r.arrayBuffer());
      if(r.status===503){busy++;t.busy++;continue;}
      if(r.status!==(c.range?206:200)||data.length!==c.bytes||hash(data)!==c.hash)throw new Error('Response mismatch');
      const ms=performance.now()-start;passed++;t.passed++;bytes+=data.length;timings.push(ms);t.timings.push(ms);
      const origin=r.headers.get('x-media-origin')??'direct';origins[origin]=(origins[origin]??0)+1;
    }catch{failed++;t.failed++;}
  }}
  await Promise.all(Array.from({length:workers},worker));
  const seconds=(performance.now()-started)/1000;
  return {workers,requests:n,passed,busy,failed,reqPerSec:+(passed/seconds).toFixed(2),payloadMiBPerSec:+(bytes/1048576/seconds).toFixed(2),p95Ms:p95(timings),origins,byType:Object.fromEntries(Object.entries(byType).map(([key,v])=>[key,{passed:v.passed,busy:v.busy,failed:v.failed,p95Ms:p95(v.timings)}]))};
}
await run(4,16);
for(const workers of counts){const result=await run(workers,count);console.log(JSON.stringify(result));if(result.failed||result.busy)process.exitCode=1;}

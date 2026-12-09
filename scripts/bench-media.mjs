import { readdir, readFile, realpath, stat, open } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
const [directory, releaseUrl, workersArg='8,24,48', countArg='192', perTypeArg='16']=process.argv.slice(2);
if(!directory||!releaseUrl)throw new Error('Usage: bench-media.mjs RELEASE_ROOT LOOPBACK_RELEASE_URL [8,24,48] [192] [assets-per-type:16]');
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
const perType=Number(perTypeArg);
if(!Number.isInteger(perType)||perType<1||perType>128)throw new Error('Invalid assets per type');
const groups=['.webp','.mp4','.ts','.m3u8'].map(ext=>[ext,paths.filter(p=>extname(p)===ext).slice(0,perType)]);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const cases=[];
for(const [ext,paths] of groups){
  if(!paths.length)throw new Error('Missing fixture '+ext);
  const group=[];
  for(const path of paths){
    const file=join(root,path), size=(await stat(file)).size;
    if(!size)throw new Error('Empty fixture');
    let expected;
    if(ext==='.mp4'){
      const fd=await open(file,'r');
      try{expected=Buffer.alloc(Math.min(size,65536));const {bytesRead}=await fd.read(expected,0,expected.length,0);if(bytesRead!==expected.length)throw new Error('Short read');}finally{await fd.close();}
    }else{
      if(size>8*1024*1024)throw new Error('Fixture exceeds 8 MiB: '+path);
      expected=await readFile(file);
    }
    group.push({ext,path,bytes:expected.length,hash:hash(expected),range:ext==='.mp4'?'bytes=0-'+(expected.length-1):null});
  }
  cases.push(group);
}
function p95(v){return v.length?+v.sort((a,b)=>a-b)[Math.ceil(v.length*.95)-1].toFixed(2):null;}
async function run(workers,n){
  let cursor=0,bytes=0,passed=0,busy=0,failed=0;const byType={},origins={};const timings=[];
  const started=performance.now();
  async function worker(){while(cursor<n){
    const i=cursor++,group=cases[i%cases.length];
    const c=group[Math.floor(i/cases.length)%group.length],start=performance.now();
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
  return {workers,assets:cases.reduce((sum,group)=>sum+group.length,0),requests:n,passed,busy,failed,reqPerSec:+(passed/seconds).toFixed(2),payloadMiBPerSec:+(bytes/1048576/seconds).toFixed(2),p95Ms:p95(timings),origins,byType:Object.fromEntries(Object.entries(byType).map(([key,v])=>[key,{passed:v.passed,busy:v.busy,failed:v.failed,p95Ms:p95(v.timings)}]))};
}
// Warm each group equally, including all selected asset paths.
await run(4,4*Math.max(...cases.map(group=>group.length)));
for(const workers of counts){const result=await run(workers,count);console.log(JSON.stringify(result));if(result.failed||result.busy)process.exitCode=1;}

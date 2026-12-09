import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, dirname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
const [directory, releaseUrl, masterPath, limitArg='30']=process.argv.slice(2);
if(!directory||!releaseUrl||!masterPath)throw Error('Usage: bench-startup.mjs RELEASE_ROOT LOOPBACK_RELEASE_URL MASTER_RELATIVE_PATH [segment-limit:30]');
const root=await realpath(directory),base=new URL(releaseUrl.replace(/\/$/,'')+'/');
const limit=Number(limitArg);
if(base.protocol!=='http:'||!['localhost','127.0.0.1'].includes(base.hostname)||base.username||base.password||base.search||base.hash||!Number.isInteger(limit)||limit<1||limit>300)throw Error('Invalid local benchmark parameters');
const hash=b=>createHash('sha256').update(b).digest('hex');
const round=n=>Math.round(n*1000)/1000;
let requests=0;const origins={};
async function get(path){
  if(!/^[\w-]+(?:\/[\w-]+)*\.(?:m3u8|ts)$/.test(path))throw Error('Invalid fixture path: '+path);
  const file=resolve(root,path);
  if(!file.startsWith(root+sep)||await realpath(file)!==file)throw Error('Unsafe fixture path');
  const info=await stat(file);
  if(!info.isFile()||info.size<1||info.size>8*1024*1024)throw Error('Invalid fixture size');
  const expected=await readFile(file),start=performance.now();
  const response=await fetch(new URL(path,base),{headers:{'Accept-Encoding':'identity'},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(response.status!==200)throw Error('HTTP '+response.status+' '+path);
  const actual=Buffer.from(await response.arrayBuffer()),ms=performance.now()-start;
  if(actual.length!==expected.length||hash(actual)!==hash(expected))throw Error('Body mismatch: '+path);
  const origin=response.headers.get('x-media-origin')??'direct';origins[origin]=(origins[origin]??0)+1;requests++;
  return {bytes:actual.length,ms,text:path.endsWith('.m3u8')?actual.toString('utf8'):undefined};
}
const lines=x=>x.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const master=await get(masterPath),entries=lines(master.text),results=[];
if(entries[0]!=='#EXTM3U')throw Error('Invalid master');
const networks=[{mbps:0.8,rtt:100},{mbps:1.5,rtt:80},{mbps:3,rtt:50},{mbps:6,rtt:30}];
for(let i=0;i<entries.length;i++){
  if(!entries[i].startsWith('#EXT-X-STREAM-INF:'))continue;
  const size=entries[i].match(/RESOLUTION=\d+x(\d+)/),ref=entries[i+1];
  if(!size||!/^\d+\/index\.m3u8$/.test(ref)||Number(size[1])!==Number(ref.split('/')[0]))throw Error('Invalid master rendition');
  const path=dirname(masterPath)+'/'+ref,playlist=await get(path),rows=lines(playlist.text),segments=[];
  if(rows[0]!=='#EXTM3U'||!rows.includes('#EXT-X-ENDLIST'))throw Error('Invalid VOD');
  for(let j=0;j<rows.length&&segments.length<limit;j++){
    if(!rows[j].startsWith('#EXTINF:'))continue;
    const duration=Number(rows[j].slice(8).split(',')[0]),name=rows[j+1];
    if(!Number.isFinite(duration)||duration<=0||!/^seg-\d+\.ts$/.test(name))throw Error('Invalid segment');
    segments.push({...await get(dirname(path)+'/'+name),duration});
  }
  if(!segments.length)throw Error('No segments');
  const totalSeconds=segments.reduce((sum,s)=>sum+s.duration,0),bytes=segments.reduce((sum,s)=>sum+s.bytes,0);
  const estimates=networks.map(({mbps,rtt})=>{
    // Conservative serial-download model: local measured elapsed + additional RTT and serialization.
    const seconds=s=>s.ms/1000+rtt/1000+s.bytes*8/(mbps*1e6);
    const startup=seconds(master)+seconds(playlist)+seconds(segments[0]);
    let buffer=segments[0].duration,stall=0;
    for(const segment of segments.slice(1)){const wait=seconds(segment);stall+=Math.max(0,wait-buffer);buffer=Math.max(0,buffer-wait)+segment.duration;}
    return {mbps,rttMs:rtt,startupSeconds:round(startup),stallSeconds:round(stall),maxSegmentRatio:round(Math.max(...segments.map(s=>seconds(s)/s.duration)))};
  });
  results.push({height:Number(size[1]),segments:segments.length,mediaSeconds:totalSeconds,bytes,averageMbps:round(bytes*8/(totalSeconds*1e6)),firstSegmentBytes:segments[0].bytes,localSegmentP95Ms:round(segments.map(s=>s.ms).sort((a,b)=>a-b)[Math.ceil(segments.length*.95)-1]),estimates});
}
if(!results.length)throw Error('No renditions');
console.log(JSON.stringify({model:'serial-fixed-rendition; one-segment startup; no ABR, no actual network shaping; no decode or player measurement',requests,origins,results},null,2));

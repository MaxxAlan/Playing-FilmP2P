import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, statfs, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { verifyRelease } from './verify-release.mjs';
import { writeIntegrity } from './write-integrity.mjs';

const [catalogFile, manifestFile, rootA, rootB, release, base, ...options] = process.argv.slice(2);
if (!rootA || !rootB || !base || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(release ?? '')) throw new Error('Usage: migrate-media.mjs CATALOG MANIFEST ROOT_A ROOT_B RELEASE HTTPS_MEDIA_BASE');
if (options.some(option=>!['--plan','--poster-only','--shared-encode'].includes(option))) throw new Error('Unknown option');
const posterOnly=options.includes('--poster-only');
const sharedEncode=options.includes('--shared-encode');
const economy=process.env.HLS_ECONOMY ?? '0';
if(!['0','1'].includes(economy)) throw new Error('HLS_ECONOMY must be 0 or 1');
const videoSteps=economy==='1'?[240,360,480,720,1080]:[360,480,720,1080];
if(posterOnly && sharedEncode) throw new Error('Shared encoding requires video');
const url = new URL(base);
if (url.username || url.password || url.search || url.hash || !(url.protocol === 'https:' || url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw new Error('HTTPS media base required (loopback HTTP for tests only)');
const prefix = url.href.replace(/\/$/, '') + '/releases/' + release;
const roots = await Promise.all([rootA, rootB].map(root=>realpath(root)));
if (roots[0] === roots[1] || roots.some((r,i) => r.startsWith(roots[1-i]+sep))) throw new Error('Use separate non-nested roots');
const catalog = JSON.parse(await readFile(catalogFile,'utf8'));
const manifest = JSON.parse(await readFile(manifestFile,'utf8'));
if (!Array.isArray(catalog) || !Array.isArray(manifest.entries) || !manifest.entries.length) throw new Error('Invalid catalog or empty manifest');
const movies = new Map();
for (const movie of catalog) {
  if (!movie || !['string','number'].includes(typeof movie.id) || movies.has(String(movie.id))) throw new Error('Invalid or duplicate movie ID');
  movies.set(String(movie.id),movie);
}
const jobs=[],seen=new Set(),posterSeen=new Set();
async function localFile(path) {
  if (typeof path !== 'string' || !path || /^(?:https?|file):/i.test(path)) throw new Error('Provide local source files only');
  const file=await realpath(resolve(dirname(resolve(manifestFile)),path));
  if (!(await stat(file)).isFile()) throw new Error('Not a regular file: '+path);
  return file;
}
for (const entry of manifest.entries) {
  if (entry?.authorized !== true) throw new Error('Each entry needs explicit distribution authorization');
  const id=String(entry.movieId), movie=movies.get(id);
  if (!movie) throw new Error('Unknown movie ID: '+id);
  if (posterOnly) {
    if (entry.video !== undefined || entry.episode !== undefined || posterSeen.has(id)) throw new Error('Poster-only entry requires a unique movie ID, poster and no video/episode');
    jobs.push({id,movie,poster:await localFile(entry.poster)});
    posterSeen.add(id);
    continue;
  }
  const episodic=Array.isArray(movie.episodes)&&movie.episodes.length>0;
  const episode=entry.episode;
  if (episodic ? !Number.isSafeInteger(episode)||episode<1||episode>movie.episodes.length : episode!==undefined) throw new Error('Invalid episode for '+id);
  const target=episodic ? movie.episodes[episode-1] : movie;
  if (!target || typeof target!=='object') throw new Error('Invalid target');
  const key=JSON.stringify([id,episode??null]);
  if (seen.has(key)) throw new Error('Duplicate migration target: '+key);
  seen.add(key);
  const poster=entry.poster ? await localFile(entry.poster) : undefined;
  if (poster && posterSeen.has(id)) throw new Error('Supply poster only once per movie');
  if (poster) posterSeen.add(id);
  jobs.push({id,movie,target,video:await localFile(entry.video),poster,episode});
}
const destinations=roots.map(r=>join(r,'releases',release));
for (const dest of destinations) {
  if (await stat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})) throw new Error('Release already exists: '+dest);
}
const stages=[],locks=[];
function run(command,args,capture=false) {
  const result=spawnSync(command,args,{encoding:'utf8',stdio:capture?['ignore','pipe','inherit']:'inherit'});
  if(result.error||result.status!==0) throw result.error??new Error(command+' exited '+result.status);
  return result.stdout?.trim()??'';
}
function dimension(file,field){
  const n=Number(run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream='+field,'-of','csv=p=0',file],true).split(/\r?\n/)[0]);
  if(!Number.isInteger(n)||n<2)throw new Error('Invalid media '+field);return n;
}
function ladder(source,steps){const values=steps.filter(n=>n<=source);return values.length?values:[Math.floor(source/2)*2];}
const token=id=>createHash('sha256').update(id).digest('hex').slice(0,24);
const encode=(input,filter,output,extra)=>run('ffmpeg',['-nostdin','-loglevel','error','-y','-i',input,'-vf',filter,...extra,output]);
async function inventory(root,rel=''){
  const result={};
  for(const item of await readdir(join(root,rel),{withFileTypes:true})){
    const path=rel?rel+'/'+item.name:item.name;
    if(item.isDirectory())Object.assign(result,await inventory(root,path));
    else if(item.isFile()){
      const hash=createHash('sha256');for await(const chunk of createReadStream(join(root,path)))hash.update(chunk);
      result[path]=hash.digest('hex');
    }else throw new Error('Unexpected file: '+path);
  }return result;
}
const planned=[];
for(const job of jobs){
  if(posterOnly){
    planned.push({id:job.id,sourceBytes:(await stat(job.poster)).size,posterWidths:ladder(dimension(job.poster,'width'),[320,640,960])});
    continue;
  }
  const duration=Number(run('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',job.video],true));
  if(!Number.isFinite(duration)||duration<=0) throw new Error('Invalid video duration for '+job.id);
  const height=dimension(job.video,'height');
  planned.push({id:job.id,episode:job.episode??null,duration,sourceBytes:(await stat(job.video)).size,heights:ladder(height,videoSteps),posterWidths:job.poster?ladder(dimension(job.poster,'width'),[320,640,960]):[]});
}
const freeBytes=await Promise.all(roots.map(async root=>{const fs=await statfs(root);return fs.bavail*fs.bsize;}));
console.log(JSON.stringify({plan:planned,freeBytes,estimateOnly:true}));
if(options.includes('--plan')) process.exit(0);
try{
  for(const dest of destinations) await mkdir(dirname(dest),{recursive:true});
  for(const root of roots){
    const lock=join(root,'.migration-lock-'+release);
    await mkdir(lock); locks.push(lock);
  }
  for(const dest of destinations) {
    if (await stat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})) throw new Error('Release already exists: '+dest);
  }
  for(const root of roots)stages.push(await mkdtemp(join(root,'.stage-')));
  for(const job of jobs){
    const relative='movies/'+token(job.id), part=relative+'/'+(job.episode?'ep-'+job.episode:'film');
    await mkdir(join(stages[0],relative),{recursive:true});
    const heights=posterOnly?[]:ladder(dimension(job.video,'height'),videoSteps);
    if(!posterOnly){
    const dir=join(stages[0],part);await mkdir(dir,{recursive:true});
    if(!sharedEncode) for(const h of heights)encode(job.video,'scale=-2:'+h,join(dir,'video-'+h+'.mp4'),['-map','0:v:0','-map','0:a:0?','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart']);
    run('bash',[fileURLToPath(new URL('./prepare-hls.sh',import.meta.url)),job.video,join(dir,'hls'),...(sharedEncode?['--with-mp4']:[])]);
    job.target.videoVariants=heights.map(size=>({size,url:prefix+'/'+part+'/video-'+size+'.mp4'}));
    job.target.hls=Object.fromEntries([...(heights.some(h=>h<=240)?['economy']:[]),'low','phone','tablet','desktop',...(heights.includes(1080)?['fullhd']:[])].map(p=>[p,prefix+'/'+part+'/hls/master-'+p+'.m3u8']));
    }
    if(job.poster){
      const widths=ladder(dimension(job.poster,'width'),[320,640,960]);
      for(const w of widths)encode(job.poster,'scale='+w+':-2',join(stages[0],relative,'poster-'+w+'.webp'),['-frames:v','1','-c:v','libwebp','-quality','75']);
      job.movie.posterVariants=widths.map(size=>({size,url:prefix+'/'+relative+'/poster-'+size+'.webp'}));
      job.movie.poster=job.movie.posterVariants.at(-1).url;
    }
    console.log('Encoded',job.id,job.episode??'film',heights.join(','));
  }
  const data=Buffer.from(JSON.stringify(catalog));
  await writeFile(join(stages[0],'catalog.json'),data);
  await writeFile(join(stages[0],'catalog.json.gz'),gzipSync(data));
  await writeFile(join(stages[0],'catalog.json.br'),brotliCompressSync(data));
  await verifyRelease(stages[0],prefix,{posterOnly});
  await writeIntegrity(stages[0]);
  await cp(stages[0],stages[1],{recursive:true,preserveTimestamps:true});
  await verifyRelease(stages[1],prefix,{posterOnly});
  const [a,b]=await Promise.all(stages.map(root=>inventory(root)));
  if(Object.keys(a).length!==Object.keys(b).length||Object.keys(a).some(k=>a[k]!==b[k]))throw new Error('Mirror integrity failed');
  // Catalog URL becomes eligible for activation only after both immutable releases exist.
  for(let i=0;i<2;i++)await rename(stages[i],destinations[i]);
  console.log(JSON.stringify({release,posterOnly,sharedEncode,converted:jobs.length,files:Object.keys(a).length,catalogUrl:prefix+'/catalog.json',activated:false}));
}finally{
  for(const stage of stages)await rm(stage,{recursive:true,force:true});
  for(const lock of locks)await rm(lock,{recursive:true,force:true});
}

import { execFileSync } from 'node:child_process';
import { readdir, realpath, readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { verifyRelease } from './verify-release.mjs';

const [directory, base, ...options] = process.argv.slice(2);
if (!directory || !base || options.some(x => !['--decode','--poster-only'].includes(x))) throw new Error('Usage: verify-codecs.mjs ROOT RELEASE_URL [--decode] [--poster-only]');
const root = await realpath(directory);
const started = performance.now();
const structural = await verifyRelease(root, base, {posterOnly:options.includes('--poster-only')});
const decode = options.includes('--decode');
const info = new Map();
const masters = [];
const counts = {mp4:0,ts:0,webp:0,masters:0,decoded:0};
function fail(path, reason) { throw new Error(`${path}: ${reason}`); }
async function walk(rel='') {
  for (const item of await readdir(join(root,rel),{withFileTypes:true})) {
    const path=rel?rel+'/'+item.name:item.name;
    if(item.isSymbolicLink()) fail(path,'symlink');
    if(item.name.startsWith('.')) continue;
    if(item.isDirectory()) { await walk(path); continue; }
    if(!item.isFile()) fail(path,'not a regular file');
    const ext=extname(path);
    if(/^master-(economy|low|phone|tablet|desktop|fullhd)\.m3u8$/.test(item.name)){masters.push(path);continue;}
    if(!['.mp4','.ts','.webp'].includes(ext))continue;
    const file=join(root,path);
    const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-protocol_whitelist','file','-show_streams','-of','json',file],{encoding:'utf8',timeout:60000,maxBuffer:1024*1024}));
    const video=probe.streams.filter(s=>s.codec_type==='video');
    const audio=probe.streams.filter(s=>s.codec_type==='audio');
    if(video.length!==1) fail(path,'expected one video stream');
    const v=video[0];
    if(ext==='.webp') {
      const width=Number(item.name.match(/^poster-(\d+)\.webp$/)?.[1]);
      if(v.codec_name!=='webp'||v.width!==width||audio.length)fail(path,'poster codec/width mismatch');
    }else{
      const height=Number(ext==='.mp4'?item.name.match(/^video-(\d+)\.mp4$/)?.[1]:rel.split('/').at(-1));
      if(v.codec_name!=='h264'||v.pix_fmt!=='yuv420p'||v.height!==height||v.width%2||v.height%2)fail(path,'video codec/size mismatch');
      if(audio.length>1||audio.some(s=>s.codec_name!=='aac'))fail(path,'audio must be AAC or absent');
    }
    info.set(path,{width:v.width,height:v.height});counts[ext.slice(1)]++;
    if(decode){execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-err_detect','explode','-protocol_whitelist','file','-i',file,'-map','0:v:0','-map','0:a:0?','-f','null','-'],{stdio:['ignore','ignore','pipe'],timeout:3600000});counts.decoded++;}
  }
}
await walk();
for(const path of masters){
  const cap={economy:240,low:360,phone:480,tablet:720,desktop:1080,fullhd:1080}[path.match(/master-(\w+)\.m3u8$/)[1]];
  const lines=(await readFile(join(root,path),'utf8')).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  for(let i=0;i<lines.length;i++){
    if(!lines[i].startsWith('#EXT-X-STREAM-INF:'))continue;
    const size=lines[i].match(/(?:[:,])RESOLUTION=(\d+)x(\d+)(?:,|$)/);
    const ref=lines[i+1]?.match(/^(\d+)\/index\.m3u8$/);
    if(!size||!ref||Number(size[2])>cap||(path.endsWith('master-fullhd.m3u8')&&Number(size[2])!==1080)||Number(size[2])!==Number(ref[1]))fail(path,'invalid master resolution or cap');
    const segment=path.replace(/master-[^/]+\.m3u8$/,ref[1]+'/seg-00000.ts');
    const actual=info.get(segment);
    if(!actual||actual.width!==Number(size[1])||actual.height!==Number(size[2]))fail(path,'declared resolution differs from segment');
  }
  counts.masters++;
}
console.log(JSON.stringify({status:'PASS',mode:decode?'full-file-decode':'probe',...counts,structural,elapsedMs:Math.round(performance.now()-started)}));

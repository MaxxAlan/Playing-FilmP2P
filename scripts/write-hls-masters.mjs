import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const [root, ...args] = process.argv.slice(2);
const heights = args.map(Number);
if (!root || !heights.length || heights.some((h,i)=>!Number.isSafeInteger(h)||h<2||h>1080||(i>0&&h<=heights[i-1]))) throw new Error('Expected output directory and increasing rendition heights');
const variants = heights.map(height => {
  const dir = join(root, String(height));
  const lines = readFileSync(join(dir,'index.m3u8'),'utf8').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(lines[0]!=='#EXTM3U'||!lines.includes('#EXT-X-ENDLIST')) throw new Error('Expected VOD playlist: '+height);
  let duration = 0, total = 0, peak = 0, pending = 0, first = '', count = 0;
  for(const line of lines){
    if(line.startsWith('#EXTINF:')) {
      if(pending) throw new Error('Missing segment');
      pending=Number(line.slice(8).split(',')[0]);
      if(!Number.isFinite(pending)||pending<=0) throw new Error('Invalid segment duration');
    } else if(!line.startsWith('#')) {
      if(!pending||!/^seg-\d+\.ts$/.test(line)) throw new Error('Invalid segment entry');
      const info=statSync(join(dir,line));
      if(!info.isFile()||info.size<=0) throw new Error('Empty segment: '+line);
      first ||= line;
      total+=info.size*8;duration+=pending;peak=Math.max(peak,info.size*8/pending);pending=0;count++;
    }
  }
  if(pending||!count) throw new Error('Incomplete playlist');
  const resolution=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=s=x:p=0',join(dir,first)],{encoding:'utf8',timeout:60000}).trim().split(/\r?\n/)[0];
  const size=/^(\d+)x(\d+)$/.exec(resolution);
  if(!size||Number(size[2])!==height) throw new Error('Rendition height mismatch');
  return {height,line:`#EXT-X-STREAM-INF:BANDWIDTH=${Math.ceil(peak*1.1)},AVERAGE-BANDWIDTH=${Math.round(total/duration)},RESOLUTION=${resolution}\n${height}/index.m3u8\n`};
});
for(const [profile,cap] of [['economy',240],['low',360],['phone',480],['tablet',720],['desktop',1080]]) {
  const selected=variants.filter(v=>v.height<=cap);
  if(!selected.length && profile==='economy') continue;
  if(!selected.length) throw new Error('No suitable rendition for '+profile);
  writeFileSync(join(root,`master-${profile}.m3u8`),'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-INDEPENDENT-SEGMENTS\n'+selected.map(v=>v.line).join(''));
}

const fullhd=variants.find(v=>v.height===1080);
if(fullhd)writeFileSync(join(root,'master-fullhd.m3u8'),'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-INDEPENDENT-SEGMENTS\n'+fullhd.line);

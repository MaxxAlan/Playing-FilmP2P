import { readFile } from 'node:fs/promises';
const file=process.argv[2];
if(!file) throw new Error('Usage: node scripts/audit-catalog.mjs CATALOG_JSON');
const movies=JSON.parse(await readFile(file,'utf8'));
if(!Array.isArray(movies)) throw new Error('Expected array');
const result={movies:movies.length,posterVariants:0,playableEntries:0,driveIds:0,direct:0,missing:0,hls:0,mp4Variants:0};
const missing=[];
for(const movie of movies){
  if(!movie || typeof movie!=='object') continue;
  if(Array.isArray(movie.posterVariants)&&movie.posterVariants.length) result.posterVariants++;
  const episodes=Array.isArray(movie.episodes)&&movie.episodes.length ? movie.episodes : [movie];
  episodes.forEach((row,i)=>{
    result.playableEntries++;
    const hasHls=Boolean(row?.hls && Object.values(row.hls).some(v=>typeof v==='string'&&v));
    const hasMp4=Boolean(Array.isArray(row?.videoVariants)&&row.videoVariants.length);
    if(hasHls)result.hls++;
    if(hasMp4)result.mp4Variants++;
    const source=typeof row?.driveId==='string'?row.driveId.trim():'';
    if(/^[A-Za-z0-9_-]+$/.test(source))result.driveIds++;
    else if(/^https:\/\//i.test(source))result.direct++;
    else if(!hasHls&&!hasMp4){result.missing++;missing.push({id:movie.id,episode:episodes===movie.episodes?i+1:null});}
  });
}
console.log(JSON.stringify({...result,missingEntries:missing},null,2));

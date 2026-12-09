import { readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const modes=['universal','ios','android','ipad','android-tablet','desktop'];
export function selectDevice(location,navigator,screen) {
  if (!['/','/index.html'].includes(location.pathname) || new URLSearchParams(location.search).get('build')==='universal') return 'universal';
  const ua=navigator.userAgent||'', touch=(navigator.maxTouchPoints||0)>0;
  const width=Math.min(screen.width||Infinity,screen.height||Infinity);
  if(/iPad/i.test(ua)||(/Macintosh/i.test(ua)&&touch))return 'ipad';
  if(/iPhone|iPod/i.test(ua))return 'ios';
  if(/Android/i.test(ua))return !/Mobile/i.test(ua)||width>=600?'android-tablet':'android';
  return 'universal';
}
export function bootDevice(assets,select,location,navigator,screen,document) {
  const mode=select(location,navigator,screen), selected=assets[mode]||assets.universal;
  let failed=false;
  function fail(){
    if(failed)return;failed=true;
    const root=document.getElementById('root');
    const message=document.createElement('p');message.setAttribute('role','alert');message.textContent='Không tải được ứng dụng. ';
    const link=document.createElement('a'), params=new URLSearchParams(location.search);
    params.set('build','universal');link.href='/?'+params.toString()+location.hash;link.textContent='Thử lại bản Universal';
    message.appendChild(link);root.appendChild(message);
  }
  for(const href of selected.preloads){const link=document.createElement('link');link.rel='modulepreload';link.crossOrigin='anonymous';link.href=href;document.head.appendChild(link);}
  for(const href of selected.css){const link=document.createElement('link');link.rel='stylesheet';link.crossOrigin='anonymous';link.href=href;link.onerror=fail;document.head.appendChild(link);}
  const script=document.createElement('script');script.type='module';script.crossOrigin='anonymous';script.src=selected.js;script.onerror=fail;document.head.appendChild(script);
}
const moduleTag=/<script\s+type="module"\s+crossorigin\s+src="([^"]+)"\s*><\/script>/g;
const linkTag=/<link\s+rel="(stylesheet|modulepreload)"\s+crossorigin\s+href="([^"]+)"\s*\/?\s*>/g;
async function extract(root,html,mode){
  const scripts=[...html.matchAll(moduleTag)],links=[...html.matchAll(linkTag)];
  if(scripts.length!==1||!links.some(m=>m[1]==='stylesheet'))throw Error('Unexpected Vite entry tags: '+mode);
  const prefix=mode==='universal'?'/assets/':'/devices/'+mode+'/assets/';
  for(const url of [scripts[0][1],...links.map(m=>m[2])]){
    if(!url.startsWith(prefix)||!/^[A-Za-z0-9_.-]+\.(?:js|css)$/.test(url.slice(prefix.length))||!(await stat(join(root,url.slice(1)))).isFile())throw Error('Invalid build asset: '+url);
  }
  const stripped=html.replace(moduleTag,'').replace(linkTag,'');
  if(/<script\b[^>]*type=["']module["']|<link\b[^>]*rel=["'](?:modulepreload|stylesheet)["']/i.test(stripped))throw Error('Unexpected additional entry tag');
  return {stripped,assets:{js:scripts[0][1],css:links.filter(m=>m[1]==='stylesheet').map(m=>m[2]),preloads:links.filter(m=>m[1]==='modulepreload').map(m=>m[2])}};
}
export async function installDispatch(directory){
  const root=resolve(directory),assets={};let html;
  for(const mode of modes){
    const file=join(root,mode==='universal'?'index.html':'devices/'+mode+'/index.html');
    const result=await extract(root,await readFile(file,'utf8'),mode);assets[mode]=result.assets;
    if(mode==='universal')html=result.stripped;
  }
  if(!html.includes('</body>')||!html.includes('id="root"'))throw Error('Missing app root');
  const code='<script>('+bootDevice.toString()+')('+JSON.stringify(assets)+','+selectDevice.toString()+',location,navigator,screen,document)</script>';
  await writeFile(join(root,'index.html'),html.replace('</body>',code+'\n</body>'));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await installDispatch(process.argv[2]||'dist');

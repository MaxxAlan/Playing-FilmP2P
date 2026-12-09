import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { installDispatch } from './device-dispatch.mjs';
const root=await mkdtemp(join(tmpdir(),'film-entry-'));
const modes=['universal','ios','android','ipad','android-tablet','desktop'];
const pages={};
try{
  for(const mode of modes){
    const dir=mode==='universal'?'':'devices/'+mode+'/',prefix='/'+dir+'assets/';
    await mkdir(join(root,dir,'assets'),{recursive:true});
    for(const name of ['index.js','index.css','common.js'])await writeFile(join(root,dir,'assets',name),'fixture');
    pages[mode]='<!doctype html><html><head><script type="module" crossorigin src="'+prefix+'index.js"></script><link rel="modulepreload" crossorigin href="'+prefix+'common.js"><link rel="stylesheet" crossorigin href="'+prefix+'index.css"></head><body><div id="root"></div></body></html>';
    await writeFile(join(root,dir,'index.html'),pages[mode]);
  }
  await rm(join(root,'devices/ios/assets/index.js'));await assert.rejects(installDispatch(root));
  await writeFile(join(root,'devices/ios/assets/index.js'),'fixture');
  await installDispatch(root);
  const html=await readFile(join(root,'index.html'),'utf8');
  assert.ok(!html.includes('<script type="module"'));assert.ok(!html.includes('<link rel="stylesheet"'));
  const code=html.match(/<script>([\s\S]+)<\/script>/)[1];
  const cases=[['iPhone',5,390,844,'','ios'],['iPad',5,820,1180,'','ipad'],['Macintosh',5,1180,820,'','ipad'],['Android Mobile',5,412,915,'','android'],['Android',5,800,1280,'','android-tablet'],['Android Mobile',5,800,1280,'','android-tablet'],['Windows',0,1920,1080,'','universal'],['Macintosh',0,1920,1080,'','universal'],['iPhone',5,390,844,'?build=universal','universal']];
  for(const [ua,t,w,h,search,mode] of cases){
    const head=[],body=[],location={pathname:'/',search,hash:'#/movie/a%20b?episode=3&autoplay=1',replace(){throw Error('unexpected redirect');}};
    const createElement=tag=>({tag,children:[],appendChild(x){this.children.push(x);},setAttribute(){}});
    const document={head:{appendChild:x=>head.push(x)},createElement,getElementById:()=>({appendChild:x=>body.push(x)})};
    runInNewContext(code,{location,navigator:{userAgent:ua,maxTouchPoints:t},screen:{width:w,height:h},document,URLSearchParams});
    const prefix=mode==='universal'?'/assets/':'/devices/'+mode+'/assets/';
    assert.equal(head.length,3);assert.equal(head[0].href,prefix+'common.js');assert.equal(head[1].href,prefix+'index.css');assert.equal(head[2].src,prefix+'index.js');assert.equal(body.length,0);
    head[1].onerror();head[2].onerror();assert.equal(body.length,1);assert.ok(body[0].children[0].href.includes('build=universal#/movie/a%20b?episode=3&autoplay=1'));
  }
  for(const mode of modes.slice(1))assert.equal(await readFile(join(root,'devices',mode,'index.html'),'utf8'),pages[mode]);
  await assert.rejects(installDispatch(root));
  console.log(JSON.stringify({cases:cases.length,rootHtmlBytes:Buffer.byteLength(html),originalBytes:Buffer.byteLength(pages.universal),status:'PASS'}));
}finally{await rm(root,{recursive:true,force:true});}

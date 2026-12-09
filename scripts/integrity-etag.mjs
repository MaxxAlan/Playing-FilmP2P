import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

export function integrityTags(root) {
  const cache=new Map();
  async function load(release){
    try{
      const path=join(root,'releases',release,'.integrity.json');
      if((await stat(path)).size>16*1024*1024)return null;
      const data=JSON.parse(await readFile(path,'utf8'));
      return data.version===1&&data.entries&&typeof data.entries==='object'?data.entries:null;
    }catch{return null;}
  }
  return async function tag(pathname,encoding,size){
    const match=/^\/releases\/([A-Za-z0-9][A-Za-z0-9_-]{0,63})\/(.+)$/.exec(pathname);
    if(!match)return undefined;
    const [,release,relative]=match;
    let pending=cache.get(release);
    if(!pending){pending=load(release);cache.set(release,pending);if(cache.size>4)cache.delete(cache.keys().next().value);}
    const entries=await pending;
    if(!entries){cache.delete(release);return undefined;}
    const key=relative+(encoding==='gzip'?'.gz':encoding==='br'?'.br':'');
    if(!Object.hasOwn(entries,key))return undefined;
    const entry=entries[key];
    return entry?.bytes===size&&/^[a-f0-9]{64}$/.test(entry.sha256)?'"sha256-'+entry.sha256+'"':undefined;
  };
}

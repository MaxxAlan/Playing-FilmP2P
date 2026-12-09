import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, realpath, rename, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function writeIntegrity(directory) {
  const root=await realpath(directory), entries=Object.create(null);
  async function walk(rel='') {
    for(const ent of await readdir(join(root,rel),{withFileTypes:true})) {
      const path=rel?rel+'/'+ent.name:ent.name;
      if(path==='.integrity.json')continue;
      if(ent.isSymbolicLink()||ent.name.startsWith('.'))throw new Error('Unexpected entry: '+path);
      if(ent.isDirectory())await walk(path);
      else if(ent.isFile()){
        const hash=createHash('sha256');let bytes=0;
        for await(const chunk of createReadStream(join(root,path))){hash.update(chunk);bytes+=chunk.length;}
        entries[path]={sha256:hash.digest('hex'),bytes};
      }else throw new Error('Unexpected entry: '+path);
    }
  }
  await walk();
  if(!entries['catalog.json'])throw new Error('Missing catalog');
  const body=JSON.stringify({version:1,entries});
  if(Buffer.byteLength(body)>16*1024*1024)throw new Error('Integrity manifest exceeds 16 MiB');
  const temp=join(root,'.integrity-'+process.pid+'.tmp');
  try{await writeFile(temp,body,{flag:'wx'});await rename(temp,join(root,'.integrity.json'));}finally{await rm(temp,{force:true});}
  return Object.keys(entries).length;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  if(!process.argv[2])throw new Error('Usage: write-integrity.mjs RELEASE_ROOT');
  console.log(JSON.stringify({files:await writeIntegrity(process.argv[2])}));
}

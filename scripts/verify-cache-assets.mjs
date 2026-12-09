import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
export async function verifyCacheAssets(directory){
  const files=await readdir(join(directory,'assets'),{withFileTypes:true});
  if(!files.length) throw new Error('No build assets: '+directory);
  for(const file of files){
    if(!file.isFile()||!/-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$/.test(file.name)) throw new Error('Non-hashed cache asset: '+join(directory,'assets',file.name));
  }
  return files.length;
}

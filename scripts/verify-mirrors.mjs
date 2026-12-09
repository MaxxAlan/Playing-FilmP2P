import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, realpath, stat } from 'node:fs/promises';
import { join } from 'node:path';
const [a,b]=process.argv.slice(2);
if(!a||!b) throw new Error('Usage: node scripts/verify-mirrors.mjs ROOT_A ROOT_B');
const roots=await Promise.all([realpath(a),realpath(b)]);
if(roots[0]===roots[1]) throw new Error('Distinct roots required');
async function walk(root, relative='') {
  const found=[];
  for(const entry of await readdir(join(root,relative),{withFileTypes:true})) {
    const path=relative?relative+'/'+entry.name:entry.name;
    if(entry.isSymbolicLink()) throw new Error('Symlink not allowed: '+path);
    if(entry.isDirectory()) found.push(...await walk(root,path));
    else if(entry.isFile()) found.push(path);
    else throw new Error('Unsupported entry: '+path);
  }
  return found;
}
async function digest(path) {
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}
const lists=await Promise.all(roots.map(root=>walk(root)));
const sets=lists.map(list=>new Set(list));
const paths=[...new Set(lists.flat())].sort();
let cursor=0,matched=0,failed=0,bytes=0;
async function worker(){
  while(cursor<paths.length){
    const path=paths[cursor++];
    if(!sets.every(set=>set.has(path))){failed++;console.error('MISSING',path);continue;}
    const files=roots.map(root=>join(root,path));
    const sizes=await Promise.all(files.map(async file=>(await stat(file)).size));
    if(sizes[0]!==sizes[1] || (await digest(files[0]))!==(await digest(files[1]))){failed++;console.error('MISMATCH',path);continue;}
    matched++;bytes+=sizes[0];
  }
}
await Promise.all(Array.from({length:Math.min(4,paths.length)},worker));
console.log(JSON.stringify({matched,failed,bytes}));
if(failed||!paths.length) process.exitCode=1;

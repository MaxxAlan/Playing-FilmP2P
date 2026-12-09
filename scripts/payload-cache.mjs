import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
export function createPayloadCache(budget, maxEntry = 512*1024, maxReads = 8) {
  const cache = new Map(), pending = new Map();
  let bytes=0;
  return {
    async get(file, tag, size) {
      if (!budget || size <= 0 || size > Math.min(budget,maxEntry) || !/^"sha256-[a-f0-9]{64}"$/.test(tag)) return null;
      const key=tag;
      const hit=cache.get(key);
      if(hit){cache.delete(key);cache.set(key,hit);return hit;}
      if(pending.has(key))return pending.get(key);
      if(pending.size>=maxReads)return null;
      const task=(async()=>{
        const data=await readFile(file);
        if(data.length!==size || '"sha256-'+createHash('sha256').update(data).digest('hex')+'"'!==tag)throw new Error('Immutable payload integrity mismatch');
        while((bytes+data.length>budget || cache.size>=4096) && cache.size){const oldest=cache.keys().next().value;bytes-=cache.get(oldest).length;cache.delete(oldest);}
        cache.set(key,data);bytes+=data.length;return data;
      })().finally(()=>pending.delete(key));
      pending.set(key,task);return task;
    },
    stats(){return {bytes,entries:cache.size,pending:pending.size};}
  };
}

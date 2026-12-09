import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createPayloadCache } from './payload-cache.mjs';
const root=await mkdtemp(join(tmpdir(),'payload-test-'));
try{
  const tag=b=>'"sha256-'+createHash('sha256').update(b).digest('hex')+'"';
  const a=Buffer.from('abcd'), b=Buffer.from('efgh');
  const pa=join(root,'a'),pb=join(root,'b');await writeFile(pa,a);await writeFile(pb,b);
  const cache=createPayloadCache(6,4,1);
  const [first,second]=await Promise.all([cache.get(pa,tag(a),4),cache.get(pa,tag(a),4)]);
  assert.equal(first,second);assert.deepEqual(first,a);assert.equal(cache.stats().bytes,4);
  assert.equal(await cache.get(pa,'"mtime"',4),null);assert.equal(await cache.get(pa,tag(a),5),null);
  assert.deepEqual(await cache.get(pb,tag(b),4),b);assert.equal(cache.stats().entries,1);assert.equal(cache.stats().bytes,4);
  await writeFile(pa,'bad!');await assert.rejects(cache.get(pa,tag(a),4),/integrity mismatch/);
  assert.equal(cache.stats().pending,0);assert.equal(await createPayloadCache(0).get(pb,tag(b),4),null);
  console.log('PASS: coalescing, exact bytes, eligibility, LRU budget, integrity failure, pending cleanup, disabled cache');
}finally{await rm(root,{recursive:true,force:true});}

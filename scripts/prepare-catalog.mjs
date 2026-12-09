import { readFile, writeFile, rename } from 'node:fs/promises';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';
const file = process.argv[2];
if (!file) throw new Error('Usage: node scripts/prepare-catalog.mjs catalog.json');
const raw = await readFile(file);
if (!Array.isArray(JSON.parse(raw.toString('utf8')))) throw new Error('Catalog must be an array');
for (const [ext, data] of [['gz', gzipSync(raw, {level: 6})], ['br', brotliCompressSync(raw, {params: {[constants.BROTLI_PARAM_QUALITY]: 5}})]]) {
  const dest = `${file}.${ext}`;
  const temp = `${dest}.${process.pid}.tmp`;
  await writeFile(temp, data);
  await rename(temp, dest);
  console.log(`${ext}: ${raw.length} -> ${data.length} bytes`);
}

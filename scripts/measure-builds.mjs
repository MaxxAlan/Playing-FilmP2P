import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
const dirs = process.argv.slice(2);
const targets = dirs.length ? dirs : ['dist-ios','dist-android','dist-ipad','dist-android-tablet','dist-desktop'];
let missing = false;
for (const dir of targets) {
  try {
    const manifest = JSON.parse(await readFile(join(dir,'.vite','manifest.json'),'utf8'));
    const files = new Set(), seen = new Set();
    function visit(key) {
      if (seen.has(key)) return;
      seen.add(key);
      const chunk = manifest[key];
      if (!chunk) throw new Error('Missing manifest key: '+key);
      files.add(chunk.file);
      for (const css of chunk.css ?? []) files.add(css);
      for (const imp of chunk.imports ?? []) visit(imp);
    }
    for (const key of Object.keys(manifest)) if (manifest[key].isEntry) visit(key);
    if (!files.size) throw new Error('No entry chunks');
    let bytes=0, gzipBytes=0;
    for (const file of files) {
      bytes += (await stat(join(dir,file))).size;
      gzipBytes += gzipSync(await readFile(join(dir,file))).length;
    }
    console.log(JSON.stringify({dir,initialFiles:files.size,bytes,gzipBytes}));
  } catch (error) { missing = true; console.error(dir, error.message); }
}
if (missing) process.exitCode = 1;

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { installDispatch } from './device-dispatch.mjs';
import { verifyCacheAssets } from './verify-cache-assets.mjs';
const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js',import.meta.url));
const measure = fileURLToPath(new URL('./measure-builds.mjs',import.meta.url));
function run(args) {
  const result=spawnSync(process.execPath,args,{stdio:'inherit',env:process.env});
  if(result.error) throw result.error;
  if(result.status!==0) process.exit(result.status??1);
}
const devices=['ios','android','ipad','android-tablet','desktop'];
run([vite,'build','--mode','production','--outDir','dist','--emptyOutDir']);
for(const mode of devices){
  console.log('Building public web profile: '+mode);
  run([vite,'build','--mode',mode,'--base','/devices/'+mode+'/','--outDir','dist/devices/'+mode,'--emptyOutDir']);
}
for(const dir of ['dist',...devices.map(mode=>'dist/devices/'+mode)]) await verifyCacheAssets(dir);
await installDispatch('dist');
run([measure,'dist',...devices.map(mode=>'dist/devices/'+mode)]);

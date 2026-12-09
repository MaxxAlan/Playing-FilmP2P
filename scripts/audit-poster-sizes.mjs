import { readFile } from 'node:fs/promises';
const [catalogFile, treeFile] = process.argv.slice(2);
if (!catalogFile || !treeFile) throw new Error('Usage: audit-poster-sizes.mjs CATALOG_JSON GITHUB_TREE_JSON');
const catalog = JSON.parse(await readFile(catalogFile, 'utf8'));
const tree = JSON.parse(await readFile(treeFile, 'utf8'));
if (!Array.isArray(catalog) || !Array.isArray(tree.tree) || tree.truncated) throw new Error('Expected a catalog and a complete Git tree');
const sizes = new Map(tree.tree.filter(e => e.type === 'blob' && Number.isSafeInteger(e.size) && e.size >= 0).map(e => [e.path, e.size]));
const values = catalog.map(row => {
  const match = String(row?.poster ?? '').match(/^https:\/\/(?:raw\.githubusercontent\.com|github\.com)\/crytals-sc\/json-link\/(?:refs\/heads\/img\/|blob\/img\/|img\/)([^?#]+)/);
  if (!match) return undefined;
  try { return sizes.get(decodeURIComponent(match[1])); } catch { return undefined; }
});
const known = values.filter(n => typeof n === 'number').sort((a,b) => a-b);
const quantile = p => known.length ? known[Math.ceil(known.length*p)-1] : null;
console.log(JSON.stringify({ catalogRows:catalog.length, matched:known.length, unknown:catalog.length-known.length, bytes:known.reduce((a,b)=>a+b,0), medianBytes:quantile(0.5), p95Bytes:quantile(0.95), maxBytes:known.at(-1)??null, above256KiB:known.filter(n=>n>262144).length, firstEightKnownBytes:values.slice(0,8).reduce((a,b)=>a+(b??0),0), rowsWithVariants:catalog.filter(m=>Array.isArray(m?.posterVariants)&&m.posterVariants.length>0).length },null,2));

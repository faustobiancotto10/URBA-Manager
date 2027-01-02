import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

// Regression guard for the known prototype source tree, not a security sandbox.
// The historical permissive runtime and classifier are test references only.
const root=fileURLToPath(new URL('./',import.meta.url));
const legacy=new Set(['runtime.mjs','contracts.ts']);
const forbidden=/\b(?:validateSelection|validateScoreLog|createMemoryCAS|classifyCommand|assertSameScope|exposureKey|doubleRoundRobinCounts)\b/;
const legacyPath=/['"\x60][^'"\x60\r\n]*(?:runtime\.mjs|contracts\.ts)['"\x60]/;
function violations(source){
  // deterministic.ts may use the compile-time Manifest type, never runtime imports.
  const executable=source.replace(/^import type \{ Manifest \} from '\.\/contracts\.ts';\s*$/m,'');
  return [forbidden.test(executable)&&'legacy value reference',legacyPath.test(executable)&&'legacy module reference'].filter(Boolean);
}
async function collect(dir=root){
  const out=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(entry.name==='node_modules'||entry.name.startsWith('.'))continue;
    const path=join(dir,entry.name);
    if(entry.isDirectory())out.push(...await collect(path));
    else if(entry.isFile()&&/\.(?:mjs|ts)$/.test(entry.name))out.push(path);
  }
  return out;
}
test('legacy guard rejects direct value imports, dynamic imports and use',()=>{
  for(const s of ["import {validateScoreLog} from './runtime.mjs'","await import('../runtime.mjs')","import { classifyCommand } from './contracts.ts'","createMemoryCAS('u',{})"])assert.notEqual(violations(s).length,0);
  assert.deepEqual(violations("import type { Manifest } from './contracts.ts';\nexport const x=1;"),[]);
});
test('non-test prototype sources do not reference permissive legacy exports or modules',async()=>{
  const sources=(await collect()).map(path=>relative(root,path).split('\\').join('/')).filter(path=>!legacy.has(path)&&!path.endsWith('.test.mjs'));
  for(const required of ['integration/confirm.mjs','integration/fixture.mjs','sport-validation.mjs','persistence/indexeddb.mjs','persistence/envelope.mjs','deterministic.ts'])assert.ok(sources.includes(required),required);
  const failures=[];
  for(const path of sources){const found=violations(await readFile(join(root,path),'utf8'));if(found.length)failures.push({path,found});}
  assert.deepEqual(failures,[]);
});
test('experimental confirmation uses pinned sport validation and browser harness uses native persistence',async()=>{
  const reducer=await readFile(join(root,'integration/confirm.mjs'),'utf8');
  const harness=await readFile(join(root,'integration/browser-check.mjs'),'utf8');
  assert.match(reducer,/import\s*\{\s*validateSportLog\s*\}\s*from\s*['"]\.\.\/sport-validation\.mjs['"]/);
  assert.match(reducer,/validateSportLog\(f\.input,f\.pins,scopeFor\(f\),events\)/);
  assert.match(harness,/openPersistence\(/);
  assert.match(harness,/store\.execute\(cmd\(u,id,rev\),i\.confirmFixture,fault\)/);
});

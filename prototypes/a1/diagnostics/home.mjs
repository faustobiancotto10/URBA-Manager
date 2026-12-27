// Run with the identical fixture, seed and playing conditions as XV15.
// node --experimental-strip-types diagnostics/home.mjs [start] [stride] [league|coached]
import {setup} from './balance.mjs';
import {simulateMatch} from '../match/engine.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const [start='0',stride='1',mode='league']=process.argv.slice(2);
assert.ok(['league','coached'].includes(mode)&&Number.isInteger(+stride)&&+stride>0);
const file=mode==='league'?'liga':'planes';
const base=readFileSync(new URL('../../../docs/xv/v15/'+file+'.csv',import.meta.url),'utf8').trim().split(/\r?\n/).filter(line=>line.startsWith('15,'));
assert.equal(base.length,182);
for(let i=+start;i<base.length;i+=+stride){
  const m=setup(i,15,mode,true);
  const {homeTeamId:h,awayTeamId:a}=m.pins;
  const [,index,home,away,bh,ba]=base[i].split(',');
  assert.deepEqual([+index,home,away],[i,h.slice(5,-6),a.slice(5,-6)]);
  const r=await simulateMatch(m,{capture:false,continuous:true});
  assert.equal(r.status,'COMPLETED',JSON.stringify(r.diagnostics));
  console.log([mode,i,home,away,bh,ba,r.score[h],r.score[a]].join(','));
}

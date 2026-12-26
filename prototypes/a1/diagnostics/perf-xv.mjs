import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {significantSequences} from '../match/highlights.mjs';

const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const [start=0,step=1,count=100]=process.argv.slice(2).map(Number);
for(let i=start;i<count;i+=step){
  const style=['wide','balanced','territory','carries'][i%4];
  const input=scenario(Math.floor(i/4)%6,style,13);
  input.seed=(704+Math.floor(i/4)).toString(16).padStart(32,'0');
  const cpu=process.cpuUsage(), begin=performance.now();
  const {segments,...result}=await simulateMatch(input,{capture:i<4||process.env.ALL_TAPES==='1',continuous:true});
  const ms=Math.round(performance.now()-begin), usage=process.cpuUsage(cpu);
  assert.equal(result.status,'COMPLETED');
  assert.equal(result.events.at(-1).type,'MATCH_END');
  const clips=significantSequences(result.events,input.pins.homeTeamId);
  console.log(JSON.stringify({i,style,score:result.score,events:result.events.length,log:result.logHash,
    full:digest([result,clips]),tape:segments&&digest(segments),ms,cpu:Math.round((usage.user+usage.system)/1000)}));
}

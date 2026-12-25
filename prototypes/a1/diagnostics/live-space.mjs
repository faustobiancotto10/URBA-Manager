import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import assert from 'node:assert/strict';
const [version='14',count=12,start=0]=process.argv.slice(2);
for(let i=+start;i<+count;i++){
 const style=['wide','balanced','territory','carries'][i%4];
 const m=scenario(Math.floor(i/4)%6,style,13);
 m.input.phaseModel=m.pins.phaseModel='rugby-spatial-v'+version;
 m.input.seed=(704+Math.floor(i/4)).toString(16).padStart(32,'0');
 const start=performance.now(), cpu=process.cpuUsage();
 const r=await simulateMatch(m,{capture:i<2,continuous:true});
 const ms=Math.round(performance.now()-start),usage=process.cpuUsage(cpu);
 const totals={};
 for(const e of r.events){
   if(e.type==='ADVANTAGE')totals['ADV/'+e.payload.outcome]=(totals['ADV/'+e.payload.outcome]??0)+1;
   if(e.type==='PASS'&&(e.payload.to.x<0||e.payload.to.x>100))totals.deep=(totals.deep??0)+1;
   const k=e.type+(e.type==='SCORE'||e.type==='RESTART'?'/'+e.payload.kind:e.type==='STOPPAGE'||e.type==='ADVANTAGE'?'/'+e.payload.reason:'');
   for(const detail of [e.payload.finish&&e.type+'/'+e.payload.finish,e.payload.drive?.exit&&'MAUL/'+e.payload.drive.exit,e.type==='INFRINGEMENT'&&e.payload.reason,e.payload.restart&&e.payload.reason&&'DEAD/'+e.payload.reason])if(detail)totals[detail]=(totals[detail]??0)+1;
   totals[k]=(totals[k]??0)+1;
 }
 console.log(JSON.stringify({i,style,status:r.status,score:r.score,ms,cpu:Math.round((usage.user+usage.system)/1000),totals,diagnostics:r.diagnostics}));
 assert.equal(r.status,'COMPLETED');
 assert.equal(r.events.at(-1)?.type,'MATCH_END');
}

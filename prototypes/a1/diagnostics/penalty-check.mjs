import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
for(const choice of ['SCRUM','FIELD','LINEOUT','GOAL','TAP','TOUCH']){
  const m=scenario(0,'wide',10);
  m.input.penaltyPlan.choice=choice;
  const r=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  const actions={};
  for(const [i,e] of r.events.entries()){
    if(e.teamId!==m.pins.homeTeamId||e.type!=='PENALTY_DECISION')continue;
    const next=r.events.slice(i+1).find(a=>a.type!=='SUBSTITUTION');
    if(next.type==='PERIOD_END')continue;
    const c=e.payload.choice;
    actions[c]=(actions[c]??0)+1;
    if(c==='FIELD'||c==='TOUCH'){
      assert.equal(next.type,'KICK');
      assert.equal(next.payload.intent==='FIELD',c==='FIELD');
      if(c==='TOUCH')assert.equal(r.events[r.events.indexOf(next)+1].payload.feedTeamId,e.teamId);
    }else if(c==='GOAL')assert.equal(next.type,'POSTS_KICK');
    else if(c==='TAP')assert.equal(next.type,'RESTART');
    else assert.ok([c,'INFRINGEMENT'].includes(next.type));
  }
  assert.ok(Object.keys(actions).length);
  console.log(choice,actions,r.score);
}

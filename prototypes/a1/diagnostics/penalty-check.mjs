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
      if(c==='TOUCH'){
        const touch=r.events.slice(r.events.indexOf(next)+1).find(a=>a.type!=='SUBSTITUTION');
        // A catch on the field before the kick reaches touch is legal.
        if(touch.type==='HIGH_BALL'){
          assert.ok(touch.payload.tick-next.payload.tick<next.payload.airMs/200);
          assert.equal(touch.payload.kickingTeamId,e.teamId);
        }else{
          assert.equal(touch.type,'KICK_TOUCH');
          assert.equal(touch.payload.feedTeamId,e.teamId);
        }
      }
    }else if(c==='GOAL')assert.equal(next.type,'POSTS_KICK');
    else if(c==='TAP')assert.equal(next.type,'RESTART');
    else assert.ok([c,'INFRINGEMENT'].includes(next.type));
  }
  assert.ok(Object.keys(actions).length);
  console.log(choice,actions,r.score);
}

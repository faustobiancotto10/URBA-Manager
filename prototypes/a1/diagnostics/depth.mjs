// Compare all players outside the first distribution channel, not just the
// chosen recipient. Pitch x is longitudinal. Every physical tick is 200 ms.
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {direction} from '../match/spatial-laws.mjs';
import assert from 'node:assert/strict';

for(const model of [4,5]){
  let outside=0,ahead=0,sprinting=0,plays=0,flat=0,ready=0,received=0;
  for(const t of ['territory','wide'])for(let i=0;i<2;i++){
    const m=scenario(i,t,model),home=m.pins.homeTeamId;
    const result=await simulateMatch(m,{capture:true,continuous:true});
    assert.equal(result.status,'COMPLETED');
    const slots=new Map(m.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
    const samples=[[],[]];
    for(const s of result.segments){
      const rows=samples[s.period-1];
      rows.push(...s.samples.slice(rows.length?1:0));
    }
    for(const [index,e] of result.events.entries()){
      const {period,teamId,payload:p}=e;
      if(e.type==='SUBSTITUTION')slots.set(p.inPlayerId,p.position);
      if(e.type!=='PASS'||slots.get(p.actorId)!==9)continue;
      const next=result.events[index+1];
      if(next?.type!=='RECEPTION')continue;
      const at=next.payload.tick,rows=samples[period-1],sign=direction(teamId,home,period);
      const catchRow=rows[at],prior=rows[at-1],base=teamId===home?7:52;
      const receiver=base+(slots.get(p.targetId)-1)*3;
      received++;
      if(sign*(catchRow[receiver]-prior[receiver])>.24)ready++;
      const wing=Math.sign(p.to.y-p.from.y);
      let count=0,launched=0;
      for(let j=base;j<base+45;j+=3){
        if(j===receiver||wing*(catchRow[j+1]-p.to.y)<2||catchRow[j+2]&35)continue;
        outside++;count++;
        if(sign*(catchRow[j]-p.to.x)>.5)ahead++;
        if(sign*(catchRow[j]-prior[j])>.7){sprinting++;launched++;}
      }
      if(count>=3){plays++;if(launched===count)flat++;}
    }
  }
  console.log({model,received,ready,outside,ahead,sprinting,plays,flat});
}

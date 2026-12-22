import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import assert from 'node:assert/strict';

const counts={},add=(k,n=1)=>counts[k]=(counts[k]??0)+n;
for(let i=0;i<Number(process.argv[2]??1);i++)for(const tactic of ['wide','territory','balanced','carries']){
  const m=scenario(i,tactic,Number(process.argv[3]??12)),r=await simulateMatch(m,{capture:false,continuous:true});
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  const slots=new Map(m.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
  let last,race,lastPass,phasePasses=0;
  add('matches');
  for(const [i,e] of r.events.entries()){
    const p=e.payload;
    if(e.type==='SUBSTITUTION')slots.set(p.inPlayerId,p.position);
    if(last?.period===e.period&&last.ballStatusAfter==='LIVE')add('liveMs',e.clockMs-last.clockMs);
    if(e.type==='RUCK'&&p.outcome==='RETAINED'){
      add('retained');
      add(p.contest??'unknown');if(p.recycleMs<=3000)add('quick');
      if(p.contest==='clean'&&p.recycleMs<=3000)add('quickClean');add('recycleMs',p.recycleMs??0);
    }
    if(e.type==='SCRUM'||e.type==='LINEOUT'||e.type==='TACKLE')add(e.type);
    if(['TURNOVER','RUCK','STOPPAGE','TACKLE','KICK','BOX_KICK','HIGH_BALL'].includes(e.type)){
      phasePasses=0;lastPass=null;
    }
    if(last?.period===e.period&&e.clockMs-last.clockMs>90000)console.log('GAP',last.type,last.payload.kind,last.clockMs,e.clockMs);
    if(last?.period===e.period)counts.longestGapMs=Math.max(counts.longestGapMs??0,e.clockMs-last.clockMs);
    last=e;
    if(e.type==='KICK'||e.type==='BOX_KICK'){
      race={kind:p.kind==='RESTART'?p.kind:p.intent??p.kind,id:p.actorId,side:e.teamId};
      add('kick_'+race.kind);
    }
    if(e.type==='HIGH_BALL'&&race){
      if(p.contenderId)add('aerialOpponent');
      if(p.aerial)add(p.aerial);
      add(race.kind+(p.winnerId===race.id?'_self':race.side===e.teamId?'_mate':'_defence'));
      race=null;
    }
    if(e.type==='PENALTY_DECISION')add('decision_'+p.choice);
    if(e.type==='CARRY'&&Math.abs(p.metersDelta)>40)add('longCarry');
    if(e.type==='PASS'){
      add('pass');
      if(p.targetId===lastPass?.actorId)add('returnPass');
      if(slots.get(p.targetId)===9)add('toNine');
      if(phasePasses===0&&slots.get(p.actorId)===9)add('firstNine'+(slots.get(p.targetId)<=8?'Pack':slots.get(p.targetId)));
      if(++phasePasses>4)add('chainBeyondFour');
      lastPass=p;
      if(slots.get(p.actorId)===9)add('nineTo'+(slots.get(p.targetId)<=8?'Pack':slots.get(p.targetId)));
    }
    if(e.type==='LINE_BREAK'){
      const carry=r.events.slice(i+1).find(x=>['CARRY','PASS','TACKLE','SCORE','PERIOD_END'].includes(x.type));
      add('breaks');
      if(carry?.type==='CARRY'){
        const gain=Math.abs(carry.payload.to.x-e.fieldAfter.x/100);
        add('afterBreakMetres',Math.round(gain));
        if(gain>=40)add('longBreak');
      }
    }
    if(e.type==='KICK_TOUCH')add(p.noGain?'noGain':'touch');
    if(e.type==='ADVANTAGE')add('advantage_'+p.outcome);
    if(e.type==='STOPPAGE')add(p.reason);
    if(e.type==='EVASION')add(p.outcome??'evaded');
    if(e.type==='SCORE'&&p.kind==='TRY'){
      add('tries');
      if(p.finish)add(p.finish);
      if(Math.abs(p.entryY-35)>Math.abs(e.fieldAfter.y*.007-35)+1)add('centred');
    }
    if(e.type==='OFFLOAD')add('offloads');
  }
  console.log(i,tactic,r.score,JSON.stringify(counts));
}

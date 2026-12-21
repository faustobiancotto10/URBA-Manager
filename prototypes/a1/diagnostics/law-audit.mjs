// node --experimental-strip-types diagnostics/law-audit.mjs 6 2
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import assert from 'node:assert/strict';
const version=Number(process.argv[2]??6),count=Number(process.argv[3]??2);
const total={};
for(const tactic of ['territory','wide','balanced','carries'])for(let i=0;i<count;i++){
  const m=scenario(i,tactic,version);
  const r=await simulateMatch(m);
  assert.equal(r.status,'COMPLETED');
  const sample={games:1,points:Object.values(r.score).reduce((x,y)=>x+y),red:0,yellow:0,won5022:0,live:0,homeLive:0};
  const inc=(key,n=1)=>sample[key]=(sample[key]??0)+n;
  let prior;
  for(const e of r.events){
    const {payload:p,type,teamId,clockMs,period,possessionBefore:before,possessionAfter:after}=e;
    if(before&&period===prior?.period){
      inc('live',clockMs-prior.clockMs);
      if(before===m.pins.homeTeamId)inc('homeLive',clockMs-prior.clockMs);
    }
    if(after&&after!==before)inc('possessions');
    prior=e;
    if(['TACKLE','EVASION','LINE_BREAK','PASS','OFFLOAD','SKILL','CONVERSION_ATTEMPT','HANDLING_ERROR'].includes(type))inc(type);
    if(type==='RUCK'&&p.outcome==='RETAINED'){inc('recycles');inc('recycleMs',p.recycleMs??0);}
    if(type==='RUCK'&&p.outcome==='FORMED')inc('rucks');
    if(type==='KICK'||type==='BOX_KICK'){
      inc(p.kind);
      if(teamId===m.pins.homeTeamId&&['BOX','TERRITORY'].includes(p.kind))inc('homeKicks');
    }
    if(type==='ADVANTAGE')inc(p.kind+'_'+p.outcome);
    if(type==='KICK_TOUCH'&&p.fifty)inc('won5022');
    if(type==='SCORE')inc(p.kind);
    if(type==='PENALTY_DECISION')inc('choice_'+p.choice);
    if(type==='INFRINGEMENT'){
      inc('penalties');inc(p.reason);
      if(p.ruling?.card)inc(p.ruling.card.toLowerCase());
    }
    if(type==='TURNOVER'||p.reason==='KNOCK_ON')inc(p.reason);
  }
  for(const [key,value] of Object.entries(sample))total[key]=(total[key]??0)+value;
  console.log(tactic,i,Object.values(r.score).join('-'),r.logHash,sample.homeKicks??0,sample.penalties,sample.yellow,sample.red);
}
console.log(JSON.stringify({...total,liveMin:total.live/60000/total.games,meanPossessionSec:total.live/total.possessions/1000,
  meanRecycleSec:total.recycleMs/total.recycles/1000,homeShare:total.homeLive/total.live}));

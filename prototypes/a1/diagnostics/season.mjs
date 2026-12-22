// node --experimental-strip-types diagnostics/season.mjs 13 100 [worker index] [workers]
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
const [version=13,count=100,first=0,step=1]=process.argv.slice(2).map(Number);
for(let i=first;i<count;i+=step){
  const style=['wide','balanced','territory','carries'][i%4];
  const m=scenario(Math.floor(i/4)%6,style,version);
  m.seed=(704+Math.floor(i/4)).toString(16).padStart(32,'0');
  let r;
  try{r=await simulateMatch(m,{capture:false,continuous:true});}
  catch(error){
    console.log(JSON.stringify({i,version,style,status:'ERROR',reason:error.message}));
    process.exitCode=1;continue;
  }
  const o={i,version,style,home:m.pins.homeTeamId,score:r.score,hash:r.logHash,status:r.status};
  if(r.status!=='COMPLETED'){console.log(JSON.stringify({...o,errors:r.diagnostics}));continue;}
  const add=(key,n=1)=>o[key]=(o[key]??0)+n;
  let prior,kick,broken;
  for(const e of r.events){
    const p=e.payload,t=e.type;
    if(prior?.period===e.period){
      const ms=e.clockMs-prior.clockMs;
      o.gap=Math.max(o.gap??0,ms);
      if(prior.possessionAfter){
        add('live',ms);
        if(prior.possessionAfter===o.home)add('homeMs',ms);
        if((prior.fieldAfter.x>5000)===(e.period===1))add('territoryMs',ms);
      }
    }
    prior=e;add(t);
    if(t==='TURNOVER')add('recovery_'+p.reason);
    if(t==='TACKLE'&&p.tacklerIds.length>1)add('combined');
    if(t==='RUCK'&&p.outcome==='FORMED')add('formed');
    if(t==='PASS'||t==='LINE_BREAK'||t==='TACKLE'||t==='INFRINGEMENT'||t==='EVASION')
      add((e.teamId===o.home?'home_':'away_')+t);
    if(t==='INFRINGEMENT'){
      add(p.reason);
      if(p.ruling?.warning)add('warning');
      if(p.ruling?.card){add(p.ruling.card);add(p.ruling.card+'_'+(p.ruling.second?'second':p.reason));}
    }
    if(t==='KICK'||t==='BOX_KICK'){
      kick={id:p.actorId,team:e.teamId,kind:p.kind==='RESTART'?p.kind:p.intent??p.kind};
      add('kick_'+kick.kind);
    }
    if(t==='HIGH_BALL'&&kick){
      if(p.contenderId)add('contested');
      if(p.aerial)add(p.aerial==='CHARGE_DOWN'?'recoveredBlock':p.aerial);
      add(kick.kind+(kick.id===p.winnerId?'_self':kick.team===e.teamId?'_mate':'_rival'));
      kick=null;
    }
    if(t==='STOPPAGE')add(p.reason);
    if(t==='RESTART_FAULT'){add(p.reason);add('restart_'+p.choice);kick=null;}
    if(t==='SUBSTITUTION'&&p.reason)add(p.reason);
    if(t==='SCRUM'&&p.uncontested)add('uncontested');
    if(t==='ADVANTAGE')add('adv_'+p.outcome);
    if(t==='PENALTY_DECISION')add('pen_'+p.choice);
    if(t==='SCORE'){add(p.kind);if(p.finish)add('finish_'+p.finish);}
    if(t==='EVASION'&&p.outcome)add(p.outcome);
    if(t==='LINE_BREAK')broken=e;
    if(broken&&['CARRY','PASS','TACKLE','SCORE','PERIOD_END'].includes(t)){
      if(t==='CARRY'){
        const gain=Math.abs(p.to.x-broken.fieldAfter.x/100);
        add('metres',Math.round(gain));if(gain>=40)add('long');
      }
      broken=null;
    }
    if(t==='PERIOD_END')add('extraMs',p.tick*200-2400000);
    if(t==='RUCK'&&p.outcome==='RETAINED')add('recycles');
    if(t==='MARK')add('freeKick');
    if(t==='DROP_ATTEMPT'&&p.impact==='BLOCK'){add('CHARGE_DOWN');add('dropBlocked');}
    if(t==='TACKLE')add('tackle_'+p.outcome);
    if(t==='KICK_TOUCH'&&p.fifty)add('fifty');
    if(t==='POSTS_KICK'&&p.impact)add('impact_'+p.impact);
    if(t==='PASS'||t==='BOX_KICK'||t==='KICK'||t==='INFRINGEMENT'){
      const x=e.fieldBefore.x/100;
      const depth=(e.period===1)===(e.teamId===o.home)?x:100-x;
      add(t+'_'+(depth<=22?'exit':depth<=50?'own':depth<78?'opp':'finish'));
    }
  }
  o.possession=Math.round(100*o.homeMs/o.live);o.territory=Math.round(100*o.territoryMs/o.live);
  console.log(JSON.stringify(o));
}

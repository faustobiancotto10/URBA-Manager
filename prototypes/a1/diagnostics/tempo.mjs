// Same seeds and AUTO for both sides. Measure ground-to-pass, not only availability.
import {scenario,measure} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {direction,metres} from '../match/spatial-laws.mjs';
export function collect(m,r,out){
  const slots=new Map(m.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
  const inc=k=>out[k]=(out[k]??0)+1;
  const series=(k,n)=>(out[k]??=[]).push(n);
  let scrum=null,ruck=null,hit=null;
  measure(m,r,out);
  for(const e of r.events){
    const {type,teamId,clockMs,payload:p}=e;
    if(type==='SUBSTITUTION')slots.set(p.inPlayerId,p.position);
    if(type==='PENALTY_DECISION'&&Math.abs(metres(e.fieldAfter).y-35)>24)inc('corner'+p.choice);
    if(type==='SCRUM'){inc('scrums');scrum={teamId,clockMs};}
    if(scrum&&(teamId!==scrum.teamId&&type!=='SET_PIECE_FEED'||clockMs-scrum.clockMs>14500||['TACKLE','STOPPAGE','TURNOVER','SCORE','KICK','INFRINGEMENT'].includes(type)))scrum=null;
    if(scrum&&type==='PASS'&&slots.get(p.targetId)>=10){inc('scrumToBack');scrum=null;}
    if(type==='TACKLE'&&p.outcome==='DOMINANT'){
      inc('dominant');hit={x:metres(e.fieldAfter).x,id:p.carrierId,sign:direction(teamId,m.pins.homeTeamId,e.period)};
    }else if(hit){
      if(type==='CARRY'&&p.actorId===hit.id)series('driveBackM',hit.sign*(p.to.x-hit.x));
      hit=null;
    }
    if(type==='RUCK'&&p.outcome==='RETAINED'){
      ruck={id:e.actorIds[0],start:clockMs-p.recycleMs,kind:p.contest??'all'};
    }else if(ruck&&!['PICKUP','CARRY'].includes(type)){
      if(type==='PASS'&&p.actorId===ruck.id){
        series('groundToPass',clockMs-ruck.start);
        if(ruck.kind!=='all')series(ruck.kind,clockMs-ruck.start);
      }
      ruck=null;
    }
    if(type==='KICK'&&p.intent==='CHIP')inc('chip');
    if(type==='RUCK'&&p.counter)inc('counterHeld');
    if(p.exit)inc(p.exit);
    if(p.combination)inc(p.combination);
    if(type==='TACKLE'&&p.power)inc('power');
  }
}
if(import.meta.url===new URL('file://'+process.argv[1]).href){
  const out={};
  for(let i=0;i<Number(process.argv[3]??1);i++)for(const tactic of ['territory','wide','balanced','carries']){
    const m=scenario(i,tactic,Number(process.argv[2]??9));
    const r=await simulateMatch(m);collect(m,r,out);
    console.log(i,tactic,r.logHash,Object.values(r.score));
  }
  for(const [k,a] of Object.entries(out))if(Array.isArray(a)){
    a.sort((a,b)=>a-b);
    out[k]={n:a.length,median:a[Math.floor(a.length*.5)],p90:a[Math.floor(a.length*.9)],...(k==='driveBackM'?{over1m:a.filter(v=>v>=1).length}:{within3s:a.filter(v=>v<=3000).length})};
  }
  console.log(JSON.stringify(out));
}

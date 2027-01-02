// Compare actual geometry on reception. A label on a pass is not a pod.
import {scenario} from './phase-audit.mjs';
import {collect} from './tempo.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {direction} from '../match/spatial-laws.mjs';
import assert from 'node:assert/strict';

export function audit(m,r,c){
  collect(m,r,c);
  const inc=k=>c[k]=(c[k]??0)+1;
  const slots=new Map(m.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
  const samples=new Map();
  for(const s of r.segments)for(const row of s.samples)if(!samples.has(row[0]))samples.set(row[0],row);
  let way=null,pass=null,skill=null;
  for(const [i,e] of r.events.entries()){
    const p=e.payload,slot=id=>slots.get(id);
    if(e.type==='SUBSTITUTION')slots.set(p.inPlayerId,p.position);
    if(['RESTART','TURNOVER','SCRUM','LINEOUT','KICK','BOX_KICK','INFRINGEMENT','STOPPAGE'].includes(e.type))way=null;
    if(e.type==='SKILL')skill=e;
    if(skill&&['TACKLE','EVASION','PASS','OFFLOAD','STOPPAGE','SCORE','INFRINGEMENT'].includes(e.type)){
      if(e.type==='TACKLE'||e.type==='EVASION')inc(skill.payload.move+'_'+e.type);
      skill=null;
    }
    if(e.type==='EVASION'&&p.outcome==='BUMP')inc('bump');
    if(e.type==='RESTART'&&p.kind==='DROP_22')inc('drop22');
    if(e.type==='PASS')pass=p;
    else if(e.type==='RECEPTION'&&pass?.targetId===p.receiverId&&slot(pass.actorId)===9){
      const next=Math.sign(pass.to.y-pass.from.y);
      if(way!==null){inc('successive');if(way!==next)inc('reversal');}
      way=next;
      if(slot(p.receiverId)>8)continue;
      const row=samples.get(i);
      if(!row)continue;
      const start=7+(e.teamId===m.pins.homeTeamId?0:45);
      const forwards=Array.from({length:8},(_,n)=>row.slice(start+n*3,start+n*3+3));
      const [x,y]=forwards[slot(p.receiverId)-1];
      const sign=direction(e.teamId,m.pins.homeTeamId,e.period);
      const near=forwards.filter(([a,b,flags])=>!(flags&(1|2|32|8192))&&sign*(a-x)<1.5&&Math.hypot(a-x,b-y)<5.5&&Math.abs(y-b)>.7);
      inc('toForward');
      if(!near.length)inc('isolated');
      if(near.some(([,b])=>b>y)&&near.some(([,b])=>b<y))inc('bothShoulders');
    }else if(e.type!=='CARRY')pass=null;
  }
}
if(import.meta.url===new URL('file://'+process.argv[1]).href){
  const c={};
  for(let i=0;i<Number(process.argv[3]??2);i++)for(const t of ['wide','territory','balanced','carries']){
    const m=scenario(i,t,Number(process.argv[2]??10)),r=await simulateMatch(m,{capture:true,continuous:true});
    assert.equal(r.status,'COMPLETED',r.diagnostics.join());
    console.log(i,t,r.logHash,r.score);
    audit(m,r,c);
  }
  console.log(JSON.stringify(c,(_,v)=>Array.isArray(v)?undefined:v));
}

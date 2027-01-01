// Only career commands record a checkpoint. Merely opening a profile must
// never improve a player's projection, consume RNG or regrade a past report.
import {playerVariation} from './rugby-profile.mjs';
import {grade,technical} from './ratings.mjs';

const clamp=(x,lo=1,hi=99)=>Math.max(lo,Math.min(hi,x));
const talent=id=>playerVariation(id+'|rugby/path')/4294967296;
export function prospect(p,club){
 const grl=grade(technical(p.position,p.attributes));
 // Project the step from junior competition to senior rugby separately
 // from growth within a division. The same estimate follows the promotion.
 const range=club-7+Math.round(14*talent(p.playerId))+
   Math.round((grl-52)/5)+Math.min(2,Math.floor((p.appearances??0)/9));
 return clamp(Math.max(grl,range));
}
export function pathway(p,overall,ceiling){
 const room=technical(p.position,p.potential)-technical(p.position,p.attributes);
 const max=ceiling??overall+Math.round((24-p.age)*.68+room*.62+talent(p.playerId)*3);
 return {overall,ceiling:p.age<=23?clamp(max,overall):overall,delta:0,
  minutes:0,work:p.trainingMinutes,weight:0,points:0,fixtures:0,rest:0};
}
export function promotePath(p,club,profile=p){
 const ceiling=prospect(profile,club);
 return pathway(p,clamp(Math.min(ceiling,Math.max(grade(technical(p.position,p.attributes)),club-5))),ceiling);
}

export function withProgression(s,roster){
 if(s.life.growthFrom)return s;
 const life=structuredClone(s.life);
 life.growthFrom=s.revision+1;
 for(const {playerId:id,overall} of roster){
  const p=s.players[id],h=life.people[id];
  if(h.priority==='Estudio')h.priority='Rugby';
  if(h.duty==='Exámenes'){delete h.until;delete h.duty}
  h.missed=0;
  h.path=pathway(p,overall);
 }
 // Keep the dated history. Retire superseded requests, including those
 // triggered by a one-day clash under the old attendance rules.
 life.pending=life.pending.filter(x=>!['Exámenes','Asistencia'].includes(x.kind));
 life.later=life.later.filter(x=>x.kind!=='Asistencia');
 return {...s,life,constraints:s.constraints.filter(x=>x.kind!=='STUDY')};
}

// Compare involvement per minute with team-mates in the same unit.
// A cameo or a single try cannot offset months of inactivity.
export function recordForm(n,game,events){
 const entries=Object.entries(game.exposure).filter(([,x])=>x.ms>0);
 const baseline=new Map(),scores=new Map();
 for(const e of events)if(e.type==='SCORE'&&e.payload.scorerId){
  const id=e.payload.scorerId;scores.set(id,(scores.get(id)??0)+1);
 }
 const unit=id=>n.players[id].teamId+(n.players[id].position<=8?'F':'B');
 const activity=x=>x.contactActions+x.runningActions;
 for(const [id,x] of entries){
  const key=unit(id),a=baseline.get(key)??{count:0,ms:0};
  a.count+=activity(x);a.ms+=x.ms;baseline.set(key,a);
 }
 for(const [id,x] of entries){
  const g=n.life.people[id].path,a=baseline.get(unit(id));
  const relative=(activity(x)+2)/(a.count*x.ms/a.ms+2);
  const weight=Math.min(1,x.ms/4800000);
  g.points+=weight*clamp(5.9+(relative-1)*3.6+Math.min(1.5,(scores.get(id)??0)*.65),2,10);
  g.weight+=weight;g.minutes+=x.ms/60000;
 }
}

// Reviews at halfway and season end. Quick results have no individual
// exposure, so estimate conservatively from team form, without inventing stats.
export function reviewPath(p,h,team,final){
 const g=h.path;
 if(!g.fixtures)return p;
 const measured=g.weight>0,quick=g.quick??0;
 const play=clamp((g.minutes+quick*46)/(g.fixtures*65),0,1);
 const training=clamp((p.trainingMinutes-g.work)/(g.fixtures*95),0,1);
 const mark=measured?g.points/g.weight:quick?5.7+(team.results-60)*.048:0;
 const form=mark+(team.results-60)*.021;
 const regular=play>=.52&&g.fixtures>=4;
 const strong=regular&&form>=6.15;
 const exceptional=regular&&play>=.72&&form>=7.25;
 let change=0;
 if(p.age<=23){
  const progress=play*.84+training*.47+(h.m-65)*.005+(strong?.32:0);
  if(final){
   const adjust=exceptional?2:strong?1:play<.18&&g.rest<g.fixtures/2&&g.fixtures>=6?-1:0;
   g.ceiling=clamp(g.ceiling+adjust,g.overall);
  }
  change=Math.min(g.ceiling-g.overall,Math.round(progress*Math.min(1,g.fixtures/9)));
 }else if(p.age>=31){
  // A normal year costs one point at 31–33 and two from 34.
  change=strong?(final&&exceptional?1:0):final||p.age>=34?-1:0;
 }else if(final&&exceptional&&training>=.5)change=1;
 const next=clamp(g.overall+change);
 change=next-g.overall;
 g.delta+=change;g.overall=next;
 g.ceiling=Math.max(g.ceiling,next);
 g.last=change;
 g.work=p.trainingMinutes;g.weight=g.minutes=g.points=g.fixtures=g.quick=g.rest=0;
 if(!change)return p;
 const attributes={...p.attributes},potential={...p.potential};
 for(const k in attributes){
  const load=change<0?({carry:1.5,defense:1.2,ruck:1.25,passing:.8,kicking:.65,goalKicking:.5}[k]??1):1;
  attributes[k]=Math.round(1000*clamp(attributes[k]+change*load*19/98,1,20))/1000;
  potential[k]=Math.max(potential[k],attributes[k]);
 }
 return {...p,attributes,potential};
}

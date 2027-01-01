// One draw per cause. Opening a page, reloading and unrelated commands never reroll it.
import {playerVariation,rugbyProfile,clubStyles} from '../players/rugby-profile.mjs';
import {levels,currentStaff,unassign,retainsDuties,log,youthQuality} from './staff.mjs';
export const roll=(...keys)=>playerVariation(keys.join('|'))/4294967296;
export const pct=n=>Math.round(Math.min(100,Math.max(0,n)));
export const mean=values=>values.reduce((a,b)=>a+b,0)/Math.max(1,values.length);
export const policy=Object.freeze({attendance:{TOP14:0,PRIMERA_A:.8,LOWER:1},window:6,volume:1,interest:.52,
 personal:.18,leadership:.42,destinations:[]});

// Allocate at most one private request and one leadership discussion per
// club per year. Leave a full week for the follow-up before season end.
export function conversation(seed,season,id,round,rounds){
 const draw=label=>roll(seed,season,id,'conversation',label);
 for(const type of ['personal','leadership']){
  if(draw(type)>=policy[type]||round!==2+Math.floor(draw(type+'Date')*(rounds-2)))continue;
  const kind=type==='personal'?['Casamiento','Paternidad','Mudanza'][Math.floor(draw('kind')*3)]:'Liderazgo';
  return {kind,probability:policy[type],pick:draw('pick')};
 }
}
const generic=[{type:'interior',region:'Interior de la Argentina',clubId:null,level:'regional'},
 {type:'exterior',region:'Exterior',clubId:null,level:'internacional'}];
export function destination(seed,pid,season){
 const options=policy.destinations.length?policy.destinations:generic;
 const r=roll(seed,pid,season,'dest');
 return options===generic?options[Number(r>.65)]:options[Math.floor(r*options.length)];
}
export const initialYouth=(seed,pid)=>pct(54+roll(seed,pid,'academy')*30);
export function personal(seed,p){
 const key=seed+'|'+p.playerId,draw=k=>roll(key,k),r=rugbyProfile(p);
 const priority=draw('priority')<.47?(p.job==='STUDENT'?'Estudio':p.job==='WORKER'?'Trabajo':'Equilibrio'):
 ['Rugby','Equilibrio','Estudio','Trabajo'][Math.floor(draw('focus')*4)];
 return {m:pct(51+34*draw('m')),delta:0,priority,load:pct(12+draw('load')*50),
  roots:pct(32+draw('roots')*64),lead:pct(1.5*r.decisions+r.vision+Math.min(25,p.age-9)+32*draw('lead')),
  practices:[],missed:0,form:0};
}
export function absence(seed,tier,id,week,session,h){
 const intensity=policy.attendance[tier]??0;
 if(h.rest===week)return 'Descanso acordado';
 if(!intensity)return '';
 const demand=(h.until>=week?35:0)+h.load-(h.plan>=week?22:0)-(h.follow>=week?10:0);
 const risk=intensity*Math.min(.94,Math.max(0,(demand-30)/100+(55-h.m)*.008));
 return roll(seed,week,id,'attendance',session)<risk?
  h.until>=week?h.duty:h.m<40?'Desmotivación':h.priority==='Estudio'?'Estudio':'Carga externa':'';
}
export function morale(s,id){
 const h=s.life?.people[id];
 if(!h)return 0;
 return Math.min(.16,Math.max(-.28,(h.m-66)*.004-(h.missed>1?.06:0)));
}
export function influence(c,people,players){
 function strength(id){
  const h=people[id],p=players[id];
  if(!h||!p||p.injury)return 0;
  const practices=h.practices.length?h.practices:h.last??[];
  return h.lead*(practices.length?.4+.6*practices.filter(x=>x[1]>0).length/practices.length:1);
 }
 const a=strength(c.captain),b=strength(c.vice);
 return pct(a?.82*a+.18*b:.86*b);
}
export function weekly(h,c,week){
 const modern=!!h.path;
 const target=modern?.42*c.union+.27*c.leadership+.18*c.results+.13*72:
  .45*c.union+.35*c.leadership+.2*c.results;
 const personal=(h.roots-60)*.023+(h.talk>=week?2:0)+(h.follow>=week?1:0)+(h.until>=week?-1:0)+(h.issue??0);
 const before=h.m;
 const adjustment=modern?personal*.8+(h.form>=7?.45:0):personal;
 if(modern){
  // Carry fractional changes across weeks instead of rounding small gains away.
  const shift=Math.max(-4,Math.min(4,.16*(target-h.m)+adjustment+(h.carry??0)));
  h.m=pct(h.m+shift);
  h.carry=h.m===0||h.m===100?0:Math.round((shift+before-h.m)*100)/100;
 }else h.m=pct(h.m+Math.max(-6,Math.min(6,.15*(target-h.m)+personal)));
 h.delta=h.m-before;
 h.adjustment=Math.round(adjustment*10)/10;
 delete h.issue;
 if(h.practices.length){
  if(modern){
   const available=h.practices.filter(x=>!['Descanso acordado','Lesión','Cupo diario'].includes(x[2]));
   h.missed=available.length&&available.every(x=>!x[1])?h.missed+1:0;
  }else h.missed=h.practices.every(x=>x[1]>0)?0:h.missed+1;
  h.last=h.practices;h.practices=[];
 }else if(modern)h.missed=0;
}
export function candidates(seed,season,level,serial){
 return ['externos','club'].map((source,i)=>[0,1].map(slot=>{
  const key=[seed,season,level,serial,source,slot].join('/');
  const n=(tag,count)=>Math.floor(roll(key,tag)*count);
  const skill=(i?10:15)+n('skill',3),years=(i?1:7)+n('years',5);
  const first=['Joaquín','Juan','Gustavo','Martín','Pablo','Ramiro','José','Fabián','Lucas','Santiago','Sergio','Ignacio'];
  const last=['Alonso','Prado','Silva','Pérez','Rossi','Núñez','Bustos','Leiva','Rocha','Herrera','Gil','Vergara','Rojo','Mena','Toledo','Arias','Gómez','López','Cano','Paz'];
  return {name:first[n('first',6)*2+slot]+' '+last[n('last',10)*2+i],bond:i?'Exjugador':'Padre',origin:i?'Club':'Otro club',
   skills:{youth:skill},hours:5+n('hours',6),term:0,fee:0,years,teaching:skill,potential:18+n('cap',3),
   motive:i?'Formar entrenadores':'Acompañar a su hijo',reputation:skill,commitment:72+n('commit',23),
   satisfaction:80,experience:0,active:true,source,specialty:slot?'Destrezas':'Contacto',
   roots:(i?70:25)+n('roots',25),child:i?null:level,horizon:i?3:1,renewal:(i?75:32)+n('stay',12),tenure:0};
 }));
}
export function renew(p,seed,season,mentor){
 const chance=pct(p.renewal+(p.satisfaction-75)*.25+(p.commitment-80)*.2+(mentor?10:0)-(p.conflict?8:0));
 if(roll(seed,season,p.name,p.id,'renew')>=Math.min(.96,Math.max(.08,chance/100)))return false;
 p.tenure++;p.roots=pct(p.roots+7);
 if(p.child)p.child=levels[levels.indexOf(p.child)-1]??null;
 p.renewal=Math.min(93,p.renewal+(p.source==='club'?2:9));
 if(mentor||p.source==='club')p.skills.youth=Math.min(p.potential,p.skills.youth+1);
 return true;
}
export function appoint(n,level,pair,date){
 const st=n.staff=structuredClone(currentStaff(n.staff));
 const old=st.youth[level];
 const ids=pair.map(p=>{
  const id=st.people.length;
  st.people.push({...structuredClone(p),id});return id;
 });
 st.youth[level]=ids;
 for(const [i,id] of old.entries()){
  const p=st.people[id];
  if(p?.source&&!retainsDuties(st,id,'youth',level,i)){p.active=false;unassign(st,id)}
  if(st.week)for(const b of st.week.blocks)if(b.level===level&&b.day>st.week.done&&b.lead===id)b.lead=ids[i];
 }
 st.requests=st.requests.filter(x=>x.from!==level);
 log(st,date,level+' · '+pair.map(p=>p.name).join(' y ')+' · ad honorem');
 return Math.round(100*youthQuality(st,level));
}
export function rotatePairs(n,life,date,season){
 if(!n.staff)return;
 const st=n.staff=structuredClone(n.staff);
 for(const p of st.people.filter(p=>p.source&&p.active)){
  const level=levels.find(l=>st.youth[l].includes(p.id));
  if(!level)continue;
  st.requests=st.requests.filter(r=>r.id!==p.id);
  const stayed=renew(p,n.seed,season,life.mentor===level);
  if(!stayed){p.unavailableThrough=season;p.active=false;unassign(st,p.id);life.youth[level]=pct(life.youth[level]-7)}
  log(st,date,level+' · '+p.name+(stayed?' renovó su compromiso':' dejó la división'));
 }
 delete life.mentor;
}
// Other clubs use a compact staff rather than a second finance ledger.
export function rivalStaff(c,seed,season,id,resources){
 const develop=clubStyles[id]==='DYNAMIC'||resources<85;
 for(const level of levels){
  const old=c.youth[level];
  if(old&&[old,old.assistant].map(p=>renew(p,seed,season,develop)).every(Boolean)){
   for(const p of [old,old.assistant])p.skills.youth=Math.min(p.potential,p.skills.youth+1);
   continue;
  }
  const pair=candidates(seed,season,level,id)[Number(develop||roll(seed,season,id,level)<.35)];
  c.youth[level]={...pair[0],id:level,assistant:{...pair[1],id:level+'-2'}};
 }
}

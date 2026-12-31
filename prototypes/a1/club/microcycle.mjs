import {learn} from '../players/positions.mjs';
import {gymFactor} from './business.mjs';
import {seasonDays} from '../competition/catalog.mjs';
import {advance,trainingCap,makeTrainingWindow,applyTraining} from '../players/cycle.mjs';
import {academy} from '../players/academy.mjs';
import {rehearse,pairPractice,maintain} from '../match/playbook.mjs';
import {settleFinances,charge,financeReadModel} from './finances.mjs';
import {initialStaff,currentStaff,retainsDuties,check,log,month,available,competent,staffQuality,levels,jobs,roles,unassign,weeklyReview,vacancy,paidThisMonth,modes} from './staff.mjs';
import {drills,units,playableMoves,proposal,forecast,validBlock,suggested,canLead} from './week.mjs';

const dateAt=(e,d)=>new Date(Date.parse(e.startDate)+(d-5)*86400000).toISOString().slice(0,10);
const roster=(s,id)=>Object.values(s.players).filter(p=>p.teamId===id);
const sortBlocks=blocks=>blocks.slice().sort((a,b)=>a.day-b.day||a.slot-b.slot);
const activeWeek=(s,start)=>s.staff?.week?.start===start?s.staff.week:null;
export function agenda(s,e,id){
 const days=seasonDays(e),round=days.findIndex(d=>d+1>s.day)+1;
 if(!round)return null;
 const start=days[round-1]-5;
 const done=activeWeek(s,start)?.done??(s.day===0?-1:Math.max(-1,s.day-start));
 const dates=Array.from({length:7},(_,i)=>dateAt(e,start+i));
 const fixture=e.fixtures.find(f=>f.round===round&&[f.homeTeamId,f.awayTeamId].includes(id));
 const rival=fixture.homeTeamId===id?fixture.awayTeamId:fixture.homeTeamId;
 const primary=roster(s,id);
 const rosters={Primera:primary.map(p=>({playerId:p.playerId,position:p.position,
  limits:dates.map((_,i)=>trainingCap(s,p,start+i))}))};
 for(const k of levels){
  const group=academy(s,e,id,k);
  rosters[k]=group.players.filter(p=>!Object.values(group.seniorSlots).includes(p.playerId)).map(p=>({
   playerId:p.playerId,position:p.position,limits:dates.map((_,i)=>
    (p.readyDay??0)>start+i||group.results.some(r=>r.round===round)?0:k==='M19'?80:60)
  }));
 }
 return {start,done,round,dates,rosters,rival,advice:suggested(s.staff,primary,s.coach,roster(s,rival))};
}
function preview(n,env,blocks){
 return forecast(n.staff,sortBlocks(blocks),{...env,cash:n.finances.cash,moves:playableMoves(n.coach),
  limit:(p,d)=>p.limits[d-env.start]});
}
function schedule(n,env,blocks){
 check(env&&env.done<4&&Array.isArray(blocks)&&blocks.length<=24);
 for(const b of blocks){
  validBlock(b);
  check(b.day>env.done&&(Object.hasOwn(units,b.unit)||env.rosters[b.level].some(p=>p.playerId===b.unit)));
  check(b.lead===-1||n.staff.people[b.lead]?.active&&canLead(n.staff.people[b.lead],b.drill,b.level));
  check(b.drill!=='moves'||playableMoves(n.coach).some(m=>m.id===b.move),'STAFF_MOVE');
 }
 const past=n.staff.week?.blocks.filter(b=>b.day<=env.done)??[];
 check(past.length+blocks.length<=24);
 const plan=preview(n,env,blocks);
 check(!plan.alerts.length,'STAFF_CONFLICT');
 n.staff.week={start:env.start,done:env.done,blocks:sortBlocks([...past,...blocks]),reports:n.staff.week?.reports??[]};
}
export function automated(n,env){
 if(!env||env.done>=4)return;
 const st=n.staff;
 const rules=Object.entries(st.rules).filter(([,r])=>r.mode===2).map(([key])=>key);
 const auto=rules.includes('week');
 if(!auto&&!rules.some(k=>!['budget','search'].includes(k)))return;
 const priority=env.advice[0]===4?4:st.priority??env.advice[0];
 const blocks=proposal(st,n.coach,priority).filter(b=>b.day>env.done);
 // Only replace the responsibilities delegated by the head coach.
 for(const b of blocks)if(!auto&&!rules.includes(drills[b.drill][1]))b.lead=-1;
 for(const row of preview(n,env,blocks).rows)if(row.fallback)row.b.lead=-1;
 schedule(n,env,blocks);
}
export function staffAction(s,e,id,x){
 const date=dateAt(e,s.day);
 const n={...settleFinances(s,date,date),staff:x.roster===2&&s.staff?.version!==2?currentStaff(s.staff):structuredClone(s.staff??initialStaff()),revision:s.revision+1};
 const st=n.staff,env=agenda(n,e,id);
 const p=Number.isSafeInteger(x.id)?st.people[x.id]:null;
 const spend=(label,fee)=>{n.finances=charge(n.finances,date,label,fee)};
 const note=text=>log(st,date,text);
 if(x.op==='join'){
  check(p&&p.unavailableThrough!==e.season&&(!available(p,date))&&[1,3,6,12].includes(x.duration));
  if(p.term){
   const paid=p.term===1&&paidThisMonth(n.finances.ledger,date,p);
   check(n.finances.cash>=p.fee*(p.term===1?x.duration-Number(paid):1),'FINANCE_CASH');
   if(p.term===1&&!paid)spend('Honorarios · '+p.name,p.fee);
   Object.assign(p,{start:date,end:month(date)+x.duration});
  }
  p.active=true;
  if(x.key!==undefined){
   const {key,level,slot,out}=x;
   check(st.version===2&&Object.hasOwn(roles,key)&&key!=='board'&&p.skills[key]);
   const youth=key==='youth';
   if(youth)check(levels.includes(level)&&[0,1].includes(slot)&&st.youth[level][1-slot]!==p.id);
   const current=youth?st.youth[level][slot]:st.roles[key]??-1;
   check(out===current&&out!==p.id);
   if(youth)st.youth[level][slot]=p.id;
   else st.roles[key]=p.id;
   if(out>=0){
    const old=st.people[out],keep=retainsDuties(st,out,key,level,slot);
    for(const [job,r] of Object.entries(st.rules))
     if(r.id===out&&competent(p,job)&&(!keep||jobs[job][2][0]===key))r.id=p.id;
    const transfer=b=>{
     if(b.lead!==out)return;
     const job=drills[b.drill][1];
     if(keep&&!(youth?b.level===level:b.level==='Primera'&&(job===key||jobs[job]?.[2][0]===key)))return;
     b.lead=canLead(p,b.drill,b.level)?p.id:-1;
    };
    if(st.week)for(const b of st.week.blocks)if(b.day>st.week.done)transfer(b);
    for(const t of st.templates)t.blocks.forEach(transfer);
    if(!keep){old.active=false;unassign(st,out)}
    note((level??roles[key])+' · '+p.name+' por '+old.name+(keep?' · conserva otras funciones':' · baja'));
   }
  }else for(const k of Object.keys(p.skills))if(k!=='youth'&&!(st.roles[k]>=0))st.roles[k]=p.id;
  note('Incorporación · '+p.name);
 }else if(x.op==='leave'){
  check(p?.active&&p.id!==0);
  p.active=false;unassign(st,p.id);note('Baja · '+p.name+' · tareas liberadas');
 }else if(x.op==='course'||x.op==='refund'){
  check(available(p,date)&&p.id!==0);
  if(x.op==='course'){
   check(p.teaching<p.potential&&p.course!==date.slice(0,7));
   spend('Capacitación · '+p.name,3);p.course=date.slice(0,7);p.teaching++;note('Formación · '+p.name+' +1 en enseñanza');
  }else{
   check(!p.term&&p.refund!==date.slice(0,7));
   spend('Viáticos · '+p.name,1);p.refund=date.slice(0,7);p.satisfaction=Math.min(100,p.satisfaction+6);note('Viáticos · '+p.name);
  }
 }else if(x.op==='role'){
  check(Object.hasOwn(roles,x.key)&&!['board','youth'].includes(x.key)&&
   (x.id===-1||available(p,date)&&p.skills[x.key]));
  st.roles[x.key]=x.id;note(roles[x.key]+' · '+(p?.name??'Vacante'));
 }else if(x.op==='youth'){
  check(levels.includes(x.key)&&Array.isArray(x.ids)&&x.ids.length===2&&
   (x.ids[0]!==x.ids[1]||x.ids[0]===-1)&&x.ids.every(k=>k===-1||Number.isInteger(k)&&available(st.people[k],date)&&st.people[k].skills.youth));
  st.youth[x.key]=[...x.ids];note(x.key+' · '+x.ids.map(k=>st.people[k]?.name??'Vacante').join(' / '));
 }else if(x.op==='request'){
  const req=st.requests.find(r=>r.id===x.id);
  check(req&&p&&['follow','stay','replace'].includes(x.choice));
  if(x.choice!=='stay')st.youth[req.from]=st.youth[req.from].map(i=>i===p.id?-1:i);
  if(x.choice==='follow'&&!st.youth[req.to].includes(p.id))st.youth[req.to][1]=p.id;
  if(x.choice==='stay')p.satisfaction=Math.max(0,p.satisfaction-5);
  st.requests=st.requests.filter(r=>r!==req);note(p.name+' · '+(x.choice==='follow'?req.to:x.choice==='stay'?req.from:'Buscar reemplazo'));
 }else if(x.op==='rule'){
  check(Object.hasOwn(jobs,x.key)&&[0,1,2].includes(x.mode)&&(!x.mode||available(p,date)&&competent(p,x.key)));
  st.rules[x.key]={id:x.mode?p.id:-1,mode:x.mode};
  if(!st.week)automated(n,env);
  else for(const b of st.week.blocks)if(b.day>st.week.done&&(drills[b.drill][1]===x.key||
   x.key==='week'&&st.rules[drills[b.drill][1]].mode===0))b.lead=x.mode===2&&canLead(p,b.drill,b.level)?p.id:-1;
  note(jobs[x.key][0]+' · '+(x.mode?p.name:'Decidís vos')+' · '+jobs[x.key][3]);
 }else if(x.op==='plan'){
  check([0,1,2,3,4].includes(x.priority));st.priority=x.priority;
  schedule(n,env,x.blocks);
  if(x.template){
   check(Number.isInteger(x.template)&&x.template>=1&&x.template<=3);
   st.templates=st.templates.filter(t=>t.slot!==x.template);
   st.templates.push({slot:x.template,blocks:structuredClone(x.blocks)});
  }
  note('F'+env.round+' · Semana confirmada · '+x.blocks.length+' bloques pendientes');
 }else if(x.op==='quick'){
  check(!st.week?.reports.length);st.week=null;note('Se retomó la planificación rápida.');
 }else check(false);
 return n;
}
export function closeStaff(before,after,e,id,events){
 if(!before.staff)return after;
 const st=structuredClone(before.staff),n={...after,staff:st},date=dateAt(e,n.day);
 const round=seasonDays(e).indexOf(n.day-1)+1;
 const f=e.fixtures.find(f=>f.round===round&&[f.homeTeamId,f.awayTeamId].includes(id));
 const score={};
 for(const ev of events)if(ev.fixtureId===f.fixtureId&&ev.type==='SCORE')score[ev.teamId]=(score[ev.teamId]??0)+ev.payload.points;
 const rival=f.homeTeamId===id?f.awayTeamId:f.homeTeamId;
 const reports=st.week?.reports??[];
 const notes=[];
 for(const p of st.people)if(p.active&&!available(p,date)){
  p.active=false;unassign(st,p.id);notes.push('Acuerdo vencido · '+p.name);
 }
 const injured=roster(n,id).filter(p=>p.injury);
 for(const [k,r] of Object.entries(st.rules)){
  if(!r.mode)continue;
  const p=st.people[r.id];
  const count=reports.flatMap(t=>t.sessions).filter(x=>x.lead===p.id&&drills[x.drill][1]===k).length;
  let reason=count+' bloques dirigidos';
  if(k==='budget'){
   const balance=n.finances.cash+financeReadModel(n,date).monthly.net;
   reason='Saldo previsto el mes próximo · ARS '+balance*100000+(balance<0?' · Revisá los gastos':'');
  }else if(k==='search')reason=vacancy(st);
  else if(k==='health')reason=injured.length+' bajas · '+(injured.length?'Altas previstas '+injured.map(v=>v.injury.returnDate).join(', '):'Sin restricciones médicas');
  else if(k==='video')reason=(score[id]??0)+'–'+(score[rival]??0)+' · '+suggested(st,roster(n,id),n.coach,roster(n,rival))[1];
  else if(k==='week')reason=reports.length+' días procesados';
  notes.push(p.name+' · '+modes[r.mode]+' · '+jobs[k][0]+' · '+reason);
 }
 weeklyReview(st,(score[id]??0)>(score[rival]??0),round,date);
 st.history.push({round,season:e.season,date,reports,notes});
 st.week=null;
 automated(n,agenda(n,e,id));
 return n;
}

const clamp=x=>Math.round(Math.max(0,Math.min(1,x))*10000)/10000;
const avg=p=>(p.fatigue.CONTACT+p.fatigue.RUNNING+p.fatigue.MENTAL)/3;
function practice(n,team,row,minutes,rate,stamp){
 const k=drills[row.b.drill][2],c=n.coach;
 if(!c||k===null||!row.total)return;
 const plan=c.book.active,level=c.practice[plan];
 const squad=roster(n,team);
 const amount=p=>minutes.get(p.playerId)??0;
 level[k]=Math.min(100,level[k]+Math.round(rate*row.total/squad.length*(1-level[k]/125)));
 if(c.individual)for(const p of squad){
  if(!amount(p))continue;
  const table=c.individual[p.playerId]??=c.practice.map(r=>r.map(()=>0));
  table[plan][k]=Math.min(100,table[plan][k]+Math.round(rate*amount(p)*(1-table[plan][k]/125)));
 }
 if(k===4&&c.book.library?.v===2)
  pairPractice(c.pack??={},squad.filter(p=>p.position<=8).map(p=>({id:p.playerId,minutes:amount(p)})),rate);
 if(k===5&&!row.missing)rehearse(c,squad,null,n.day,rate,amount,stamp,row.b.move);
}
export async function sessionDay(s,e,id,x,rivals){
 const env=agenda(s,e,id),week=s.staff?.week;
 check(env&&week&&week.start===env.start&&x.start===env.start&&x.day===week.done+1&&x.day<=4,'STAFF_DATE');
 const day=env.start+x.day,date=env.dates[x.day];
 // Keep the two league training windows for all non-managed teams.
 const base=[1,3].includes(x.day)?await applyTraining(s,e,makeTrainingWindow(s,e,day,rivals(s,e,day,id))):advance(s,day,e);
 const n={...settleFinances(base,dateAt(e,s.day),date),revision:s.revision+1,staff:structuredClone(s.staff),players:structuredClone(base.players)};
 const st=n.staff,stamp=e.season*366+day;
 if(s.coach){n.coach=structuredClone(s.coach);maintain(n.coach,stamp)}
 const {rows,alerts}=preview(n,env,week.blocks.filter(b=>b.day===x.day));
 const summary={date,day:x.day,sessions:[],alerts};
 for(const row of rows){
  const {b,people,lead,task,total}=row;
  const senior=b.level==='Primera',drill=row.missing?'plan':b.drill;
  const [,,,targets,load]=drills[drill];
  const quality=lead?staffQuality(lead,task,b.drill,b.level):.55;
  const repeat=week.reports.flatMap(r=>r.sessions).concat(summary.sessions).filter(v=>v.drill===drill&&v.level===b.level).length;
  const teaching=!senior&&n.life?1+(n.life.youth[b.level]-65)*.001+(lead?.specialty===(task==='bk'?'Destrezas':'Contacto')?.04:0):1;
  const qualityFactor=teaching*(.7+quality*.55)*(n.finances.facilities?1.1:1)/(1+.3*repeat);
  const minutes=new Map(people.map(p=>[p.id,p.mins]));
  let group;
  if(!senior){
   group=structuredClone(academy(n,e,id,b.level));
   if(b.level==='M19')n.academy=group;
   else n.youthGroups={...n.youthGroups,[b.level]:group};
  }
  const absent=[],changes={};
  let gain=0;
  if(lead&&total){
   st.usage[lead.id]=(st.usage[lead.id]??0)+b.minutes;
   if(lead.term===2)n.finances=charge(n.finances,date,'Servicio · '+lead.name,lead.fee);
  }
  for(const [pid,m] of minutes){
   if(!m){absent.push(pid);continue}
   const p=senior?n.players[pid]:group.players.find(v=>v.playerId===pid);
   const tired=senior?avg(p):Math.max(0,(p.fatigue??0)-.055*(day-(p.lastPlayedDay??day)));
   const effort=m/100*b.intensity/2;
   if(senior){
    for(const [i,d] of ['CONTACT','RUNNING','MENTAL'].entries()){
     const k=load[i]/10*effort;
     p.fatigue[d]=clamp(p.fatigue[d]+k*(k>0?.31:.6*qualityFactor));
     p.fitness[d]=clamp(p.fitness[d]+Math.max(0,k)*.01*qualityFactor*gymFactor(n.finances,id));
    }
    p.trainingMinutes+=m;p.attendedSessions++;
    // The existing staff block supplies actual attendance and coach quality.
    if(p.practiceSlot&&['week','def',...(p.practiceSlot<=8?['fw','line']:['bk'])].includes(task))
      learn(p,p.practiceSlot,m*qualityFactor*(b.unit===pid?.75:.35));
   }else{
    p.fatigue=clamp(tired+effort*(load[0]+load[1])*.012);p.lastPlayedDay=day;
    p.trainingMinutes=(p.trainingMinutes??0)+m;
   }
   for(const k of targets){
    const room=Math.max(0,(p.potential?.[k]??18)-p.attributes[k]);
    const add=Math.min(room,.055*qualityFactor*effort*(1-.7*tired)*Math.min(1,room/4));
    const next=Math.round((p.attributes[k]+add)*10000)/10000;
    gain+=next-p.attributes[k];changes[k]=(changes[k]??0)+next-p.attributes[k];p.attributes[k]=next;
   }
  }
  const familiarity=()=>n.coach?.work?.[b.move]?.together??0;
  const before=familiarity();
  if(senior)practice(n,id,{...row,b:{...b,drill}},minutes,.21*qualityFactor,stamp);
  summary.sessions.push({...b,drill,...(s.life&&senior?{attendance:[...minutes]}:{}),lead:lead?.id??-1,absent,present:people.length-absent.length,total,
   gain:Math.round(gain*1000)/1000,changes:Object.fromEntries(Object.entries(changes).map(([k,v])=>[k,Math.round(v*1000)/1000])),
   familiarity:familiarity()-before,moveName:envMove(n,b)?.name??''});
 }
 st.week.reports.push(summary);st.week.done=x.day;
 return n;
}
function envMove(n,b){return playableMoves(n.coach).find(m=>m.id===b.move)}

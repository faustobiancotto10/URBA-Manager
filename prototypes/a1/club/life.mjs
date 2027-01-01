import {recordForm,reviewPath,promotePath} from '../players/development.mjs';
import {readCoach,readFace} from './identity.mjs';
import {previews,matchStory} from './press.mjs';
import {academyLeague} from '../players/academy-league.mjs';
import {academyReadModel} from '../players/academy.mjs';
import {seasonDays} from '../competition/catalog.mjs';
import {currentStaff,levels,youthQuality} from './staff.mjs';
import {conversation,initialYouth,destination,roll,pct,mean,policy,personal,absence,influence,weekly,candidates,appoint,rotatePairs,rivalStaff} from './community.mjs';

const dateAt=(e,d)=>new Date(Date.parse(e.startDate)+(d-5)*86400000).toISOString().slice(0,10);
const name=(e,id)=>e.clubs.find(c=>c.teamId===id).name;
const squad=(s,id)=>Object.values(s.players).filter(p=>p.teamId===id);
const includes=(f,id)=>f.homeTeamId===id||f.awayTeamId===id;
const avg=o=>mean(Object.values(o));
const nextRound=(s,e)=>seasonDays(e).filter(d=>d+1<=s.day).length+1;
function publish(l,date,source,type,teams,title,deck,body,player=null,relevance=2,score=null){
 const articleId=date+'|'+source;
 if(l.articles.some(x=>x.articleId===articleId))return;
 l.articles.unshift({articleId,date,source,type,teams,title,deck,body,player,relevance,read:false,...(score?{score:{...score}}:{})});
}
function preview(s,e,id){
 if(s.life.pressFrom)return previews(s,e,id,dateAt(e,s.day));
 const l=s.life,f=e.fixtures.find(x=>x.round===l.round&&includes(x,id));
 if(!f||s.confirmed[f.fixtureId]||s.closedFixtures[f.fixtureId])return;
 const rival=f.homeTeamId===id?f.awayTeamId:f.homeTeamId,c=l.clubs[id];
 const form=c.run.length?'Últimos resultados en orden cronológico · '+c.run.join(' / '):'Todavía sin resultados registrados en esta etapa.';
 const last=l.table?.findIndex(x=>x.teamId===id);
 publish(l,dateAt(e,s.day),'previa-'+f.fixtureId,'Previa',[id,rival],
  name(e,id)+(f.homeTeamId===id?' recibe a ':' visita a ')+name(e,rival),
  'Top 14 · Fecha '+f.round+' · '+f.localDate+' · '+f.localTime,form+
  (last>=0?' El equipo llega '+(last+1)+'º con '+l.table[last].points+' puntos.':'')+
  ' Bajas médicas al publicar la previa · '+squad(s,id).filter(p=>p.injury).length+'.',null,4);
}
function report(n,e,f,score,events,own){
 const l=n.life,a=f.homeTeamId,b=f.awayTeamId,win=score[a]>score[b]?a:b;
 const story=l.pressFrom?matchStory(n,f,score,own):null;
 for(const id of [a,b]){
  const c=l.clubs[id],out=score[a]===score[b]?'E':win===id?'G':'P';
  if(l.growthFrom)for(const p of squad(n,id)){
   const g=l.people[p.playerId].path;
   g.fixtures++;
   if(p.injury)g.rest++;
   else if(n.rivalResults?.[f.fixtureId])g.quick=(g.quick??0)+1;
  }
  c.run=[...c.run,out].slice(-5);
  c.results=pct(.75*c.results+.25*({E:58,G:92,P:32})[out]);
 }
 const scorers={};
 for(const ev of events)if(ev.type==='SCORE'&&ev.payload.scorerId){
  const pid=ev.payload.scorerId;
  scorers[pid]=(scorers[pid]??0)+ev.payload.points;
 }
 const top=Object.keys(scorers).sort((x,y)=>scorers[y]-scorers[x])[0];
 if(story){
  publish(l,f.localDate,'partido-'+f.fixtureId,'URBA',[a,b],story.title,
   name(e,a)+' '+score[a]+' – '+score[b]+' '+name(e,b)+' · Fecha '+f.round,
   story.body+(top?' [nombre] aportó '+scorers[top]+' puntos.':''),top??null,story.relevance,score);
  return;
 }
 const total=score[a]+score[b],gap=Math.abs(score[a]-score[b]);
 publish(l,f.localDate,'partido-'+f.fixtureId,'URBA',[a,b],
  !gap?name(e,a)+' y '+name(e,b)+' terminaron iguales':name(e,win)+(gap<=7?' ganó por poco ante ':win===a?' se hizo fuerte en casa ante ':' ganó de visitante ante ')+name(e,win===a?b:a),
  name(e,a)+' '+score[a]+' – '+score[b]+' '+name(e,b),
  'En la fecha '+f.round+' del Top 14 se anotaron '+total+' puntos. '+(gap?'La diferencia final fue de '+gap+'. ':'Terminaron empatados. ')+
  (top?'[nombre] aportó '+scorers[top]+' puntos. ':'')+'Últimas fechas de '+name(e,a)+' · '+l.clubs[a].run.join(' / ')+'.',top??null,includes(f,own)?6:1);
}
function event(n,e,kind,subject,options,detail={},probability=1,duration=1){
 const l=n.life,uid=[e.season,kind,subject,l.round].join('/');
 if(l.pending.some(x=>x.kind===kind&&x.subject===subject)||l.history.some(x=>x.uid===uid))return;
 const end=Math.min(e.roundCount,l.round+duration-1);
 const x={uid,kind,subject,options,date:dateAt(e,n.day),end,deadline:dateAt(e,seasonDays(e)[end-1]+1),probability,...detail};
 l.pending.push(x);return x;
}
function vacancies(n,e,opening=false){
 const st=currentStaff(n.staff),l=n.life;
 const missing=levels.filter(k=>st.youth[k].some(i=>!st.people[i]?.active));
 if(opening&&!missing.length){
  const key=levels.slice().reverse().find(k=>!st.youth[k].some(i=>st.people[i]?.source));
  if(key)missing.push(key);
 }
 for(const k of missing){
  if(l.round>e.roundCount)break;
  if(l.history.some(x=>x.kind==='Formación'&&x.subject===k&&x.choice==='Mantener cobertura actual'&&x.date.startsWith(String(e.season))))continue;
  event(n,e,'Formación',k,['Padres externos','Gente del club','Mantener cobertura actual'],
   {pairs:candidates(n.seed,e.season,k,l.round),vacant:st.youth[k].includes(-1)},1,2);
 }
}
function leaders(n,e,id,captain,vice,own){
 const l=n.life,c=l.clubs[id],change=c.captain!==captain;
 if(change&&c.captain){
  c.union=pct(c.union-2);l.people[captain].issue=2;
  if(id===own)publish(l,dateAt(e,n.day),'capitan-'+n.revision,'Club',[id],'[nombre] toma la cinta',
    'Cambio de capitán en '+name(e,id),'El grupo empieza una etapa de adaptación. La influencia depende de su presencia y de la del subcapitán.',captain);
 }
 c.captain=captain;c.vice=vice;c.leadership=influence(c,l.people,n.players);
}
function checkLeaders(n,e,id,own){
 const l=n.life,c=l.clubs[id];
 const ranked=squad(n,id).map(p=>p.playerId).sort((a,b)=>l.people[b].lead-l.people[a].lead);
 const captain=n.players[c.captain]?c.captain:ranked[0];
 leaders(n,e,id,captain,n.players[c.vice]&&c.vice!==captain?c.vice:ranked.find(pid=>pid!==captain),own);
}
export function retention(h,c,choice,international){
 const pull=international?.17:.1;
 const fit=h.priority==='Rugby'?.08:h.priority==='Equilibrio'?0:-.06;
 const chance=pull+.25+fit+(65-h.m)*.003+(55-h.roots)*.004+(60-c.union)*.002-h.load*.0015;
 return Math.min(.78,Math.max(.04,chance-[.08,.16,.12,0][choice]));
}
function resolution(n,e,id,pid,dest,choice,own){
 const l=n.life,c=l.clubs[id],h=l.people[pid],date=dateAt(e,n.day);
 const risk=retention(h,c,choice,dest.type==='exterior');
 const draw=roll(n.seed,e.season,pid,'decision');
 const result=draw<risk?'Salida':draw<risk+.2?'Postergada':'Continúa';
 if(result==='Salida'){
  l.exits.push({id,pid,dest,season:e.season});
  c.union=pct(c.union-3);
 }else if(result==='Continúa'){
  h.roots=pct(h.roots+5);h.issue=2;
  if(choice===1&&id===own)l.later.push({kind:'Rol',pid,due:l.week+3,minutes:n.players[pid].matchMs});
  if(choice===2)c.union=pct(c.union-1);
 }
 if(id===own&&result!=='Postergada')publish(l,date,'decision-'+pid,'Mercado',[id],result==='Salida'?'[nombre] se despide a fin de año':'[nombre] confirmó su continuidad',
  name(e,id)+' · '+dest.region,result==='Salida'?'La salida se hará efectiva al inicio de la próxima temporada. Hasta entonces sigue disponible para el club.':'Tras evaluar una propuesta, el jugador decidió seguir en el club.',pid,5);
 return result;
}
function opportunities(n,e,own){
 const l=n.life;
 if(l.round>policy.window)return;
 for(const {teamId:id} of e.clubs){
  const c=l.clubs[id],chance=policy.interest*(policy.window+1-l.round)*2/(policy.window*(policy.window+1));
  if(c.offers>=policy.volume||roll(n.seed,e.season,id,l.round,'interest')>=chance)continue;
  const ranked=squad(n,id).filter(p=>!p.injury&&!l.exits.some(x=>x.pid===p.playerId)).map(p=>{
   const h=l.people[p.playerId];
   const quality=.62*avg(p.attributes)+.38*avg(p.potential);
   const reach=Math.min(1.5,p.matchMs/9600000)+h.form*.15+Math.max(0,26-p.age)*.08;
   return {p,value:quality+reach+(h.m-h.load)*.009+(100-h.roots)*.005+roll(n.seed,e.season,p.playerId,'scout')};
  }).sort((a,b)=>b.value-a.value);
  if(!ranked.length)continue;
  const pid=ranked[0].p.playerId;
  const dest=destination(n.seed,pid,e.season);
  c.offers++;
  if(id===own)event(n,e,'Interés',pid,['Hablar ahora','Esperar la propuesta'],{dest},chance);
  else resolution(n,e,id,pid,dest,c.union>70?2:1,own);
 }
}
function newYear(n,e,own){
 const l=n.life;
 for(const {teamId:id,strength} of e.clubs){
  const c=l.clubs[id]??={union:pct(60+roll(n.seed,id)*18),leadership:60,results:60,youth:{}};
  c.run=[];c.offers=0;
  if(l.pressFrom)c.streak=0;
  checkLeaders(n,e,id,own);
  if(id!==own)rivalStaff(c,n.seed,e.season,id,n.finances?.clubs?.[id]?.overall??strength??80);
 }
 vacancies(n,e,l.round===1);opportunities(n,e,own);preview(n,e,own);
}
export function withLife(s,e,own,press=true){
 if(s.life){
  if(!press||s.life.pressFrom)return s;
  const n={...s,life:{...s.life,articles:s.life.articles.slice(),pressFrom:s.revision+1}};
  preview(n,e,own);
  return n;
 }
 const life={...(press?{pressFrom:s.revision+1}:{}),from:s.revision+1,round:nextRound(s,e),week:0,tier:'TOP14',clubs:{},people:{},pending:[],later:[],history:[],articles:[],exits:[],archive:[],
  academyMood:{},academyWeeks:{},youth:Object.fromEntries(levels.map(k=>[k,65]))};
 const n={...s,life};
 for(const p of Object.values(s.players))life.people[p.playerId]=personal(s.seed,p);
 newYear(n,e,own);
 return n;
}
const actions={talk:4,plan:2,rest:3,follow:3,integrate:5,captain:4};
function answer(n,e,id,x,i,expired=false){
 const l=n.life,c=l.clubs[id],pid=x.subject,h=l.people[pid],date=dateAt(e,n.day);
 if(!Number.isInteger(i)||!x.options[i])throw Error('LIFE_INVALID');
 l.pending.splice(l.pending.indexOf(x),1);
 const record={uid:x.uid,kind:x.kind,date,subject:pid,choice:x.options[i],expired};
 l.history.push(record);
 if(x.kind==='Formación'){
  if(i===2)return;
  const prior=Math.round(100*youthQuality(currentStaff(n.staff),pid));
  const value=appoint(n,pid,x.pairs[i],date);
  l.youth[pid]=pct(l.youth[pid]+(i?4:-2));
  publish(l,date,x.uid,'Juveniles',[id],'Nueva dupla para la '+pid,x.pairs[i].map(p=>p.name).join(' y '),
   'La calidad formativa pasa de '+prior+'% a '+value+'%. '+(i?'Los entrenadores de la casa necesitan rodaje.':'La continuidad dependerá en parte del recorrido de sus hijos.'));
  return;
 }
 if(x.kind==='Renovación'){
  if(!i&&!expired){l.mentor=pid;c.union=pct(c.union-1)}
  return;
 }
 if(!h)return;
 if(expired&&['Disponibilidad','Exámenes'].includes(x.kind)){record.choice='Sin intervención';return}
 if(x.kind==='Liderazgo'){
  if(!expired&&!i){c.union=pct(c.union+1);h.talk=l.week+1}
  return;
 }
 if(['Casamiento','Paternidad','Mudanza'].includes(x.kind)){
  if(expired){record.choice='Sin cambios';return}
  if(i===1)h.rest=l.week;
  else h.plan=l.week;
  l.later.push({kind:'Regreso',pid,due:l.week+1});
  return;
 }
 if(x.kind==='Interés'){
  if(!i)h.issue=1;
  l.later.push({kind:'Propuesta',pid,dest:x.dest,due:l.week+1,contact:!i});return;
 }
 if(x.kind==='Propuesta'){
  record.result=resolution(n,e,id,pid,x.dest,i,id);return;
 }
 if(x.kind==='Sucesión'){
  if(!i)leaders(n,e,id,c.vice,c.captain,id);
  else c.union=pct(c.union-1);
  return;
 }
 if(x.kind==='Desacuerdo'){
  c.union=pct(c.union+(i?2:-1));h.issue=i?-3:2;
  l.later.push({kind:'Mediación',pid,due:l.week+2,group:!!i});
 }else if(x.kind==='Asistencia'){
  if(!i)h.follow=l.week+2;else h.plan=l.week+1;
 }else if(!i){h.plan=l.week+1;h.issue=1}
 else if(!expired){h.rest=l.week;h.issue=2}
}
export function lifeCommand(s,e,id,x){
 if(!x||Object.keys(x).sort().join()!=='key,op,value'||typeof x.key!=='string'||typeof x.op!=='string')throw Error('LIFE_INVALID');
 const n={...s,revision:s.revision+1,life:structuredClone(s.life)},l=n.life,c=l.clubs[id],pid=x.key;
 if(x.op==='face'){
  if(!Object.hasOwn(n.players,pid)&&!levels.some(k=>academyReadModel(n,e,id,k).players.some(p=>p.playerId===pid)))
    throw Error('LIFE_INVALID');
  l.faces??={};
  if(x.value===null)delete l.faces[pid];
  else l.faces[pid]=readFace(x.value);
 }else if(x.op==='director'){
  if(x.value!==0||pid.length>480)throw Error('LIFE_INVALID');
  l.director=readCoach(pid);
 }else if(x.op==='readEdition'){
  if(pid!==''||x.value!==0||!l.articles.some(a=>!a.read))throw Error('LIFE_INVALID');
  for(const a of l.articles)a.read=true;
 }else if(x.op==='read'){
  const a=l.articles.find(v=>v.articleId===pid);
  if(!a||a.read||x.value!==0)throw Error('LIFE_INVALID');
  a.read=true;
 }else if(x.op==='answer'){
  const q=l.pending.find(v=>v.uid===pid);
  if(!q)throw Error('LIFE_INVALID');
  answer(n,e,id,q,x.value);
 }else{
  if(!Object.hasOwn(actions,x.op)||n.players[pid]?.teamId!==id||x.value!==0||l.round>e.roundCount)throw Error('LIFE_INVALID');
  const h=l.people[pid],lock=x.op==='captain'?c:h;
  if((lock.cooldown??0)>l.week)throw Error('LIFE_INVALID');
  lock.cooldown=l.week+actions[x.op];
  if(x.op==='captain'){
   if(c.captain===pid)throw Error('LIFE_INVALID');
   leaders(n,e,id,pid,c.captain,id);
  }else if(x.op==='integrate'){
   h.roots=pct(h.roots+4);c.union=pct(c.union+1);h.issue=1;
  }else h[x.op]=l.week+({talk:1,plan:1,rest:0,follow:2})[x.op];
 }
 return n;
}
function dilemmas(n,e,id){
 const l=n.life,c=l.clubs[id],st=currentStaff(n.staff),pool=squad(n,id);
 if(l.round===e.roundCount-2){
  const k=levels.find(k=>st.youth[k].some(i=>st.people[i]?.source));
  if(k)event(n,e,'Renovación',k,['Acompañar la dupla','Priorizar Primera']);
 }
 if((n.players[c.captain]?.injury||l.people[c.captain].m<50)&&!l.history.some(x=>x.kind==='Sucesión'&&x.date.startsWith(String(e.season))))
  event(n,e,'Sucesión',c.vice,['Darle la cinta','Esperar al capitán']);
 if(l.journeyFrom&&l.tier==='TOP14'){
  for(const {teamId} of e.clubs){
   const request=conversation(n.seed,e.season,teamId,l.round,e.roundCount);
   if(!request)continue;
   const {kind,probability,pick}=request,team=l.clubs[teamId],lead=kind==='Liderazgo';
   const eligible=squad(n,teamId).filter(p=>{
    const h=l.people[p.playerId];
    return p.age>=18&&!p.injury&&!l.exits.some(x=>x.pid===p.playerId)&&
     !l.pending.some(x=>x.subject===p.playerId)&&!l.later.some(x=>x.pid===p.playerId)&&
     (lead?p.playerId===team.captain:h.previousRequest!==kind&&!(h.privateUntil>=l.week));
   });
   if(!eligible.length)continue;
   const pid=eligible[Math.floor(pick*eligible.length)].playerId,h=l.people[pid];
   if(!lead){h.previousRequest=kind;h.privateUntil=l.week+40}
   if(teamId===id){
    event(n,e,kind,pid,lead?['Reunir al plantel','Mantener la rutina']:['Adaptar prácticas','Dar descanso esta semana'],{},probability);
   }else if(lead){
    if(team.union<78)team.union=pct(team.union+1);
   }else if(h.load>50)h.rest=l.week;
   else h.plan=l.week;
  }
  return;
 }
 const probability=.24;
 if(roll(n.seed,e.season,l.round,'dilemma')>=probability)return;
 const p=pool[Math.floor(roll(n.seed,e.season,l.round,'subject')*pool.length)],pid=p.playerId,h=l.people[pid];
 if(l.pending.some(x=>x.subject===pid)||h.until>=l.week)return;
 if(roll(n.seed,e.season,l.round,'cause')<.36){
  h.issue=-2;event(n,e,'Desacuerdo',pid,['Escuchar al jugador','Respaldar al grupo'],{},probability);
 }else{
  h.duty=(!l.growthFrom&&(h.priority==='Estudio'||p.job==='STUDENT'))?'Exámenes':'Disponibilidad';
  h.until=l.week+1;
  event(n,e,h.duty,pid,['Adaptar horarios','Dar descanso'],{},probability);
 }
}
function close(n,e,own,table){
 const l=n.life;
 for(const x of [...l.pending])if(x.end<=l.round)answer(n,e,own,x,x.options.length-1,true);
 const review=l.growthFrom&&(l.round===Math.ceil(e.roundCount/2)||l.round===e.roundCount);
 if(review)n.players={...n.players};
 for(const {teamId:id} of e.clubs){
  const team=l.clubs[id],group=squad(n,id);
  const before=team.union;
  team.leadership=influence(team,l.people,n.players);
  const continuity=id===own?avg(l.youth):mean(Object.values(team.youth).map(p=>(p.skills.youth+p.assistant.skills.youth)*2.5));
  if(id!==own){
   // Select a staff response to the most isolated player, without player-facing prompts.
   const target=group.map(p=>l.people[p.playerId]).sort((a,b)=>a.m-b.m)[0];
   if(target.m<55&&!(target.talk>=l.week))target.talk=l.week+1;
   if((n.players[team.captain].injury||l.people[team.captain].m<50)&&!n.players[team.vice].injury)
    leaders(n,e,id,team.vice,team.captain,own);
  }
  team.union=pct(.88*before+.12*(team.leadership*.45+continuity*.25+mean(group.map(p=>l.people[p.playerId].roots))*.3));
  team.delta=team.union-before;
  for(const {playerId:pid} of group){
   const h=l.people[pid],old=h.missed;
   if(id!==own&&old>=2)h.follow=l.week+1;
   if(id===own&&h.practices.length)(h.record??=[]).push(...h.practices);
   weekly(h,team,l.week);
   if(review)n.players[pid]=reviewPath(n.players[pid],h,team,l.round===e.roundCount);
   if(id===own&&old===1&&h.missed===2&&l.round<e.roundCount&&!n.players[pid].injury){
    // Open the case next week, when a new training plan can actually be applied.
    l.later.push({kind:'Asistencia',pid,due:l.week+1});
   }
   if(id===own&&old>=2&&!h.missed)publish(l,dateAt(e,n.day),'vuelta-'+pid,'Club',[id],
    '[nombre] recuperó la regularidad','Asistencia completa','Participó en todas las prácticas previstas para esta semana.',pid);
  }
 }
 l.table=table.map(({teamId,points})=>({teamId,points}));
 l.week++;l.round++;
 if(l.round>e.roundCount)return;
 for(const task of [...l.later])if(task.due<=l.week){
  l.later.splice(l.later.indexOf(task),1);
  const h=l.people[task.pid];if(!h)continue;
  if(task.kind==='Propuesta'){
   if(task.contact)h.roots=pct(h.roots+4);
   event(n,e,task.kind,task.pid,['Conversar','Ofrecer protagonismo','Presentar el proyecto','Respetar la decisión'],{dest:task.dest});
  }else if(task.kind==='Regreso'){
   l.history.push({uid:'regreso/'+l.week+'/'+task.pid,kind:'Regreso',subject:task.pid,date:dateAt(e,n.day),
    choice:'Terminó el acuerdo de la semana. Vuelve al plan habitual si cuenta con el alta médica.'});
  }else if(task.kind==='Asistencia')event(n,e,task.kind,task.pid,['Seguimiento del staff','Adaptar plan']);
  else if(task.kind==='Rol'){
   const kept=n.players[task.pid].matchMs-task.minutes>=4800000;
   h.issue=kept?2:-5;h.roots=pct(h.roots+(kept?3:-5));
   l.history.push({uid:'rol/'+l.week,kind:'Rol',subject:task.pid,date:dateAt(e,n.day),choice:kept?'Compromiso cumplido':'Faltaron minutos'});
  }else{
   const c=l.clubs[own],success=roll(n.seed,l.week,task.pid,'dialogue')<c.leadership/100;
   l.history.push({uid:'mediacion/'+l.week,kind:'Mediación',subject:task.pid,date:dateAt(e,n.day),choice:success?'Acuerdo alcanzado':'Sigue el desacuerdo'});
   c.union=pct(c.union+(success?2:-1));h.issue=success?2:task.group?-2:-1;
  }
 }
 vacancies(n,e);dilemmas(n,e,own);opportunities(n,e,own);preview(n,e,own);
}
function attendance(s,n,e,own,command){
 const l=n.life,day=n.day,date=dateAt(e,day);
 function record(pid,minutes,session){
  const h=l.people[pid],p=s.players[pid];
  const reason=minutes?'':p.injury?.until>day?'Lesión':absence(s.seed,l.tier,pid,l.week,day,h)||
   ({WORK:'Trabajo',STUDY:'Estudio'})[s.constraints.find(x=>x.day===day&&x.playerId===pid)?.kind]||
   (p.blockedTrainingDays.includes(day%7)&&!(l.growthFrom&&p.job==='STUDENT')?p.job==='STUDENT'?'Estudio':'Trabajo':'Cupo diario');
  h.practices.push([date,minutes,reason,session]);
 }
 const staff=command.type==='SESSION_DAY';
 if(staff)for(const b of n.staff.week.reports.at(-1).sessions)if(b.level==='Primera')
  for(const [pid,m] of b.attendance)record(pid,m,b.drill);
 for(const p of Object.values(n.players)){
  if(p.teamId===own?(staff||!command.payload.plan):(staff&&![1,3].includes(command.payload.day)))continue;
  record(p.playerId,p.trainingMinutes-s.players[p.playerId].trainingMinutes,'Práctica');
 }
}
function rollover(s,n,e,edition,own){
 const l=n.life,date=dateAt(edition,0);
 l.round=1;l.table=[];l.week+=8;l.academyWeeks={};
 const keep=new Set(n.academy.players.map(p=>p.playerId));
 for(const pid of Object.keys(l.academyMood))if(!keep.has(pid))delete l.academyMood[pid];
 const changes=n.staff?.log.length??0;
 rotatePairs(n,l,date,edition.season);
 const notes=n.staff?.log.slice(changes)??[];
 if(notes.length)publish(l,date,'renovacion-'+edition.season,'Juveniles',[own],'Se definió el staff para '+edition.season,
  'Continuidad del cuerpo técnico juvenil',notes.map(x=>x.text).join('. ')+'.');
 const row=n.history.at(-1).table.findIndex(r=>r.teamId===own);
 publish(l,date,'historia-'+e.season,'Historia',[own],'Así terminó el Top 14 de '+e.season,
  name(e,own)+' · '+(row+1)+'º · '+n.history.at(-1).table[row].points+' puntos',
  'Historia de esta partida. La tabla al cierre de la temporada ubicó a '+n.history.at(-1).table[0].name+' en el primer puesto.');
 n.academy={...n.academy,seniorSlots:{...n.academy.seniorSlots}};
 for(const {pid,id,dest} of l.exits){
  const p=s.players[pid];if(!p)continue;
  const slot=Object.keys(n.academy.seniorSlots).find(k=>n.academy.seniorSlots[k]===pid)??pid;
  const replacement=id+'-reserva-'+edition.season+'-'+p.position;
  l.archive.push({date,dest,profile:p,human:l.people[pid],games:Object.values(s.confirmed).filter(x=>x.exposure[pid]?.ms).length});
  delete l.people[pid];delete n.players[pid];
  const attributes=Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,Math.max(1,Math.round(v*.8))]));
  const incoming={playerId:replacement,teamId:id,age:20,position:p.position,origin:'ACADEMY_GRADUATE',attributes,
   frontRowEligibility:p.position<=3?[p.position]:[],familiarity:.72,potential:Object.fromEntries(Object.entries(attributes).map(([k,v])=>[k,Math.min(20,v+4)])),
   job:'FLEXIBLE',blockedTrainingDays:[],trainingMinutes:0,matchMs:0,attendedSessions:0,
   fatigue:{CONTACT:0,RUNNING:0,MENTAL:0},fitness:{CONTACT:.65,RUNNING:.65,MENTAL:.65}};
  n.players[replacement]=incoming;n.academy.seniorSlots[slot]=replacement;
  const h=l.people[replacement]=personal(n.seed,incoming);
  if(l.growthFrom){
   h.path=promotePath(incoming,n.finances.clubs[id].overall);
   if(h.priority==='Estudio')h.priority='Rugby';
  }
  if(n.coach?.individual)delete n.coach.individual[pid];
  publish(l,date,'salida-'+pid,'Mercado',[id],'[nombre] dejó '+name(e,id),dest.region+' · Salida efectiva',
   'El jugador cerró su etapa con '+Math.round(p.matchMs/60000)+' minutos registrados en su última temporada. El puesto se cubrió con un jugador de reserva.',pid);
 }
 l.exits=[];
 for(const h of Object.values(l.people)){
  if(h.path){h.path.work=0;h.path.delta=0}
  h.practices=[];delete h.last;delete h.record;h.missed=0}
 newYear(n,edition,own);
}
// Pin the staff at kick-off. A later appointment cannot rewrite a youth table.
function academyWeek(s,n,e,id){
 const l=n.life,round=l.round,matchDay=seasonDays(e)[round-1];
 if(!(s.day<matchDay&&n.day>=matchDay))return;
 const st=currentStaff(n.staff),week=l.academyWeeks[round]={};
 for(const k of levels){
  const quality=youthQuality(st,k);
  week[k]=Object.fromEntries(e.clubs.map(({teamId:team})=>{
   const ai=l.clubs[team].youth[k];
   const grade=team===id?quality:(ai.skills.youth+ai.assistant.skills.youth)/40;
   return [team,Math.round(100*grade)];
  }));
  const group=academyReadModel(n,e,id,k);
  const squads=academyLeague(n,e,id,k,group,true).squads;
  const main=squads.A.results.find(x=>x.round===round);
  if(main&&k!=='M19'){
   l.youth[k]=pct(.9*l.youth[k]+.1*(quality*70+(main.score>=main.against?28:16)));
   publish(l,dateAt(e,matchDay),k+'-'+round,'Juveniles',[id],k+' · '+name(e,id)+' '+main.score+' – '+main.against+' '+name(e,main.opponent),
    'Fecha '+round+' · Equipo A','La dupla trabajó con una calidad formativa de '+week[k][id]+'%. La unión de la división está en '+l.youth[k]+'%.',null,1);
  }
  for(const group of Object.values(squads)){
   const game=group.results.find(x=>x.round===round);
   for(const p of group.players){
    if(p.promoted)continue;
    const prior=l.academyMood[p.playerId]?.m??initialYouth(n.seed,p.playerId);
    const result=!game?60:game.score>game.against?88:game.score===game.against?60:36;
    const target=.45*l.youth[k]+.35*week[k][id]+.2*result;
    const delta=Math.max(-6,Math.min(6,Math.round(.15*(target-prior))));
    l.academyMood[p.playerId]={m:pct(prior+delta),delta};
   }
  }
 }
}

// This reducer runs only after the sports/finance command was accepted.
export function afterLife(s,next,e,edition,id,command,score,events,standings){
 const type=command.type;
 if(type==='LIFE')return next;
 const n={...next,life:structuredClone(s.life)},l=n.life,c=l.clubs[id],date=dateAt(edition,n.day);
 if(type==='NEXT_SEASON'){
  if(n.coach)n.coach=structuredClone(n.coach);
  rollover(s,n,e,edition,id);return n;
 }
 if(type==='TRAIN'||type==='SESSION_DAY')attendance(s,n,e,id,command);
 if(type==='ACADEMY_PROMOTE'){
  const {prospectId:pid,replacesId:out}=command.payload;
  l.people[pid]={...personal(n.seed,n.players[pid]),...l.academyMood[pid]};
  if(l.growthFrom){
   const h=l.people[pid];
   if(h.priority==='Estudio')h.priority='Rugby';
   h.path=promotePath(n.players[pid],n.finances.clubs[id].overall,academyReadModel(s,e,id).players.find(p=>p.playerId===pid));
  }
  delete l.academyMood[pid];delete l.people[out];
  l.pending=l.pending.filter(x=>x.subject!==out);l.later=l.later.filter(x=>x.pid!==out);
  c.union=pct(c.union+1);checkLeaders(n,e,id,id);
  publish(l,date,'ascenso-'+pid,'Juveniles',[id],'[nombre] sube a Primera','De la M19 al plantel superior','El juvenil ocupará el puesto '+n.players[pid].position+'. Puede empezar a entrenar con el plantel.',pid);
 }
 if(type==='PLAY'&&s.cup){
  const game=n.cup.games.at(-1),f=n.cup.fixtures[n.cup.games.length-1];
  const winner=name(e,game.winner),home=f.homeTeamId,away=f.awayTeamId;
  publish(l,date,f.fixtureId,'URBA',[home,away],n.cup.champion?winner+' es campeón del Top 14':winner+' se metió en la final',
    f.label+' · '+game.reason,name(e,home)+' '+game.score[home]+' – '+game.score[away]+' '+name(e,away),null,6,game.score);
  return n;
 }
 if(type==='PLAY'){
  const f=e.fixtures.find(x=>x.fixtureId===command.payload.fixtureId);
  const game=n.confirmed[f.fixtureId],pair=game.pinned.input.leaders;
  if(l.growthFrom)recordForm(n,game,events);
  if(pair)leaders(n,e,id,pair.captain,pair.vice,id);
  for(const [pid,x] of Object.entries(game.exposure))if(x.ms>0){
   const h=l.people[pid];
   h.form=Math.min(10,Math.round(.6*h.form+.4*((x.contactActions+x.runningActions)/4+events.filter(v=>v.type==='SCORE'&&v.payload.scorerId===pid).length)));
   if(n.players[pid].origin==='ACADEMY_GRADUATE'&&!s.players[pid].matchMs&&!h.debut){
    h.debut=true;
    publish(l,date,'debut-'+pid,'Club',[n.players[pid].teamId],'Primeros minutos de [nombre]','Top 14 · Fecha '+f.round,'Sumó '+Math.round(x.ms/60000)+' minutos en Primera.',pid);
   }
  }
  report(n,e,f,score,events,id);
 }
 if(type==='RIVALS'||type==='PLAY'&&command.payload.matchday===1)for(const f of e.fixtures){
  const result=n.rivalResults[f.fixtureId];
  if(result&&!s.rivalResults[f.fixtureId])report(n,e,f,result.score,[],id);
 }
 if(type==='STAFF'){
  const prior=currentStaff(s.staff);
  if(n.staff.log.length>prior.log.length&&['join','leave','role','request'].includes(command.payload.op))
   publish(l,date,'personal-'+n.revision,'Club',[id],'Novedades en el cuerpo técnico',name(e,id),n.staff.log.at(-1).text);
  for(const k of levels)if(String(prior.youth[k])!==String(n.staff.youth[k])){
   l.pending=l.pending.filter(x=>x.kind!=='Formación'||x.subject!==k);
   publish(l,date,'staff-'+n.revision+'-'+k,'Juveniles',[id],'Cambios en la '+k,'Formación juvenil',n.staff.youth[k].map(i=>n.staff.people[i]?.name??'Vacante').join(' / '));
  }
  vacancies(n,e);
 }
 for(const k of levels){
  const group=state=>k==='M19'?state.academy:state.youthGroups?.[k];
  const results=group(n)?.results??[],old=group(s)?.results.length??0;
  for(const x of results.slice(old)){
   l.youth[k]=pct(.92*l.youth[k]+.08*(youthQuality(currentStaff(n.staff),k)*70+(x.score>=x.against?28:16)));
   publish(l,date,k+'-'+x.round,'Juveniles',[id],k+' · '+name(e,id)+' '+x.score+' – '+x.against+' '+name(e,x.opponent),
    'Fecha '+x.round,'El equipo jugó de '+(x.home?'local':'visitante')+'. La unión de la división está en '+l.youth[k]+'%.');
  }
 }
 for(const p of Object.values(n.players)){
  const pid=p.playerId,prior=s.players[pid]?.injury,now=p.injury;
  if(!!prior===!!now)continue;
  publish(l,date,'salud-'+pid+'-'+n.revision,'Lesiones',[p.teamId],now?'Baja de [nombre]':'Alta de [nombre]',name(e,p.teamId)+' · '+(now??prior).kind,
   now?'El parte estima '+now.days+' días de recuperación. Regreso previsto para el '+now.returnDate+'.':'Se cumplió el plazo de recuperación. Ya no tiene restricción médica.',pid,3);
 }
 academyWeek(s,n,e,id);
 if(type==='CLOSE_WEEK')close(n,e,id,standings());
 return n;
}
export function lifeView(n,id){
 const l=n.life,c=l.clubs[id];
 const people=Object.fromEntries(squad(n,id).map(p=>{
  const h=l.people[p.playerId],planned=h.practices.length?h.practices:h.last??[];
  const availability=p.injury?'Baja médica':h.rest===l.week?'Descanso':h.plan>=l.week?'Adaptada':
   h.until>=l.week||p.blockedTrainingDays.length&&!(l.growthFrom&&p.job==='STUDENT')?'Parcial':'Completa';
  const {path,...visible}=h;
  return [p.playerId,{...visible,availability,planned:planned.length,attended:planned.filter(x=>x[1]).length}];
 }));
 const summaries=Object.values(people);
 return {faces:l.faces??{},director:l.director??null,people,week:l.week,mean:pct(mean(summaries.map(p=>p.m))),trend:Math.round(mean(summaries.map(p=>p.delta))*10)/10,
  ...c,leadership:influence(c,l.people,n.players),unionDelta:c.delta??0,youth:l.youth,mentor:l.mentor??null,
  history:l.history,pending:l.pending.map(x=>x.pairs?{...x,pairs:x.pairs.map(pair=>pair.map(({potential,...p})=>({...p,ceiling:potential})))}:x),articles:l.articles,exits:l.exits.filter(x=>x.id===id),
  archive:l.archive.filter(x=>x.profile.teamId===id).map(({date,dest,profile:p,games})=>({date,dest,pid:p.playerId,position:p.position,games,minutes:Math.round(p.matchMs/60000)}))};
}

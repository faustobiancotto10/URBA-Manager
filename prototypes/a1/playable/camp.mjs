import {portrait} from './portraits.mjs';
import {grade} from '../players/ratings.mjs';
import {youthQuality,jobs,modes,roles,levels,terms,priorities,available,capacity,competent,month,vacancy,paidThisMonth,retainsDuties} from '../club/staff.mjs';
import {drills,days,shifts,units,proposal,forecast,playableMoves,canLead} from '../club/week.mjs';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ars=n=>'ARS '+(n*100000).toLocaleString('es-AR');
const fee=p=>p.term?ars(p.fee)+(p.term===1?' / mes':' / sesión'):terms[0];
const choose=(label,key,options,value)=>`<label>${label}<select aria-label="${label}" data-camp="${key}">${options.map(([k,v])=>`<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const pick=(label,key,list,value)=>choose(label,key,list.map((v,i)=>[i,v]),value);
const button=(label,op,key='',style='',extra='')=>`<button type="button" data-action="camp" data-op="${op}" data-value="${esc(key)}" class="${style}" ${extra}>${label}</button>`;
const tab=(label,to)=>`<button class="subtle" data-action="tab" data-tab="${to}">${label} ›</button>`;
const bar=(labels,key,selected)=>`<div class="pane-switch">${labels.map((t,i)=>button(t,key,i,'','aria-pressed="'+(selected===i)+'"')).join('')}</div>`;
const split=(left,right)=>`<div class="camp-grid"><section class="panel camp-list">${left}</section><section class="panel camp-detail">${right}</section></div>`;
const row=(name,detail,key,id,on)=>button(`<b>${esc(name)}</b><small>${esc(detail)}</small>`,key,id,'camp-row','aria-pressed="'+on+'"');
const options=(people,empty='Sin asignar')=>[[-1,empty],...people.map(p=>[p.id,p.name])];
const smallDate=d=>d.slice(8)+'/'+d.slice(5,7);
const scope=(st,p)=>[...Object.keys(st.roles).filter(k=>st.roles[k]===p.id).map(k=>roles[k]),...levels.filter(k=>st.youth[k].includes(p.id))].join(' · ');
const bio=p=>`<h2>${portrait("staff:"+p.id)}${p.name}</h2><p>${p.bond} · ${p.origin} · ${p.years} años de experiencia</p>
 <div class="staff-badges">${Object.entries(p.skills).map(([r,v])=>`<span>${roles[r]} <b>${grade(v)}/99</b></span>`).join('')}</div>
 <p>${fee(p)} · ${capacity(p)/60} h semanales</p>`;
function profile(p,st,v){
 const term=p.term&&p.active?' · desde '+p.start+' hasta '+String((p.end-1)%12+1).padStart(2,'0')+'/'+Math.floor((p.end-1)/12):'';
 const measures=[['Enseñanza',grade(p.teaching)],['Potencial',grade(p.potential)],['Reputación',grade(p.reputation)],
  ['Compromiso',p.commitment,100],['Satisfacción',p.satisfaction,100]];
 return bio(p)+`<p class="muted">${p.motive}${term}</p>
  <div class="camp-meters">${measures.map(([t,x,max=99])=>`<span>${t} <b>${x}/${max}</b></span><meter max="${max}" value="${x}"></meter>`).join('')}</div>
  <p>Continuidad estimada · ${p.term&&p.active?p.end-month(v.simDate)+' meses':p.satisfaction<45?'En riesgo':p.bond==='Padre'?'Ligada a la camada':'Estable'}</p>
  ${p.active?`<p>${st.usage[p.id]??0} / ${capacity(p)} min en cancha esta semana</p>`:''}`;
}
function target(st,ui){
 const key=ui.filter??'pf';
 if(key==='youth'){
  const level=ui.level??'M19',slot=ui.slot??0;
  return {key,level,slot,out:st.youth[level][slot]};
 }
 return {key,out:st.roles[key]??-1};
}
function offers(ui,st,v){
 const {key,level,slot,out}=target(st,ui);
 const current=st.people[out],duration=ui.duration??3;
 const list=st.people.filter(q=>q.unavailableThrough!==v.season&&q.skills[key]&&!available(q,v.simDate)&&q.id!==out&&
  (!level||st.youth[level][1-slot]!==q.id)).sort((a,b)=>b.skills[key]-a.skills[key]||a.fee-b.fee);
 const p=list.find(q=>q.id===ui.person)??list[0];
 const left=choose('Especialidad','filter',Object.entries(roles).slice(1),key)+
  (level?'<div class="camp-fields">'+choose('División','level',levels.map(l=>[l,l]),level)+
   pick('Cargo','slot',['Entrenador','Asistente'],slot)+'</div>':'')+
  list.map(q=>row(q.name+' · '+grade(q.skills[key])+'/99',q.bond+' · '+fee(q),'person',q.id,q===p)).join('');
 if(!p)return split(left,'<p>Sin candidatos en esta especialidad.</p>');
 const committed=p.term===1?p.fee*(duration-Number(paidThisMonth(v.finances.ledger,v.simDate,p))):p.fee;
 const keep=current&&retainsDuties(st,out,key,level,slot);
 const measures=[['Nivel',q=>grade(q.skills[key])],['Enseñanza',q=>grade(q.teaching)],['Potencial',q=>grade(q.potential)],
  ['Horas / sem.',q=>capacity(q)/60],['Honorarios',fee]];
 return split(left,`<div class="offer-grid">
  <small>${level??roles[key]}</small><small>Actual</small><small>Candidato</small>
  <span></span><strong>${current?.name??'Vacante'}</strong><strong>${p.name}</strong>
  ${measures.map(([label,get])=>{
   const a=current?get(current):'—',b=get(p);
   return `<span>${label}</span><b>${a}</b><b class="${typeof b==='number'&&current?(b>a?'gain':b<a?'loss':''):''}">${b}</b>`;
  }).join('')}</div>
  <div class="camp-line">${p.term?choose('Meses de acuerdo','duration',[1,3,6,12].map(m=>[m,m]),duration):''}
  ${button(current?'Reemplazar':p.term?'Aprobar contrato':'Sumar voluntario','join',p.id,'primary',committed>v.finances.cash?'disabled':'')}</div>
  ${keep?'<p>'+current.name+' seguirá en sus otras funciones y conserva su acuerdo.</p>':''}
  <p>Caja · ${ars(v.finances.cash)}${p.term===1?' · Compromiso '+ars(committed):''}</p>
  ${committed>v.finances.cash?'<p class="medical">Caja insuficiente</p>':''}
  <details><summary>Trayectoria y potencial</summary>${profile(p,st,v)}</details>`);
}
const departments=[
 ['Cancha',['fw','bk','def','line','pf','video']],
 ['Salud',['med','physio','food']],
 ['Club',['director','cash','board']],
 ['Otros',[]]
];
function people(ctx,st,v){
 const ui=ctx.camp,group=ui.department??0;
 const active=st.people.filter(p=>available(p,v.simDate));
 const slots=group===3?active.filter(p=>!Object.values(st.roles).includes(p.id)).map(p=>['other'+p.id,p]):
  departments[group][1].map(k=>[k,active.find(p=>p.id===st.roles[k])]);
 const [key,p]=slots.find(([k])=>k===ui.post)??slots[0]??[];
 const filters=bar(departments.map(([title])=>title),'department',group);
 const left=filters+(group===2?'<p class="coach-owner">Entrenador principal · Vos</p>':'')+slots.map(([k,q])=>{
  const name=roles[k]??(scope(st,q)||'Sin cargo fijo');
  const level=q?.skills[k]??q?.skills.youth;
  return button(`<span><strong>${name}</strong><small>${q?.name??'Vacante'}</small></span><b>${q?(level?grade(level):'–'):'+'}</b>`,
   'post',k,'staff-slot'+(q?'':' empty'),'aria-pressed="'+(k===key)+'"');
 }).join('');
 if(!key)return split(left,'<p>Todo el personal tiene un cargo asignado.</p>'+button('Ir a juveniles','staffTab',2));
 if(!p)return split(left,`<h2>${roles[key]}</h2><p>Este cargo está libre. Podés elegir a alguien del club o buscar candidatos.</p>
  ${button('Buscar candidatos','search',key,'primary')}
  ${active.filter(q=>q.skills[key]).map(q=>button('Asignar a '+q.name,'role',key,'','data-id="'+q.id+'"')).join('')}`);
 const label=roles[key]??(scope(st,p)||'Disponible');
 const assignments=Object.keys(p.skills).filter(k=>!['board','youth'].includes(k)).map(k=>{
  const assigned=st.roles[k]===p.id;
  return button((assigned?'Liberar ':'Asignar ')+roles[k],'role',k,assigned?'assigned':'','data-id="'+p.id+'"');
 }).join('');
 const task=Object.keys(jobs).find(k=>jobs[k][2][0]===key)??Object.keys(jobs).find(k=>jobs[k][2].includes(key));
 const actions=key==='board'?tab('Presupuesto','Finanzas'):
  (roles[key]?button('Ver reemplazos','search',key,'primary'):'')+
  (task?button('Delegar tarea','delegate',task,'','data-id="'+p.id+'"'):'')+
  (p.skills.youth?button('Juveniles','staffTab',2):'');
 const stats=[['Enseñanza',grade(p.teaching),99],['Potencial',grade(p.potential),99],['Compromiso',p.commitment,100],['Satisfacción',p.satisfaction,100]];
 return split(left,`<div class="staff-card">
  <div class="staff-id"><span aria-hidden="true">${portrait('staff:'+p.id)}</span>
  <div><small>${label}</small><h2>${p.name}</h2></div>
  <strong>${grade(p.skills[key]??p.skills.youth??p.teaching)}<small>/99</small></strong></div>
  <div class="staff-facts"><span>${p.bond} · ${p.years} años de experiencia</span><b>${fee(p)}</b></div>
  <div class="staff-stats">${stats.map(([name,x,max])=>`<div>${name}<b>${x}${max===100?'%':'/99'}</b>
  <progress aria-label="${name}" value="${x}" max="${max}"></progress></div>`).join('')}</div>
  <div class="camp-line">${actions}</div>
  </div>
  ${p.skills.cash||!p.id?`<p>Saldo previsto · ${ars(v.finances.cash+v.finances.monthly.net)}</p>${p.id?tab('Presupuesto','Finanzas'):''}`:''}
  <details><summary>Funciones y disponibilidad · ${capacity(p)/60} h por semana</summary>
  <p>${scope(st,p)||'Sin cargo fijo'} · ${p.origin}</p>
  <p>${p.motive} · Reputación ${grade(p.reputation)}/99</p>
  <p>${st.usage[p.id]??0} de ${capacity(p)} min en cancha esta semana</p>
  <p>Continuidad · ${p.term?p.end-month(v.simDate)+' meses':p.satisfaction<45?'En riesgo':p.bond==='Padre'?'Ligada a la camada':'Estable'}</p>
  <div class="staff-badges">${Object.entries(p.skills).map(([r,x])=>`<span>${roles[r]} <b>${grade(x)}/99</b></span>`).join('')}</div>
  <div class="camp-line">${assignments}</div></details>
  ${p.id?`<details><summary>Capacitación y contrato</summary><div class="camp-line">
  ${p.teaching<p.potential?button('Capacitar · '+ars(3),'course',p.id,'',p.course===v.simDate.slice(0,7)?'disabled':''):''}
  ${!p.term?button('Viáticos · '+ars(1),'refund',p.id,'',p.refund===v.simDate.slice(0,7)?'disabled':''):'<p>Desde '+p.start+' · '+fee(p)+'</p>'}
  ${button('Desvincular','leave',p.id,'danger')}</div></details>`:''}`);
}
function tasks(ctx,st,v){
 const key=ctx.camp.task??'week',r=st.rules[key],job=jobs[key];
 const list=st.people.filter(p=>available(p,v.simDate)&&competent(p,key));
 const specialist=list.find(p=>jobs[key][2].some(k=>st.roles[k]===p.id))??list[0];
 const [priority,why]=v.agenda?.advice??[0,'Temporada terminada'];
 const idea=key==='budget'?'Próximo mes · '+ars(v.finances.monthly.net):key==='search'?vacancy(st):
  key==='health'?v.players.filter(p=>p.teamId===ctx.club&&p.injury).length+' bajas. Se respeta el alta médica.':priorities[priority]+' · '+why;
 return split(Object.entries(jobs).map(([k,j])=>row(j[0],modes[st.rules[k].mode]+' · '+(st.people[st.rules[k].id]?.name??'Vos'),'task',k,k===key)).join(''),
  `<h2>${job[0]} · ${job[1]}</h2><p>${job[3]}</p>
  <div class="camp-fields">${choose('Responsable','responsible',options(list,'Vos'),ctx.camp.delegateId??(r.id<0?specialist?.id??-1:r.id))}
  ${pick('Autonomía','mode',list.length?modes:[modes[0]],r.mode)}</div>
  <div class="camp-line">${button('Guardar tarea','rule',key,'primary') }${button('Buscar personal','search',job[2][0])}</div>
  <p>${!list.length?'Sin especialista. Podés seguir en manual.':modes[r.mode]+' · '+(r.mode===1?'Propuesta para revisar':r.mode===2?'En ejecución':'A tu cargo')}</p>
  <p class="muted">${esc(idea)}</p>
  <div class="camp-line">${key==='budget'?tab('Revisar gastos','Finanzas'):key==='search'?button('Ver candidatos','staffTab',3):key==='health'?button('Salud','trainingTab',2):button('Revisar semana','trainingTab',1)}
  ${r.mode===1?button('Rechazar y retomar','manual',key):''}</div>
  <p class="muted">${esc(st.log.findLast(x=>x.text.startsWith(job[0]+' · '))?.date??v.simDate)} · El XV, las jugadas y los pagos requieren tu decisión.</p>`);
}
function academy(ctx,st,v){
 const k=ctx.camp.level??'M19',ids=st.youth[k];
 const pool=st.people.filter(p=>available(p,v.simDate)&&p.skills.youth);
 const ranked=pool.slice().sort((a,b)=>b.skills.youth+b.teaching-a.skills.youth-a.teaching);
 const suggested=[ranked[levels.indexOf(k)%Math.max(1,ranked.length)]?.id??-1,ranked.findLast(p=>p.id!==ranked[levels.indexOf(k)%Math.max(1,ranked.length)]?.id)?.id??-1];
 const names=ids=>ids.map(i=>st.people[i]?.name??'Vacante').join(' + ');
 return split(levels.map(l=>row(l,names(st.youth[l]),'level',l,l===k)).join('')+tab('Ver juveniles','Juveniles'),
 `<h2>${k} · Temporada ${v.season}</h2>
 ${v.life?'<p>Unión '+v.life.youth[k]+'% · Calidad '+Math.round(youthQuality(st,k)*100)+'% '+tab('Decisiones','Vestuario')+'</p>'+ids.map(i=>st.people[i]).filter(p=>p?.source).map(p=>'<small>'+esc(p.name)+' · '+p.specialty+' · '+p.years+' años · arraigo '+p.roots+'% · renovación base '+p.renewal+'%</small><br>').join(''):''}
 ${st.requests.map(r=>`<p class="medical">${st.people[r.id].name} quiere seguir de ${r.from} a ${r.to}.</p><div class="camp-line">${['Seguir como asistente','Negociar permanencia','Buscar reemplazo'].map((x,i)=>button(x,'request',r.id,'','data-choice="'+['follow','stay','replace'][i]+'"')).join('')}</div>`).join('')}
 <div class="camp-fields">${choose('Entrenador','head',options(pool),ids[0])}${choose('Asistente','helper',options(pool),ids[1])}</div>
 <div class="camp-line">${button('Confirmar dupla','youth',k,'primary')}${button('Buscar reemplazo','search','youth')}</div>
 <p>Propuesta de dirección · ${names(suggested)}</p>
 ${button('Aceptar dupla','suggest',k,'','data-ids="'+suggested.join(',')+'"')}
 <p class="muted">Un entrenador con más de cuatro años de ventaja acompaña al de menor experiencia.</p>
 ${button('Programar práctica','trainingTab',1)}`);
}
export function staffScreen(ctx){
 const v=ctx.view,st=v.staff,ui=ctx.camp??={},i=ui.staffTab??0;
 const history=()=>split('<h2>Decisiones</h2>'+(st.log.length?'':'<p>Acá vas a ver tus cambios de personal y tareas.</p>')+st.log.slice().reverse().map(r=>`<p><b>${r.date}</b> · ${esc(r.text)}</p>`).join(''),'<h2>Informes</h2>'+(st.history.length?'':'<p>El primer informe llega al cerrar la fecha.</p>')+st.history.slice().reverse().map(r=>`<details><summary>${r.season} · F${r.round}</summary>${r.notes.map(t=>'<p>'+esc(t)+'</p>').join('')||'Gestión manual'}</details>`).join('')+button('Ver progreso','trainingTab',2));
 const listKey=i===0?ui.department??0:i===3?ui.filter??'':'';
 return `<div class="camp personnel" data-list="${i}-${esc(listKey)}">${bar(['Equipo','Delegar','Juveniles','Buscar','Historial'],'staffTab',i)}
 ${[()=>people(ctx,st,v),()=>tasks(ctx,st,v),()=>academy(ctx,st,v),()=>offers(ui,st,v),history][i]()}</div>`;
}

function report(rows,name,st){
 return rows.map(r=>`<details><summary>${smallDate(r.date)} · ${days[r.day]} · ${r.sessions.length} bloques</summary>
 ${r.alerts.map(t=>'<p class="medical">'+esc(t)+'</p>').join('')}
 ${r.sessions.map(x=>`<div class="camp-result"><b>${x.level} · ${esc(x.moveName||drills[x.drill][0])}</b>
 <p>${st.people[x.lead]?.name??'Vos'} · ${x.present} presentes · ${x.total} min acumulados</p>
 ${x.absent.length?'<small>Ausentes · '+x.absent.map(a=>esc(name(a))).join(', ')+'</small>':''}
 ${x.familiarity?'<p>Coordinación +'+x.familiarity+' puntos</p>':''}
 <small>${Object.entries(x.changes).map(([k,v])=>({defense:'Defensa',ruck:'Ruck',passing:'Pase',carry:'Carrera',kicking:'Pie',goalKicking:'Palos'})[k]+' +'+v).join(' · ')}</small></div>`).join('')}</details>`).join('');
}
function progress(ctx,name){
 const {staff:st,players,coach}=ctx.view;
 const list=players.filter(p=>p.teamId===ctx.club).sort((a,b)=>Number(!!b.injury)-Number(!!a.injury));
 const page=Math.min(ctx.camp.reportPage??0,Math.max(0,Math.ceil(st.history.length/6)-1));
 const pager=st.history.length>6?`<div class="camp-line">${button('Más recientes','reportPage',page-1,'',page?'':'disabled')}${button('Anteriores','reportPage',page+1,'',(page+1)*6>=st.history.length?'disabled':'')}</div>`:'';
 const history=st.history.slice().reverse().slice(page*6,page*6+6).map((h,i)=>`<details ${i===0?'open':''}><summary>${h.season} · Fecha ${h.round}</summary>${report(h.reports,name,st)}
 ${h.notes.map(note=>'<p>'+esc(note)+'</p>').join('')}</details>`).join('');
 const moves=playableMoves(coach).map(m=>`<p>${esc(m.name)} · ${coach.work?.[m.id]?.together??0}% en conjunto</p>`).join('');
 return split('<h2>Semana en curso</h2>'+report(st.week?.reports??[],name,st)+moves+
  '<h3>Semanas cerradas</h3>'+pager+(history||'<p>El informe se archiva al cerrar la fecha.</p>'),
  '<h2>Estado y carga · Primera</h2>'+list.map(p=>{
   const fatigue=Math.round(Object.values(p.fatigue).reduce((a,x)=>a+x,0)*100/3);
   const h=ctx.view.life?.people[p.playerId],sessions=h?.practices.length?h.practices:h?.last??[];
   return `<div class="camp-result"><b>${esc(name(p.playerId))}</b> · ${p.trainingMinutes} min
   ${h?`<p>${h.practices.length?'Esta semana':'Última semana con prácticas'} · ${sessions.filter(x=>x[1]).length}/${sessions.length} · ${h.priority}</p><small>${sessions.map(([d,m,r])=>smallDate(d)+' '+(m?m+' min':r)).join(' / ')}</small>`:''}
   <p>Fatiga ${fatigue}% <meter max="100" value="${fatigue}"></meter></p>
   ${p.injury?`<span class="medical">${p.injury.kind} · alta ${smallDate(p.injury.returnDate)}</span>`:''}</div>`;
  }).join(''));
}
function newDraft(v){
 const st=v.staff,env=v.agenda;
 const priority=st.priority??env.advice[0];
 const blocks=structuredClone(st.week?.blocks??proposal(st,v.coach,priority)).filter(b=>b.day>env.done);
 return {priority,blocks,day:env.done+1,index:0,dirty:false};
}
function predicted(v,d){
 const env=v.agenda;
 try{
  return forecast(v.staff,d.blocks.slice().sort((a,b)=>a.day-b.day||a.slot-b.slot),{
   ...env,cash:v.finances.cash,moves:playableMoves(v.coach),limit:(p,day)=>p.limits[day-env.start]});
 }catch(err){
  if(err.message!=='STAFF_OVERLAP')throw err;
  return {rows:[],fees:0,alerts:['Dos bloques citan al mismo jugador a la misma hora. Cambiá el turno o el grupo.']};
 }
}
function editor(v,d,name){
 const b=d.edit,env=v.agenda;
 const moves=playableMoves(v.coach);
 const choices=Object.entries(drills).filter(([k])=>k!=='moves'||moves.length&&b.level==='Primera').map(([k,[t]])=>[k,t]);
 const leads=v.staff.people.filter(p=>available(p,env.dates[b.day])&&canLead(p,b.drill,b.level));
 const groups=[...Object.entries(units),...env.rosters[b.level].map(p=>[p.playerId,p.position+' · '+name(p.playerId)])];
 return `<div class="camp-line">${button('Listo','done','','primary') }${button('Cancelar','cancel')}
 ${d.index>=0?button('Eliminar','delete'):''}</div>
 <div class="camp-fields">
 ${choose('Día','b-day',days.slice(0,5).map((x,i)=>[i,x]).filter(([i])=>i>env.done),b.day)}
 ${pick('Turno','b-slot',shifts,b.slot)}
 ${choose('División','b-level',['Primera',...levels].map(k=>[k,k]),b.level)}
 ${choose('Grupo o jugador','b-unit',groups,b.unit)}
 ${choose('Ejercicio','b-drill',choices,b.drill)}
 ${choose('Responsable','b-lead',options(leads,'Vos'),b.lead)}
 ${choose('Duración','b-minutes',Array.from({length:12},(_,i)=>[5*(i+1),5*(i+1)+' min']),b.minutes)}
 ${choose('Carga','b-intensity',[[1,'Baja'],[2,'Media'],[3,'Alta']],b.intensity)}
 </div>
 ${b.drill==='moves'?choose('Jugada','b-move',moves.map(m=>[m.id,m.name]),b.move):''}
 <p class="muted">${jobs[drills[b.drill][1]][3]}</p>
 ${!moves.length?'<small>Para ensayar jugadas guardalas en la pizarra y activalas en el plan.</small>':''}`;
}
function planner(ctx,name){
 const v=ctx.view,env=v.agenda,st=v.staff,ui=ctx.camp;
 if(!env||env.done>=4)return split('<h2>Semana completada</h2>'+tab('Revisar XV','Táctica'),report(st.week?.reports??[],name,st)||'Revisá la carga en Progreso y salud.');
 const d=ui.draft??=newDraft(v),plan=predicted(v,d);
 const saved=st.week&&!d.dirty,day=d.day;
 const buttons=days.map((x,i)=>button(x.slice(0,3)+'<small>'+smallDate(env.dates[i])+'</small>','day',i,'',
  'aria-pressed="'+(day===i)+'" '+(i>4||i<=env.done?'disabled':''))).join('');
 const blocks=d.blocks.map((b,i)=>({b,i})).filter(({b})=>b.day===day).sort((a,b)=>a.b.slot-b.b.slot);
 const left=`<div class="camp-days">${buttons}</div><div class="camp-line"><h3>${days[day]}</h3>${button('+ Bloque','add') }${button('Copiar día','copyDay',day,'',day===4?'disabled':'')}</div>
 ${blocks.map(({b,i})=>{
  const r=plan.rows.find(row=>row.b===b);
  const group=units[b.unit]??name(b.unit);
  return `<div class="block-line">${row(shifts[b.slot]+' · '+(b.drill==='moves'?playableMoves(v.coach).find(m=>m.id===b.move)?.name??'Jugada inactiva':drills[b.drill][0]),
    b.level+' · '+group+' · '+b.minutes+' min · '+['','Baja','Media','Alta'][b.intensity]+' · '+(st.people[b.lead]?.name??'Vos')+
    (r?' · '+r.people.filter(p=>p.mins>0).length+'/'+r.people.length+' presentes':''),'edit',i,d.edit&&d.index===i)}
   ${button('↑','up',i,'','aria-label="Adelantar turno" '+(b.slot===0?'disabled':''))}
   ${button('↓','down',i,'','aria-label="Atrasar turno" '+(b.slot===2?'disabled':''))}
   ${button('⧉','copy',i,'','aria-label="Duplicar bloque"')}</div>`;
 }).join('')||'<p>Descanso</p>'}
 <small>${d.blocks.length} bloques pendientes · Sábado de partido y domingo de descanso</small>`;
 const next=env.done+1;
 const right=d.edit?editor(v,d,name):`<div class="camp-line"><h2>${saved?'Semana confirmada':d.dirty?'Borrador':'Propuesta semanal'}</h2>
 ${saved?button('Avanzar al '+days[next].toLowerCase(),'execute',next,'primary'):button('Confirmar semana','save','','primary',plan.alerts.length?'disabled':'')}</div>
 ${plan.alerts.map(t=>'<p class="medical">'+esc(t)+'</p>').join('')}
 <p>${days[next]} · ${smallDate(env.dates[next])} · ${plan.rows.filter(r=>r.b.day===next).length} bloques</p>
 <p class="muted">Carga prevista · ${plan.rows.reduce((a,r)=>a+r.load,0)} puntos · Servicios ${ars(plan.fees)}</p>
 <div class="camp-fields">${pick('Prioridad','priority',priorities,d.priority)}
 ${pick('Plantilla','template',['Sin guardar','Base 1','Base 2','Base 3'],ui.template??0)}</div>
 <div class="camp-line">${button('Proponer','propose') }${button('Cargar base','load','','',st.templates.some(t=>t.slot===ui.template)?'':'disabled')}
 ${saved?button('Guardar base','save','','',ui.template?'':'disabled'):button('Descartar','discard')}</div>
 <p>Rival · ${esc(v.clubs.find(c=>c.teamId===env.rival)?.name)}. ${esc(env.advice[1])}</p>
 ${saved&&!st.week.reports.length?button('Volver al modo rápido','quick'):''}`;
 return split(left,right);
}
export function trainingScreen(ctx,quick,name){
 const ui=ctx.camp??={},st=ctx.view.staff;
 const i=ui.trainingTab??(st.week?1:0);
 return `<div class="camp">${bar(['Sesión rápida','Semana','Progreso y salud'],'trainingTab',i)}
 ${i===2?progress(ctx,name):i===1?planner(ctx,name):st.week?
 split('<h2>Semana en marcha</h2>'+button('Ver planificación','trainingTab',1,'primary'),'<p>Las prácticas de esta fecha siguen el calendario confirmado.</p>'):quick(ctx)}</div>`;
}
export function campChange(ctx,input,render){
 const key=input.dataset.camp,ui=ctx.camp,d=ui.draft;
 if(!key)return;
 if(key.startsWith('b-')){
  const k=key.slice(2),b=d.edit;
  b[k]=['level','unit','drill'].includes(k)?input.value:Number(input.value);
  if(k==='level'){b.unit='all';if(b.level!=='Primera'&&b.drill==='moves')b.drill='pass'}
  if(k==='drill'||k==='level'){
   b.move=b.drill==='moves'?playableMoves(ctx.view.coach)[0]?.id??0:0;
   if(!canLead(ctx.view.staff.people[b.lead],b.drill,b.level))b.lead=-1;
  }
 }else if(key==='priority'){
  d.priority=Number(input.value);
  if(!d.dirty&&!ctx.view.staff.week)d.blocks=proposal(ctx.view.staff,ctx.view.coach,d.priority).filter(b=>b.day>ctx.view.agenda.done);
  d.dirty=true;
 }
 else if(['duration','template','filter','slot','level'].includes(key))ui[key]=['filter','level'].includes(key)?input.value:Number(input.value);
 else return;
 render();
}


export async function campClick(ctx,el,{render,message,toTab,save,run}){
 const {op,value:v}=el.dataset,n=Number(v),ui=ctx.camp,view=ctx.view,st=view.staff,env=view.agenda,d=ui.draft;
 const get=k=>Number(document.querySelector('[data-camp="'+k+'"]').value);
 const persist=async x=>{
  if(['rule','leave','join','quick'].includes(x.op)&&(d?.dirty||d?.edit)){
   message('Confirmá o descartá el borrador de Entrenamiento antes de reasignar tareas.','warn');return;
  }
  if(await save(x)){
   if(['rule','leave','join','plan','quick'].includes(x.op))delete ui.draft;
   if(x.op==='quick')ui.trainingTab=0;
   if(x.op==='join'){
    ui.staffTab=0;ui.person=x.id;
    ui.department=x.key==='youth'?3:departments.findIndex(([,keys])=>keys.includes(x.key));
    ui.post=x.key==='youth'?'other'+x.id:x.key;
   }
   if(x.op==='rule')delete ui.delegateId;
   if(x.op==='request'&&x.choice==='replace'){ui.staffTab=3;ui.filter='youth'}
   render();
  }
 };
 if(op==='department'){ui.department=n;delete ui.post}
 else if(op==='post')ui.post=v;
 else if(op==='delegate'){ui.staffTab=1;ui.task=v;ui.delegateId=Number(el.dataset.id)}
 else if(['staffTab','trainingTab','person','task','level','reportPage'].includes(op)){
  delete ui.delegateId;
  ui[op]=['task','level'].includes(op)?v:n;
  if(op==='trainingTab'&&ctx.tab!=='Entrenamiento'){toTab('Entrenamiento');return}
 }else if(op==='search'){
  ui.filter=v;ui.staffTab=3;delete ui.person;
 }else if(op==='physical'){
  ui.department=0;ui.post='pf';ui.filter='pf';ui.person=st.roles.pf;ui.staffTab=ui.person>=0?0:3;
 }else if(op==='join'){
  const p=st.people[n],duration=ui.duration??3;
  const dest=target(st,ui),old=st.people[dest.out];
  const keep=old&&retainsDuties(st,old.id,dest.key,dest.level,dest.slot);
  const change=old?'Reemplazar a '+old.name+' por ':'Incorporar a ';
  const detail=old?(keep?' Conserva sus otras funciones y su acuerdo.':' El anterior deja el staff.'):'';
  if(!confirm((dest.level??roles[dest.key])+' · '+change+p.name+' · '+fee(p)+(p.term?' durante '+duration+' meses':'')+'.'+detail+' ¿Confirmás?'))return;
  return persist({op,id:n,duration,...dest});
 }else if(['leave','course','refund'].includes(op)){
  if(confirm(el.textContent+' · '+st.people[n].name+' ¿Confirmás?'))return persist({op,id:n});
  return;
 }else if(op==='role'){
  const id=Number(el.dataset.id);
  return persist({op,key:v,id:st.roles[v]===id?-1:id});
 }else if(op==='youth'||op==='suggest'){
  return persist({op:'youth',key:v,ids:op==='suggest'?el.dataset.ids.split(',').map(Number):[get('head'),get('helper')]});
 }else if(op==='request')return persist({op,id:n,choice:el.dataset.choice});
 else if(op==='rule'||op==='manual')return persist({op:'rule',key:v,mode:op==='rule'?get('mode'):0,id:get('responsible')});
 else if(op==='quick')return persist({op});
 else if(op==='execute')return run();
 else if(op==='save')return persist({op:'plan',blocks:d.blocks,priority:d.priority,template:ui.template??0});
 else if(op==='discard'){
  delete ui.draft;
  if(!st.week)ui.trainingTab=0;
 }else if(op==='day'){d.day=n;delete d.edit}
 else if(op==='propose'||op==='load'){
  if(d.dirty&&!confirm('¿Reemplazar los bloques pendientes del borrador?'))return;
  const blocks=op==='load'?st.templates.find(t=>t.slot===ui.template).blocks:proposal(st,view.coach,d.priority);
  d.blocks=structuredClone(blocks.filter(b=>b.day>env.done));
  for(const b of d.blocks){
   if(!st.people[b.lead]?.active)b.lead=-1;
   if(!Object.hasOwn(units,b.unit)&&!env.rosters[b.level].some(p=>p.playerId===b.unit))b.unit='all';
   if(b.drill==='moves'&&!playableMoves(view.coach).some(m=>m.id===b.move)){b.drill='plan';b.move=0}
  }
  d.dirty=true;
 }else if(op==='add'||op==='edit'||op==='copy'){
  d.index=op==='edit'?n:-1;
  d.edit=op==='add'?{day:d.day,slot:0,unit:'all',level:'Primera',minutes:30,intensity:2,drill:'pass',lead:-1,move:0}:{...d.blocks[n]};
  if(op==='copy')d.edit.slot=(d.edit.slot+1)%3;
 }else if(op==='cancel')delete d.edit;
 else{
  if(op==='delete')d.blocks.splice(d.index,1);
  if(op==='done'){
   if(d.index===-1)d.blocks.push(d.edit);else d.blocks[d.index]=d.edit;
   d.day=d.edit.day;
  }
  if(op==='up'||op==='down')d.blocks[n].slot+=op==='up'?-1:1;
  if(op==='copyDay'){
   if(d.blocks.some(b=>b.day===n+1)&&!confirm('¿Reemplazar la práctica del día siguiente?'))return;
   d.blocks=d.blocks.filter(b=>b.day!==n+1).concat(d.blocks.filter(b=>b.day===n).map(b=>({...b,day:n+1})));
   d.day=n+1;
  }
  d.dirty=true;delete d.edit;
 }
 render();
}

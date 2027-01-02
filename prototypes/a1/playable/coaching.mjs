import {emptyLibrary} from '../match/playbook.mjs';
import {activeShout,shouts,shoutTicks,book,preset,newSet,lineFields,groups,styles,modules,contexts,personal,roleNames,shirt,trained,validBook} from '../match/strategy.mjs';
const letters=['A','B','C'];
const sections=['Ataque','Defensa','Roles','Pie','Formaciones','Pizarra','Situaciones','Familiaridad','Rival'];
const pick=(key,name,opts,i)=>`<label class="field">${name}<select id="xv-${key}" data-coach="${key}">${opts.map((v,j)=>`<option value="${j}" ${j===i?'selected':''}>${v}</option>`).join('')}</select></label>`;
const selectPlan=(b,i)=>pick('edit','Editar plan',letters.map((l,j)=>l+(b.active===j?' · Base':'')),i);
export function resetCoach(ctx){
  ctx.coachDraft=structuredClone(ctx.view.coach?.book??book());
  if(!ctx.view.coach)ctx.coachDraft.library=emptyLibrary();
  ctx.savedPlan=JSON.stringify(ctx.coachDraft);
  ctx.edit=ctx.coachDraft.active;
  ctx.chapter=ctx.job=ctx.study=ctx.split=0;ctx.secondary=1;
}
export function adjust(ctx,key,n){
  const b=ctx.coachDraft,p=b.plans[ctx.edit];
  if(key==='restart'||key==='penalty')(p.set??=newSet())[key]=n;
  else if(key.startsWith('call-')){
    const [,i,j]=key.split('-');p.set.calls[i][j]=n;
  }
  else if(key==='line-add'){
    const calls=(p.set??=newSet()).calls;
    if(calls.length<5)calls.push([p.line,p.target,p.lift,p.jumper,p.maul,0,0,0]);
  }
  else if(key==='line-delete')p.set.calls.splice(n,1);
  else if(key==='focus')b.library.focus=[0,...b.library.moves.filter(x=>!x.archived).map(x=>x.id)][n];
  else if(['edit','job','chapter','study','split','secondary'].includes(key))ctx[key]=n;
  else if(key==='active'||key==='specialty')b[key]=n;
  else if(key==='style'){
    if(n===7)p.style=7;
    else b.plans[ctx.edit]=preset(n);
  }else if(key.startsWith('rule'))b.rules[Number(key.slice(4))]=n;
  else if(key.startsWith('job'))p.jobs[ctx.job][Number(key.slice(3))]=n;
  else p[key]=n;
}
export function lesson(ctx){
  const c=ctx.view.coach;
  if(!c)return '';
  const i=c.book.active;
  const focus=c.book.library?.moves.find(x=>x.id===c.book.library.focus);
  const drill=focus?.plans[i]?' · '+focus.name:'';
  const names=modules.map((m,j)=>m+(j===5?drill:'')+' · '+c.practice[i][j]+'%');
  const first=pick('study','Táctica · Plan '+letters[i],names,ctx.study);
  if(c.book.library?.v!==2)return first;
  return first+pick('split','Reparto de minutos',['Una sola área','75% / 25%','50% / 50%','25% / 75%'],ctx.split)+
    (ctx.split?pick('secondary','Segunda área',names,ctx.secondary):'');
}
function chalk(p){
  const x=48+46*(p.distance+1),y=68+(p.start+1)*21,dx=[0,-33,33,17][p.route];
  const runner=(x,y,n,color)=>`<circle cx="${x}" cy="${y}" r="12" fill="${color}"/><text x="${x}" y="${y+4}" fill="#071e38" font-weight="bold" text-anchor="middle">${n}</text>`;
  return `<button type="button" data-action="chalk" aria-label="Ubicar receptor" class="xv-pitch">
  <svg viewBox="0 0 330 175" role="img" aria-label="Intención de pase y carreras hacia arriba">
   <path d="M0 66H330 M48 0V175 M278 0V175" stroke="#ffffff66" fill="none"/>
   <path d="M48 66L${x} ${y}" stroke="white" stroke-dasharray="4 4"/>
   <path d="M${x} ${y} Q${x} 68 ${x+dx} 22 l-6 7 m6 -7 l5 8" stroke="#70ffd0" stroke-width="3" fill="none"/>
   <path d="M${48+(x-48)*.53} 95l-9 -66 -4 8 m4 -8 l8 6" stroke="#ffca73" stroke-width="3" fill="none"/>
   ${runner(48,66,'9','#fff')}${runner(48+(x-48)*.53,95,shirt(p,'decoy'),'#ffca73')}${runner(x,y,shirt(p,'receiver'),'#70ffd0')}
  </svg></button><small>Tocá la cancha para ubicar al receptor verde. El señuelo va en ámbar. La presión puede cortar la jugada.</small>`;
}
const roleSkill=role=>/Territorial/.test(role)?'kicking':/organizador|Director|Creativo|Distribuidor|Organizador/.test(role)?'passing':
 /scrum|Trabajador|Formaciones|Recuperador|Lineout/.test(role)?'ruck':role==='Seguro'?'defense':'carry';
const skillName={kicking:'Pie',passing:'Pase',ruck:'Ruck',defense:'Defensa',carry:'Carrera'};
function jobs(ctx,p,squad,name){
  const i=ctx.job,j=p.jobs[i],opts=roleNames(i),skill=roleSkill(opts[j[0]]);
  const xv=Array.from({length:15},(_,k)=>squad.find(q=>q.playerId===ctx.lineup?.starters[k])??squad.find(q=>q.position===k+1&&!q.injury));
  const starters=xv[i],technical=starters?.attributes[skill]??0;
  const support=starters?.attributes[skill==='passing'?'kicking':'passing']??0;
  const rating=Math.round((technical*3+support)/4);
  const known=ctx.view.coach?.individual?.[starters?.playerId]?.[ctx.edit]?.[2]??0;
  const risk=p.jobs[8][0]===3&&p.jobs[9][0]===3?'9 y 10 priorizan correr. Falta una primera opción de distribución.':p.jobs[10][0]===1&&p.jobs[13][0]===1?'Ambos wings buscan juego interior. Revisá el ancho.':'';
  return `<div class="role-head xv-full">
    <button data-action="attributes" data-position="${i+1}">${i+1} · ${starters?name(starters.playerId):'Vacante'} <small>Ver atributos</small></button>
    <span>Encaje <b>${starters?rating:'—'}/99</b> · Práctica ${known}%</span></div>`+
   `<div class="xv-full">${pick('job0','Rol personal',opts,j[0])}</div>`+
   personal.map((label,k)=>pick('job'+(k+1),label,['Menos','Normal','Más'],j[k+1])).join('')+
   `<div class="xv-full">${pick('job','Otra camiseta',xv.map((q,k)=>(k+1)+' · '+(q?name(q.playerId):'Vacante')),i)}</div><small class="xv-full">${risk} El suplente hereda el rol del puesto. Familiaridad del equipo · ${trained(ctx.view.coach,ctx.coachDraft)[ctx.edit][2]}%. Encaje estimado por ${skillName[skill]} (${starters?technical:'—'}/99) × 3 y ${skill==='passing'?'pie':'pase'} × 1.</small>`;

}
function formations(ctx,p,squad,name){
  const set=p.set??newSet();
  const player=n=>squad.find(q=>q.playerId===ctx.lineup?.starters[n-1])??squad.find(q=>q.position===n);
  const badge=n=>{
    const q=player(n);
    return `<span title="${q?name(q.playerId):'Ausente'}">${n}<small>${q?.attributes.ruck??'–'}</small></span>`;
  };
  const custom=[['Zona','Todas','22 propios','Propio','Medio','22 rival'],['Movimiento','Lectura','Corta','Desprender','Larga','Empuje'],['Lanza','Habitual','2','1','8']];
  const linked=ctx.coachDraft.library?.moves.filter(m=>m.plans[ctx.edit]&&!m.archived&&[0,2,3].includes(m.origin)).map(m=>m.name);
  return `<section class="xv-full"><h3>Scrum · puesto y ruck</h3>
    ${[[1,2,3],[6,4,5,7],[8,9]].map(ns=>`<div class="pack-map">${ns.map(badge).join('')}</div>`).join('')}
    <small>Salida · ${groups.Formaciones.scrum[p.scrum+1]} · Formaciones ${trained(ctx.view.coach,ctx.coachDraft)[ctx.edit][4]}%. Backs · ${linked?.join(', ')||'juego abierto'}.</small></section>
    ${pick('restart','Reinicio',['Lectura','Largo','A la banda','Medio','A disputar'],set.restart)}
    ${pick('penalty','Penal si decide el capitán',['Lectura','Palos','Touch','Rápido','Scrum','Campo'],set.penalty)}
    <section class="xv-full"><h3>Lineout · llamadas del plan</h3>
    <small>Se alternan las compatibles con la zona y el XV. Sin opciones, se usa la lectura base.</small>
    ${set.calls.map((c,i)=>{
      const jump=c[3]?c[3]+3:5,count=c[0]===1?5:7;
      const thrower=[2,2,1,8][c[7]],group=[1,2,3,4,5,6,7,8].filter(n=>n!==thrower&&n!==jump).slice(0,count-1);
      group.splice(c[1]===1?1:c[1]===3?count-2:Math.floor(count/2),0,jump);
      return `<details open><summary>Opción ${i+1} · ${custom[0][c[5]+1]}</summary>
      <div class="pack-map">${badge(thrower)} → ${group.map(n=>n===jump?'<b>'+badge(n)+'</b>':badge(n)).join('')}</div>
      <div class="xv-grid">${lineFields.map((k,j)=>{
        const [label,...options]=groups.Formaciones[k]??custom[j-5];
        return pick('call-'+i+'-'+j,label,options,c[j]);
      }).join('')}</div>
      ${jump===thrower?'El lanzador no puede saltar.':''}
      <button data-action="line-delete" data-index="${i}">Quitar opción</button></details>`;
    }).join('')}
    <button data-action="line-add" ${set.calls.length>=5?'disabled':''}>+ Llamada de line</button></section>`;
}
export function editor(ctx,squad,name,scout){
  const b=ctx.coachDraft,c=ctx.view.coach,i=ctx.edit,p=b.plans[i],tab=sections[ctx.chapter];
  const dirty=!c||JSON.stringify(c.book)!==JSON.stringify(b);
  let body='';
  if(tab==='Roles')body=jobs(ctx,p,squad,name);
  else if(tab==='Situaciones')body=`<small class="xv-full">Prioridad de mayor a menor · banco, tarjetas, últimos diez minutos, recuperación y zona.</small>`+
    contexts.map((label,j)=>pick('rule'+j,label,['Base',...letters],b.rules[j])).join('');
  else if(tab==='Familiaridad'){
    const r=trained(c,b)[i];
    body=`<div class="xv-full">${pick('specialty','Especialidad del cuerpo técnico',modules,b.specialty)}<small>El staff acelera el aprendizaje en esta área. La continuidad del XV también ayuda si los titulares asisten.</small></div>`+modules.map((m,j)=>`<label>${m} · ${r[j]}%<progress max="100" value="${r[j]}"></progress></label>`).join('')+
      '<small class="xv-full">La sesión permite repartir minutos entre dos áreas del plan base. Cambiar instrucciones reduce la coordinación en el área editada.</small>';
  }else if(tab==='Rival')body=`<div class="xv-full">${scout}</div>`;
  else {
    if(tab==='Pizarra')body=`<div class="xv-full"><button class="primary" data-action="board">Pizarra de backs · 9–15</button><small> Biblioteca · ${b.library?.moves.length??0} jugadas</small><h3>Llamada rápida</h3>${chalk(p)}</div>`;
    if(tab==='Pizarra'&&b.library){
      const list=b.library.moves.filter(m=>!m.archived);
      body=pick('focus','Entrenar en Jugadas',['General',...list.map(m=>m.name+(m.plans[b.active]?'':' · fuera de base'))],1+list.findIndex(m=>m.id===b.library.focus))+body;
    }
    body+=Object.entries(groups[tab]).map(([k,[label,...opts]])=>pick(k,label,opts,p[k])).join('');
    if(tab==='Formaciones')body+=formations(ctx,p,squad,name);
  }
  return `<div class="xv-editor">
   <div class="xv-grid coach-bar">
    ${pick('chapter','Instrucciones',sections,ctx.chapter)}
    ${selectPlan(b,i)}
    <button class="primary" data-action="coach-save" ${!dirty||!validBook(b)||ctx.blocked?'disabled':''}>${!c?'Activar':dirty?'Guardar':'Guardado'}</button>
   </div>
   ${!validBook(b)?'<small>Revisá dorsales repetidos de pase, señuelo y lineout.</small>':''}
   <div class="xv-grid">${body}</div>
   <div class="xv-grid plan-options">
    <strong class="xv-full">Plan ${letters[i]} · ${styles[p.style]}</strong>
    ${pick('active','Plan base',letters,b.active)}${pick('style','Aplicar plantilla',styles,p.style)}
    <small class="xv-full">La plantilla reemplaza el plan que editás. Personalizado conserva tus ajustes.</small>
    ${c?'<button data-action="coach-reset">Descartar cambios</button><button data-action="coach-clear">Desactivar y borrar planes</button>':''}
   </div>
  </div>`;
}
export function sideline(ctx,r,seen){
  const id=Number(ctx.club===r.f.awayTeamId),order=r.payload?.changes?.at(-1);
  const latest=r.phases?.findLast(p=>p.side===id&&p.at<=seen);
  if(!latest)return 'Esperando la primera posesión.';
  const active=letters[latest.index]+' · '+latest.reason;
  const pending=order&&(latest.period<order[0]||latest.period===order[0]&&latest.tick<order[1]);
  if(pending)return active+' · Orden pendiente.';
  if(order?.[4]){
    const phase=r.phases.findLast(p=>p.side===id&&p.request===order[4]&&p.at<=seen&&
      (p.period>order[0]||p.period===order[0]&&p.tick>=order[1]));
    return active+' · '+(phase?.response??'En espera')+(phase?.end<=seen&&phase.abort?' · '+phase.abort:'');
  }
  const recent=r.frames.slice(Math.max(0,seen-55),seen+1).map(f=>f.events[0]);
  const slow=recent.filter(e=>e.teamId===ctx.club&&e.type==='TURNOVER').length;
  const kicks=recent.filter(e=>e.teamId!==ctx.club&&e.type==='BOX_KICK').length;
  if(kicks>=2)return active+' · '+kicks+' cajones rivales recientes. Revisá el fondo.';
  if(slow>=2)return active+' · '+slow+' recuperaciones recientes. Revisá el apoyo.';
  return active+(latest.adaptation?' · Rival ajustó '+latest.adaptation.toLowerCase():'');
}
export function shoutState(r,tick){
  const last=r.payload?.changes?.at(-1);
  const half=r.selected===r.halfIndex?2:r.segment.period;
  const now=r.selected===r.halfIndex?0:tick??r.frames[r.seen]?.tick??0;
  const active=activeShout(last,half,now);
  if(!active)return last?.length===6&&half===last[0]&&now<last[1]?
    {text:shouts[last[5]][0]+' · En la próxima fase',index:last[5]}:
    {text:'Sin indicación activa',index:-1};
  const left=Math.ceil((last[1]+shoutTicks-now)/5);
  return {text:active[0]+' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),index:last[5]};
}
export function shoutPanel(r){
  const state=shoutState(r);
  return `<section class="orders"><h3>Gritos desde el banco</h3>
    <p>Próxima fase · 5 min o hasta el descanso · Un grito a la vez</p>
    <div class="order-status"><strong id="order-clock">${state.text}</strong><button data-action="shout" data-call="-1" ${state.index<0?'disabled':''}>Cancelar</button></div>
    <div class="order-grid">${shouts.map(([title,hint],i)=>`<button data-action="shout" data-call="${i}" aria-pressed="${state.index===i}">
      <b>${title}</b><small>${hint}</small></button>`).join('')}</div></section>`;
}
export function liveOrders(ctx,r){
  if(!ctx.view.coach||!r.live||r.review||r.selected===r.endIndex)return '';
  const b=ctx.view.coach.book;
  const last=r.payload.changes?.at(-1),index=last?.[3]===null?b.active:last?.[2]??b.active,p=last?.[3]??b.plans[index];
  const field=(key,name,opts,val)=>pick('during-'+key,name,opts,val).replace('data-coach','data-during');
  const fields=Object.entries(groups).filter(([k])=>k!=='Pizarra').map(([title,items])=>
    `<details><summary>${title}</summary>${Object.entries(items).map(([k,[label,...opts]])=>field(k,label,opts,p[k])).join('')}</details>`).join('');
  const jobs=p.jobs.map(([role],i)=>field('role'+i,'N.º '+(i+1),roleNames(i),role)).join('');
  const requests=(b.library?.moves??[]).filter(m=>m.plans[index]&&!m.archived);
  return `<p>Orden para la próxima fase. Tiene prioridad sobre las reglas situacionales.</p>
    <div class="xv-live">${b.plans.map((p,i)=>`<button data-action="live-plan" data-plan="${i}">${letters[i]} · ${styles[p.style]}</button>`).join('')}</div>
    <small>${last&&last[3]!==null?'Última orden · '+letters[r.payload.changes.at(-1)[2]]:'Plan base '+letters[b.active]+' · lectura situacional'}</small>
    ${last&&last[3]!==null?`<button data-action="cancel-order">Volver a reglas automáticas</button>`:''}
    ${requests.map(m=>`<button data-action="live-call" data-plan="${index}" data-move="${m.id}">Pedir · ${m.name}</button>`).join('')}
    <p id="sideline">${sideline(ctx,r,r.seen??-1)}</p>
    <details class="xv-direct"><summary>Ajustar ${letters[index]} para este partido</summary>${fields}
      <details><summary>Roles del XV</summary>${jobs}</details>
      <button data-action="live-adjust" data-plan="${index}">Aplicar ajustes</button>
    </details>`;
}

export function opponentReport(ctx,f){
 if(!f)return 'Sin rival pendiente.';
 const id=f.homeTeamId===ctx.club?f.awayTeamId:f.homeTeamId;
 const row=ctx.view.table.find(r=>r.teamId===id),obs=ctx.view.observations?.[id];
 if(!row?.played)return 'Todavía no hay resultados del rival esta temporada.';
 const pts=(row.pointsFor/row.played).toFixed(1);
 const data=obs?'Último registro · día '+obs.lastDay+' · confianza '+(obs.carries>200?'alta':obs.carries>70?'media':'baja')+'. '+observed(obs):'Sin registro de acciones individuales del rival.';
 const frequent=obs&&obs.kicks*6>obs.passes;
 const read=obs?frequent?'Uso frecuente del pie.':'Mayor continuidad por pase.':'La tabla sola no permite inferir un estilo.';
 const tip=obs?frequent?'Revisá la cobertura del fondo.':'Revisá la separación de tu línea.':'Observá las primeras salidas antes de ajustar la presión.';
 return `<strong>${row.played} PJ · ${pts} puntos a favor por partido</strong><p>${data}</p><p><b>Lectura del staff</b> · ${read}</p><p><b>Consejo</b> · ${tip}</p>`;
}
function observed(o){
 const rate=([won,total])=>total?won+'/'+total:'—';
 return `${o.passes} pases · ${o.kicks} patadas · ${o.subs} cambios · ${o.tackles} tackles. Acarreos en campo rival ${ratio(o.opponentHalf,o.carries)} y por las bandas ${ratio(o.wide,o.carries)}. Scrum propio ${rate(o.scrum)} · line propio ${rate(o.line)}. Ruck medio ${o.rucks?(o.ms/o.rucks/1000).toFixed(2)+' s':'sin registro'}.`;
}

const origins={RUCK:'Ruck',SCRUM:'Scrum',LINEOUT:'Lineout',QUICK_TAP:'Penal rápido',TURNOVER:'Recuperación',
 HIGH_BALL:'Patada recibida',RESTART:'Reinicio',MAUL:'Maul',INTERCEPTION:'Intercepción',QUICK_THROW:'Line rápido'};
const clock=p=>Math.floor((p.period-1)*40+p.clock/60000)+"′";
const ratio=(n,d)=>d?Math.round(n*100/d)+'%':'—';
const cell=(x,y)=>Math.min(4,Math.floor(x/2000))+5*Math.min(2,Math.floor(y/3334));
function map(cells){
 const top=Math.max(...cells,1);
 return `<svg class="xv-heat" viewBox="0 0 250 99" role="img" aria-label="Acarreos hacia la derecha por zona">${cells.map((n,i)=>
  `<rect x="${50*(i%5)}" y="${33*Math.floor(i/5)}" width="49" height="32" fill="#25b890" opacity="${.14+n/top*.65}"/>
   <text x="${50*(i%5)+25}" y="${33*Math.floor(i/5)+21}" text-anchor="middle" fill="white">${n}</text>`).join('')}</svg>`;
}
function positions(r,side){
 const halves=[1,2].map(period=>{
   const sums=Array.from({length:15},()=>[0,0,0]);
   for(const clip of r.segments??[]){
     if(clip.period!==period||!clip.samples)continue;
     for(let i=0;i<clip.samples.length;i+=5){
       const row=clip.samples[i];
       for(let j=0;j<15;j++){
         const k=7+(side*15+j)*3;
         if(row[k+2]&8192)continue;
         sums[j][0]+=row[k];sums[j][1]+=row[k+1];sums[j][2]++;
       }
     }
   }
   return sums;
 });
 const fmt=([x,y,n],p)=>!n?'—':(side===p?Math.round(x/n):100-Math.round(x/n))+' / '+Math.round(y/n);
 if(!halves[0].some(r=>r[2]))return '';
 return `<details><summary>Posición media por puesto</summary><small>Metros desde el ingoal propio y desde el lateral de referencia. Incluye detenciones y cambios.</small>
   <table><thead><tr><th>N.º</th><th>1T</th><th>2T</th></tr></thead><tbody>
   ${halves[0].map((a,j)=>`<tr><td>${j+1}</td><td>${fmt(a,0)}</td><td>${fmt(halves[1][j],1)}</td></tr>`).join('')}</tbody></table></details>`;
}
function interruption(reason){
 if(['Error de manos','Knock-on','Pase no recibido'].includes(reason))return 'Ejecución y recepción';
 if(['Condición no cumplida','Receptor no disponible','Distribución libre','Patada libre','Ventana vencida'].includes(reason))return 'Lectura y ventana';
 if(['Cambio','Cambio o tarjeta','Dorsal ausente','Ausencia o distancia'].includes(reason))return 'Disponibilidad';
 return 'Contacto, rival u otro corte';
}
export function analysis(r,archive,playerLabel=id=>id){
 if(!r.coaching||!r.phases?.length)return '';
 const {frames,phases}=r;
 const labels=['Local','Visitante'];
 const sides=labels.map((label,side)=>{
   const id=side?r.f.awayTeamId:r.f.homeTeamId;
   const slots=new Map(r.teams.find(team=>team.teamId===id).starters.map((p,i)=>[p.playerId??p,(p.position??i+1)-1]));
   const roles=new Map(),coach=r.coaching[side];
   const cells=Array(15).fill(0),lines=[0,0,0],rucks=[[],[]],points=[];
   let carries=0,territory=0,losses=0,penalties=0,ownLine=0,lineWins=0;
   const own=phases.filter(p=>p.side===side);
   const calls=own.filter(p=>p.route);
   const stops=new Map();
   for(const p of calls)if(p.abort){
     const kind=interruption(p.abort);
     stops.set(kind,(stops.get(kind)??0)+1);
   }
   const gaps=[0,1].map(i=>{
     const a=own.map(p=>p.gaps?.[i]).filter(Number.isFinite);
     if(!a.length)return '';
     return `<p>Pod ${i+1} · ${(a.reduce((v,x)=>v+x,0)/100/a.length).toFixed(1)} m en ${a.length} fases</p>`;
   }).join('');
   const plans=letters.map(()=>({att:0,breaks:0,def:0,conceded:0}));
   let n=-1;
   for(const [i,frame] of frames.entries()){
     const e=frame.events[0];
     while(n+1<phases.length&&phases[n+1].at<=i){
       const p=phases[++n];
       if(p.side===side)plans[p.index].att++;else plans[p.defence].def++;
     }
     const phase=phases[n];
     if(e.teamId===id&&e.type==='SUBSTITUTION'){
       slots.delete(e.actorIds[0]);
       slots.set(e.actorIds[1],e.position-1);
     }
     const actor=e.actorIds?.[0],slot=slots.get(actor);
     if(e.teamId===id&&slot!=null&&phase?.period===frame.period&&['PASS','CARRY','KICK','BOX_KICK','TACKLE','OFFLOAD'].includes(e.type)){
       const planIndex=phase.side===side?phase.index:phase.defence;
       const order=coach.changes.findLast(([h,t])=>h<phase.period||h===phase.period&&t<=phase.tick);
       const p=order?.[3]??coach.book.plans[planIndex];
       const role=roleNames(slot)[p.jobs[slot][0]];
       const key=actor+'/'+slot+'/'+role;
       if(!roles.has(key))roles.set(key,{actor,role,slot,pass:0,carry:0,tackle:0,kick:0});
       const counts=roles.get(key);
       const field=e.type==='CARRY'?'carry':e.type==='TACKLE'?'tackle':e.type.endsWith('KICK')?'kick':'pass';
       counts[field]++;
     }
     if(e.type==='LINE_BREAK'&&phase&&phase.period===frame.period){
       if(phase.side===side&&e.teamId===id)plans[phase.index].breaks++;
       if(phase.side!==side&&e.teamId!==id)plans[phase.defence].conceded++;
     }
     if(e.type==='TURNOVER'&&frame.priorTeamId===id)losses++;
     if(e.type==='LINEOUT'&&e.feed===id){
       ownLine++;if(e.teamId===id)lineWins++;
       const at=['FRONT','MIDDLE','BACK'].indexOf(e.line);if(at>=0)lines[at]++;
     }
     if(e.teamId!==id)continue;
     if(e.type==='CARRY'){
       const x=side===frame.period-1?frame.x:10000-frame.x;
       cells[cell(x,frame.y)]++;carries++;if(x>5000)territory++;
     }
     if(e.type==='INFRINGEMENT')penalties++;
     if(e.type==='RUCK'&&frame.recycleMs)rucks[frame.period-1].push([frame,frame.recycleMs]);
     if(e.type==='SCORE'){
       const p=phase?.side===side&&phase.period===frame.period?phase:null;
       const desc=e.kind==='CONVERSION'?'Conversión':e.kind==='PENALTY_GOAL'?'Penal':e.kind==='DROP_GOAL'?'Drop':
        p?letters[p.index]+' · '+(origins[p.source]??'Juego abierto'):'Pelota parada';
       const clip=r.moments.findIndex(m=>m.index===i);
       const text=clock({period:frame.period,clock:frame.clockMs})+' +'+e.points+' · '+desc;
       points.push(archive&&clip>=0?`<button data-action="xv-clip" data-clip="${clip}">${text}</button>`:`<p>${text}</p>`);
     }
   }
   const mean=a=>a.length?(a.reduce((s,[,v])=>s+v,0)/a.length/1000).toFixed(2)+' s':'—';
   const brief=plans.map((p,i)=>!p.att&&!p.def?'':`<p>${letters[i]} · ${p.breaks} quiebres en ${p.att} fases a favor. ${p.conceded} en ${p.def} en contra.</p>`).join('');
   const sent=calls.filter(p=>p.sent!=null).length,delivered=calls.filter(p=>p.delivered).length;
   const moves=calls.filter(p=>p.move);
   const log=[...new Set(moves.map(p=>p.move))].map(id=>{
     const seq=moves.filter(p=>p.move===id),steps=seq.flatMap(p=>p.steps);
     const sent=steps.filter(a=>a.sent!=null).length;
     const started=seq.filter(p=>p.started!=null);
     const controls=[['period','Tiempo','1T','2T'],['plan','Plan','A','B','C'],['zone','Zona','22 propios','Propio','Medio','22 rival'],['shirt','Dorsal',9,10,11,12,13,14,15]];
     const filter=controls.map(([k,label,...opts])=>`<select aria-label="${label}" data-filter-drill="${k}"><option value="">${label}</option>${opts.map((v,j)=>`<option value="${k==='shirt'?v:j}">${v}</option>`).join('')}</select>`).join('');
     return `<details class="drill-list"><summary>${seq[0].name} · v${seq[0].version} · ${started.filter(p=>p.finished&&!p.entry).length}/${started.length} completas</summary>
       <p>${seq.length} llamadas · ${started.length} inicios · ${steps.filter(s=>s.branch).length} variantes. Pases previstos ${steps.filter(a=>a.kind<4).length}, enviados ${sent}, recibidos ${steps.filter(a=>a.received!=null).length}.</p>
       <div class="xv-grid">${filter}</div><small data-sample>${seq.length} secuencias</small>
       ${seq.map(p=>{
         const end=p.end??p.at;
         const plays=frames.slice(p.at,end).map(f=>f.events[0].type);
         const metres=Math.round(((frames[end-1]?.x??p.startX)-p.startX)*(side===p.period-1?1:-1)/100);
         const label=clock(p)+' · '+(p.abort?interruption(p.abort)+' · '+p.abort:p.entry?'Desde el '+p.entry:p.finished?'Completa':'Interrumpida')+' · '+metres+' m'+(plays.includes('LINE_BREAK')?' · quiebre':'')+(plays.includes('TURNOVER')?' · pérdida':'')+(p.steps.some(s=>s.branch)?' · variante':'');
         const x=side===p.period-1?p.startX:10000-p.startX;
         const zone=x<=2200?0:x<4300?1:x>=7800?3:2;
         const filterKeys=`data-period="${p.period-1}" data-plan="${p.index}" data-zone="${zone}" data-shirt="${p.steps.flatMap(a=>[a.actor,a.to]).join(' ')}"`;
         const eps=plays.includes('RUCK')?' · continuidad':'';
         const chain=p.steps.map(a=>a.actor+(a.kind<4?'→'+a.to+(a.received!=null?' ✓':a.sent!=null?' ×':' ?'):['Amague','Conserva','Pie'][a.kind-4])).join(' · ');
         const text=label+eps+' '+chain;
         return `<div ${filterKeys}>${archive&&p.started!=null?`<button data-action="drill-clip" data-phase="${phases.indexOf(p)}">${text}</button>`:`<p>${text}</p>`}</div>`;
       }).join('')}</details>`;
   }).join('');
   return `<div class="xv-analysis"><h3>${label} · acarreos →</h3>${map(cells)}
    <p>${ratio(territory,carries)} terminaron en campo rival. ${losses} pérdidas por turnover · ${penalties} infracciones.</p>
    <p>Line propio ${lineWins}/${ownLine} · adelante, medio y atrás ${lines.join(' / ')}.</p>
    <details><summary>Ruck · 1T ${mean(rucks[0])} · 2T ${mean(rucks[1])}</summary>
      ${rucks.map((rows,h)=>`<p>${h+1}T · segundos en orden de salida</p><small>${rows.map(([,ms])=>(ms/1000).toFixed(1)).join(' · ')}</small>`).join('')}
    </details>
    <details><summary>Rendimiento por plan</summary>${brief}
      <p>Pizarra · ${calls.length} llamadas, ${sent} pases al receptor y ${delivered} recepciones (${ratio(delivered,calls)} de las llamadas). ${calls.filter(p=>p.abort).length} abortos registrados.</p>
      <small>${own.filter((p,i)=>!i||p.index!==own[i-1].index||p.reason!==own[i-1].reason).map(p=>clock(p)+' '+letters[p.index]+' · '+p.reason).join(' / ')}</small>
    </details>
    <details><summary>Acciones por jugador y rol</summary>
    <small>En fases registradas. Los pases incluyen descargas y las patadas incluyen reinicios.</small>
    ${[...roles.values()].sort((a,b)=>a.slot-b.slot).map(v=>`<p><b>${v.slot+1} · ${playerLabel(v.actor)}</b><br>${v.role} · ${v.pass} pases, ${v.carry} acarreos, ${v.tackle} tackles y ${v.kick} patadas.</p>`).join('')}</details>
    ${gaps?`<details><summary>Separación de los pods</summary>${gaps}<small>Distancia media entre compañeros al asignarse los grupos al inicio de cada fase.</small></details>`:''}
    ${stops.size?`<details><summary>Motivos de corte</summary>${[...stops].map(([reason,n])=>'<p>'+reason+' · '+n+'</p>').join('')}<small>Clasificación de lo observado. No atribuye responsabilidad a un jugador.</small></details>`:''}
    ${[...new Set(own.map(p=>p.adaptation).filter(Boolean))].map(v=>`<p>Ajuste rival · ${v} · ${own.filter(p=>p.adaptation===v).length} fases</p>`).join('')}${log}${positions(r,side)}
    <details><summary>Puntos y última fase</summary>${points.join('')||'Sin puntos'}</details></div>`;
 });
 return `<section class="panel"><h2>Lectura táctica</h2>${sides.join('')}</section>`;
}

import {book,preset,groups,styles,modules,contexts,personal,roleNames,shirt,trained,validBook} from '../match/strategy.mjs';
const letters=['A','B','C'];
const sections=['Ataque','Defensa','Roles','Pie','Formaciones','Pizarra','Situaciones','Familiaridad','Rival'];
const pick=(key,name,opts,i)=>`<label class="field">${name}<select id="xv-${key}" data-coach="${key}">${opts.map((v,j)=>`<option value="${j}" ${j===i?'selected':''}>${v}</option>`).join('')}</select></label>`;
const selectPlan=(b,i)=>pick('edit','Editar',b.plans.map((p,j)=>letters[j]+' · '+styles[p.style]),i);
export function resetCoach(ctx){
  ctx.coachDraft=structuredClone(ctx.view.coach?.book??book());
  ctx.edit=ctx.coachDraft.active;
  ctx.chapter=ctx.job=ctx.study=0;
}
export function adjust(ctx,key,n){
  const b=ctx.coachDraft,p=b.plans[ctx.edit];
  if(['edit','job','chapter','study'].includes(key))ctx[key]=n;
  else if(key==='active')b.active=n;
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
  return pick('study','Táctica · Plan '+letters[i],modules.map((m,j)=>m+' · '+c.practice[i][j]+'%'),ctx.study);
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
  const xv=Array.from({length:15},(_,k)=>squad.find(q=>q.playerId===ctx.lineup?.starters[k])??squad.find(q=>q.position===k+1));
  return pick('job','Camiseta',xv.map((q,k)=>(k+1)+' · '+(q?name(q.playerId):'Vacante')),i)+pick('job0','Rol',opts,j[0])+
   `<small class="xv-full">${skillName[skill]} del titular · ${xv[i]?.attributes[skill]??'–'}/20. El reemplazo hereda el rol del puesto.</small>`+
   personal.map((label,k)=>pick('job'+(k+1),label,['Menos','Normal','Más'],j[k+1])).join('');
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
    body=modules.map((m,j)=>`<label>${m} · ${r[j]}%<progress max="100" value="${r[j]}"></progress></label>`).join('')+
      '<small class="xv-full">Cada sesión trabaja un módulo del plan base. Cambiar instrucciones reduce la coordinación del módulo editado.</small>';
  }else if(tab==='Rival')body=`<div class="xv-full">${scout}</div>`;
  else {
    if(tab==='Pizarra')body=`<div class="xv-full">${chalk(p)}</div>`;
    body+=Object.entries(groups[tab]).map(([k,[label,...opts]])=>pick(k,label,opts,p[k])).join('');
  }
  return `<div class="xv-editor">
   <div class="actions"><button class="primary" data-action="coach-save" ${!dirty||!validBook(b)||ctx.blocked?'disabled':''}>${!c?'Activar planes':dirty?'Guardar cambios':'Guardado'}</button>
   ${c?'<button data-action="coach-reset">Descartar</button>':''}
   <small>${!validBook(b)?'Elegí dorsales distintos para receptor y señuelo.':dirty?'Borrador · guardá antes de jugar':'Plan base '+letters[b.active]}</small></div>
   <div class="xv-grid">
    ${selectPlan(b,i)}${pick('active','Plan base',letters,b.active)}
    ${pick('chapter','Módulo',sections,ctx.chapter)}${pick('style','Aplicar plantilla',styles,p.style)}
    <small class="xv-full">Una plantilla reemplaza el plan que editás. Personalizado conserva tus ajustes.</small>
    ${body}
   </div>${c?'<button data-action="coach-clear">Desactivar y borrar planes</button>':''}
  </div>`;
}
export function liveOrders(ctx,r){
  if(!ctx.view.coach||!r.live||r.review||r.selected===r.endIndex)return '';
  const b=ctx.view.coach.book;
  const last=r.payload.changes?.at(-1),index=last?.[2]??b.active,p=last?.[3]??b.plans[index];
  const field=(key,name,opts,val)=>pick('during-'+key,name,opts,val).replace('data-coach','data-during');
  const fields=Object.entries(groups).filter(([k])=>k!=='Pizarra').map(([title,items])=>
    `<details><summary>${title}</summary>${Object.entries(items).map(([k,[label,...opts]])=>field(k,label,opts,p[k])).join('')}</details>`).join('');
  const jobs=p.jobs.map(([role],i)=>field('role'+i,'N.º '+(i+1),roleNames(i),role)).join('');
  return `<p>Orden para la próxima fase. Tiene prioridad sobre las reglas situacionales.</p>
    <div class="xv-live">${b.plans.map((p,i)=>`<button data-action="live-plan" data-plan="${i}">${letters[i]} · ${styles[p.style]}</button>`).join('')}</div>
    <small>${r.payload.changes?.length?'Última orden · '+letters[r.payload.changes.at(-1)[2]]:'Plan base '+letters[b.active]+' · lectura situacional'}</small>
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
 const data=obs?observed(obs):'Sin registro de acciones individuales del rival.';
 const frequent=obs&&obs.kicks*6>obs.passes;
 const read=obs?frequent?'Uso frecuente del pie.':'Mayor continuidad por pase.':'La tabla sola no permite inferir un estilo.';
 const tip=obs?frequent?'Revisá la cobertura del fondo.':'Revisá la separación de tu línea.':'Observá las primeras salidas antes de ajustar la presión.';
 return `<strong>${row.played} PJ · ${pts} puntos a favor por partido</strong><p>${data}</p><p><b>Lectura del staff</b> · ${read}</p><p><b>Consejo</b> · ${tip}</p>`;
}
function observed(o){
 const rate=([won,total])=>total?won+'/'+total:'—';
 return `${o.passes} pases · ${o.kicks} patadas · ${o.subs} cambios. Scrum propio ${rate(o.scrum)} · line propio ${rate(o.line)}. Ruck medio ${o.rucks?(o.ms/o.rucks/1000).toFixed(2)+' s':'sin registro'}.`;
}

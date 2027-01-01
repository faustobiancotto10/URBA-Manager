import {archiveNotes} from './club-media.mjs';
import {urbaForm} from '../competition/urba-ratings.mjs';
import {portrait} from './portraits.mjs';
// Shared desk helpers keep player labels, club crests and navigation consistent.
export function community({esc,btn,nav,playerName,crest,section,date}){
 const person=pid=>esc(playerName(pid));
 const arrow=n=>n>0?'↑':n<0?'↓':'→';
 const band=m=>m<30?'Muy baja':m<55?'Baja':m<80?'Estable':'Alta';
 const control=(ctx,label,op,key,value=0,style='')=>btn(ctx,label,'life',`data-op="${op}" data-key="${esc(key)}" data-value="${value}"`,style);
 function distribution(ctx){
  const l=ctx.view.life;if(!l)return '';
  const all=Object.values(l.people);
  return nav(ctx,`<b>${l.mean}% ${arrow(l.trend)} · Vestuario</b> ${['Muy baja','Baja','Estable','Alta'].map(t=>t+' '+all.filter(x=>band(x.m)===t).length).join(' · ')}`,'Vestuario','morale-strip');
 }
 function personal(ctx,pid){
  const l=ctx.view.life,h=l?.people[pid];if(!h)return '';
  const rows=h.practices.length?h.practices:h.last??[];
  const options={talk:'Charla',plan:'Adaptar horarios',rest:'Descanso justificado',follow:'Seguimiento',integrate:'Integrar al grupo'};
  return `<h3>Motivación · ${h.m}% ${arrow(h.delta)} · ${band(h.m)}</h3>
   <p>Unión ${l.union}% · Influencia ${l.leadership}% · Resultados ${l.results}% · Ajuste personal ${h.adjustment??0}</p>
   <p>Arraigo ${h.roots}% · Liderazgo ${h.lead}% · Prioridad ${h.priority} · Carga externa ${h.load}% · Disponibilidad ${h.availability}</p>
   ${h.until>=l.week?'<p>'+h.duty+' hasta dentro de '+(1+h.until-l.week)+' semana(s)</p>':''}
   <p>${h.practices.length?'Esta semana':'Última semana con prácticas'} · ${rows.length?rows.filter(r=>r[1]).length+' de '+rows.length+' asistencias':'Sin prácticas registradas'}</p>
   ${rows.map(([when,m,reason])=>`<small>${date(when)} · ${m?m+' min':reason}</small>`).join(' / ')}
   ${h.record?.length?`<details><summary>Prácticas de la temporada</summary>${h.record.slice().reverse().map(([d,m,r])=>'<p>'+date(d)+' · '+(m?m+' min':r)+'</p>').join('')}</details>`:''}
   <div class="actions">${h.cooldown>l.week?'Nueva intervención en '+(h.cooldown-l.week)+' semana(s)':Object.entries(options).map(([op,label])=>control(ctx,label,op,pid)).join('')}
   ${l.captain===pid?'Capitán':l.cooldown>l.week?'Capitanía en adaptación':control(ctx,'Dar la cinta','captain',pid)}</div>
   <small>La charla acompaña dos semanas. Adaptar libera horarios habituales por dos semanas y el descanso exime de las prácticas restantes. El seguimiento dura tres semanas. Integrar mejora el arraigo.</small>`;
 }
 const guidance={
  Formación:'La dirección propone dos duplas ad honorem. Los externos llegan con más experiencia y pueden seguir a sus hijos. Los del club necesitan formación.',
  Renovación:'Acompañar a los entrenadores mejora sus chances de renovar y les da formación. Primera recibe menos atención.',
  Sucesión:'El capitán atraviesa un momento difícil. El subcapitán puede tomar su lugar. El cambio requiere adaptación.',
  Casamiento:'Pidió ajustar las prácticas de esta semana por su casamiento. El acuerdo es privado y termina la próxima semana.',
  Paternidad:'Fue padre y quiere organizar la vuelta. Podés adaptar las prácticas o darle esta semana libre.',
  Mudanza:'Una mudanza le complica los entrenamientos de esta semana. Pueden adaptar el plan o acordar un descanso.',
  Liderazgo:'El capitán quiere reunir al plantel para acompañar a los más jóvenes. La charla puede mejorar la unión del grupo.',
  Desacuerdo:'El jugador cuestiona su lugar. Respaldarlo tensiona al grupo. La mediación se revisará en dos semanas.',
  Disponibilidad:'Una obligación personal coincide con las prácticas. Podés reorganizar horarios o liberar al jugador esta semana.',
  Exámenes:'Semana de exámenes. Reprogramar permite practicar. Descansar sacrifica preparación.',
  Asistencia:'Acumula ausencias en semanas consecutivas. Revisá en su ficha el motivo de cada falta.',
  Interés:'Consulta privada por su nivel y proyección. Una charla temprana puede reforzar el vínculo antes de que llegue la propuesta.',
  Propuesta:'La decisión es del jugador. Ofrecer protagonismo exige 80 minutos en tres fechas si se queda. El proyecto requiere dedicarle atención del grupo.'
 };
 function decision(ctx,x){
  const isGroup=['Formación','Renovación'].includes(x.kind);
  return `<article class="panel choice"><span class="eyebrow">${x.kind} · vence ${date(x.deadline)}</span>
   <h2>${isGroup?x.subject:person(x.subject)} ${x.dest?' · '+esc(x.dest.region):''}</h2>
   <p>${guidance[x.kind]}</p><div class="alternatives">${x.options.map((label,i)=>{
    const pair=x.pairs?.[i];
    return `<div>${pair?pair.map(p=>`<p><b>${esc(p.name)}</b> · ${p.specialty}<br>${p.years} años · ${p.hours} h/sem · nivel ${p.skills.youth}/20 → ${p.ceiling}<br>Arraigo ${p.roots}% · ${p.child?'hijo en '+p.child+' · ':''}${p.horizon} año(s) · renovación ${p.renewal}%</p>`).join(''):''}${control(ctx,label,'answer',x.uid,i,pair?'primary':'')}</div>`;
   }).join('')}</div></article>`;
 }
 function dressing(ctx){
  const l=ctx.view.life;
  const player=pid=>btn(ctx,portrait(pid,ctx.club)+person(pid),'profile',`data-player="${esc(pid)}"`,'player-link');
  const list=Object.entries(l.people).sort((a,b)=>a[1].m-b[1].m);
  const needs=list.filter(([,h])=>h.m<55||h.delta<=-3);
  const absences=l.pending.filter(x=>x.kind==='Asistencia');
  const decisions=l.pending.filter(x=>x.kind!=='Asistencia').sort((a,b)=>a.deadline.localeCompare(b.deadline));
  const trend=n=>n===0?'Sin cambios':(n>0?'+':'')+String(n).replace('.',',')+' pts';
  const gauge=(name,n)=>`<div class="mood-stat"><span>${name}</span><b>${n}%</b><i style="--fill:${n}%"></i></div>`;
  const leader=(name,id)=>`<div class="leader-row"><small>${name}</small>${player(id)}<b>${l.people[id].m}%</b></div>`;
  const watch=needs.length?section('Para conversar',needs.map(([pid,h])=>
   `<div class="leader-row"><small>${h.m<55?'Baja':'En caída'}</small>${player(pid)} <b>${h.m}% ${arrow(h.delta)}</b></div>`).join('')):'';
  const attendance=absences.length?section('Asistencia · '+absences.length,`<small>Dos semanas sin entrenar. Tocá el nombre para ver su ficha.</small>`+
   absences.map(x=>{
    const h=l.people[x.subject],reason=h.last?.find(row=>!row[1])?.[2]??'Sin asistencia';
    return `<div class="attendance-case"><div>${player(x.subject)} <small>${esc(reason)} · vence ${date(x.deadline)}</small></div>
     <div class="actions">${x.options.map((label,i)=>control(ctx,label,'answer',x.uid,i)).join('')}</div></div>`;
   }).join('')):'';
  return `<div class="club-life">
   <div><section class="panel spirit">
    <div class="mood-total"><div><small>Motivación · Primera</small><h2>${l.mean}% <span>${band(l.mean)}</span></h2></div>
     <span>${arrow(l.trend)} ${trend(l.trend)}</span></div>
    <div class="mood-grid">${gauge('Unión',l.union)}${gauge('Liderazgo',l.leadership)}${gauge('Resultados',l.results)}</div>
    ${leader('Capitán',l.captain)}${leader('Subcapitán',l.vice)}
    <details><summary>Unión en juveniles</summary><div class="mood-grid">${Object.entries(l.youth).map(([k,v])=>gauge(k,v)).join('')}</div></details>
    <div class="actions">${nav(ctx,'Ver plantel','Plantel')} ${nav(ctx,'Staff','Staff')}</div>
   </section>
   ${section('Historial',l.history.slice().reverse().map(x=>`<p>${date(x.date)} · ${x.kind} · ${x.subject.startsWith('M')?esc(x.subject):person(x.subject)}<br><b>${esc(x.choice)}</b> ${x.expired?'· venció':''} ${esc(x.result)}</p>`).join('')||'Sin decisiones todavía.')}
   </div><div><div class="case-count">Decisiones pendientes <b>${l.pending.length}</b></div>
   ${attendance}${decisions.map(x=>decision(ctx,x)).join('')}${!l.pending.length?section('Al día','No quedan decisiones pendientes para esta fecha.'):''}
   ${watch}
   ${section('Movimientos',l.exits.map(x=>`<p>${person(x.pid)} · ${x.dest.region} · próxima pretemporada</p>`).join('')+l.archive.map(x=>`<p>${person(x.pid)} · ${date(x.date)} · ${x.dest.region} · puesto ${x.position} · ${x.games} PJ · ${x.minutes} min en su última temporada</p>`).join('')||'Sin salidas confirmadas.')}
   </div></div>`;
 }
 const headline=a=>esc(a.title.replace('[nombre]',a.player?playerName(a.player):''));
 const byDate=(a,b)=>b.date.localeCompare(a.date)||b.relevance-a.relevance;
 const card=(ctx,a,style='bulletin')=>btn(ctx,`${crest(a.teams[0],'tiny')}<span><small>${a.read?'':'● NUEVA · '}${a.type} · ${date(a.date)}</small><b>${headline(a)}</b>${style==='notice press-link'?'':esc(a.deck)}</span>`,'article',`data-id="${esc(a.articleId)}"`,style);
 function latest(ctx){
  const articles=ctx.view.life?.articles;
  if(!articles?.length)return '';
  // Reserve space for results even when a new batch of previews arrives.
  const sorted=articles.slice().sort(byDate);
  const results=sorted.filter(a=>a.type==='URBA').slice(0,7);
  const previews=sorted.filter(a=>a.type==='Previa').slice(0,7);
  const local=sorted.filter(a=>!['URBA','Previa'].includes(a.type)).slice(0,3);
  const feed=[...results,...previews,...local].sort(byDate);
  const lead=results.find(a=>a.relevance>=7);
  if(lead&&Date.parse(feed[0].date)-Date.parse(lead.date)<=3*86400000){
   feed.splice(feed.indexOf(lead),1);feed.unshift(lead);
  }
  const move=(step,label)=>btn(ctx,step<0?'‹':'›','slide',`data-step="${step}" aria-label="${label}"`,'front-arrow');
  return `<section class="front-news" aria-label="Noticias del Top 14">
    <div class="front-tools">${btn(ctx,'Noticias ›','tab','data-tab="Noticias" aria-label="Ver todas las noticias"','front-title')}
    ${move(-1,'Noticia anterior')}<small aria-live="polite">1 / ${feed.length}</small>${move(1,'Noticia siguiente')}</div>
    <div class="press-slider" tabindex="0">${feed.map(a=>btn(ctx,
      `<span class="front-clubs">${a.teams.map(id=>crest(id)).join('')}<small>${a.read?'':'● '}${a.type} · ${date(a.date)}</small></span>
      <b>${headline(a)}</b><span class="front-deck">${esc(a.deck)}</span>`,
      'article',`data-id="${esc(a.articleId)}"`,'front-story')).join('')}</div></section>`;
 }
 // Compose from immutable public seasons and the article's own score.
 // Never enrich an old preview with standings or results from the future.
 function background(ctx,a){
  if(!['Previa','URBA'].includes(a.type)||a.teams.length!==2)return '';
  const [home,away]=a.teams,score=a.score;
  const name=id=>esc(ctx.view.clubs.find(c=>c.teamId===id)?.name??id);
  const rows=a.teams.map(id=>urbaForm(id).find(r=>r[0]===2026));
  const picked=score&&score[away]>score[home]?away:score?home:away;
  const note=archiveNotes[picked.slice(5,-6)];
  if(!note||rows.some(r=>!r||!r[4]))return '';
  const same=rows[0][1]===rows[1][1];
  const margin=Math.abs((score?.[home]??0)-(score?.[away]??0));
  const report=score&&margin?margin<=3?'La diferencia final fue de apenas '+margin+(margin===1?' punto.':' puntos.')+' Un penal valía al menos el empate.':
    margin<=7?'El partido se definió por un margen de un try convertido o menos.':
    'La diferencia final fue de '+margin+' puntos, más de una anotación completa.':'';
  const line=([year,league,,pos,g,w,d,forPts,against],i)=>
   name(a.teams[i])+' terminó '+pos+'º en la fase regular, con '+w+' triunfos en '+g+' fechas y un saldo de '+(forPts-against>0?'+':'')+(forPts-against)+' puntos.';
  return `<p>${report}</p><h3>Archivo real · 2026</h3><p>${esc(note[0])}</p>
    <p>${same?'':'Ese año compitieron en divisiones distintas. '}${rows.map(line).join(' ')}</p>
    <small><a href="${note[1]}" target="_blank" rel="noopener noreferrer">Leer antecedente ↗</a> · Tablas URBA ${[...new Set(rows.map(r=>r[1]))].join(' / ')}</small>`;
 }
 function press(ctx){
  const l=ctx.view.life,filter=ctx.pressFilter??'Todas';
  const opened=l.articles.find(a=>a.articleId===ctx.article);
  if(opened)return `<article class="panel reading">${btn(ctx,'‹ Noticias','news-back')}
   <div class="press-image">${opened.teams.map(id=>crest(id)).join('')}<span>${opened.type} · ${date(opened.date)}</span></div>
   <h1>${opened.player?portrait(opened.player,opened.teams[0]):''}${headline(opened)}</h1><h3>${esc(opened.deck)}</h3>
   <p>${esc(opened.body.replace('[nombre]',opened.player?playerName(opened.player):''))}</p>
   ${background(ctx,opened)}<small>Partida simulada · ${opened.type==='Historia'?'Archivo de la temporada':['URBA','Previa'].includes(opened.type)?'Redacción del Top 14':'Redacción del club'}</small></article>`;
  const articles=l.articles.filter(a=>filter==='Todas'||(filter==='Mi club'?a.teams.includes(ctx.club):filter==='URBA'?['URBA','Previa'].includes(a.type):a.type===filter)).sort(byDate);
  const max=(ctx.pressPage??1)*24;
  const featured=articles.slice(0,16).sort((a,b)=>b.relevance-a.relevance).slice(0,5);
  return `<div class="press"><div class="press-tools">${['Todas','Mi club','URBA','Juveniles','Lesiones','Mercado','Historia'].map(k=>btn(ctx,k,'news-filter',`data-filter="${k}" aria-pressed="${k===filter}"`)).join('')}</div>
  ${!articles.length?'<p>Sin noticias en esta sección.</p>':`
  <div class="press-grid"><div><div class="press-tools"><b>Destacadas</b>${btn(ctx,'‹','slide','data-step="-1" aria-label="Anterior"')}${btn(ctx,'›','slide','data-step="1" aria-label="Siguiente"')}</div>
  <div class="press-slider">${featured.map(a=>card(ctx,a,'bulletin lead-story')).join('')}</div></div>
  <div class="archive"><h2>Archivo · ${articles.filter(a=>!a.read).length} sin leer</h2>${articles.slice(0,max).map(a=>card(ctx,a)).join('')}
  ${max<articles.length?btn(ctx,'Ver anteriores','news-more'):''}</div></div>`}</div>`;
 }
 return {press,dressing,personal,distribution,latest,arrow};
}

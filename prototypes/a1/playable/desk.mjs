import {knockoutFixture,priorRanks} from '../competition/playoffs.mjs';
import {top14Table} from '../competition/season.mjs';
import {portrait,coachBadge,editorDT} from './portraits.mjs';
import {adaptation,coversFor} from '../players/positions.mjs';
import {treasury} from './treasury.mjs';
import {gyms} from '../club/business.mjs';
import {grade} from '../players/ratings.mjs';
import {modules} from '../match/strategy.mjs';
import {editor,lesson,liveOrders,shoutPanel,opponentReport,analysis} from './coaching.mjs';
import {styleOf} from '../players/rugby-profile.mjs';
import {urbaForm,urbaRating} from '../competition/urba-ratings.mjs';
import {squads,squadPlayers} from '../competition/top14-squads.mjs';
import {realTeamId} from '../competition/catalog.mjs';
import {directorFor,directorKey,clubMedia,clubFigures,documentedPlayers} from './club-media.mjs';
import {pitchMarkup} from './pitch.mjs';
import {realClubs, directorySource, fixtureSource, officialRounds} from './reference.mjs';
import {ACADEMY_LEVELS,academyName} from '../players/academy.mjs';
import {matchClock,replayCue,replayScores,benchLocked,canBrowse} from './replay.mjs';
import {youthPaths} from '../players/academy-league.mjs';
import {ARS_PER_UNIT,financeOptions} from '../club/finances.mjs';

export const positions = [
  '', 'Pilar izquierdo', 'Hooker', 'Pilar derecho', 'Segunda línea', 'Segunda línea',
  'Ala ciego', 'Ala abierto', 'Octavo', 'Medio scrum', 'Apertura', 'Wing izquierdo',
  'Primer centro', 'Segundo centro', 'Wing derecho', 'Fullback'
];
export const tacticLabels = {
  balanced: ['Equilibrio', 'Dos tríos interiores y forwards en las puntas. Alterná continuidad y patada.'],
  territory: ['Territorio', 'Jugá con dos tríos y priorizá las salidas al espacio o el cajón desde el ruck.'],
  carries: ['Juego cercano', 'Priorizá el avance corto y la disputa del ruck.'],
  wide: ['Juego abierto', 'Buscá el 2-4-2 si hay ancho. El wing ciego puede entrar por dentro y el 15 sumarse desde el fondo.']
};
const namePool = ['Simón','Nicolás','Lautaro','Benjamín','Ramiro','Facundo','Valentín','Ignacio','Tomás','Juan','Enzo','Mateo','Dante','Pedro','Julián','Bruno','Marcos','Lisandro','Manuel','Santiago','Martín','Joaquín','Emilio'];
export const penaltyLabels={AUTO:'Decide el capitán',GOAL:'A los palos si está a tiro',TOUCH:'Al touch y lineout',TAP:'Jugar rápido',SCRUM:'Pedir scrum',FIELD:'Patear al campo',LINEOUT:'Repetir lineout si corresponde'};
export const redCardLabels={
  PERMANENT:'Roja definitiva',
  RED_20_MIN:'Reemplazo a los 20 min'
};
const academyFocuses={SKILLS:'Pase y patadas',DEFENSE:'Defensa y tackle',CONTACT:'Contacto y ruck'};
const surnamePool = ['Quiroga','Almada','Aguirre','Ríos','Paz','Funes','Salvatierra','Roldán','Costa','Ibarra','Crespo','Acosta','Pereyra','Correa','Núñez','Beltrán','Montes','Ferrer','Roca','Bravo','Ponce','Olmedo','Aranda'];

import {community} from './community.mjs';
import {staffScreen,trainingScreen} from './camp.mjs';
export function playerName(id) {
  const replacement=/-reserva-(\d+)-(\d+)$/.exec(id);
  if(replacement)return namePool[(+replacement[2]+ +replacement[1])%23]+' '+surnamePool[(+replacement[2]*7+ +replacement[1])%23];
  if(squadPlayers[id]?.name)return squadPlayers[id].name;
  if(documentedPlayers[id])return documentedPlayers[id].name;
  const juvenile=academyName(id);
  if(juvenile)return juvenile;
  const parts=/^(.+-first)-[px](\d+)$/.exec(id);
  if(!parts)return id;
  const club=num(parts[1]), player=Number(parts[2]);
  return namePool[(player+club*5)%23]+' '+surnamePool[(player*7+club*3)%23];
}

export const attributeLabels = {carry:'Acarreo',defense:'Defensa',passing:'Pase',goalKicking:'Patada a palos',kicking:'Patada táctica',ruck:'Ruck'};
export const focusLabels = {DEFENSE:'Defensa colectiva',SCRUM:'Scrum · forwards',SKILLS:'Destrezas · backs',RECOVERY:'Recuperación'};
const availabilityLabels = {AVAILABLE:'Disponible',PARTIAL:'Disponibilidad parcial',UNAVAILABLE:'No disponible'};
export const sections = [
  ['Inicio','home'],['Bandeja','mail'],['Plantel','people'],['Táctica','target'],['Entrenamiento','pulse'],['Calendario','calendar'],
  ['Competencias','trophy'],['Captación','search'],['Juveniles','flag'],['Staff','staff'],['Vestuario','room'],['Noticias','paper'],
  ['Club','shield'],['Socios','members'],['Instalaciones','stadium'],['Finanzas','wallet'],['Centro de datos','chart'],['Configuración','settings']
];
const paths = {
 room:'M3 7l5-4q4 5 8 0l5 4-3 4-2-1v11H8V10l-2 1z',
 paper:'M2 4h16v16H4q-2 0-2-2z M18 8h4v10q0 2-2 2h-2 M6 8h8M6 12h3v4H6zM12 12h2M12 16h2',
 members:'M2 5h20v14H2z M15 10h4 M15 14h4 M5 16c0-4 7-4 7 0 M8.5 12a2 2 0 1 0 0-4 2 2 0 1 0 0 4',
 mail:'M2 5h20v14H2z M2 6l10 8L22 6',
 bell:'M3 17h18l-2-3V9a7 7 0 0 0-14 0v5z M9 20q3 4 6 0',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10 M7 4h4v4H7z M13 10h4v4h-4z M7 16h4v4H7z',
 staff:'M6 4h12v17H6z M9 3h6v3H9z M9 11h6 M9 15h4',
 plus:'M4 12h16M12 4v16',
 play:'M7 4l12 8L7 20z',
 folder:'M2 5h8l3 3h9l-3 12H3z M3 11h18',
 save:'M3 3h14l4 4v14H3z M7 3v6h9V3M7 21v-8h10v8',
 screen:'M3 9V4h6M15 4h6v5M3 15v5h6M15 20h6v-5',

 home:'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',
 people:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M21 21v-2a4 4 0 0 0-3-4 M17 3a4 4 0 0 1 0 8',
 target:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 12l8-8',
 pulse:'M2 12h5l3-7 4 14 3-7h5',
 calendar:'M4 6h16v15H4z M8 3v5 M16 3v5 M4 10h16',
 trophy:'M8 3h8v7a4 4 0 1 1-8 0z M8 5H4v3a4 4 0 0 0 4 4 M16 5h4v3a4 4 0 0 1-4 4 M12 14v6 M7 21h10',
 search:'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M15 15l6 6',
 flag:'M4 22V3c8-5 8 5 16 0v11c-8 5-8-5-16 0',
 shield:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M12 7v9',
 stadium:'M3 21h18 M4 21V9h16v12 M4 9l8-6 8 6 M9 21v-7h6v7',
 wallet:'M3 5h17v15H3z M15 10h7v5h-7z M17.5 12.5h.01',
 chart:'M3 3v18h18 M7 16l4-5 4 2 5-6',
 menu:'M3 6h18 M3 12h18 M3 18h18',
 arrow:'M5 12h14 M13 6l6 6-6 6',
 chev:'M4 6l6 6-6 6 M12 6l6 6-6 6',
 clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
 exit:'M9 21H3V3h6 M8 12h13 M16 7l5 5-5 5'
};
export const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
export const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formats = new Intl.DateTimeFormat('es-AR',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
export const date = value => formats.format(new Date(value+'T12:00:00Z'));
const realIds = realClubs.map((_,index)=>realTeamId(index));
const num = id => id?.startsWith('urba-')?realIds.indexOf(id)+1:Number(id?.match(/club-(\d+)/)?.[1])||0;
const palette = ['sky','gold','mint','violet'];
const tag = id => palette[(num(id)-1)%palette.length]??'sky';
const initial = id => String(num(id)).padStart(2,'0');
const pct = x => Math.round(x*100)+'%';
const team = (ctx,id) => ctx.view.clubs.find(c=>c.teamId===id);
const teamName = (ctx,id) => team(ctx,id)?.name??id;
const opp = (f,id) => f.homeTeamId===id?f.awayTeamId:f.homeTeamId;
const mine = (f,id) => f.homeTeamId===id||f.awayTeamId===id;
const result = (ctx,f) => ctx.view.results.find(r=>r.fixtureId===f.fixtureId);
const crest = (id,size='') => {
  const media=clubMedia[id];
  if(media)return `<span class="real-crest ${size} ${media.crestClass??''}" aria-hidden="true"><b>${media.short}</b><img src="${esc(media.crest)}" alt="" referrerpolicy="no-referrer"></span>`;
  return `<span class="crest ${tag(id)} ${size}" aria-hidden="true"><b>${initial(id)}</b></span>`;
};
export const injuryLength=injury=>injury.days===1?'Solo este partido':injury.days+' días';
const playerStatus=p=>p.injury?`${p.injury.kind} · ${p.injury.days===1?'Solo este partido':'vuelve el '+date(p.injury.returnDate)}`:availabilityLabels[p.availability.availability];
const available = p => p.availability.availability==='AVAILABLE';
const mean = vector => Object.values(vector).reduce((a,b)=>a+b,0)/Object.keys(vector).length;
const section = (title,html,classes='') => `<section class="panel ${classes}"><h2>${title}</h2>${html}</section>`;
const label = (label, value) => `<div class="metric"><strong>${esc(value)}</strong><span>${esc(label)}</span></div>`;
const btn = (ctx,label,action,attrs='',style='') => `<button type="button" class="${style}" data-action="${action}" ${attrs}${ctx.busy?' disabled':''}>${label}</button>`;
const nav = (ctx,label,target,style='text-button') => btn(ctx,label,'tab',`data-tab="${target}"`,style);
const {press,dressing,personal,distribution,latest,arrow}=community({esc,btn,nav,playerName,crest,section,date});
const jump = (ctx,f,label,action='report') => btn(ctx,label,action,`data-fixture="${esc(f.fixtureId)}"`,'subtle');

export function status(ctx) {
  const {view,club}=ctx;
  if(view.cup){
    const current=view.fixtures.filter(f=>f.stage&&f.status==='PENDING').slice(0,1);
    const own=current.find(f=>mine(f,club));
    return {finished:!current.length,knockout:true,stage:current[0]?.label??'Campeón definido',
      round:current[0]?.round??29,current,future:own,pending:current,own,training:[],closeDay:null};
  }
  const index=view.matchDays.findIndex(day=>day+1>view.day);
  const finished=index<0;
  const round=finished?view.roundCount:index+1;
  const matchDay=view.matchDays[round-1];
  const current=view.fixtures.filter(f=>f.round===round);
  const future=view.fixtures.find(f=>f.status==='PENDING'&&mine(f,club));
  const pending=finished?[]:current.filter(f=>f.status==='PENDING');
  const own=pending.find(f=>mine(f,club));
  const plan=view.staff?.week;
  const training=finished?[]:plan?Array.from({length:4-plan.done},(_,i)=>plan.start+plan.done+i+1):[matchDay-4,matchDay-2].filter(day=>day>view.day);
  return {finished,round,current,future,pending,own,training,closeDay:matchDay+1};
}

export function shell(ctx) {
  if(!ctx.view)return welcome(ctx);
  if(!ctx.club)return claim(ctx);
  const {view,club}=ctx, info=status(ctx);
  const expanded=ctx.menu??!ctx.compact;
  const sidebar=sections.filter(([name])=>(name!=='Socios'||view.finances?.clubs)&&(view.life||!['Vestuario','Noticias'].includes(name))).map(([text,key,planned])=>planned
    ? `<span class="nav-link planned" title="En desarrollo">${icon(key)}<span>${text}</span><span class="planned-dot" aria-label="En desarrollo">·</span></span>`
    : btn(ctx,icon(key)+'<span>'+text+'</span>'+((text==='Noticias'&&view.life.articles.some(a=>!a.read)||text==='Vestuario'&&view.life.pending.length)?'<i class="news-dot"></i>':''),'tab',`data-tab="${text}" aria-label="${text}" title="${text}" ${ctx.tab===text?'aria-current="page"':''}`,'nav-link')).join('');
  let body;
  if(ctx.profile)body=profileView(ctx,ctx.profile);
  else if(ctx.report)body=reportView(ctx);
  else if(ctx.inspectedClub)body=clubFile(ctx);
  else body={
    Inicio:dashboard,Bandeja:inbox,Noticias:press,Vestuario:dressing,Configuración:settings,Plantel:roster,Táctica:tactics,Entrenamiento:training,Calendario:calendar,Competencias:competition,Captación:scouting,Juveniles:academyPage,Staff:staffPage,Socios:membersPage,Instalaciones:facilitiesPage,Finanzas:financePage,Club:clubPage,'Centro de datos':dataCentre
  }[ctx.tab](ctx);
  const stepText=info.finished?'Temporada finalizada':info.training.length?(ctx.tab==='Entrenamiento'?'Continuar confirma la sesión':'Próximo paso · entrenamiento'):info.own?'Próximo paso · previa del partido':info.pending.length?'Próximo paso · jornada rival':'Próximo paso · cerrar fecha';
  return `<div class="shell ${expanded?'menu-open':'rail'} ${ctx.report?'watching':''}" data-page="${ctx.profile?'Ficha':ctx.inspectedClub?'Ficha de club':ctx.tab}"><aside id="sidebar" class="sidebar"><div class="side-brand">${btn(ctx,icon('menu'),'menu',`aria-label="Menú" aria-expanded="${expanded}" aria-controls="sidebar"`,'menu-button')}${brand()}</div><nav aria-label="Secciones principales">${sidebar}</nav>
    <div class="side-foot">${btn(ctx,icon('save')+'<span>Guardar partida</span>','save-local','aria-label="Guardar partida" title="Guardar partida" '+(ctx.pending||ctx.blocked?'disabled':''),'nav-link')}
      ${btn(ctx,icon('exit')+'<span>Cambiar partida</span>','leave','aria-label="Cambiar partida" title="Cambiar partida"','nav-link')}</div></aside>
    <div class="workspace"><header class="topbar">
      <div class="club-identity">${crest(club)}<div><b>${esc(teamName(ctx,club))}</b><span>${ctx.tab==='Juveniles'&&!ctx.inspectedClub?ctx.academyLevel+' '+ctx.academySquad:'Primera'} · ${view.mode==='TOP14'?'Top 14':'Liga clásica'}</span></div></div>
      <h1 class="current-section">${esc(ctx.profile?'Ficha':ctx.inspectedClub?'Ficha de club':ctx.tab)}</h1>
      <div class="top-actions">
      ${btn(ctx,icon('bell'),'tab','data-tab="Bandeja" aria-label="Notificaciones"','utility')}
      ${btn(ctx,icon('settings'),'tab','data-tab="Configuración" aria-label="Configuración"','utility')}
      <div class="sim-date">${icon('calendar')}<div><b>${esc(date(view.simDate))}</b><span>${info.finished?'Cierre de temporada':info.stage??'Fecha '+info.round+' de '+view.roundCount}</span></div></div>
      ${btn(ctx,(info.finished&&view.mode==='TOP14'?'Iniciar '+(view.season+1):'Continuar')+' '+icon('chev'),'advance',info.finished&&(view.mode!=='TOP14'||view.season>=2099)?'disabled':'','primary continue')}</div>
    </header><div class="workspace-body">
      <div class="page-heading"><div><span class="eyebrow">TEMPORADA ${esc(view.season)} · AUTOGUARDADO</span><h1>${esc(ctx.profile?'Perfil del jugador':ctx.report?'Centro de partido':ctx.inspectedClub?'Ficha de club':ctx.tab==='Inicio'?'Vista general':ctx.tab)}</h1></div><span class="step-label">${esc(stepText)}</span></div>
      ${ctx.busy?'<div class="save-progress" role="progressbar" aria-label="Actualizando"></div>':ctx.pending?`<div class="recovery"><span>El último guardado quedó pendiente.</span>${btn(ctx,'Reintentar operación','retry','','primary')}${btn(ctx,'Actualizar','refresh','','subtle')}</div>`:''}
      <div class="page-content">${body}</div></div></div></div>`;
}

function brand() {
  return '<div class="brand"><span class="brand-mark" aria-hidden="true"><i></i></span><div><strong>URBA</strong><small>RUGBY MANAGER</small></div></div>';
}

function ratingStrip(teamId,clubs){
  const {forwards,backs,overall}=clubs?.[teamId]??squads[teamId];
  return `<span class="team-grades" aria-label="Forwards ${forwards}, backs ${backs}, general ${overall}"><span>FWD <b>${forwards}</b></span><span>BKS <b>${backs}</b></span><span>GRL <b>${overall}</b></span></span>`;
}
const withSquads=ctx=>ctx.view?.players?.some(p=>squadPlayers[p.playerId]);
function squadCard(ctx,teamId){
  if(!withSquads(ctx)||!squads[teamId])return '';
  const p=ctx.view.players.find(p=>p.teamId===teamId&&(squadPlayers[p.playerId]?.star||squadPlayers[p.playerId]?.candidate));
  const slot=squadPlayers[p?.playerId];
  return `<div class="squad-card"><small>VALORACIÓN · ${ctx.view.season}</small>${ratingStrip(teamId,ctx.view.finances?.clubs)}
    ${slot?`<p>${figureTag(slot)} ${btn(ctx,esc(slot.name),'profile',`data-player="${slot.playerId}"`,'player-link')} · #${p.position}</p>`:''}</div>`;
}
const displayNames={
  'la-plata':'La Plata','belgrano-athletic':'Belgrano Athletic','hindu-club':'Hindú',
  'regatas-bella-vista':'Regatas','los-tilos':'Los Tilos',newman:'Newman','san-luis-2':'San Luis',
  sic:'SIC','buenos-aires-crc':'BIEI',cuba:'CUBA','san-cirano':'San Cirano',
  'atletico-del-rosario':'Atlético del Rosario',alumni:'Alumni',casi:'CASI'
};
function clubChoices(ctx) {
  return realClubs.map(({name},i)=>{
    const teamId=realIds[i];
    return `<label class="club-option"><input type="radio" name="career-team" value="${teamId}" ${teamId===ctx.teamChoice?'checked':''}>${crest(teamId)}<span class="club-option-body"><strong title="${esc(name)}">${esc(displayNames[teamId.slice(5,-6)]??name)}</strong>${ratingStrip(teamId)}</span></label>`;
  }).join('');
}

export function savedGames(ctx){
  if(!ctx.slots?.length)return '';
  const fmt=new Intl.DateTimeFormat('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  return '<h2>Mis partidas</h2><div class="saved-games">'+ctx.slots.map((s,i)=>{
    if(s.unreadable)return '<p>Guardado anterior sin datos legibles. Se conserva en el navegador.</p>';
    const title=s.name+' · '+s.season;
    return `<article class="saved-row">${s.team?crest(s.team):''}<div><strong>${esc(title)}</strong>
      <small>${esc(s.simDate)} · ${s.revision} acciones</small>
      <small>${s.saved?'Guardado '+esc(fmt.format(s.saved)):'Partida anterior'}</small></div>
      ${btn(ctx,'Continuar','slot','data-index="'+i+'" '+(s.current?'data-current':'') ,'primary')}
      ${btn(ctx,'Eliminar','remove-slot','data-index="'+i+'" aria-label="Eliminar '+esc(title)+'"','subtle')}</article>`;
  }).join('')+'</div>';
}

function settings(ctx){
  return section('Preferencias',`<div class="settings-list">
    ${ctx.view?.life?editorDT(ctx,esc,true):''}
    <label>Calidad gráfica<select id="graphics-quality">${[['auto','Automático'],['battery','Ahorro de batería · 30 FPS'],['balanced','Equilibrado'],['high','Alta calidad']].map(([k,v])=>`<option value="${k}" ${ctx.quality===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Ritmo de partido<select id="default-speed">${[1,2,4,8].map(v=>`<option value="${v}" ${ctx.replaySpeed===v?'selected':''}>${v}×</option>`).join('')}</select></label>
    <label>Cámara<select id="default-camera">${[['auto','Jugada'],['close','Cercana'],['full','Cancha entera']].map(([k,v])=>`<option value="${k}" ${ctx.replayCamera===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Planos de ronda, banco y tribuna<input type="checkbox" id="cinema" ${ctx.cinema?'checked':''}></label>
    <label>Sonido de tribunas · grabaciones de cancha<input type="checkbox" id="audio" ${ctx.audio?'checked':''}></label>
    ${['Local','Visita','General','Voces','Reacciones','Bombos y banda','Trompetas y banda'].map((label,i)=>`<label>Volumen · ${label}<input aria-label="Volumen ${label}" type="range" min="0" max="100" data-gain="${i}" value="${ctx.gains[i]}"></label>`).join('')}
    <label>Repetir tries automáticamente<input type="checkbox" id="auto-tries" ${ctx.autoTries?'checked':''}></label>
    <label class="locked-side">Invertir horizontal con rotación bloqueada<input type="checkbox" id="reverse-landscape" ${ctx.reverseLandscape?'checked':''}></label>
    <label>Reducir movimiento<input type="checkbox" id="reduce-motion" ${ctx.reduced?'checked':''}></label>
    ${document.fullscreenEnabled?btn(ctx,icon('screen')+(document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa'),'fullscreen','','subtle'):''}
    ${ctx.view?btn(ctx,icon('save')+' Verificar guardado','save-local',ctx.blocked?'disabled':'','subtle')+btn(ctx,icon('exit')+' Cambiar partida','leave','','subtle'):''}
    <small>URBA Manager · XV16 · ${esc(document.querySelector('meta[name="urba-build"]')?.content??'Local')}</small>
    </div>`,'preferences');
}

export function resumeButton(ctx){
  const last=ctx.slots.findIndex(s=>s.current&&!s.unreadable);
  const resume=last<0?ctx.slots.findIndex(s=>!s.unreadable):last;
  return resume>=0?btn(ctx,icon('play')+'Continuar partida'+icon('chev'),'slot','data-index="'+resume+'"','entry-link') : '';
}

function welcome(ctx) {
  const active=ctx.entry??'main';
  const page=(name,k,text,disabled=false)=>btn(ctx,icon(k)+text+icon('chev'),'entry','data-view="'+name+'" '+(disabled?'disabled':''),'entry-link');
  return `<div class="start-screen" id="universe" data-view="${active}">
    <div class="splash-menu" ${active==='main'?'':'hidden'}>
      <div class="title-lockup">${brand()}<span>BUENOS AIRES · RUGBY XV</span></div>
      <div class="main-choices">
        ${resumeButton(ctx)}
        ${page('new','plus','Nueva partida')}
        ${page('load','folder','Cargar partida',!ctx.slots.length)}
        ${page('settings','settings','Configuración')}
      </div>
    </div>
    <div class="start-dialog" ${active==='main'?'hidden':''}>
      ${btn(ctx,'‹ Volver','entry','data-view="main"','back-entry')}
      <section class="choose-club" ${active==='new'?'':'hidden'}>
        <h1>Elegí tu club</h1>
        <fieldset ${ctx.busy?'disabled':''}><legend>Top 14 · 2027 · Forwards / Backs / General</legend>
        <div class="club-options">${clubChoices(ctx)}</div></fieldset>
        ${editorDT(ctx,esc)}<footer><details><summary>Clubes y fuentes</summary>${directory()}</details>
          ${btn(ctx,'Crear partida '+icon('arrow'),'create','','primary')}</footer>
      </section>
      <section class="load-career" ${active==='load'?'':'hidden'}>${savedGames(ctx)}
        <p class="muted">Las partidas se guardan en este navegador.</p></section>
      <div ${active==='settings'?'':'hidden'}>${settings(ctx)}</div>
    </div>
  </div>`;
}

function claim(ctx) {
  const options=ctx.view.clubs.map(c=>`<label class="club-option"><input type="radio" name="career-team" value="${esc(c.teamId)}" ${c.teamId===ctx.teamChoice?'checked':''}>${crest(c.teamId)}${esc(c.name)}</label>`).join('');
  return `<div class="entry legacy"><section class="panel entry-form">${brand()}<h1>Elegí tu club</h1><p>Esta partida se creó antes de fijar un club. Elegí el equipo que vas a dirigir durante el resto de la carrera.</p>
    <fieldset ${ctx.busy?'disabled':''}><legend>Club gestionado</legend><div class="club-options">${options}</div></fieldset>
    <div class="actions">${ctx.pending?btn(ctx,'Recuperar el guardado','retry','','primary'):btn(ctx,'Confirmar club','claim','','primary')}${btn(ctx,'Cambiar partida','leave','','subtle')}</div>
    </section></div>`;
}

function clubButton(ctx,id,title){
  const label=crest(id,'tiny')+(title?' '+esc(title):'');
  return team(ctx,id)?btn(ctx,label,'club-inspect',`data-team="${esc(id)}" aria-label="Ver ficha de ${esc(teamName(ctx,id))}"`,'club-link'):label;
}

function clubSeasons(ctx,id){
  const reference=urbaForm(id).slice().reverse().map(([year,championship,,place,pj,pg,pe,pf,pc])=>
    `<tr><td><a href="https://urba.org.ar/fixture?id=${championship}&amp;year=${year}&amp;view=positions" target="_blank" rel="noopener noreferrer">${year}</a></td>
      <td>${place}°</td><td>${pj}</td><td>${pg}</td><td>${pe}</td><td>${pj-pg-pe}</td><td>${pf}</td><td>${pc}</td></tr>`).join('');
  const seasons=(ctx.view.history??[]).slice().reverse().map(year=>{
    const index=year.table.findIndex(t=>t.teamId===id),row=year.table[index];
    return row?`<p>${year.season} · ${index+1}° · ${row.points} pts · ${row.played} PJ</p>`:'';
  }).join('');
  return (reference?`<h3>Primera · Archivo URBA</h3>
    <div class="tablewrap"><table><thead><tr><th>Año</th><th>Zona</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>PF</th><th>PC</th></tr></thead><tbody>${reference}</tbody></table></div>`:'')+
    '<h3>Temporadas de tu partida</h3>'+(seasons||'<p class="muted">Todavía no terminó la primera temporada.</p>');
}

function clubFixtures(ctx,id){
  const games=ctx.view.fixtures.filter(f=>mine(f,id)).sort((a,b)=>a.round-b.round);
  const next=games.find(f=>f.status==='PENDING');
  return `<div class="tablewrap"><table><thead><tr><th>Fecha</th><th>Día</th><th>Sede</th><th>Rival</th><th>Resultado</th></tr></thead>
    <tbody>${games.map(f=>{
      const rival=opp(f,id),score=result(ctx,f)?.score;
      const state=score?score[id]+' – '+score[rival]:f===next?'Próximo':f.status==='PENDING'?f.localTime.slice(0,5):'Sin jugar';
      return `<tr ${f===next?'class="own-row"':''}><td>${f.round}</td><td>${f.localDate.slice(5).split('-').reverse().join('/')}</td>
        <td>${f.homeTeamId===id?'Local':'Visitante'}</td><td>${crest(rival,'tiny')} ${esc(displayNames[rival.slice(5,-6)]??teamName(ctx,rival))}</td><td>${state}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

function clubFile(ctx){
  const id=ctx.inspectedClub.id,{view}=ctx,media=clubMedia[id],clubs=view.finances?.clubs,c=clubs?.[id];
  const pos=view.table.findIndex(t=>t.teamId===id),row=view.table[pos];
  const squad=view.players.filter(p=>p.teamId===id);
  const player=p=>btn(ctx,portrait(p.playerId,id,p.position)+esc(playerName(p.playerId)),'profile',`data-player="${esc(p.playerId)}"`,'player-link');
  const number=p=>squadPlayers[p.playerId]?.number;
  const roster=`<div class="tablewrap"><table><thead><tr><th>#</th><th>Jugador</th><th>Puesto</th><th>GRL</th></tr></thead>
    <tbody>${squad.sort((a,b)=>(number(a)??99)-(number(b)??99)||a.position-b.position).map(p=>
      `<tr><td>${number(p)??'–'}</td><td>${player(p)}</td><td>${positions[p.position]}</td><td><b class="grade">${p.overall}</b></td></tr>`).join('')}</tbody></table></div>`;
  const ref=directorFor(id);
  const coach=id===ctx.club?coachBadge(view.life?.director??undefined,id,esc):ref?
    portrait(directorKey(id),id)+' '+esc([ref[0],ref[3]].filter(Boolean).join(' y ')):'';
  const members=c?`<h3>Socios activos</h3><div class="metrics">${label('Padrón',gate(c.count))}${label('Último mes',signed(c.change))}</div>
    <p>${1+Object.values(clubs).filter(t=>t.count>c.count).length}° en cantidad de socios · Reputación ${c.reputation}/100</p>
    <progress value="${c.reputation}" max="100" aria-label="Reputación"></progress>${c.baseline?`<p>Base ${c.baseline} · ${c.cups} títulos hasta 2026 · Rendimiento 2024–26 y socios</p>`:''}`:'<p class="muted">Sin padrón en esta partida.</p>';
  const figure=clubFigures[id.slice(5,-6)];
  const leaders=squad.slice().sort((a,b)=>b.overall-a.overall).slice(0,3);
  const idols=(figure?`<small class="eyebrow">Referente histórico · Selección del juego</small><h2>${esc(figure[0])}</h2>
    <a href="${esc(figure[1])}" target="_blank" rel="noopener noreferrer">Ver referencia de la UAR ↗</a>`:'')+
    `<h3>Destacados de ${view.season} · Por valoración</h3>${leaders.map(p=>`<div class="member-line">${player(p)} <b>${p.overall}</b></div>`).join('')}`;
  const back=ctx.tab==='Club'?'Club':ctx.tab==='Inicio'?'Inicio':'Tabla';
  return `<div class="club-file" data-club-file="${esc(id)}">
    <section class="panel club-snapshot" style="--club-color:${media?.color??'var(--mint)'}">
      ${btn(ctx,'‹ '+back,'club-return','','subtle')}
      <div class="club-lockup">${crest(id,'large')}<div><small>PRIMERA · ${view.season}</small><h2>${esc(row.name)}</h2></div></div>
      ${squads[id]?ratingStrip(id,clubs):''}
      ${coach?`<p>DT · ${coach}</p>`:''}
      ${ref?`<small><a target="_blank" rel="noopener noreferrer" href="${ref[2]}">Conducción de referencia · ${ref[1]} ↗</a> · ${esc([ref[0],ref[3]].filter(Boolean).join(' y '))}</small>`:''}
      <p>${pos+1}° en la tabla · ${row.points} pts · ${row.played} PJ</p>
      ${c?`<strong class="file-count">${gate(c.count)} socios</strong>`:''}
      ${media?`<div class="kits">${shirt(media.kits[0],'Titular')}${shirt(media.kits[1],'Alternativa',media.historicalAlternateSource?'Histórica':'Alternativa')}</div>`:''}
    </section>
    <section class="panel club-tabs">${panes(ctx,'clubFile',[
      ['Plantel',roster],['Socios',members],['Historia',clubSeasons(ctx,id)],['Ídolos',idols],['Calendario',clubFixtures(ctx,id)]
    ])}</section></div>`;
}

function table(ctx,compact=false) {
  const top=ctx.view.mode==='TOP14';
  const key=top&&!compact?`<div class="zone-key"><b>1.º–4.º · Playoffs</b><b>13.º–14.º · Descenso <span>(informativo)</span></b></div>`:'';
  const rows=ctx.view.table.map((c,i)=>{
    const zone=!top?'':i<4?'qualified':i>=12?'relegation':'';
    const diff=c.pointsFor-c.pointsAgainst;
    const games=ctx.view.results.filter(r=>!r.stage&&Object.hasOwn(r.score,c.teamId));
    const outcomes=games.map(r=>r.score[c.teamId]-Object.entries(r.score).find(([id])=>id!==c.teamId)[1]);
    const name=compact?c.name.replace(/^(Club Atlético |Club |Asociación )/,''):c.name;
    return `<tr class="${c.teamId===ctx.club?'own-row':''}" data-team-row="${esc(c.teamId)}" data-zone="${zone}">
      <td aria-label="Puesto ${i+1}${zone==='qualified'?', playoffs':zone?', zona de descenso informativa':''}">${i+1}</td><td>${clubButton(ctx,c.teamId,name)}</td><td>${c.played}</td>
      ${compact?'':`<td>${c.wins??outcomes.filter(x=>x>0).length}</td><td>${c.draws??outcomes.filter(x=>x===0).length}</td><td>${c.losses??outcomes.filter(x=>x<0).length}</td><td>${c.pointsFor}</td><td>${c.pointsAgainst}</td>`}
      <td>${diff>0?'+':''}${diff}</td>${!compact&&top?`<td>${c.bonus??0}</td>`:''}<td><b>${c.points}</b></td></tr>`;
  }).join('');
  const grid=`<div class="tablewrap" tabindex="0"><table class="league"><thead><tr><th>#</th><th>Club</th><th>PJ</th>${compact?'':'<th>G</th><th>E</th><th>P</th><th>PF</th><th>PC</th>'}<th>Dif.</th>${!compact&&top?'<th title="Bonificaciones">Bon.</th>':''}<th>Pts</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  return key?`<div class="league-panel">${key}${grid}</div>`:grid;
}

function bracket(ctx){
  const {view}=ctx, cup=view.cup;
  const name=id=>esc(displayNames[id.slice(5,-6)]??teamName(ctx,id));
  const slots=cup?.order??view.table.map(c=>c.teamId);
  const cards=[[0,3],[1,2],[null,null]].map(([a,b],i)=>{
    const f=cup?.fixtures[i], game=cup?.games[i];
    const when=f??knockoutFixture(view,i,slots[a],slots[b]);
    const row=(id,j)=>id?`<div class="${game?.winner===id?'through':''}">${crest(id,'tiny')}<span>${name(id)}</span><b>${game?.score[id]??(slots.indexOf(id)+1)+'º'}</b></div>`:
      `<div>Ganador SF ${j+1}</div>`;
    return `<article><small>${when.label} · ${when.localDate.slice(5).split('-').reverse().join('/')}</small>
      ${row(f?.homeTeamId??slots[a],0)}${row(f?.awayTeamId??slots[b],1)}
      ${game?`<small>${game.reason}${game.extra?' · '+game.extra.minute+'′ · Sorteo para '+name(game.extra.toss)+' ('+game.extra.choice+')':''}</small>`:''}</article>`;
  }).join('');
  return `<div class="cup-head"><h3>${cup?.champion?'Campeón · '+name(cup.champion):cup?'Playoffs · Sede neutral':'Cruces provisionales'}</h3>
    ${cup&&!cup.champion?btn(ctx,(status(ctx).own?'Preparar XV':'Simular')+' · '+status(ctx).stage,'advance','','primary'):''}</div>
    <div class="cup-grid">${cards}</div>
    <p>${cup?.champion?'Subcampeón · '+name(cup.runnerUp):'El 1.º juega contra el 4.º y el 2.º contra el 3.º. Si empatan, avanza el mejor ubicado. En la final hay muerte súbita.'}</p>`;
}

function matchup(ctx,f) {
  const score=result(ctx,f)?.score;
  return `<div class="matchup"><div>${crest(f.homeTeamId,'large')}<strong>${esc(teamName(ctx,f.homeTeamId))}${withSquads(ctx)?'<span class="team-level">'+(ctx.view.finances?.clubs?.[f.homeTeamId]?.overall??squads[f.homeTeamId].overall)+'</span>':''}</strong></div>
    <div class="versus">${score?score[f.homeTeamId]+' : '+score[f.awayTeamId]:'VS'}</div><div>${crest(f.awayTeamId,'large')}<strong>${esc(teamName(ctx,f.awayTeamId))}${withSquads(ctx)?'<span class="team-level">'+(ctx.view.finances?.clubs?.[f.awayTeamId]?.overall??squads[f.awayTeamId].overall)+'</span>':''}</strong></div></div>`;
}

function news(ctx){
  const {view,club}=ctx, info=status(ctx),youth=view.academy;
  const last=youth.results.at(-1);
  const finances=view.finances;
  const notes=view.players.filter(p=>p.teamId===club&&p.injury).map(p=>['pulse','Baja · '+playerName(p.playerId),playerStatus(p),'Plantel']);
  if(view.life?.pending.length)notes.unshift(['room','Vestuario · '+view.life.pending.length+(view.life.pending.length===1?' pendiente':' pendientes'),view.life.pending[0].kind,'Vestuario']);
  const staff=view.staff,lastWeek=staff?.history.at(-1);
  if(staff?.requests.length)notes.push(['people','Continuidad juvenil',staff.requests.length+' solicitudes','Staff']);
  if(lastWeek)notes.push(['pulse','Informe F'+lastWeek.round,lastWeek.reports.reduce((s,r)=>s+r.sessions.length,0)+' bloques · '+lastWeek.notes.length+' tareas y alertas','Entrenamiento']);
  if(info.training.length)notes.push(['pulse','Entrenamiento',info.training.length+' sesiones pendientes','Entrenamiento']);
  if(info.own)notes.push(['target','Próximo rival',teamName(ctx,opp(info.own,club))+' · '+date(info.own.localDate),'Táctica']);
  if(last)notes.push(['flag','M19 A · Fecha '+last.round,teamName(ctx,last.opponent)+' · '+last.score+' – '+last.against,'Juveniles']);
  const eligible=youth.players.filter(p=>p.replacements.length).length;
  if(eligible)notes.push(['flag','Promociones',eligible+' juveniles listos para Primera','Juveniles']);
  if(youth.next)notes.push(['flag','Próximo M19 A',teamName(ctx,youth.next.opponent)+' · Fecha '+youth.next.round,'Juveniles']);
  notes.push(['wallet','Balance mensual',signedMoney(finances.monthly.net),'Finanzas']);
  return notes;
}

function inbox(ctx){
  return section('Novedades del club',news(ctx).map(([glyph,title,value,target])=>
    nav(ctx,icon(glyph)+'<span><b>'+esc(title)+'</b><small>'+esc(value)+'</small></span>'+icon('arrow'),target,'notice')).join(''),'inbox');
}

function dashboard(ctx) {
  const {view,club}=ctx, info=status(ctx);
  const players=view.players.filter(p=>p.teamId===club);
  const record=view.table.find(row=>row.teamId===club);
  const recent=view.fixtures.filter(f=>mine(f,club)&&f.status==='COMPLETED').slice(-3).reverse();
  const f=info.future;
  const upcoming=f?`<div class="card-meta">${f.label??"Fecha "+f.round} · ${esc(date(f.localDate))} · ${esc(f.localTime)}</div>
    ${matchup(ctx,f)}<div class="card-footer">${f.neutral?'Sede neutral':f.homeTeamId===club?'Local':'Visitante'}
    ${f===info.own?jump(ctx,f,'Preparar XV '+icon('arrow'),'selection'):nav(ctx,'Calendario '+icon('arrow'),'Calendario')}</div>`:
    info.knockout?'<p>'+ (view.cup.champion?'Campeón · '+esc(teamName(ctx,view.cup.champion)):info.stage+' · Sede neutral')+'</p>'+nav(ctx,'Ver posiciones','Competencias'):'<p>'+ (info.finished?'Temporada finalizada':'Última fecha en curso')+'</p>'+nav(ctx,'Ver resultados','Calendario');
  const feed=recent.map(match=>{
    const score=result(ctx,match).score,rival=opp(match,club);
    return jump(ctx,match,crest(rival,'tiny')+esc(teamName(ctx,rival))+' <b>'+score[club]+' – '+score[rival]+'</b>');
  }).join('');
  const notes=news(ctx);
  const metric=(heading,value,link,k)=>nav(ctx,icon(k)+'<span>'+esc(heading)+'</span><b>'+esc(value)+'</b>',link,'quick-stat');
  return `<div class="dashboard">
    ${section('Próximo partido',(view.life?nav(ctx,coachBadge(view.life.director??undefined,ctx.club,esc),'Configuración','dt-badge'):'')+upcoming,'next-match')}
    <div class="schedule panel">${latest(ctx)}<h2>Agenda</h2>${notes.slice(0,4).map(([k,title,v,tab])=>nav(ctx,icon(k)+'<span><b>'+esc(title)+'</b><small>'+esc(v)+'</small></span>',tab,'notice')).join('')}</div>
    ${section(view.mode==='TOP14'?'Top 14 · Posiciones':'Posiciones',table(ctx,true)+nav(ctx,'Tabla completa '+icon('arrow'),'Competencias'),'standings')}
    <div class="quick-stats">
      ${metric('Disponibles',players.filter(available).length+' / '+players.length,'Plantel','people')}
      ${metric('Posición',(view.table.indexOf(record)+1)+'º · '+record.points+' pts','Competencias','trophy')}
      ${metric('Caja',Math.abs(view.finances.cash*ARS_PER_UNIT)>=1000000?'$ '+(view.finances.cash*ARS_PER_UNIT/1000000).toLocaleString('es-AR',{maximumFractionDigits:1})+' M':money(view.finances.cash),'Finanzas','wallet')}
      ${metric('M19 A',view.academy.results.length+' PJ','Juveniles','flag')}
    </div>
    ${section('Resultados',feed||nav(ctx,'Ver el fixture del club '+icon('arrow'),'Calendario'),'last-games')}
    ${section('Estado del plantel',`<div class="metrics">${label('Fatiga media',pct(mean(players.map(p=>mean(p.fatigue)))))}${label('En condiciones',players.filter(available).length)}</div>${nav(ctx,'Ver plantel','Plantel')}`,'readiness')}
  </div>`;
}

function formSummary(teamId,level,letter='A'){
  const rows=urbaForm(teamId,level,letter);
  if(!rows.length)return level==='FIRST'?'':'<p class="muted">Base juvenil provisional. Sin tablas de esta categoría en el archivo URBA 2024–2026.</p>';
  const history=rows.map(([year,championship,,position,played,won,tied])=>`<tr><td><a href="https://urba.org.ar/fixture?id=${championship}&amp;year=${year}&amp;view=positions" target="_blank" rel="noopener noreferrer">${year}</a></td>
    <td>${position}°</td><td>${played}</td><td>${won}</td><td>${tied}</td></tr>`).join('');
  const borrowed=level!=='FIRST'&&rows[0][9]!==letter;
  return `<details class="form-reference"><summary>Base histórica ${level==='FIRST'?'de Primera':esc(level+' '+letter)} · ${grade(10+urbaRating(teamId,level,letter))}/99</summary>
    <p class="muted">Índice de la demo. Pondera resultados, diferencia de tantos, nivel y temporada.${borrowed?' Usa el equipo A como referencia.':''}</p>
    <div class="tablewrap"><table><thead><tr><th>Fuente URBA</th><th>Pos. zona</th><th>PJ</th><th>PG</th><th>PE</th></tr></thead><tbody>${history}</tbody></table></div></details>`;
}

// Read-only playback of the scoring log. Never simulate a second match on review.
function academyReview(ctx,results){
  const games=results.filter(r=>r.actions);
  if(!games.length)return '';
  const game=games.find(r=>r.round===ctx.reviewRound)??games.at(-1);
  let us=0,them=0,firstUs=0,firstThem=0;
  const log=game.actions.map(a=>{
    if(a.own)us+=a.points;else them+=a.points;
    if(a.minute<=35){firstUs=us;firstThem=them}
    const sideId=a.own?ctx.club:game.opponent;
    const scorer=a.scorer?playerName(a.scorer):teamName(ctx,a.own?ctx.club:game.opponent);
    const event=a.points===3?'Penal':a.points===7?'Try convertido':'Try';
    return `<li data-minute="${a.minute}" data-score="${us} – ${them}" class="${a.own?'ours':''}">
      <b>${a.minute}′</b><span>${esc(scorer)}<small>${esc(clubMedia[sideId]?.short??teamName(ctx,sideId))} · ${event}${a.points===7&&a.kicker?' · '+esc(playerName(a.kicker)):''}</small></span><strong>${us} – ${them}</strong></li>`;
  }).join('');
  const side=id=>`<div>${crest(id)}<b>${esc(clubMedia[id]?.short??teamName(ctx,id))}</b></div>`;
  return `<div class="youth-review">
    <div class="youth-console">
      <select id="review-round" aria-label="Partido de M19 A">${[...games].reverse().map(r=>
        `<option value="${r.round}" ${r===game?'selected':''}>F${r.round} · ${esc(teamName(ctx,r.opponent))} · ${r.home?'Local':'Visita'}</option>`).join('')}</select>
      <div class="youth-score">${side(ctx.club)}<strong id="youth-score">${game.score} – ${game.against}</strong>${side(game.opponent)}</div>
      <div class="youth-halves"><span>1T · ${firstUs} – ${firstThem}</span><span>2T · ${us-firstUs} – ${them-firstThem}</span></div>
      <div class="youth-time"><output id="review-clock">70′</output><input id="review-minute" aria-label="Minuto" type="range" min="0" max="70" value="70">
        ${btn(ctx,'Repetir','review-play','','primary')}</div>
    </div>
    <div class="youth-log"><ol>${log}</ol><p class="muted" ${log?'hidden':''}>Sin tantos hasta el momento</p>
      <details><summary>XV · ${esc(teamName(ctx,ctx.club))}</summary>${game.lineup.map((id,i)=>`<div>${i+1} · ${esc(playerName(id))}</div>`).join('')}</details></div>
  </div>`;
}

function academyPage(ctx) {
  const level=ctx.academyLevel;
  const {squads,lastIntake,program}=ctx.view.academyGroups[level];
  const letter=Object.hasOwn(squads,ctx.academySquad)?ctx.academySquad:'A';
  const {players,next,results,table,fixtures}=squads[letter];
  const managed=level==='M19'&&letter==='A';
  const option=(id,name,selected)=>'<option value="'+esc(id)+'" '+(selected?'selected':'')+'>'+esc(name)+'</option>';
  const nextMatch=next?`<p>${next.home?'Local':'Visitante'} ante ${esc(teamName(ctx,next.opponent))}</p>
    <label for="academy-focus">Trabajo semanal</label><select id="academy-focus">${Object.entries(academyFocuses).map(([id,name])=>option(id,name,ctx.academyFocus===id)).join('')}</select>
    <div class="actions">${btn(ctx,'Simular '+level+' A','academy-play',ctx.blocked?'disabled':'','primary')}</div>`
    :managed?'':'<p class="muted">Esta división se simula al avanzar la fecha.</p>';
  const rows=players.map(p=>{
    let movement=!managed?'En formación':p.promoted?'En el plantel superior':p.age<18?'A partir de los 18 años':p.appearances<2?'Requiere dos partidos M19':'Sin lugar disponible';
    if(p.replacements.length)movement=`<form class="academy-promotion"><label>Lugar a liberar <select aria-label="Lugar para ${esc(playerName(p.playerId))}">${p.replacements.map((id,index)=>option(id,playerName(id),index===0)).join('')}</select></label>
      ${btn(ctx,'Subir a Primera','academy-promote',`data-player="${esc(p.playerId)}" ${ctx.blocked?'disabled':''}`,'subtle')}</form>`;
    const average=p.overall;
    if(p.injured&&!p.promoted)movement='Lesionado';
    return `<tr><td>${portrait(p.playerId,ctx.club,p.position)}<b>${esc(playerName(p.playerId))}</b></td><td>${positions[p.position]}</td><td>${p.age}</td><td>${p.appearances}</td>${level==='M19'?`<td>${p.minutes}</td>`:''}${managed?`<td>${p.tries??'—'}</td><td>${p.points??'—'}</td><td>${pct(p.fatigue)}</td>`:''}<td>${average}/99</td>${ctx.view.life?`<td class="projection">${p.projected}</td><td>${p.motivation}% ${arrow(p.trend)}</td>`: ''}<td>${movement}</td></tr>`;
  }).join('');
  const history=results.length?`<div class="tablewrap"><table><thead><tr><th>Fecha</th><th>Rival</th><th>Resultado</th><th>Foco</th></tr></thead><tbody>
    ${[...results].reverse().map(row=>`<tr data-academy-result><td>${row.round}</td><td>${esc(teamName(ctx,row.opponent))}</td><td>${row.actions?btn(ctx,row.score+' – '+row.against,'review-game',`data-round="${row.round}" aria-label="Ver fecha ${row.round} · ${row.score} – ${row.against}"`,'text-button'):row.score+' – '+row.against}</td><td>${esc(academyFocuses[row.focus]??youthPaths[row.path]?.label??'Equilibrado')}</td></tr>`).join('')}</tbody></table></div>`
    :'<p class="muted">Todavía no se jugaron partidos en esta división.</p>';
  const finance=ctx.view.finances;
  const intake=level==='M15'&&letter==='A'?`<div class="actions">${lastIntake?.month===finance.month
    ?`<span id="academy-intake-status">Ingresó ${esc(playerName(lastIntake.playerId))} este mes.</span>`
    :btn(ctx,'Incorporar jugador M15','academy-intake',ctx.blocked||status(ctx).finished?'disabled':'','subtle')}
    <span class="muted">El ingresante ocupa el puesto del jugador de menor nivel. La reputación y la escuela mejoran su nivel.</span></div>`:'';
  const groupName=level+' '+letter;
  const leagueTable=`<div class="tablewrap"><table><thead><tr><th>Equipo</th><th>PJ</th><th>PG</th><th>PE</th><th>PP</th><th>PF</th><th>PC</th><th>Dif.</th><th>Bonus</th><th>Pts</th></tr></thead><tbody>
    ${table.map(row=>`<tr data-youth-team="${esc(row.teamId)}" class="${row.teamId===ctx.club?'my-row':''}"><td title="${esc(teamName(ctx,row.teamId))} ${letter}" aria-label="${esc(teamName(ctx,row.teamId))} ${letter}">${clubButton(ctx,row.teamId)}</td><td>${row.played}</td><td>${row.won}</td><td>${row.drawn}</td><td>${row.lost}</td><td>${row.pointsFor}</td><td>${row.pointsAgainst}</td><td>${row.difference}</td><td>${row.bonus}</td><td><b>${row.points}</b></td></tr>`).join('')}</tbody></table></div>`;
  const path=level==='M19'?'':section('Rumbo de '+level,`
    <div class="actions academy-tabs" aria-label="Rumbo formativo">${Object.entries(youthPaths).map(([id,item])=>
      btn(ctx,esc(item.label),'academy-path',`data-path="${id}" aria-pressed="${program===id}" ${ctx.blocked||program===id?'disabled':''}`,program===id?'primary':'subtle')).join('')}</div>
    <p id="academy-path-detail" class="muted">${esc(youthPaths[program].training)} Se aplica a todos los equipos de la categoría en las próximas fechas.</p>`);
  const tabs=`<div class="section-tools academy-tabs" aria-label="Categorías juveniles">${ACADEMY_LEVELS.map(id=>
    btn(ctx,id,'academy-level',`data-level="${id}" aria-pressed="${level===id}"`,level===id?'primary':'subtle')).join('')}</div>
    <div class="section-tools academy-tabs" aria-label="Equipos de ${level}">${Object.keys(squads).map(id=>
      btn(ctx,id,'academy-squad',`data-squad="${id}" aria-pressed="${letter===id}"`,letter===id?'primary':'subtle')).join('')}</div>`;
  const upcoming=fixtures.find(f=>mine(f,ctx.club)&&f.homeScore===undefined);
  const ownSchedule=ctx.view.matchDays.map((_,i)=>{
    const f=fixtures.find(f=>f.round===i+1&&mine(f,ctx.club));
    if(!f)return `<tr><td>${i+1}</td><td colspan="4">Fecha libre</td></tr>`;
    return `<tr><td>${f.round}</td><td>${date(f.localDate)}</td>
    <td>${esc(teamName(ctx,opp(f,ctx.club)))}</td><td>${f.homeTeamId===ctx.club?'Local':'Visitante'}</td>
    <td>${f.homeScore===undefined?'Pendiente':f.homeScore+' – '+f.awayScore}</td></tr>`}).join('');
  const last=results.at(-1);
  const review=managed?academyReview(ctx,results):'';
  const detail=last?.actions?`<div class="youth-recent"><small>${last.automatic?'Automático':'Manual'} · F${last.round}</small>
    ${btn(ctx,'Ver partido · '+last.score+' – '+last.against,'review-game',`data-round="${last.round}"`,'text-button')}</div>`:'';
  const playersTab=`<h2>Plantel · ${groupName}</h2>${intake}<div class="tablewrap" tabindex="0">
    <table><thead><tr><th>Jugador</th><th>Posición</th><th>Edad</th><th>PJ</th>${level==='M19'?'<th>Min</th>':''}${managed?'<th>Tries</th><th>Pts</th><th>Fatiga</th>':''}<th>Nivel</th>${ctx.view.life?'<th>POT</th><th>Motivación</th>':''}<th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted">Juveniles ficticios. ${ctx.view.life?"POT es la valoración proyectada en Primera, de 1 a 99. ":""}${managed?'Para subir a Primera se necesitan 18 años y dos partidos en M19 A.':''}</p>`;
  const schedule=`<div class="tablewrap"><table><thead><tr><th>Fecha</th><th>Día</th><th>Rival</th><th>Sede</th><th>Local – Visita</th></tr></thead><tbody>${ownSchedule}</tbody></table></div>`;
  const upcomingTitle=upcoming?'Próximo · F'+upcoming.round+' · '+date(upcoming.localDate):'Calendario completo';
  const week=squads.A.fixtures.find(f=>mine(f,ctx.club)&&f.homeScore===undefined);
  const bye=week&&week.round<=(upcoming?.round??Infinity)&&!fixtures.some(f=>mine(f,ctx.club)&&f.round===week.round);
  const headline=next?nextMatch:(bye?`<p>Fecha ${week.round} libre · ${esc(teamName(ctx,opp(week,ctx.club)))} no presenta ${letter}.</p>`:'')+(upcoming?`<p>vs. ${esc(teamName(ctx,opp(upcoming,ctx.club)))}</p>`:'')+nextMatch;
  const summary=`<div class="two-up youth-summary"><div>${section('Tabla · '+groupName,leagueTable+'<small>4 por triunfo · 2 por empate'+(ctx.view.mode==='TOP14'?' · 1 por derrota hasta 7 puntos':'')+'</small>')}</div>
    <div>${section(upcomingTitle,headline+detail+history)}</div></div>`;
  return `<div class="academy-board"><div class="division-select">${tabs}${nav(ctx,'Primera','Competencias')}</div>
    <section class="panel">${panes(ctx,'youth',[['Jornada',summary],['Plantel',playersTab],['Fixture',schedule],
    ['Desarrollo',path+(ctx.view.mode==='TOP14'?formSummary(ctx.club,level,letter):'')+'<p>El nivel medio refleja los atributos de la camada.</p>'],...(review?[['Partido',review]]:[])])}</section></div>`;
}

const ars=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',currencyDisplay:'code',maximumFractionDigits:0});
const money=value=>ars.format(value*ARS_PER_UNIT);
const signed=value=>(value>0?'+':'')+value;
const signedMoney=value=>(value>0?'+':'')+money(value);

function staffPage(ctx){
  if(ctx.view.staff)return staffScreen(ctx);
  const roles=[
    ['Entrenador de Primera','Define el XV, el plan y las consignas para cada partido.','Táctica'],
    ['Preparación física','Organiza la carga semanal y la recuperación del Plantel Superior.','Entrenamiento'],
    ['Coordinación juvenil','Organiza M15 a M19 y aplica el rumbo de cada camada.','Juveniles']
  ];
  return section('Cuerpo técnico',`${ctx.view.coach?'<p>Especialidad de Primera · '+modules[ctx.view.coach.book.specialty]+'. Cambiala en Táctica → Sistema → Familiaridad.</p>':''}<p class="muted">Roles simulados. Las nóminas de staff de los clubes están pendientes de verificación.</p>`+
    roles.map(([name,detail,tab])=>`<div class="finance-row"><div><h3>${name}</h3><p>${detail}</p></div>${nav(ctx,'Abrir '+tab,tab)}</div>`).join(''));
}

const projectedNet=choice=>choice.projectedNet==null?'':`<p class="${choice.projectedNet<0?'down':'up'}">Saldo mensual previsto ${signedMoney(choice.projectedNet)}</p>`;
function facilitiesPage(ctx){
  const f=ctx.view.finances;
  const gym=f.choices.find(choice=>choice.action==='GYM');
  const upgrade=f.choices.find(choice=>choice.action==='FACILITIES');
  const schools=f.choices.filter(choice=>['SCHOOL','STARTER','EXPAND','CLOSE_STARTER','CLOSE_SCHOOL'].includes(choice.action));
  const apply=choice=>btn(ctx,choice.label,'finance-action',`data-decision="${choice.action}" ${!choice.affordable||ctx.blocked?'disabled':''}`,'subtle');
  return `<p class="muted">Estado operativo simulado. Las canchas y el equipamiento reales están pendientes de inventario.</p>
    <div class="split">${section('Predio',`<p>Estado de la partida <b>${f.facilities?'Mejorado':'Operativo'}</b></p>`
      +(upgrade?`<p>Inversión ${money(upgrade.netCost)} · Mantenimiento adicional ${money(-upgrade.monthly)} al mes · Reputación +${upgrade.reputation}</p>${apply(upgrade)}`:
      '<p>La mejora ya se registró en la caja del club.</p>')+
      (f.board?`<h3>Gimnasio · ${gyms[f.gym].name}</h3><p>${money(gyms[f.gym].maintenance)} por mes · Ganancia física +${gyms[f.gym].boost}%</p>
      ${gym?`<p>${money(gym.netCost)} iniciales · ${signedMoney(gym.monthly)} al mes</p>${apply(gym)}`:''}${nav(ctx,'Ver presupuesto','Finanzas')}`:''))}
      ${section('Escuela de rugby',`<p>${f.school?'Completa':f.starter?'Barrial':'Cerrada'} · Bono actual de ingreso M15 <b>+${f.intakeBonus}</b></p>
      ${schools.map(school=>`<p>${school.cost?money(school.netCost)+' de inversión · ':''}${signedMoney(school.monthly)} al mes</p>${projectedNet(school)}
        ${apply(school)}`).join('')}
      ${nav(ctx,'Ver Juveniles','Juveniles')}`)}</div>`;
}

function membersPage(ctx){
  const f=ctx.view.finances, c=f.clubs?.[ctx.club];
  if(!c)return section('Socios','El padrón está disponible en el Top 14.');
  const count=n=>n.toLocaleString('es-AR');
  const delta=n=>`<b class="${n>0?'up':n<0?'down':'muted'}">${signed(n)}</b>`;
  const history=f.ledger.filter(r=>r.action==='MONTH'&&r.count).reverse();
  const clubs=Object.entries(f.clubs).sort((a,b)=>b[1].count-a[1].count);
  const line=(label,value)=>`<div class="member-line"><span>${label}</span><strong>${value}</strong></div>`;
  const title=displayNames[ctx.club.slice(5,-6)];
  return `<div class="two-up members">
   <section class="panel">
    <div class="member-head">${crest(ctx.club,'large')}<div><small>${title} · Socios activos</small>
     <strong data-member-count>${count(c.count)}</strong></div>
     <div><small>Último mes</small>${delta(c.change)}</div></div>
    ${line('Reputación',f.reputation+' / 100')}
    <progress max="100" value="${f.reputation}" aria-label="Reputación"></progress>
    ${line('Aporte medio por socio',money(f.contribution/ARS_PER_UNIT))}
    ${line('Próximo padrón',count(f.monthly.count)+' ('+signed(f.monthly.change)+')')}
    <div class="member-income"><small>Cuotas del próximo mes</small><strong data-dues>${money(f.monthly.dues)}</strong>
    ${nav(ctx,'Finanzas','Finanzas')}</div>
    ${line('Ánimo del plantel',c.slump?c.losses>=4?'Bajo · '+c.losses+' derrotas':'En recuperación':'Normal')}
    <p>${c.slump?'La mala racha reduce la convocatoria, las renovaciones y la confianza. Sumar puntos ayuda a recuperarlas.':'Con buena reputación sostenida, cualquier club puede liderar el padrón. Cuatro derrotas seguidas afectan a la hinchada y al plantel.'}</p>
    <small>Valores simulados. La mitad del aporte de cada socio por encima del padrón inicial se destina a gastos de servicio.</small>
   </section>
   <section class="panel">${panes(ctx,'social',[
    ['Top 14',`<div class="member-ranking"><div><span>Club</span><span>Socios</span><span>Mes</span><span>GRL</span></div>
     ${clubs.map(([id,r])=>`<div class="${id===ctx.club?'own':''}"><span>${crest(id,'tiny')}${displayNames[id.slice(5,-6)]}</span>
     <strong>${count(r.count)}</strong>${delta(r.change)}<span>${r.overall} ${r.overall!==r.previous?delta(r.overall-r.previous):''}</span></div>`).join('')}</div>
     <p>GRL indica la valoración general y su variación desde el inicio de la temporada anterior. El ajuste principal llega con la nueva temporada.</p>`],
    ['Historial',history.length?`<table><thead><tr><th>Mes</th><th>Socios</th><th>Cambio</th><th>Cuotas</th></tr></thead>
     <tbody>${history.map(r=>`<tr><td>${r.month}</td><td>${count(r.count)}</td><td>${delta(r.change)}</td><td>${money(r.dues)}</td></tr>`).join('')}</tbody></table>`:
     '<p>El primer registro aparece al cambiar de mes. Acá vas a ver la evolución de socios y el ingreso por cuotas.</p>']
   ])}</section>
  </div>`;
}

function financePage(ctx){
  const f=ctx.view.finances;
  if(f.board)return treasury(ctx,{btn,nav,panes,esc,money,signedMoney});
  const choices=f.choices.map(choice=>`<div class="finance-row"><div><h3>${esc(choice.label)}</h3><p class="muted">${esc(choice.detail)}</p>
    <p>Inicial ${money(choice.cost)} · Flujo mensual ${signedMoney(choice.monthly)} · Reputación ${signed(choice.reputation)}</p>${projectedNet(choice)}</div>
    ${btn(ctx,'Aplicar','finance-action',`data-decision="${choice.action}" ${!choice.affordable||ctx.blocked?'disabled':''}`,'subtle')}</div>`).join('');
  const ledger=f.ledger.length?`<div class="tablewrap"><table><thead><tr><th>Mes</th><th>Movimiento</th><th>Importe</th><th>Saldo</th></tr></thead><tbody>
    ${[...f.ledger].reverse().map(row=>`<tr><td>${esc(row.month)}</td><td>${row.action==='MONTH'
      ?`Cierre mensual · ${row.count?row.count.toLocaleString('es-AR')+' socios · ':''}cuotas ${money(row.dues)}, patrocinio ${money(row.sponsor)}, gastos ${money(row.costs)}`
      :esc(row.label??financeOptions[row.action].label)}</td><td>${money(row.amount)}</td><td>${money(row.balance)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">Todavía no hubo movimientos.</p>';
  const income=f.monthly.dues+f.monthly.sponsor,scale=Math.max(income,f.monthly.costs,1);
  const bar=(name,value)=>`<div class="cash-line">${name} <b>${money(value)}</b><meter value="${value}" min="0" max="${scale}"></meter></div>`;
  return `<div class="two-up treasury">${section('Caja del club',`<b class="balance">${money(f.cash)}</b>
    <div class="metrics">${label('Reputación',f.reputation+'/100')}${label('Flujo próximo mes',signedMoney(f.monthly.net))}</div>
    ${bar('Cuotas',f.monthly.dues)}${f.clubs?nav(ctx,'Socios · '+f.clubs[ctx.club].count.toLocaleString('es-AR'),'Socios'):''}${bar('Patrocinio',f.monthly.sponsor)}${bar('Gastos',f.monthly.costs)}
    <small>Presupuesto mensual simulado en pesos argentinos</small>
    ${ctx.view.staff?`<h3>Personal · Directiva</h3><p>${f.cash+f.monthly.net<0?'Alerta de déficit':'Objetivo de caja positivo'} · ${money(f.cash+f.monthly.net)}</p>
    ${ctx.view.staff.people.filter(p=>p.active&&p.term).map(p=>`<p>${esc(p.name)} · ${money(p.fee)} / ${p.term===1?'mes':'sesión'}</p>`).join('')}
    ${nav(ctx,'Revisar acuerdos','Staff')}`:''}`)}
    <section class="panel">${panes(ctx,'finance',[
      ['Decisiones',choices||'<p class="muted">Sin decisiones disponibles este mes.</p>'],
      ['Movimientos',ledger],['Formación',`<p>Escuela de rugby <b>${f.school?'Completa':f.starter?'Barrial':'Cerrada'}</b></p><p>Bonificación de nivel en los ingresos de M15 <b>+${f.intakeBonus}</b></p>${nav(ctx,'Ver Juveniles','Juveniles')}`]
    ])}</section></div>`;
}

function figureTag(slot){
  if(slot?.star)return '<span class="figure-tag">★ Figura</span>';
  if(slot?.candidate)return '<span class="figure-tag possible">☆ Propuesta</span>';
  return '';
}
function identityNote(p){
  const slot=squadPlayers[p.playerId];
  if(p.origin==='ACADEMY_GRADUATE')return 'De juveniles';
  if(slot?.name)return '#'+slot.number+(slot.provisional?' · Puesto provisional':' · Convocatoria');
  return documentedPlayers[p.playerId]?'Real · 2026':'Ficticio';
}
const namedPlayer=id=>documentedPlayers[id]||squadPlayers[id]?.name;
function badge(ctx,id){
  const choice=ctx.lineup??ctx.designation;
  return figureTag(squadPlayers[id])+(id===choice?.captain?' · Capitán':id===choice?.vice?' · Vicecapitán':'');
}
// Panels share their content with the keyboard and touch flows. Keep one form per action.
function panes(ctx,key,entries){
  const current=entries[ctx.panels?.[key]]?ctx.panels[key]:0;
  return `<div class="panes"><div class="pane-switch">${entries.map(([name],i)=>
    btn(ctx,name,'pane',`data-group="${key}" data-index="${i}" aria-pressed="${i===current}"`)).join('')}</div>
    ${entries.map(([,content],i)=>`<div class="pane-body" ${i===current?'':'hidden'}>${content}</div>`).join('')}</div>`;
}

const rating=p=>p.overall;
const playerCols={
  morale:['Motivación',p=>p.morale?.m??0],
  name:['Jugador',p=>playerName(p.playerId)],position:['Posición',p=>p.position],
  age:['Edad',p=>p.age],projection:['POT',p=>p.projected??0],rating:['GRL',rating],
  skills:['Skills',p=>p.rugby.stars],fitness:['Físico',p=>mean(p.fitness)],fatigue:['Fatiga',p=>mean(p.fatigue)],
  status:['Estado',playerStatus],minutes:['Min.',p=>p.matchMinutes],
  training:['Práctica',p=>p.trainingMinutes],speed:['Vel.',p=>p.rugby.speed],vision:['Visión',p=>p.rugby.vision],
  ...Object.fromEntries(Object.entries(attributeLabels).map(([key,label])=>[key,[label,p=>p.attributes[key]]]))
};
const sets={Estado:['age','rating','fitness','fatigue','status','minutes'],Técnica:['rating','skills',...Object.keys(attributeLabels)],Actividad:['skills','speed','vision','training','minutes','status']};
function roster(ctx) {
  const group=ctx.columns??'Estado';
  const columns=['name','position',...(ctx.view.life?['morale']:[]),...sets[group].flatMap(k=>k==='rating'&&ctx.view.life?[k,'projection']:[k])];
  const sort=ctx.sortBy??'position',read=playerCols[sort][1];
  const players=ctx.view.players.filter(p=>p.teamId===ctx.club&&(!ctx.filter||p.position===Number(ctx.filter)))
    .map(p=>({...p,morale:ctx.view.life?.people[p.playerId]}))
    .sort((a,b)=>(typeof read(a)==='string'?read(a).localeCompare(read(b),'es'):read(a)-read(b))*(ctx.reverse?-1:1));
  const cell=(key,p)=>{
    const value=playerCols[key][1](p);
    if(key==='morale')return '<b>'+value+'% '+arrow(p.morale.delta)+'</b>';
    if(key==='name')return btn(ctx,portrait(p.playerId,p.teamId,p.position)+esc(value),'profile',`data-player="${esc(p.playerId)}"`,'player-link')+badge(ctx,p.playerId)+
      (ctx.view.mode==='TOP14'?'<small class="identity-note">'+identityNote(p)+'</small>':'');
    if(key==='position')return `<span class="shirt-no">${value}</span> ${positions[value]}`;
    if(key==='status')return `<span class="status ${available(p)?'good':''}">${value}</span>`;
    if(key==='fitness'||key==='fatigue')return `<meter min="0" max="1" value="${value}"></meter> ${pct(value)}`;
    if(key==='skills')return `<span class="skill-stars">${value} ★</span>`;
    if(key==='rating')return `<b class="grade">${value}</b>`;
    if(key==='projection')return value?`<b class="projection">${value}</b>`:'—';
    return Math.round(value);
  };
  return `<section class="panel roster"><div class="section-tools"><h2>Superior · ${players.length}${ctx.view.life?' <small class="sim-age">Edades simuladas</small>':''}</h2>
    <label>Columnas <select id="columns">${Object.keys(sets).map(k=>`<option ${k===group?'selected':''}>${k}</option>`).join('')}</select></label>
    <label>Posición <select id="position"><option value="">Todas</option>${positions.slice(1).map((p,i)=>`<option value="${i+1}" ${ctx.filter===String(i+1)?'selected':''}>${i+1} · ${p}</option>`).join('')}</select></label></div>
    ${distribution(ctx)}<div class="tablewrap" tabindex="0"><table><thead><tr>${columns.map(key=>`<th aria-sort="${key!==sort?'none':ctx.reverse?'descending':'ascending'}">${btn(ctx,esc(playerCols[key][0])+(sort===key?(ctx.reverse?' ↓':' ↑'):''),'sort','data-key="'+key+'"')}</th>`).join('')}</tr></thead>
    <tbody>${players.map(p=>`<tr>${columns.map(key=>'<td>'+cell(key,p)+'</td>').join('')}</tr>`).join('')}</tbody></table></div></section>`;
}

const mental={decisions:'Decisiones',vision:'Visión',flair:'Atrevimiento'};
const physical={speed:'Velocidad',acceleration:'Aceleración',agility:'Agilidad',balance:'Equilibrio',stamina:'Resistencia'};
const attributes=entries=>Object.entries(entries).map(([name,value])=>`<div class="attribute"><span>${esc(name)}</span><meter min="1" max="99" value="${value}">${value}</meter><b>${Math.round(value)}/99</b></div>`).join('');
const traits=(p,labels)=>Object.fromEntries(Object.entries(labels).map(([key,name])=>[name,p.rugby[key]]));

function profileView(ctx,id) {
  const p=ctx.view.players.find(player=>player.playerId===id);
  if(!p)return roster(ctx);
  const person=documentedPlayers[id],slot=squadPlayers[id];
  const games=ctx.view.appearances?.[id]??[];
  const history=games.length?`<h3>Minutos por fecha</h3><div class="minutes-graph">${games.map(r=>
    `<div title="${r.minutes} minutos"><meter min="0" max="80" value="${r.minutes}"></meter><small>F${r.round}</small></div>`).join('')}</div>
    <div class="tablewrap"><table><thead><tr><th>Fecha</th><th>Min.</th><th>Contactos</th><th>Acciones en carrera</th></tr></thead>
    <tbody>${games.slice().reverse().map(r=>`<tr><td>${r.round}</td><td>${r.minutes}</td><td>${r.contacts}</td><td>${r.runs}</td></tr>`).join('')}</tbody></table></div>`:
    '<p class="muted">Todavía no hay minutos en partidos con informe detallado.</p>';
  return `<div class="split dossier"><section class="panel"><div class="avatar">${portrait(id,p.teamId,p.position)}</div><span class="eyebrow">${slot?.name?'CONVOCATORIA PROPUESTA · #'+slot.number:person?'IDENTIDAD DOCUMENTADA · 2026':'JUGADOR FICTICIO'}</span><h2>${esc(playerName(id))}${slot?.nickname?' «'+esc(slot.nickname)+'»':''}</h2>${figureTag(slot)}
    <p>${namedPlayer(id)?'Edad simulada · ':''}${p.age} años · ${esc(teamName(ctx,p.teamId))} · ${positions[p.position]}</p>
    ${slot?.name?`<p class="muted">${slot.provisional?'Puesto provisional. ':''}Formación, atributos y disponibilidad de juego.</p>`:''}
    ${person?`<p class="muted">Atributos y disponibilidad simulados. <a href="${esc(person.lineup)}" target="_blank" rel="noopener noreferrer">Formación de referencia</a></p>`:''}
    <p class="overall-grade">${ctx.view.life?.people[id]?'Motivación '+ctx.view.life.people[id].m+'% · ':''}Valoración general <b>${rating(p)}</b> / 99</p>
    ${p.projected?`<div class="pathway"><strong>Potencial ${p.projected}</strong> · ${p.projected-rating(p)} pts de margen<br><small>Minutos, entrenamiento y rendimiento. La proyección se revisa al cierre del año.</small></div>`:
      p.age>=31?'<div class="pathway">Desde los 31, la continuidad y el buen rendimiento ayudan a sostener el nivel. Una gran temporada puede sumar un punto.</div>':''}
    ${p.growth?`<small>Esta temporada · ${p.growth>0?'+':''}${p.growth} GRL</small>`:''}
    <p class="skill-stars" aria-label="${p.rugby.stars} de 5 estrellas de evasión">${'★'.repeat(p.rugby.stars)}<span>${'☆'.repeat(5-p.rugby.stars)}</span></p>
    <div class="metrics">${label('Práctica (min)',p.trainingMinutes)}${label('Juego (min)',Math.round(p.matchMinutes))}</div>
    <p class="muted">${playerStatus(p)} · hasta ${p.availability.allowedMinutes} minutos</p>
    <div class="actions">${btn(ctx,ctx.inspectedClub?'Volver al club':ctx.tab==='Captación'?'Volver a captación':ctx.tab==='Club'?'Volver al club':'Volver al plantel','profile-back','','subtle')}
    ${p.teamId!==ctx.club?scoutButton(ctx,p):''}</div></section>
    <section class="panel">${panes(ctx,'player',[
      ['Técnica',attributes(Object.fromEntries(Object.entries(p.attributes).map(([key,value])=>[attributeLabels[key],value])))],
      ['Físico',attributes(traits(p,physical))],
      ['Mental',attributes(traits(p,mental))],
      ...(ctx.view.life?.people[id]?[['Vestuario',personal(ctx,id)]]:[]),
      ['Historial',history],
      ['Carga',Object.entries({CONTACT:'Contacto',RUNNING:'Carrera',MENTAL:'Mental'}).map(([key,name])=>`<p class="domain"><b>${name}</b><span>Condición ${pct(p.fitness[key])} · fatiga ${pct(p.fatigue[key])}</span></p>`).join('')]
    ])}</section></div>`;
}

const shape=[[1,2,3],[4,5],[6,8,7],[9,10],[11,12,13,14],[15]];
function pitch(ctx,xv) {
  const roles=ctx.panels.lineup===3&&ctx.chapter===2;
  const selected=roles?ctx.job:ctx.inspectSlot;
  const action=ctx.view.mode==='TOP14'&&ctx.panels.lineup?'Ver roles':'Ver atributos';
  return `<div class="pitch" aria-label="Quince posiciones de rugby">${shape.map(line=>`<div class="pitch-line">${line.map(n=>{
    const id=xv[n-1]?.playerId,name=id?playerName(id):'Vacante';
    const body=`<b>${n}</b><small>${esc(name.split(' ').at(-1))}</small>`;
    return btn(ctx,body,'position',`data-position="${n}" aria-pressed="${selected===n-1}" aria-label="${action} · ${n} · ${esc(name)} · ${positions[n]}"`,'pitch-player');
  }).join('')}</div>`).join('')}</div>`;
}

function fitLabel(p,slot){
  const fit=adaptation(p,slot);
  const color=fit.label==='Natural'?'inherit':fit.familiarity>=78?'#87d8f6':fit.familiarity>=50?'#f4cf77':'#f59988';
  return `<strong style="color:${color}" title="${fit.label} · ${fit.familiarity}%">${fit.effective}</strong>`;
}
function starterCard(ctx,p,i,change){
  const fit=adaptation(p,i+1);
  const options=Array.from({length:15},(_,j)=>j+1).filter(n=>n!==p.position&&adaptation(p,n).familiarity>=75);
  const id=p.playerId;
  return `<div class="starter-card">
    <div class="starter-head">
      ${btn(ctx,'‹ XV','pane','data-group="lineup" data-index="0" aria-label="Volver al XV"','subtle')}
      <div><strong>${portrait(id,ctx.club,i+1)}${esc(playerName(id))}</strong><small>${i+1} · ${positions[i+1]}${badge(ctx,id)}</small></div>
      <div class="starter-rating"><small>Valoración ${rating(p)} · Puesto</small>${fitLabel(p,i+1)}/99</div>
    </div>
    <div class="starter-tools">${ctx.view.mode==='TOP14'?btn(ctx,'Roles personales','roles',`data-position="${i+1}"`):''}${change}</div>
    <div class="starter-state">${fit.label} · Familiaridad ${fit.familiarity}% · Versatilidad ${p.versatility}/99 · Natural ${p.position} · Alternativas ${options.join(', ')||'—'}${i<3&&p.position!==i+1?' · Scrum sin oposición':''}</div>
    <div class="starter-state">★ ${p.rugby.stars}/5 · Físico ${Math.round(mean(p.fitness)*100)}% · Fatiga ${Math.round(mean(p.fatigue)*100)}% · ${playerStatus(p)}</div>
    <div class="starter-attributes">${attributes(Object.fromEntries(Object.entries(p.attributes).map(([key,v])=>[attributeLabels[key],v])))}
      ${attributes(traits(p,physical))}${attributes(traits(p,mental))}</div>
  </div>`;
}

function preparation(ctx){
  const {training,own}=status(ctx);
  if(!own)return '';
  const opponent=opp(own,ctx.club);
  const home=own.homeTeamId===ctx.club;
  const trainDone=training.length===0;
  const lineupDone=ctx.lineup?.fixtureId===own.fixtureId;
  return `<div class="preparation">
    <div class="prep-match">${crest(opponent)}<div><small>FECHA ${own.round} · ${home?'LOCAL':'VISITANTE'} · ${esc(date(own.localDate))} · ${esc(own.localTime)}</small><b>vs. ${esc(teamName(ctx,opponent))}</b></div></div>
    <div class="prep-steps" role="navigation" aria-label="Pasos de la previa">
      ${btn(ctx,(trainDone?'✓ ':'1 · ')+'Entrenamiento'+(trainDone?'':' ('+training.length+')'),'tab','data-tab="Entrenamiento"',ctx.tab==='Entrenamiento'?'primary':'subtle')}
      ${lineupDone?btn(ctx,'✓ 2 · XV y táctica','tab','data-tab="Táctica"',ctx.tab==='Táctica'?'primary':'subtle'):jump(ctx,own,'2 · Preparar XV','selection')}
      ${lineupDone&&trainDone?btn(ctx,'3 · Dirigir en vivo '+icon('arrow'),'play-live',`data-fixture="${esc(own.fixtureId)}" ${ctx.blocked?'disabled':''}`,'primary'):'<span class="prep-lock">3 · Partido</span>'}
    </div>
  </div>`;
}
const lineupUnits=[
  ['Primera línea',[0,1,2]],
  ['Segunda línea',[3,4]],
  ['Tercera línea',[5,6,7]],
  ['Pareja de medios',[8,9]],
  ['Centros y backs',[10,11,12,13,14]]
];
function tactics(ctx) {
  const clubStyle={DYNAMIC:'Dinámica',CONSERVATIVE:'Conservadora',PHYSICAL:'Física',TERRITORIAL:'Territorial',TECHNICAL:'Técnica',BALANCED:'Equilibrada'}[styleOf(ctx.club)];
  const f=status(ctx).own;
  const squad=ctx.view.players.filter(p=>p.teamId===ctx.club);
  const byId=new Map(squad.map(p=>[p.playerId,p]));
  const lineup=ctx.lineup;
  const choice=tacticLabels[ctx.tactic];
  const fatigueTag=p=>{
    if(!p)return '';
    const v=Math.round(mean(p.fatigue)*100);
    return `<small class="load-pill ${v>=30?'warn':v>=18?'mid':'ok'}" title="Fatiga media">${v}%</small>`;
  };
  // The reference XV is read-only. Only a confirmed selection can start a match.
  const xv=Array.from({length:15},(_,i)=>lineup?byId.get(lineup.starters[i]):squad.find(p=>p.position===i+1&&!p.injury));
  const change=i=>lineup?`<div class="swap-starter"><span aria-hidden="true">⇄ Cambiar</span>
    <select data-slot="${i}" aria-label="Cambiar titular ${i+1} · ${positions[i+1]}" ${ctx.busy?'disabled':''}>${squad.filter(p=>lineup.starters.includes(p.playerId)||lineup.bench.includes(p.playerId)).map(p=>`<option value="${esc(p.playerId)}" ${xv[i]===p?'selected':''}>${adaptation(p,i+1).effective} · ${esc(playerName(p.playerId))} · ${p.position}${available(p)?'':' · '+availabilityLabels[p.availability.availability]}</option>`).join('')}</select></div>`:'';
  const inspected=xv[ctx.inspectSlot];
  const players=inspected?starterCard(ctx,inspected,ctx.inspectSlot,change(ctx.inspectSlot)):
    (xv.slice(0,3).some((p,i)=>p&&p.position!==i+1)?'<p class="muted">Primera línea sin especialista · Scrum sin oposición</p>':'')+lineupUnits.map(([unitTitle,indices])=>`<div class="unit-group"><div class="unit-title">${unitTitle}</div>${indices.map(i=>{
      const cur=xv[i];
      if(!cur)return `<p>${positions[i+1]} · Vacante</p>`;
      const id=cur.playerId;
      const info=`<b>${i+1}</b><span>${portrait(id,ctx.club,i+1)}${esc(playerName(id))}<small>${positions[i+1]}${badge(ctx,id)} ${fatigueTag(cur)}${available(cur)?'':' · '+availabilityLabels[cur.availability.availability]}</small></span>${fitLabel(cur,i+1)}`;
      return `<div class="starter-row">${btn(ctx,info,'attributes',`data-position="${i+1}"`,'starter-info')}${change(i)}</div>`;
    }).join('')}</div>`).join('');
  const trainingPending=status(ctx).training.length>0;
  const support=ctx.view.finances?.clubs?.[ctx.club];
  const plan=`      <div class="tactic-meta"><span class="pill-tag">Identidad del club · ${clubStyle}</span>${f?`<span class="pill-tag">Fecha ${f.round} · ${f.homeTeamId===ctx.club?'Local':'Visitante'}</span>`:''}</div>
      ${support&&f?`<p class="muted">${f.homeTeamId===ctx.club?'El aliento de local impulsa a tu equipo.':'El rival tiene el aliento de su cancha.'} ${support.slump?'El plantel llega con la confianza baja.':''}</p>`:''}
      <div class="plan-grid">
        <div class="field"><label for="tactic-preset">${ctx.view.coach?"Base del sistema · 25%":"Plan de juego"}</label><select id="tactic-preset" ${ctx.busy?'disabled':''}>${Object.entries(tacticLabels).map(([id,[name]])=>`<option value="${id}" ${ctx.tactic===id?'selected':''}>${name}</option>`).join('')}</select><small class="muted">${choice[1]}</small></div>
        ${lineup?`<div class="field"><label for="launcher">Lanzador principal</label><select id="launcher" ${ctx.busy?'disabled':''}>${[10,12,13,15].map(n=>`<option value="${n}" ${(lineup.launcher??10)===n?'selected':''}>${n} · ${esc(playerName(lineup.starters[n-1]))}</option>`).join('')}</select><small class="muted">Se ofrece detrás del primer trío. Si está lejos o en el ruck, lo releva otro back.</small></div>`:''}
        ${lineup?['captain','vice'].map(role=>`<div class="field"><label for="${role}">${role==='captain'?'Capitán':'Vicecapitán'}</label><select id="${role}" ${ctx.busy?'disabled':''}>${lineup.starters.map((id,i)=>`<option value="${esc(id)}" ${lineup[role]===id?'selected':''}>${i+1} · ${esc(playerName(id))}</option>`).join('')}</select></div>`).join(''):''}
        <div class="field"><label for="penalty-choice">Plan ante penales</label><select id="penalty-choice" ${ctx.busy?'disabled':''}>${Object.entries(penaltyLabels).map(([id,name])=>`<option value="${id}" ${ctx.penalty===id?'selected':''}>${name}</option>`).join('')}</select></div>
        <div class="field"><label for="red-card-mode">Reglamento de tarjeta roja</label><select id="red-card-mode" ${ctx.busy?'disabled':''}>${Object.entries(redCardLabels).map(([id,name])=>`<option value="${id}" ${(ctx.redCardMode??'PERMANENT')===id?'selected':''}>${name}</option>`).join('')}</select><small class="muted">Expulsión definitiva por defecto. El reemplazo a los 20 min es una variante opcional sin confirmación para este torneo.</small></div>
      </div>
`;
  const covers=lineup?coversFor(lineup.bench.map(id=>byId.get(id))):null;
  const bench=lineup?`    <div class="bench-head"><h3>Banco · ${lineup.bench.length} suplentes</h3>${Object.keys(lineup.minutes??{}).length?btn(ctx,'Plan automático','bench-auto','','subtle'):''}</div>
    <p class="muted">${Object.keys(lineup.minutes??{}).length?'Plan manual · Entran en el próximo corte habilitado desde el minuto elegido.':'Plan automático · El cuerpo técnico administra el recambio si no elegís minutos ni cambios en vivo.'}</p>
    <ol class="bench">${lineup.bench.map((id,i)=>{
      const p=byId.get(id),pos=covers.get(id);
      return `<li><span><b>${16+i}</b> · ${portrait(id,ctx.club,pos)}${esc(playerName(id))} <small>${positions[pos]}${pos<=3?' · 1ª línea':''}</small> ${fatigueTag(p)}</span>
        <select class="change-time" data-replace="${i}" aria-label="Ingreso de ${esc(playerName(id))}">${[0,40,45,50,55,60,65,70,75].map(m=>'<option value="'+m+'" '+(m===(lineup.minutes?.[id]??0)?'selected':'')+'>'+(m===0?(Object.keys(lineup.minutes??{}).length?'Reserva':'Auto'):m===40?'Entretiempo':m+' min')+'</option>').join('')}</select>
        ${btn(ctx,'↑','bench',`data-index="${i}" data-step="-1" aria-label="Subir a ${esc(playerName(id))}" ${i===0?'disabled':''}`)}
        ${btn(ctx,'↓','bench',`data-index="${i}" data-step="1" aria-label="Bajar a ${esc(playerName(id))}" ${i===lineup.bench.length-1?'disabled':''}`)}</li>`;
    }).join('')}</ol>`:'';
  const launch=`      ${f?`<div class="match-launch">${lineup?`
        ${btn(ctx,'Dirigir en vivo '+icon('arrow'),'play-live',`data-fixture="${esc(f.fixtureId)}" ${ctx.blocked?'disabled':''}`,'primary')}
        ${btn(ctx,'Simular','play',`data-fixture="${esc(f.fixtureId)}" ${ctx.blocked?'disabled':''}`,'subtle')}
        ${trainingPending?nav(ctx,'Entrenar','Entrenamiento'):''}
      `:jump(ctx,f,'Cargar XV sugerido '+icon('arrow'),'selection')}</div>`:'<p class="muted">XV de referencia · Sin partido pendiente</p>'}`;
  return `<div class="tactics-board">
    <section class="field-board">${pitch(ctx,xv)}${launch}</section>
    <section class="panel">${panes(ctx,'lineup',[
      ['XV titular',`<div class="lineup" id="lineup">${players}</div>`],
      ['Suplentes',bench||'Sin partido pendiente.'],['Partido',plan],...(ctx.view.mode==='TOP14'?[['Táctica',editor(ctx,squad,id=>esc(playerName(id)),opponentReport(ctx,f))]]:[])
    ])}</section>
  </div>`;
}

function scoutButton(ctx,p) {
  const following=ctx.shortlist.includes(p.playerId);
  return btn(ctx,following?'Dejar de seguir':'Seguir jugador','shortlist',
    `data-player="${esc(p.playerId)}" aria-pressed="${following}"`,'subtle');
}

function scouting(ctx) {
  const candidates=ctx.view.players.filter(p=>p.teamId!==ctx.club&&
    (!ctx.scoutTeam||p.teamId===ctx.scoutTeam)&&(!ctx.scoutPosition||p.position===Number(ctx.scoutPosition))&&
    (!ctx.onlyShortlist||ctx.shortlist.includes(p.playerId)));
  const observed=ctx.view.clubs.filter(club=>club.teamId!==ctx.club);
  ctx.scoutResults=candidates;
  return section('Seguimiento de jugadores',`
    <div class="section-tools">
      <label>Club <select id="scout-team"><option value="">Todos</option>${observed.map(c=>`<option value="${esc(c.teamId)}" ${c.teamId===ctx.scoutTeam?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Puesto <select id="scout-position"><option value="">Todos</option>${positions.slice(1).map((p,i)=>`<option value="${i+1}" ${String(i+1)===ctx.scoutPosition?'selected':''}>${i+1} · ${p}</option>`).join('')}</select></label>
      <label><input id="scout-shortlist" type="checkbox" ${ctx.onlyShortlist?'checked':''}> Solo seguidos (${ctx.shortlist.length})</label>
    </div>
    ${candidates.length?`<div class="tablewrap" tabindex="0"><table><thead><tr><th>Jugador</th><th>Club</th><th>Puesto</th><th>Edad</th><th>GRL</th><th>Min. jugados</th><th>Seguimiento</th></tr></thead><tbody>
    ${scoutRows(ctx,candidates.slice(0,40))}
    </tbody></table>${candidates.length>40?btn(ctx,'Ver más jugadores · 40 de '+candidates.length,'more-scout','','subtle'):''}</div>`:'<p class="muted">No hay jugadores que coincidan con estos filtros.</p>'}`);
}

export function scoutRows(ctx,players){
  return players.map(p=>`<tr><td>${btn(ctx,portrait(p.playerId,p.teamId,p.position)+esc(playerName(p.playerId)),'profile',`data-player="${esc(p.playerId)}"`,'player-link')}${badge(ctx,p.playerId)} ${ctx.view.mode==='TOP14'?'<small class="identity-note">'+identityNote(p)+'</small>':''}</td>
    <td>${esc(teamName(ctx,p.teamId))}</td><td>${positions[p.position]}</td><td>${namedPlayer(p.playerId)?'—':p.age}</td><td>${rating(p)}</td><td>${Math.round(p.matchMinutes)}</td><td>${scoutButton(ctx,p)}</td></tr>`).join('');
}

function attendance(ctx,days) {
  const day=days.includes(ctx.trainingDay)?ctx.trainingDay:days[0];
  const projections=ctx.view.trainingCalendar.find(session=>session.day===day)?.players??[];
  const targeted=projections.filter(p=>ctx.focus==='SCRUM'?p.position<=8:ctx.focus==='SKILLS'?p.position>=9:true);
  if(!targeted.length)return '<p class="muted">No quedan prácticas programadas esta fecha.</p>';
  const present=targeted.filter(p=>p.allowedMinutes>0);
  const limited=targeted.filter(p=>p.allowedMinutes<Number(ctx.minutes));
  return `<div class="metrics">${label('Jugadores convocados',targeted.length)}${label('Pueden asistir',present.length)}${label('Con limitaciones',limited.length)}</div>
    ${limited.length?`<ul class="agenda">${limited.map(p=>`<li>${icon('clock')}<span>${esc(playerName(p.playerId))} · ${p.reason==='REST'?'Descanso acordado':p.reason==='STUDY'?'Estudio':p.reason==='WORK'?'Trabajo':p.reason==='INJURY'?'Lesión':'Disponibilidad'}</span><small>${p.allowedMinutes?p.allowedMinutes+' min':'Ausente'}</small></li>`).join('')}</ul>`:'<p class="muted">Todos los convocados pueden completar la sesión.</p>'}`;
}

function training(ctx){
  return ctx.view.staff?trainingScreen(ctx,quickTraining,playerName):quickTraining(ctx);
}
function quickTraining(ctx) {
  const days=status(ctx).training;
  const squad=ctx.view.players.filter(p=>p.teamId===ctx.club);
  const info=status(ctx),match=ctx.view.matchDays[info.round-1];
  const week=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map((name,i)=>{
    const day=match+i-5;
    const session=days.includes(day);
    const text=i===5?'Partido':session?'Práctica':i===1||i===3?'Cerrado':'Libre';
    const body=`<b>${name}</b><span>${text}</span>`;
    return session?btn(ctx,body,'session',`data-day="${day}" aria-pressed="${day===(days.includes(ctx.trainingDay)?ctx.trainingDay:days[0])}"`):
      `<div class="${i===5?'match-day':''}">${body}</div>`;
  }).join('');
  return `<div class="planning"><div class="week">${week}</div><div class="two-up">${section('Plan de entrenamiento',days.length?`
   <div class="plan-grid">
     ${lesson(ctx)}<div class="field"><label for="training-day">Próxima sesión</label><select id="training-day" ${ctx.busy?'disabled':''}>${days.map(d=>`<option value="${d}" ${d===ctx.trainingDay?'selected':''}>${d%7===1?'Martes':'Jueves'}</option>`).join('')}</select></div>
     <div class="field"><label for="training-focus">Enfoque</label><select id="training-focus" ${ctx.busy?'disabled':''}>${Object.entries(focusLabels).map(([id,name])=>`<option value="${id}" ${ctx.focus===id?'selected':''}>${name}</option>`).join('')}</select></div>
   </div>
   <details><summary>Adaptación a un puesto · opcional</summary>
     <div class="plan-grid">
       <div class="field"><label for="practice-player">Jugador</label><select id="practice-player"><option value="">Sin trabajo individual</option>${squad.filter(p=>!p.injury).map(p=>`<option value="${esc(p.playerId)}">${esc(playerName(p.playerId))} · ${p.position}</option>`).join('')}</select></div>
       <div class="field"><label for="practice-slot">Puesto a practicar</label><select id="practice-slot">${positions.slice(1).map((name,i)=>`<option value="${i+1}">${i+1} · ${name}</option>`).join('')}</select></div>
     </div>
     <small>Requiere asistencia y una sesión activa. La adaptación no habilita a disputar el scrum en primera línea.</small>
   </details>
   <div class="field"><label for="minutes">Duración en minutos</label>
     <div class="duration-row"><input type="number" id="minutes" min="1" max="100" step="1" value="${esc(ctx.minutes)}" ${ctx.busy?'disabled':''}>
       <div class="preset-chips">${[35,45,60,75].map(m=>btn(ctx,m+' min','train-preset',`data-minutes="${m}"`,Number(ctx.minutes)===m?'primary':'subtle')).join('')}</div>
     </div>
   </div>
   <div class="actions">${btn(ctx,'Guardar sesión','train',ctx.blocked?'disabled':'','primary')}${btn(ctx,'Dar descanso','skip-training',ctx.blocked?'disabled':'','subtle')}</div>
   <p class="muted">Las cargas de cada práctica se reflejan en la fatiga y disponibilidad para el sábado.</p>`:'<p class="muted">Entrenamientos de esta fecha completados. </p>'+nav(ctx,'Revisar XV y banco','Táctica'))}
   ${section('Asistencia prevista y carga',`<div id="training-attendance">${attendance(ctx,days)}</div><h3>Carga media del plantel</h3>`+Object.entries({CONTACT:'Contacto',RUNNING:'Carrera',MENTAL:'Mental'}).map(([id,name])=>{
     const average=squad.reduce((sum,p)=>sum+p.fatigue[id],0)/squad.length;
     return `<div class="attribute"><span>${name}</span><meter min="0" max="1" value="${average}"></meter><b>${pct(average)}</b></div>`;
   }).join(''))}</div></div>`;
}

function fixtureRow(ctx,f,grouped=false) {
  const game=result(ctx,f),score=game?.score;
  const home=f.homeTeamId,away=f.awayTeamId;
  const own=mine(f,ctx.club),pending=f.status==='PENDING';
  const team=id=>esc(displayNames[id.slice(5,-6)]??teamName(ctx,id));
  const action=score&&game.detail!=='SUMMARY'?'report':own&&pending&&f===status(ctx).own?'selection':null;
  const state=score?score[home]+' – '+score[away]:pending?'–':({NOT_PLAYED:'No jugado',BLOCKED:'Bloqueado',INTERRUPTED:'Interrumpido'}[f.status]??f.status);
  const inner=`<span class="kick-time">${grouped?'':'F'+f.round+' · '}${esc(f.localTime.slice(0,5))}${game?.crowd?`<small class="fixture-gate">${icon('people')}${gate(game.crowd.total)}</small>`:''}</span>
    <span class="game-club home">${team(home)}${crest(home,'tiny')}</span>
    <strong data-result="${esc(f.fixtureId)}">${esc(state)}</strong>
    <span class="game-club">${crest(away,'tiny')}${team(away)}</span><span class="match-link">${action==='selection'?'XV ›':action?'›':''}</span>`;
  const style='game-row'+(own?' own-game':'')+(score?' played':'');
  return action?btn(ctx,inner,action,`data-fixture="${esc(f.fixtureId)}" title="${action==='selection'?'Preparar XV':'Ver informe'} · ${esc(date(f.localDate))}"`,style):
    `<div class="${style}" title="${game?.detail==='SUMMARY'?'Simulación resumida':pending?'Pendiente':esc(state)}">${inner}</div>`;
}

function calendar(ctx) {
  const info=status(ctx),at=ctx.calendarRound??info.round;
  const last=ctx.view.fixtures.at(-1).round;
  const round=ctx.view.fixtures.filter(f=>f.round===at);
  const fixtures=ctx.allDates?ctx.view.fixtures:round;
  const toggle=btn(ctx,ctx.allDates?'Ver fecha':'Temporada','all-dates','','subtle');
  const [year,month]=round[0].localDate.split('-').map(Number);
  const first=new Date(Date.UTC(year,month-1,1));
  const months=Array.from({length:new Date(Date.UTC(year,month,0)).getUTCDate()},(_,i)=>{
    const date=new Date(Date.UTC(year,month-1,i+1)).toISOString().slice(0,10);
    const f=ctx.view.fixtures.find(x=>x.localDate===date&&mine(x,ctx.club));
    return f?btn(ctx,i+1,'round',`data-round="${f.round}" aria-pressed="${f.round===at}" title="Fecha ${f.round} · ${esc(teamName(ctx,opp(f,ctx.club)))}"`):`<span>${i+1}</span>`;
  });
  const steps=`<div class="round-step">${btn(ctx,'‹','round',`aria-label="Fecha anterior" data-round="${at-1}" ${at===1?'disabled':''}`)}
    <select id="fixture-round" aria-label="Elegir fecha">${Array.from({length:last},(_,i)=>`<option value="${i+1}" ${at===i+1?'selected':''}>${ctx.view.fixtures.find(f=>f.round===i+1)?.label??'Fecha '+(i+1)}</option>`).join('')}</select>
    ${btn(ctx,'›','round',`aria-label="Fecha siguiente" data-round="${at+1}" ${at===last?'disabled':''}`)}${toggle}</div>`;
  const games=fixtures.map((f,i)=>{
    const prev=fixtures[i-1];
    const heading=prev?.round!==f.round||prev.localDate!==f.localDate?
      `<div class="day-strip">${f.stage?f.label+' · Sede neutral · ':ctx.allDates?'Fecha '+f.round+' · ':''}${esc(date(f.localDate))}</div>`:'';
    return heading+fixtureRow(ctx,f,true);
  }).join('');
  const actions=info.knockout&&!info.finished?btn(ctx,'Continuar · '+info.stage,'advance'):!info.finished&&at===info.round?`<div class="actions">${(!info.own||ctx.view.mode!=='TOP14')&&info.pending.some(f=>!mine(f,ctx.club))?btn(ctx,'Simular rivales','simulate-rival',ctx.blocked?'disabled':'','subtle'):''}${btn(ctx,'Cerrar fecha','close',ctx.blocked?'disabled':'','subtle')}</div>`:info.finished?'':btn(ctx,'Fecha actual','round','data-round="'+info.round+'"');
  return `<div class="two-up calendar-board"><section class="panel"><h2 class="month-label">${first.toLocaleDateString('es-AR',{month:'long',year:'numeric',timeZone:'UTC'})}</h2>
    <div class="month">${[...'LMXJVSD'].map(d=>'<b>'+d+'</b>').join('')}${'<i></i>'.repeat((first.getUTCDay()+6)%7)}${months.join('')}</div>
    ${nav(ctx,'Calendario juvenil '+icon('arrow'),'Juveniles')}</section>
    <section class="panel agenda-detail">${steps}
    <div class="fixture-list">${games}</div>${info.finished?'<small>Temporada finalizada</small>':actions}</section></div>`;
}

function competition(ctx) {
  const top=ctx.view.mode==='TOP14';
  const format=top
    ?`<b>Fase regular · 26 fechas</b> · Ida y vuelta entre 14 equipos. Victoria 4 pts, empate 2, derrota 0. Bonus de 1 por ganar por tres tries de diferencia o más, o perder por hasta siete tantos.</p>
      <p><b>Desempate</b> · Entre los empatados se comparan puntos con bonus, victorias, diferencia de tantos, tantos a favor, diferencia de tries y tries a favor. Si siguen iguales, se repiten los últimos cinco criterios en la tabla general y luego se usa el ranking del año anterior.</p>
      <p><b>Semifinales</b> · 1.º vs. 4.º y 2.º vs. 3.º a partido único en sede neutral. En caso de empate pasa el mejor ubicado.</p>
      <p><b>Final</b> · Si empatan, se simulan dos tiempos de 10 minutos a muerte súbita, con sorteo y cambio de lado. Si persiste el empate se comparan tries, drops, penales, conversiones, menos rojas y menos amarillas. Luego decide el primer try, primer drop, primer penal o mejor posición regular.</p>
      <p><b>Descenso · 13.º y 14.º</b> · Sin repechaje. Por ahora es informativo. Hasta que se incorpore Primera A, los 14 clubes siguen en la próxima temporada.`
    :'Cuatro clubes ficticios, ida y vuelta. El ganador suma 4 puntos y el empate da 2 por equipo. Esta liga experimental no aplica bonus.';
  return `<section class="panel competitions">${panes(ctx,'competition',[
    ['Posiciones',table(ctx)],['Reglamento',`<p>${format}</p>`+nav(ctx,'Ver calendario '+icon('arrow'),'Calendario')+nav(ctx,'Tablas juveniles','Juveniles')],
    ['Fixture oficial 2027',officialRound(ctx)],...(top?[['Playoffs',bracket(ctx)]]:[])
  ])}</section>`;
}

function officialRound(ctx) {
  const showClub=ctx.officialClub!==null;
  const selected=officialRounds.find(round=>round.round===ctx.officialRound)??officialRounds[0];
  const rounds=showClub?officialRounds:[selected];
  return `<p class="muted">Calendario publicado por URBA. Hora general anunciada: 15:30.</p>
    <div class="section-tools">
      <label>Club <select id="official-club"><option value="">Todos</option>${realClubs.map((club,index)=>`<option value="${index}" ${ctx.officialClub===index?'selected':''}>${esc(club.name)}</option>`).join('')}</select></label>
      ${showClub?'':`<label>Fecha <select id="official-round">${officialRounds.map(round=>`<option value="${round.round}" ${round.round===selected.round?'selected':''}>${round.round} · ${esc(date(round.date))}</option>`).join('')}</select></label>`}
    </div>
    <div class="tablewrap" tabindex="0"><table aria-label="Fixture oficial Top 14 2027"><thead><tr><th>Fecha</th><th>Local</th><th>Visitante</th></tr></thead><tbody>
    ${rounds.flatMap(round=>round.games.filter(pair=>!showClub||pair.includes(ctx.officialClub))
      .map(([home,away])=>`<tr><td>${round.round} · ${esc(date(round.date))}</td><td><span class="fixture-crest">${esc(realClubs[home].name)}${crest(realIds[home],'tiny')}</span></td><td><span class="fixture-crest">${crest(realIds[away],'tiny')}${esc(realClubs[away].name)}</span></td></tr>`)).join('')}
    </tbody></table></div><p class="muted"><a href="${fixtureSource}" target="_blank" rel="noopener noreferrer">Fixture original de URBA</a></p>`;
}

function directory() {
  return `<p>Clubes del Top 14 2027 según el fixture publicado por URBA. Consulta histórica y documental, separada de la carrera ficticia.</p><ul class="directory">${realClubs.map(c=>`<li><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.name)}</a></li>`).join('')}</ul>
    <p class="muted"><a href="${fixtureSource}" target="_blank" rel="noopener noreferrer">Fixture 2027</a> · <a href="${directorySource}" target="_blank" rel="noopener noreferrer">Directorio oficial URBA</a></p>`;
}

function bieiAlternate(navy,red){
  const contour='M-16 6C-3 3-2 30 15 25S37 12 49 25s2 23 23 26 27 16 23 28';
  const lines=Array.from({length:13},(_,i)=>
    `<path d="${contour}" transform="translate(0 ${i*3.3-25})"/>`
  ).join('');
  return `<g fill="none" stroke="#c6cbd2" stroke-width=".55" opacity=".74">${lines}</g>
    <path d="M22 3h8l-6 11-5-4zm43 0h-8l6 11 5-4z" fill="${red}"/>
    <path d="M30 5Q43 26 56 5" fill="none" stroke="${navy}" stroke-width="4"/>
    <path d="M37 8Q43 11 49 8" fill="none" stroke="${red}" stroke-width="1.1"/>
    <path d="M54 17l2-1 2 1-1 2 1 2 2-1 1-3 1 1-1 4-3 1-1 2 2 2-1 2-2-.4 .2-2-1-1-1 2-2 .8-.8-1.4 2-1.4 .6-3-2-2 .3-1.5 2 1.2 1-1-1-1z" fill="${red}"/>
    <path d="M52 29q4 2 8 0" fill="none" stroke="${navy}" stroke-width=".8"/>`;
}

function shirt(kit,label,description=label) {
  if(!kit)return `<figure class="kit"><figcaption>${description}</figcaption><p class="muted">Colores sin confirmar</p></figure>`;
  const [base,accent,pattern,secondAccent]=kit;
  const outline='M9 19 24 8l10-3c2 10 16 10 18 0l10 3 15 11-8 15-10-5v44H27V29l-10 5z';
  const stripes=['hoops','hoops-trim','sic'].includes(pattern)?[23,39,55].map((y,i)=>`<path d="M0 ${y}h90v7H0z" fill="${pattern==='sic'&&i===1?'#1b2835':accent}"/>`).join(''):'';
  const trim=(color,width)=>`<path d="M25 7Q43 32 61 7M5 27l22 11m33-2 21-10" stroke="${color}" stroke-width="${width}" fill="none"/>`;
  const mark=color=>`<circle cx="52" cy="21" r="3.5" fill="${color}"/>`;
  const halves=`<path d="M0 0h43v80H0z" fill="${accent}"/>`;
  const print={
    quarters:`<path d="M43 0h43v40H43zM0 40h43v40H0z" fill="${accent}"/>`,
    'cuba-chevron':`<g fill="none" stroke="#182332"><path d="M0 11l43 33 43-33" stroke-width="12"/><path d="M25 7Q43 31 61 7M5 27l22 11m33-2 21-10" stroke-width="6"/></g><path d="M0 11l43 33 43-33" fill="none" stroke="${accent}" stroke-width="4"/>`,
    'lion-colors':mark(accent),
    trim:trim(accent,7),
    'hoops-trim':trim(accent,7),
    'dual-trim':trim(accent,8)+trim(secondAccent,3),
    'trim-mark':trim(accent,7)+mark(secondAccent),
    halves,
    'halves-trim':halves+trim(secondAccent,7),
    sleeves:`<path d="M0 0h24l5 15-4 20H0z" fill="${accent}"/><path d="M86 0H62l-5 15 4 20h25z" fill="${secondAccent}"/>`,
    vertical:`<path d="M26 0h12v80H26zM50 0h12v80H50z" fill="${accent}"/><path d="M38 0h12v80H38z" fill="#fff"/>`,
    yoke:`<path d="M0 0h90v27H0z" fill="#244f88"/><path d="M0 21h90v6H0z" fill="${accent}"/>`
  };
  const clip='jersey-'+label.toLowerCase();
  return `<figure class="kit" data-kit-pattern="${pattern}"><svg viewBox="0 0 86 80" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${outline}"/></clipPath></defs><path d="${outline}" fill="${base}"/>
    <g clip-path="url(#${clip})">${stripes}${pattern==='biei-topography'?bieiAlternate(accent,secondAccent):(print[pattern]??'')}</g><path d="${outline}" stroke="#b7d0e780" stroke-width="1.5" fill="none"/></svg><figcaption>${description}</figcaption></figure>`;
}

function clubPage(ctx) {
  const current=team(ctx,ctx.club);
  const next=status(ctx).future;
  const rival=next?.homeTeamId===ctx.club?next.awayTeamId:next?.homeTeamId;
  const chosen=ctx.clubDetail??(ctx.view.mode==='TOP14'?rival??ctx.club:realIds[0]);
  const documented=realClubs[realIds.indexOf(chosen)];
  const media=clubMedia[chosen];
  const samples=Object.values(documentedPlayers).filter(p=>ctx.view.players.some(v=>v.teamId===chosen&&documentedPlayers[v.playerId]===p)).length;
  return `<div class="split">${section(esc(current.name),`${crest(ctx.club,'large')}${squadCard(ctx,ctx.club)}
    ${ctx.view.finances?.clubs?nav(ctx,'Ver socios','Socios'):''}
    <p class="muted">${ctx.view.mode==='TOP14'?'Las lesiones, el trabajo y los descansos acordados afectan la disponibilidad.':'Rugby amateur. La disponibilidad por estudio y trabajo se aplica al entrenamiento.'}</p>`)}
    ${section('Identidad de los clubes',`<label for="club-detail">Consultar club</label><select id="club-detail">${realClubs.map((c,i)=>`<option value="${realIds[i]}" ${realIds[i]===chosen?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
      <div class="club-detail">${crest(chosen,'large')}<h3>${esc(documented.name)}</h3></div>${team(ctx,chosen)?btn(ctx,'Ver ficha del club','club-inspect',`data-team="${esc(chosen)}"`,'subtle'):''}${squadCard(ctx,chosen)}
      <div class="kits">${shirt(media.kits[0],'Titular')}${shirt(media.kits[1],'Alternativa',media.historicalAlternateSource?'Alternativa histórica':'Alternativa')}</div>
      ${media.historicalAlternateSource?`<p class="muted">Blanca con V azul y negra. Vigencia en Primera para 2027 sin confirmar. <a href="${esc(media.historicalAlternateSource)}" target="_blank" rel="noopener noreferrer">Fuente de la alternativa</a></p>`:''}
      ${formSummary(chosen,'FIRST')}
      ${media.alternateReference?`<p class="muted">${esc(media.alternateReference)}</p>`:''}
      <p class="muted">Esquemas de los colores publicados. ${samples?samples+' identidades documentadas en la partida. ':''}<a href="${esc(media.source)}" target="_blank" rel="noopener noreferrer">Fuente de indumentaria</a> · <a href="${esc(documented.url)}" target="_blank" rel="noopener noreferrer">Ficha URBA</a></p>`)}
    </div>`;
}

const statLabels={mauls:'Mauls',exits:'Salidas desde las 22',skills:'Amagues intentados',lineBreaks:'Quiebres de línea',fiftyTwentyTwos:'50:22',drops:'Drops convertidos',offloads:'Pases en el contacto',boxKicks:'Cajones',highBallsWon:'Pelotas aéreas ganadas',tacklesDominant:'Tackles dominantes',goalAttempts:'Patadas a los palos',defendersBeaten:'Defensores superados',tries:'Tries',penaltyGoals:'Penales a los palos',carries:'Acarreos',passes:'Pases',meters:'Metros de acarreo',kicks:'Patadas',tackles:'Tackles',turnoversWon:'Recuperaciones',scrumsWon:'Scrums ganados',lineoutsWon:'Lineouts ganados',possessionMs:'Posesión (min)'};
function dataCentre(ctx) {
  const archives=(ctx.view.history??[]).slice().reverse().map(year=>{
    const fixtures=year.results.filter(r=>Object.hasOwn(r.score,ctx.club));
    const games=fixtures.map(r=>{
      const rival=Object.keys(r.score).find(t=>t!==ctx.club);
      return `<p>${esc(teamName(ctx,rival))} · ${r.score[ctx.club]} – ${r.score[rival]}</p>`;
    }).join('');
    return `<details><summary>Temporada ${year.season}</summary>
      ${year.cup?`<h3>Campeón · ${esc(teamName(ctx,year.cup.champion))}</h3><p>Subcampeón · ${esc(teamName(ctx,year.cup.runnerUp))}</p>`:''}<h3>Fase regular</h3>${year.table.map((t,i)=>`<p>${i+1} · ${esc(t.name)} · ${t.points} pts</p>`).join('')}
      <h3>Primera · ${fixtures.length} PJ</h3>${games}
      <h3>M19 A · ${year.m19.length} PJ</h3>${year.m19.map(r=>`<p>F${r.round} · ${esc(teamName(ctx,r.opponent))} · ${r.score} – ${r.against}</p>`).join('')}</details>`;
  }).join('');
  const confirmed=ctx.view.fixtures.filter(f=>f.status==='COMPLETED');
  const allScores=ctx.view.results.flatMap(r=>Object.values(r.score));
  return `<div class="split">${section('Temporada en números',`<div class="metrics">${label('Partidos jugados',confirmed.length)}${label('Puntos anotados',allScores.reduce((a,b)=>a+b,0))}${label('Puntos por partido',confirmed.length?(allScores.reduce((a,b)=>a+b,0)/confirmed.length).toFixed(1):'—')}</div>${archives}`)}
    ${section('Informes de partido',confirmed.length?confirmed.slice().reverse().map(f=>fixtureRow(ctx,f)).join(''):'<p class="muted">Los informes aparecen al simular el primer encuentro.</p>')}</div>`;
}

export function trainingAttendance(ctx) {return attendance(ctx,status(ctx).training)}

export function benchUse(frames,seen,teamId){
  const enteredIds=new Set(),temporary=new Set();
  for(let i=0;i<=seen&&i<frames.length;i++){
    const e=frames[i].events[0];
    if(e.type!=='SUBSTITUTION'||e.teamId!==teamId)continue;
    const [out,id]=e.actorIds;
    if(e.reason==='FRONT_RETURN')temporary.delete(out);
    else if(e.reason==='FRONT_COVER')temporary.add(id);
    else enteredIds.add(id);
  }
  return {enteredIds,temporary};
}

// Tracked dots keep their original slot key after substitutions. Resolve
// their current shirt against the pinned team sheet, not today's selection.
export function shirtId(report,dot){
  if(dot.id)return dot.id;
  const side=Number(dot.key.split('-')[0]);
  const team=report.teams.find(t=>t.teamId===(side?report.f.awayTeamId:report.f.homeTeamId));
  return (dot.number<=15?team?.starters[dot.number-1]:team?.bench[dot.number-16])?.playerId;
}
export function ballLabel(report,sample){
  const frame=report.frames[sample.index],event=frame?.events[0];
  const next=report.frames[sample.index+1]?.events[0];
  const onTee=next?.type==='POSTS_KICK'&&next.kind!=='DROP'&&
    sample.playMs>(frame.tick!=null?frame.tick*200:frame.clockMs)+5400;
  const kicker=onTee?next:event?.type==='POSTS_KICK'||event?.type.endsWith('_ATTEMPT')?event:null;
  if(kicker?.actorIds[0])return playerName(kicker.actorIds[0]);
  const holder=sample.dots.find(p=>p.active&&!p.absent);
  const id=holder&&shirtId(report,holder);
  if(id)return holder.number+' · '+playerName(id);
  if(event?.type==='SCORE'&&event.actorIds[0])return playerName(event.actorIds[0]);
  return '';
}
function comparePlayer(p,out,loads){
  const load=loads.get(p.playerId)??mean(p.fatigue);
  const energy=Math.max(0,Math.round((1-load)*100));
  return `<div class="compare-side"><small>${out?'↓ SALE':'↑ ENTRA'}</small><b>${portrait(p.playerId,p.teamId,p.position)}${esc(playerName(p.playerId))}</b>
    <span>Valoración <strong>${rating(p)}/99</strong></span>
    <span>Energía <strong>${energy}%</strong></span><meter min="0" max="100" low="40" high="70" optimum="100" value="${energy}"></meter></div>`;
}

export function liveBenchPanel(ctx,report,finished){
  if(!report.live||!ctx.lineup)return '';
  if(benchLocked(report))return section('Repetición',
    '<p>Los cambios se habilitan cuando volvés al momento actual del partido.</p>','live-bench-card bench-locked');
  const curPeriod=report.segment?.period??1;
  const curClockMs=report.motion?report.motion.samples[0].clockMs+report.elapsed*1000:
    (report.frames[report.seen]?.clockMs??0);
  const currentMin=Math.min(79,Math.max(1,Math.ceil((report.currentTime??((curPeriod-1)*2400000+curClockMs))/60000)));
  const ownTeam=report.teams.find(t=>t.teamId===ctx.club);
  const squad=new Map(ctx.view.players.filter(p=>p.teamId===ctx.club).map(p=>[p.playerId,p]));
  const {enteredIds,temporary}=benchUse(report.frames,report.seen,ctx.club);
  const planned=ownTeam?.plannedSubstitutions??[];
  const pendingByBench=new Map(planned.filter(s=>!enteredIds.has(s.inPlayerId)).map(s=>[s.inPlayerId,(s.period-1)*40+Math.round(s.notBeforeClockMs/60000)]));
  const loads=new Map();
  for(const dot of report.currentDots??[])if(dot.fatigue!=null)loads.set(shirtId(report,dot),dot.fatigue*15/20);
  const rows=ctx.lineup.bench.map((benchId,i)=>{
    const bp=squad.get(benchId),pos=ownTeam?.bench.find(b=>b.playerId===benchId)?.eligiblePositions[0]??bp?.position;
    const starterId=ctx.lineup.starters[pos-1],sp=squad.get(starterId);
    const done=enteredIds.has(benchId);
    const pendingMin=pendingByBench.get(benchId);

    let actionHtml='';
    if(temporary.has(benchId)){
      actionHtml='<span class="sub-tag done">Cobertura de primera línea</span>';
    }else if(done){
      actionHtml='<span class="sub-tag done">✓ En cancha</span>';
    }else if(finished){
      actionHtml='<span class="sub-tag">Sin ingresar</span>';
    }else if(pendingMin!==undefined){
      actionHtml=`<span class="sub-tag queued">Programado ${pendingMin}'</span>
        ${btn(ctx,'Entrar ya','live-sub',`data-bench="${i}" data-minute="${currentMin}"`,'subtle')}
        ${btn(ctx,'Cancelar','live-sub-cancel',`data-bench="${i}"`,'subtle')}`;
    }else{
      actionHtml=btn(ctx,'Hacer cambio ('+currentMin+"')",'live-sub',`data-bench="${i}" data-minute="${currentMin}"`,'primary');
    }
    return `<div class="live-sub-row">
      <div><b>${pos} · ${positions[pos]} → ${16+i}</b>
        ${done||temporary.has(benchId)?esc(playerName(benchId)):`<div class="compare-pair">${comparePlayer(sp,true,loads)}${comparePlayer(bp,false,loads)}</div>`}</div>
      <div class="live-sub-actions">${actionHtml}</div>
    </div>`;
  }).join('');
  return section('Banco en vivo · '+enteredIds.size+'/'+ctx.lineup.bench.length+' realizados',`
    <p class="muted">Los cambios se hacen en la próxima interrupción.</p>
    <div class="live-bench-list">${rows}</div>
  `,'live-bench-card');
}

// Count only events already shown. The final report remains authoritative.
export function matchCounts(report,index){
  const sides=[report.f.homeTeamId,report.f.awayTeamId];
  const values={CARRY:[0,0],PASS:[0,0],TACKLE:[0,0],KICK:[0,0],SUBSTITUTION:[0,0]};
  for(let i=0;i<=index;i++){
    const event=report.frames[i].events[0],side=sides.indexOf(event.teamId);
    if(side!==-1&&Object.hasOwn(values,event.type))values[event.type][side]++;
  }
  return Object.entries({CARRY:'Acarreos',PASS:'Pases',TACKLE:'Tackles',KICK:'Patadas',SUBSTITUTION:'Cambios'}).map(([k,name])=>
    `<p><b>${values[k][0]}</b>${name}<b>${values[k][1]}</b></p>`).join('');
}

const gate=n=>n.toLocaleString('es-AR');
function attendanceReport(c){
  if(!c)return '';
  return `<div class="crowd-report"><strong>${icon('people')}${gate(c.total)} espectadores</strong>
    <div><span>Local <b>${gate(c.local)}</b></span><span>Visitante <b>${gate(c.visitors)}</b></span>${c.other?`<span>Neutrales <b>${gate(c.other)}</b></span>`:''}</div>
    <p>${c.classic?esc(c.classic)+' · ':''}${c.weather==='RAIN'?'Lluvia · ':''}${c.neutral?'Sede neutral.':c.homeSlump?'El local llegó con la confianza baja pese al aliento de su gente.':'El local tuvo el impulso de su hinchada.'}${c.awaySlump?' La visita llegó desmotivada.':''}</p></div>`;
}
function livePosition(ctx,report,rivals){
  const {view,club}=ctx,own=report.f;
  if(!view.priorOrder||!mine(own,club))return '';
  const before=new Set(view.fixtures.filter(f=>f.round<own.round).map(f=>f.fixtureId));
  const results=view.results.filter(r=>before.has(r.fixtureId));
  for(const f of rivals){
    if(f.localDate!==own.localDate||f.localTime!==own.localTime)continue;
    const g=report.simultaneousGames?.[f.fixtureId]??result(ctx,f);
    if(!g?.halfTries||!g.half)return '';
    results.push({score:g.half,tries:g.halfTries});
  }
  const end=report.timeline[report.halfIndex].frameIndex,tries={};
  for(const frame of report.frames.slice(0,end+1)){
    const event=frame.events[0];
    if(event.type==='SCORE'&&['TRY','PENALTY_TRY'].includes(event.kind))tries[event.teamId]=(tries[event.teamId]??0)+1;
  }
  results.push({score:replayScores(report,end),tries});
  const rows=top14Table(view.clubs,results,priorRanks(view.priorOrder));
  const t=rows.find(r=>r.teamId===club);
  return ` · ${t.rank}º provisional (${t.points} pts)`;
}
function otherPitches(ctx,report,finished){
  const own=report.f;
  if(ctx.view.mode!=='TOP14')return '';
  const rivals=ctx.view.fixtures.filter(f=>f.round===own.round&&f.fixtureId!==own.fixtureId);
  const name=id=>esc(clubMedia[id]?.short??teamName(ctx,id));
  const rows=rivals.map(f=>{
    const {homeTeamId:h,awayTeamId:a}=f;
    const game=report.simultaneousGames?.[f.fixtureId]??result(ctx,f);
    const together=f.localDate===own.localDate&&f.localTime===own.localTime;
    const points=together&&(finished?game?.score:game?.half);
    const when=together?'—':(f.localDate===own.localDate?'':f.localDate.slice(5).split('-').reverse().join('/')+' ')+f.localTime.slice(0,5);
    return `<li ${points?(finished?'data-final':'data-half'):''} aria-label="${esc(teamName(ctx,h))} ${points?points[h]+' a '+points[a]:esc(when)} ${esc(teamName(ctx,a))}">
      <span>${name(h)}${crest(h)}</span><b>${points?points[h]+' – '+points[a]:esc(when)}</b><span>${crest(a)}${name(a)}</span></li>`;
  });
  if(!rows.length)return '';
  return `<section class="round-board"><h3>${finished?'Resultados':'Parciales'} · F${own.round}${finished?'':livePosition(ctx,report,rivals)}</h3><ul>${rows.join('')}</ul></section>`;
}
function scoreSheet(ctx,report,cue,finished){
  const others=otherPitches(ctx,report,finished);
  const game=finished&&ctx.view.cup?.games.find(g=>g.fixtureId===report.f.fixtureId);
  const score=game?.score??cue.score;
  const outcome=game?`<small class="final-gate">${report.f.stage==='FINAL'?'Campeón':'Clasifica'} · ${esc(teamName(ctx,game.winner))}<br>${game.reason}${game.extra?' · '+game.extra.minute+'′':''}</small>`:'';
  const {homeTeamId:h,awayTeamId:a}=report.f;
  const coach=id=>id===ctx.club&&ctx.view.life?`<small class="coach-result">${coachBadge(ctx.view.life.director??undefined,id,esc)}</small>`:directorFor(id)?
    `<small class="coach-result">${portrait(directorKey(id),id)} ${esc(directorFor(id)[0])}</small>`:'';
  const first=replayScores(report,report.timeline[report.halfIndex].frameIndex);
  const row=(label,home,away)=>`<div class="split-score"><b>${home}</b><small>${label}</small><b>${away}</b></div>`;
  return `<div class="replay-checkpoint match-result${others?' with-round':''}">
    <div class="score-sheet"><div class="team-sheet">${crest(h,'large')}<strong>${esc(displayNames[h.slice(5,-6)]??teamName(ctx,h))}</strong>${coach(h)}</div>
    <div><div ${finished?'id="final-score"':''}>${finished?(report.live&&report.f.stage?'80′':'Final'):'Entretiempo'} ${score[h]} : ${score[a]}</div>
    ${row('1.er tiempo',first[h],first[a])}${finished?row('2.º tiempo',cue.score[h]-first[h],cue.score[a]-first[a]):''}
    ${outcome}${report.crowd?`<small class="final-gate">${gate(report.crowd.total)} espectadores</small>`:''}</div>
    <div class="team-sheet">${crest(a,'large')}<strong>${esc(displayNames[a.slice(5,-6)]??teamName(ctx,a))}</strong>${coach(a)}</div></div>${others}</div>`;
}

function reportView(ctx) {
  const report=ctx.report,{f,stats,segment,motion,selected}=report;
  const finished=selected===report.endIndex;
  const cue=replayCue(report,motion?.samples[0].index??segment.frameIndex);
  const playLabel=report.running?'Pausar':report.review?.done?'Repetir':finished?'Volver a ver':
    segment.checkpoint?'2º tiempo':'Reproducir';
  const archive=canBrowse(report),clip=report.review;
  const modeBanner=report.live&&finished&&!benchLocked(report)
    ?`<div class="match-mode-bar live">${btn(ctx,'Guardar resultado','confirm-live',ctx.blocked?'disabled':'','primary')}</div>`:'';
  const modeLabel=clip?'REPETICIÓN':finished?'FINAL':report.live?'EN VIVO':report.broadcast?'EN JUEGO':'ARCHIVO';
  const mode=clip?'review':archive?'archive':'direct';
  const cinemaButton=btn(ctx,'⛶ Pantalla completa','cinema','aria-pressed="false"','cinema-toggle');
  const controls=clip?`<div class="clip-controls clip-review">
    <span class="clip-source">${esc(clip.title)}${clip.team?' · '+esc(clubMedia[clip.team]?.short??teamName(ctx,clip.team)):''}</span>
    ${clip.automatic?'':`<label>Ritmo <select id="review-speed">${[.5,1,2].map(n=>`<option value="${n}" ${n===(clip.speed??1)?'selected':''}>${n}×</option>`).join('')}</select></label>`}
    ${clip.automatic?'':btn(ctx,playLabel,'replay-toggle')}
    ${btn(ctx,clip.automatic?'Saltar repetición':'Cerrar repetición','review-back','','primary')}
    ${cinemaButton}</div>`:`<div class="clip-controls">
    <label class="replay-speed">Vista <select aria-label="Vista" id="replay-mode"><option value="director" ${ctx.replayMode==='director'?'selected':''}>Automática</option><option value="full" ${ctx.replayMode==='full'?'selected':''}>Partido completo</option><option value="highlights" ${ctx.replayMode==='highlights'?'selected':''}>Destacados</option><option value="quick">Resultado directo</option></select></label>
    <label class="replay-speed">Ritmo <select aria-label="Ritmo" id="replay-speed">${[1,2,4,8].map(speed=>`<option value="${speed}" ${ctx.replaySpeed===speed?'selected':''}>${speed}×</option>`).join('')}</select></label>
    <details class="more-replay"><summary aria-label="Cámara y repeticiones">${archive?'Cámara y jugadas':'Cámara'}</summary><div>
    <label class="replay-speed">Cámara <select id="replay-camera"><option value="auto" ${ctx.replayCamera==='auto'?'selected':''}>Jugada</option><option value="close" ${ctx.replayCamera==='close'?'selected':''}>Cercana</option><option value="full" ${ctx.replayCamera==='full'?'selected':''}>Cancha entera</option></select></label>
    ${report.broadcast&&report.segments?`<label class="auto-tries"><input id="match-tries" type="checkbox" ${ctx.autoTries?'checked':''}> Repetir tries</label>`:''}
    ${archive&&report.segments?'<label class="replay-speed">Repetir <select id="replay-jump" aria-label="Elegir jugada"><option value="">Elegí una jugada</option>'+report.moments.map((m,i)=>m.index<=report.watched?'<option value="'+i+'">'+esc(m.title+(m.team?' · '+teamName(ctx,m.team):''))+'</option>':'').join('')+'</select></label>'+btn(ctx,'↶ 10 s','rewind'):''}</div></details>
    ${finished&&report.live?'':btn(ctx,playLabel,'replay-toggle','','primary')}
    ${cinemaButton}
    ${finished?'':btn(ctx,'Entretiempo','replay-half',segment.period>1||segment.checkpoint?'disabled':'','subtle')}
    ${finished?'':btn(ctx,'Final','replay-end','','subtle')}
    ${archive?btn(ctx,'Salir del informe','report-back','','subtle'):''}
    </div>`;
  const visible=report.frames.slice(0,report.seen+1);
  const changes=visible.filter(f=>f.events[0].type==='SUBSTITUTION');
  const tries=segment.checkpoint?visible.filter(f=>f.events[0].type==='SCORE'&&['TRY','PENALTY_TRY'].includes(f.events[0].kind)):[];
  const scorers=tries.length?section('Tries',tries.map(row=>{
    const e=row.events[0];
    return `<p class="try-row">${crest(e.teamId,'tiny')}<b>${matchClock(row)}</b> ${e.kind==='PENALTY_TRY'?'Try penal':esc(playerName(e.actorIds[0]))}</p>`;
  }).join('')):'';
  const replacements=segment.checkpoint&&changes.length?section('Cambios realizados',changes.map(row=>{
    const e=row.events[0];
    return '<p><b>'+matchClock(row)+' · '+esc(teamName(ctx,e.teamId))+'</b><br>↑ '+esc(playerName(e.actorIds[1]))+' · ↓ '+esc(playerName(e.actorIds[0]))+(e.injury?'<small class=medical> ✚ '+esc(e.injury.kind)+' · '+injuryLength(e.injury)+'</small>':e.reason==='FRONT_COVER'?' <small>(cobertura de primera línea)</small>':e.reason==='FRONT_RETURN'?' <small>(fin de cobertura)</small>':e.reason==='RED_20_MIN'?' <small>(reemplazo roja 20 min)</small>':'')+'</p>';
  }).join('')):'';
  const statsPanel=finished?section('Estadísticas finales',`<div class="tablewrap"><table><thead><tr><th>Acción</th><th>Local</th><th>Visita</th></tr></thead><tbody>
    ${Object.entries(statLabels).map(([key,name])=>`<tr><td>${name}</td><td>${statValue(stats[f.homeTeamId][key],key)}</td><td>${statValue(stats[f.awayTeamId][key],key)}</td></tr>`).join('')}</tbody></table></div>`):'';
  const canCall=report.live&&!finished&&!clip&&(ctx.view.coach||report.payload?.sideline);
  const panel=clip?.automatic?'':finished&&['bench','shouts'].includes(report.sidePanel)?'stats':report.sidePanel??(finished?'stats':'');
  const command=(id,text)=>btn(ctx,text,'match-panel',`data-panel="${id}" aria-pressed="${panel===id}"`);
  const side=id=>`<span data-side="${esc(id)}" title="${esc(teamName(ctx,id))}">${crest(id)} <b>${esc(teamName(ctx,id))}</b><small>${esc(clubMedia[id]?.short??teamName(ctx,id).slice(0,6))}</small></span>`;
  const tactic=tacticLabels[report.tactic??report.payload?.tactic]??tacticLabels.balanced;
  const team=report.teams?.find(t=>t.teamId===ctx.club);
  const plan=section('Plan · '+esc(tactic[0]),`${liveOrders(ctx,report)}<p>${esc(tactic[1])}</p>
    ${team?.starters?.map((p,i)=>`<p><b>${i+1}</b> · ${esc(playerName(p.playerId??p))}</p>`).join('')??''}`);
  return `<div class="replay-layout" data-mode="${mode}" data-panel="${panel??''}"><section class="panel replay-view">
    <header class="replay-score">
    ${side(f.homeTeamId)}
    <strong id="replay-score">${cue.score[f.homeTeamId]} : ${cue.score[f.awayTeamId]}</strong>
    ${side(f.awayTeamId)}</header>
    <div class="replay-caption"><b id="replay-clock">${cue.clock}</b><small>${segment.period}T</small><b id="sanctions"></b><span id="match-wind"></span><span id="replay-pace">${segment.fast?'Cámara rápida':''}</span></div>
    <div class="match-menu">${clip?.automatic?'':command('stats','Datos')+command('plan','Plan')}${canCall?command('shouts','Gritos'):''}${report.live&&!clip&&!finished?command('bench','Cambios'):''}${modeBanner}</div>
    ${motion?`<div class="replay-pitch" aria-label="Cancha táctica">${pitchMarkup(report)}
      <div class="broadcast-strip">${report.crowd?`<span class="live-gate" aria-label="${report.crowd.total} espectadores">${icon('people')}${gate(report.crowd.total)}</span>`:''}
        <span class="broadcast-label">${modeLabel}</span></div>
      <div id="injury-alert" hidden></div><div id="replay-try" class="replay-try" role="status" hidden></div></div>
      <b id="phase-title" class="replay-action"></b>`
      :scoreSheet(ctx,report,cue,finished)}
    ${controls}</section>
    <div class="match-drawer">
      ${canCall?`<div data-info="shouts">${shoutPanel(report)}</div>`:''}
      <div data-info="bench">${liveBenchPanel(ctx,report,finished)}</div>
      <div data-info="stats">${attendanceReport(report.crowd)}${scorers}${statsPanel||section('Local · Visita',`<div id="live-stats">${matchCounts(report,report.seen)}</div>`)}${finished?analysis(report,archive,id=>esc(playerName(id))):""}${replacements}</div>
      <div data-info="plan">${plan}</div>
    </div></div>`;
}
function statValue(n,key) {
  return key==='possessionMs'?((n??0)/60000).toFixed(1):Math.round((n??0)*10)/10;
}

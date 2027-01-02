import {unlock,silence,standStyle,volume} from './ambience.mjs';
import {previewDT,playerLooks,previewFace,beginFace,facePanel} from './portraits.mjs';
import {defaultCoach} from '../club/identity.mjs';
import {campClick,campChange} from './camp.mjs';
import {choiceTarget,installChoices,prepareChoices} from './choices.mjs';
import {openBoard} from './board.mjs';
import {shouts} from '../match/strategy.mjs';
import {adjust,resetCoach,sideline,shoutState} from './coaching.mjs';
import {connectCareer} from './career-runner.mjs';
import {TOP14_SQUADS} from '../competition/top14-squads.mjs';
import {realTeamId} from '../competition/catalog.mjs';
import {matchBeats,broadcastCue,reaction} from './body-language.mjs';
import {bindPitch} from './pitch.mjs';
import {motionAt,prepareMotion,trackedMotion,refereeMeeting,meetingPose} from './match-motion.mjs';
import {esc,shell, resumeButton, savedGames, ballLabel, injuryLength, scoutRows, matchCounts, liveBenchPanel, playerName, status, tacticLabels, penaltyLabels, redCardLabels, trainingAttendance} from './desk.mjs';
import {canBrowse,advanceLive,hasResumed,tryReplay,batteryFrameGate,benchLocked,watchLive,liveClip,matchClock,replayCue,replayIndex,replayPosition,replayTimeline,scoreByFrame,scoringFrame,standFrame} from './replay.mjs';
import {consolidated,HUDDLE_XV,COVER_XV} from '../match/spatial-laws.mjs';

// Pages gives both entries the same revision suffix.
const workerURL=new URL(import.meta.url);
workerURL.pathname=workerURL.pathname.replace(/\/app\./,'/worker.');
const app=document.querySelector('#app');
const frame=document.getElementById('game-frame');
installChoices(frame);
const feedback=document.querySelector('#feedback');
const db='urba-playable-v1';
const last='urba-playable-last';
const attempts='urba-playable-attempts:';
const legacyPref='urba-playable-pref:';
const defaultTeam=realTeamId(10);
const validId=id=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(id);
const errorLabels={
  CAREER_TIMEOUT:'El guardado tardó demasiado. Volvé al inicio y revisá las partidas antes de crear otra.',
  DB_CANCELLED:'El navegador no respondió. Volvé a abrir el juego para consultar tus partidas.',
  LIFE_INVALID:'La decisión ya no está disponible. Revisá el vestuario.',
  STAFF_INVALID:'Revisá el grupo, los responsables y los bloques de la semana',
  STAFF_DATE:'Terminá primero los días pendientes del plan semanal',
  CAREER_REPLAY_MISMATCH:'No pudimos verificar la partida. El guardado sigue intacto. No borres los datos del juego.',
  STAFF_OVERLAP:'Hay jugadores citados dos veces en un turno',
  STAFF_CONFLICT:'Revisá las horas, los grupos y el presupuesto antes de confirmar',
  STAFF_MOVE:'Elegí una jugada del plan activo',
  STALE_SLOT:'La partida cambió en otra pestaña. Actualizá la lista antes de eliminarla.',
  MANAGER_SCOPE:'La acción queda fuera del club que dirigís',
  MANAGER_POSITION:'Revisá el puesto de cada titular',
  MANAGER_LINEUP:'Revisá el XV y los ocho suplentes',
  ROSTER_UNAVAILABLE:'Hay jugadores sin disponibilidad para el partido',
  MINUTES_SHORTFALL:'El equipo no puede cubrir los minutos del partido',
  MATCH_INTERRUPTED:'El partido quedó interrumpido y no se confirmó un resultado',
  PENDING_WEEK_CLOSURE:'Primero cerrá la fecha actual',
  PLAYER_CLOCK:'Ese día ya pasó',
  ACADEMY_FIXTURE:'La fecha de Juveniles ya se jugó o cambió',
  FINANCE_BUDGET:'El presupuesto de obras no alcanza. Revisá Directiva.',
  FINANCE_ACTION:'Esa decisión ya no está disponible',
  FINANCE_CASH:'La caja no alcanza para cubrir el costo inicial',
  ACADEMY_INTAKE:'El ingreso de M15 de este mes ya está registrado o terminó la temporada',
  ACADEMY_PROMOTION:'Ese jugador o puesto ya no está disponible para la promoción',
};
const getPref=key=>{try{return localStorage.getItem(key)}catch{return null}};
const setPref=(key,value)=>{try{localStorage.setItem(key,value);return true}catch{return false}};
const clearPref=key=>{try{localStorage.removeItem(key);return true}catch{return false}};

const ctx={
  view:null,club:null,tab:'Inicio',busy:false,pending:null,blocked:false,menu:null,compact:matchMedia('(max-width: 1079px)').matches,
  panels:{},slots:[],teamChoice:defaultTeam,filter:'',profile:null,lineup:null,
  tactic:'balanced',penalty:'AUTO',redCardMode:'PERMANENT',academyFocus:'SKILLS',academyLevel:'M19',academySquad:'A',focus:'DEFENSE',minutes:'60',trainingDay:0,report:null,allDates:false,
  replayMode:'director',replaySpeed:1,replayCamera:'auto',shortlist:[],scoutTeam:'',scoutPosition:'',onlyShortlist:false,officialRound:1,officialClub:null
};
const smallScreen=matchMedia('(max-width: 1079px)');

ctx.reverseLandscape=getPref('urba-reverse-landscape')==='1';
document.body.classList.toggle('reverse-landscape',ctx.reverseLandscape);
const quality=getPref('urba-graphics');
ctx.quality=['high','balanced','battery'].includes(quality)?quality:'auto';
ctx.cinema=getPref('urba-cinema')!=='off';
ctx.gains=[0,1,2,3,4,5,6].map(i=>Math.max(0,Math.min(100,Number(getPref('urba-gain'+i)??70)||0)));
ctx.audio=getPref('urba-audio')!=='off';
ctx.autoTries=getPref('urba-try-replays')!=='off';
ctx.reduced=getPref('urba-reduce')==='1';
document.body.classList.toggle('reduced',ctx.reduced);
const cameraPref=getPref('urba-camera'),speedPref=Number(getPref('urba-speed'));
if(['auto','close','full'].includes(cameraPref))ctx.replayCamera=cameraPref;
if([1,2,4,8].includes(speedPref))ctx.replaySpeed=speedPref;
let game,opening;
async function connect(){
  opening??=connectCareer(db,workerURL);
  try{game=await opening}finally{opening=null}
}
let replayFrame;
let drawPitch;
let displayedCue;
let feedbackTimer;

function storedAttempt(id) {
  const raw=getPref(attempts+id);
  if(raw===null)return {kind:'NONE'};
  try{
    const c=JSON.parse(raw);
    const valid=c&&typeof c==='object'&&Object.keys(c).sort().join(',')==='commandId,expectedRevision,payload,type,universeId'&&
      c.universeId===id&&typeof c.commandId==='string'&&c.commandId.length>0&&Number.isInteger(c.expectedRevision)&&c.expectedRevision>=0&&
      ['LIFE','STAFF','SESSION_DAY','COACH','NEXT_SEASON','TRAIN','PLAY','CLOSE_WEEK','MANAGE','RIVALS','ACADEMY_PLAY','ACADEMY_PROMOTE','ACADEMY_INTAKE','ACADEMY_PATH','FINANCE_ACTION'].includes(c.type)&&c.payload&&typeof c.payload==='object'&&!Array.isArray(c.payload);
    return valid?{kind:'PENDING',command:c}:{kind:'INVALID'};
  }catch{return {kind:'INVALID'}}
}

function saveAttempt(command) {
  if(storedAttempt(command.universeId).kind!=='NONE')throw Error('Ya existe una operación sin resolver en esta partida. Actualizá y reintentá el comando guardado.');
  if(!setPref(attempts+command.universeId,JSON.stringify(command)))throw Error('Habilitá el almacenamiento local para guardar la operación.');
}

// Keep the native fullscreen target alive across half-time and replay rebuilds.
let cinema=false,cinemaNative=false,hideControls;
function resizePitch(){
  if(ctx.report?.motion&&drawPitch&&!document.hidden){drawPitch.invalidate();paintReplay()}
}
function reveal(){
  document.body.classList.remove('controls-hidden');
  clearTimeout(hideControls);
  if(cinema&&ctx.report?.running&&!ctx.report.review)hideControls=setTimeout(()=>{
    if(ctx.report?.running&&!ctx.report.review&&!document.activeElement?.matches('.clip-controls select,.clip-controls urba-choice,.choice-sheet button'))
      document.body.classList.add('controls-hidden');
  },3500);
}
function updateScreen(){
  const b=app.querySelector('[data-action=cinema]');
  if(!b)return;
  b.textContent=cinema?'⛶ Salir':'⛶';
  b.setAttribute('aria-label',cinema?'Salir de pantalla completa':'Pantalla completa');
  b.setAttribute('aria-pressed',String(cinema));
  reveal();
}
// CSS only rotates our drawing surface. Prefer a real landscape viewport
// where the host offers one, so system gestures follow the screen edges.
async function landscape(){
  try{await screen.orientation?.lock?.('landscape')}catch{/* Native rotation or the portrait frame stays available. */}
}
async function enterFullscreen(){
  await document.documentElement.requestFullscreen();
  if(document.fullscreenElement)await landscape();
}
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(installed)void landscape();
if(matchMedia('(pointer:coarse)').matches&&screen.orientation?.lock){
  // Only the first real menu tap has activation. Respect a subsequent exit.
  app.addEventListener('click',function startLandscape(event){
    if(!event.isTrusted||!event.target.closest('.entry-link'))return;
    app.removeEventListener('click',startLandscape);
    if(!installed&&document.fullscreenEnabled&&!document.fullscreenElement)enterFullscreen().catch(()=>landscape());
    else void landscape();
  },true);
}
// A restored iPhone web app can expose less space than 100dvh. Use the
// visible rectangle at normal zoom. Let the browser handle pinch zoom.
function fitFrame(){
  const visible=window.visualViewport;
  if(document.hidden||(visible&&Math.abs(visible.scale-1)>.01))return;
  const width=Math.min(innerWidth,visible?.width||innerWidth);
  const height=Math.min(innerHeight,visible?.height||innerHeight);
  if(width<=0||height<=0)return;
  frame.style.left=(visible?.offsetLeft||0)+'px';
  frame.style.top=(visible?.offsetTop||0)+'px';
  frame.style.setProperty('--view-width',width+'px');
  frame.style.setProperty('--view-height',height+'px');
}
let settleFrame,layoutFrame;
function orient(){
  app.inert=ctx.busy||!!document.querySelector('.back-board');
  fitFrame();
  resizePitch();
}
function queueFit(){
  if(layoutFrame||document.hidden)return;
  layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;orient()});
}
function settleViewport(){
  // WebKit can finish rotating after pageshow, without another resize.
  orient();
  queueFit();
  clearTimeout(settleFrame);
  settleFrame=setTimeout(queueFit,350);
}
smallScreen.addEventListener('change',()=>{
  ctx.compact=smallScreen.matches;
  ctx.menu=null;
  const shell=app.querySelector('.shell');
  shell?.classList.toggle('rail',ctx.compact);
  shell?.classList.toggle('menu-open',!ctx.compact);
  app.querySelector('.menu-button')?.setAttribute('aria-expanded',String(!ctx.compact));
});
async function screenMode(on){
  cinema=on;
  const exit=cinemaNative;
  cinemaNative=false;
  document.body.classList.toggle('cinema',on);
  updateScreen();
  resizePitch();
  try{
    if(on&&document.fullscreenEnabled&&!document.fullscreenElement){
      await document.documentElement.requestFullscreen();
      if(!cinema&&document.fullscreenElement)await document.exitFullscreen();
      else if(document.fullscreenElement){cinemaNative=true;await landscape()}
    }else if(!on&&exit&&document.fullscreenElement)await document.exitFullscreen();
  }catch{/* iOS and embedded views retain the CSS viewport. */}
  resizePitch();
}
document.addEventListener('fullscreenchange',()=>{
  // A delayed exit from the previous session must not close CSS cinema.
  if(!document.fullscreenElement&&cinemaNative)screenMode(false);
  else resizePitch();
});
document.addEventListener('keydown',e=>{
  if(ctx.faceDraft&&e.key==='Escape'&&!document.querySelector('.choice-overlay')&&!ctx.busy){closeFace();return}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[data-edit-face]')){
    e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;
  }
  if(app.querySelector('.jump-prompt')){
    if(e.key==='Escape'){e.preventDefault();app.querySelector('[data-action="jump-cancel"]').click()}
    return;
  }
  if(!cinema)return;
  reveal();
  if(e.key==='Escape')screenMode(false);
});
for(const type of ['pointerdown','pointermove','focusin'])app.addEventListener(type,()=>{if(cinema)reveal()});
// Preserve the match position across app switching and back-forward cache.
let suspended;
function suspend(){
  cancelAnimationFrame(layoutFrame);
  layoutFrame=0;
  clearTimeout(settleFrame);
  if(ctx.report?.running){
    suspended=ctx.report;
    stopReplay();
    replayButton();
  }
  pauseReview();
  const review=app.querySelector('#review-minute');
  if(review)showMinute(Number(review.value));
  clearTimeout(hideControls);
}
function resume(event){
  if(document.hidden)return;
  settleViewport();
  if((event?.type!=='pageshow'||event.persisted)&&(installed||document.fullscreenElement)&&matchMedia('(orientation:portrait)').matches)void landscape();
  const previous=suspended;
  suspended=null;
  if(previous&&previous===ctx.report&&!ctx.busy&&!app.inert)startReplay();
}
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',resume);
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
window.addEventListener('resize',queueFit);
window.visualViewport?.addEventListener('resize',queueFit);
window.visualViewport?.addEventListener('scroll',queueFit);
window.addEventListener('orientationchange',settleViewport);
matchMedia('(orientation:portrait)').addEventListener('change',settleViewport);

let reviewTimer;
function pauseReview(){
  clearInterval(reviewTimer);
  reviewTimer=null;
}
function showMinute(minute){
  const slider=app.querySelector('#review-minute');
  if(!slider){pauseReview();return}
  slider.value=minute;
  const events=app.querySelectorAll('.youth-log li');
  let last;
  for(const row of events){
    row.hidden=Number(row.dataset.minute)>minute;
    if(!row.hidden)last=row;
  }
  app.querySelector('.youth-log p').hidden=!!last;
  app.querySelector('#youth-score').textContent=last?.dataset.score??'0 – 0';
  app.querySelector('.youth-halves').hidden=minute!==70;
  app.querySelector('#review-clock').textContent=minute+'′';
  if(minute===70)pauseReview();
  app.querySelector('[data-action=review-play]').textContent=reviewTimer?'Pausa':minute===70?'Repetir':'Seguir';
  const log=app.querySelector('.youth-log');
  log.scrollTop=last?last.offsetTop+last.offsetHeight-log.clientHeight:0;
}
app.addEventListener('input',event=>{
  if(event.target.id==='review-minute'){pauseReview();showMinute(Number(event.target.value))}
});
let scoutObserver;
function moreScouts(button){
  if(!button.isConnected||ctx.busy)return;
  const body=button.parentElement.querySelector('tbody'),start=body.rows.length;
  const candidates=ctx.scoutResults;
  body.insertAdjacentHTML('beforeend',scoutRows(ctx,candidates.slice(start,start+40)));
  if(body.rows.length===candidates.length){scoutObserver?.disconnect();button.remove()}
  else button.textContent='Ver más jugadores · '+body.rows.length+' de '+candidates.length;
}

// The shell is replaced on every view update. Preserve both rail layouts,
// including the selected section across a hidden match or a resized menu.
const navOffsets=new Map();
const staffOffsets=new Map();
function restoreStaffList(){
  const panel=app.querySelector('.personnel');
  if(!panel)return;
  const list=panel.querySelector('.camp-list');
  const selected=list.querySelector(':is(.staff-slot,.camp-row)[aria-pressed=true]');
  let top=staffOffsets.get(panel.dataset.list)??0;
  if(selected){
    // Coordinates in the scrolling column stay vertical even when the
    // phone's entire game surface has a 90 degree transform.
    const sticky=list.querySelector(':scope > .pane-switch')?.offsetHeight??0;
    const start=selected.offsetTop,end=start+selected.offsetHeight;
    if(start<top+sticky)top=start-sticky;
    else if(end>top+list.clientHeight)top=end-list.clientHeight;
  }
  list.scrollTop=top;
}
function railMode(nav){return nav.closest('.rail')?'rail':'expanded'}
function openFace(){
  app.querySelector('.face-overlay')?.remove();
  app.querySelector('.shell').inert=true;
  app.insertAdjacentHTML('beforeend',facePanel(ctx.faceDraft,playerName(ctx.faceDraft.id),esc));
  prepareChoices(app.querySelector('.face-panel'));
  app.querySelector('[data-action=save-face]').focus({preventScroll:true});
}
function closeFace(){
  ctx.faceDraft=null;
  app.querySelector('.face-overlay')?.remove();
  app.querySelector('.shell').inert=false;
}
function render(focus) {
  const pane='.accounts .pane-body:not([hidden])';
  const prices=app.querySelector(pane+' .fee-row')?.parentElement;
  const feeScroll=prices?.scrollTop;
  const personnel=app.querySelector('.personnel');
  if(!ctx.view)staffOffsets.clear();
  else if(personnel)staffOffsets.set(personnel.dataset.list,personnel.querySelector('.camp-list').scrollTop);
  const previous=app.querySelector('#sidebar nav');
  if(previous?.clientHeight)navOffsets.set(railMode(previous),previous.scrollTop);
  pauseReview();
  scoutObserver?.disconnect();
  ctx.scoutResults=null;
  drawPitch?.dispose();
  drawPitch=null;
  if(!ctx.report)clearTimeout(hideControls);
  if(!ctx.report&&cinema)screenMode(false);
  app.setAttribute('aria-busy',String(ctx.busy));
  playerLooks(ctx.view,ctx.report);
  app.innerHTML=shell(ctx);
  if(ctx.faceDraft)openFace();
  const rail=app.querySelector('#sidebar nav');
  if(rail?.clientHeight){
    rail.scrollTop=navOffsets.get(railMode(rail))??0;
    const current=rail.querySelector('[aria-current=page]');
    if(current&&(!previous||ctx.tab!==previous.querySelector('[aria-current=page]')?.dataset.tab||
       railMode(rail)!==railMode(previous)||previous.closest('.shell')?.classList.contains('watching')||focus==='[aria-current="page"]')){
      const y=current.offsetTop;
      rail.scrollTop=Math.max(y+current.offsetHeight-rail.clientHeight,Math.min(y,rail.scrollTop));
    }
  }
  if(ctx.scoutResults?.length>40&&typeof IntersectionObserver==='function'){
    const more=app.querySelector('[data-action="more-scout"]');
    scoutObserver=new IntersectionObserver(entries=>{
      if(entries.some(item=>item.isIntersecting))moreScouts(more);
    },{rootMargin:'200px'});
    scoutObserver.observe(more);
  }
  if(ctx.report?.motion){
    drawPitch=bindPitch(app,ctx.report,playerName,ctx.quality,resizePitch,{life:ctx.view?.life,club:ctx.club,
      pace:()=>ctx.replaySpeed,staff:ctx.view?.staff,cinema:ctx.cinema&&!ctx.reduced,reduced:ctx.reduced,audio:ctx.audio});
    displayedCue=null;
    paintReplay();
  }
  if(ctx.report)updateScreen();
  prepareChoices(app);
  restoreStaffList();
  const fees=app.querySelector(pane+' .fee-row')?.parentElement;
  if(fees&&feeScroll)fees.scrollTop=feeScroll;
  if(focus)choiceTarget(app.querySelector(focus))?.focus({preventScroll:true});
}

function message(text,tone='') {
  clearTimeout(feedbackTimer);
  feedback.textContent=text;
  if(tone)feedback.dataset.tone=tone;
  else delete feedback.dataset.tone;
  if(text&&tone==='ok'){
    feedbackTimer=setTimeout(()=>{
      if(!ctx.busy&&feedback.textContent===text){feedback.textContent='';delete feedback.dataset.tone;}
    },2200);
  }
}

function friendly(error) {
  return errorLabels[error?.message?.replace(/^Error: /,'')]??error?.message??String(error);
}

async function task(label,fn,focus) {
  if(ctx.busy)return;
  ctx.busy=true;
  app.setAttribute('aria-busy','true');
  app.inert=true;
  pauseReview();
  const bar=document.createElement('div');
  bar.className='save-progress';
  bar.setAttribute('role','progressbar');
  bar.setAttribute('aria-label',label);
  app.append(bar);
  message(label+'…','loading');
  try{return await fn()}
  catch(error){message('Error: '+friendly(error),'error')}
  finally{
    ctx.busy=false;
    app.inert=ctx.busy||!!document.querySelector('.back-board');
    render(focus);
  }
}

function syncAttempt() {
  const saved=storedAttempt(ctx.view.universeId);
  ctx.pending=saved.kind==='PENDING'?saved.command:null;
  ctx.blocked=saved.kind!=='NONE';
  return saved;
}

function leadership(starters,draft){
  const captain=[draft?.captain,draft?.vice,starters[7]].find(id=>starters.includes(id));
  const vice=[draft?.vice,starters[9],starters[7]].find(id=>id!==captain&&starters.includes(id));
  return {captain,vice};
}
function draftKey() {
  return 'urba-manager-draft:'+ctx.view.universeId;
}

function readDraft() {
  try{return JSON.parse(getPref(draftKey()))}
  catch{return null}
}

function scoutKey() {
  return 'urba-manager-shortlist:'+ctx.view.universeId;
}

function readShortlist() {
  try {
    const ids=JSON.parse(getPref(scoutKey()));
    return Array.isArray(ids)?[...new Set(ids.filter(id=>ctx.view.players.some(player=>player.playerId===id)))]:[];
  } catch {
    return [];
  }
}

function toggleShortlist(id) {
  if(!ctx.view.players.some(p=>p.playerId===id&&p.teamId!==ctx.club))return;
  const ids=ctx.shortlist.includes(id)?ctx.shortlist.filter(value=>value!==id):[...ctx.shortlist,id];
  if(!setPref(scoutKey(),JSON.stringify(ids))){message('No se pudo guardar el seguimiento.','error');return}
  ctx.shortlist=ids;
  render();
}

function saveDraft() {
  if(ctx.lineup)setPref(draftKey(),JSON.stringify({...ctx.lineup,tactic:ctx.tactic,penalty:ctx.penalty,redCardMode:ctx.redCardMode}));
}

function updateCareer(view) {
  if(ctx.view?.universeId!==view.universeId||ctx.view?.season!==view.season||ctx.view?.week!==view.week)ctx.camp={};
  else if(view.agenda?.done!==ctx.view?.agenda?.done)delete ctx.camp.draft;
  if(ctx.view?.universeId!==view.universeId||ctx.view?.season!==view.season){
    ctx.article=null;ctx.pressFilter='Todas';ctx.pressPage=1;
    ctx.reviewRound=null;
    ctx.panels.youth=0;
    ctx.academyLevel='M19';
    ctx.academySquad='A';
  }
  const reset=!ctx.coachDraft||ctx.view?.universeId!==view.universeId||
    JSON.stringify(ctx.view?.coach?.book)!==JSON.stringify(view.coach?.book);
  ctx.view=view;
  if(reset)resetCoach(ctx);
  ctx.club=view.managedTeamId;
  if(ctx.lineup){
    const ids=new Set([...ctx.lineup.starters,...ctx.lineup.bench]);
    if(!view.fixtures.some(f=>f.fixtureId===ctx.lineup.fixtureId&&f.status==='PENDING')||
      !view.players.filter(p=>p.teamId===ctx.club).every(p=>ids.has(p.playerId)||p.injury))ctx.lineup=null;
  }
}

const stamp=id=>'urba-playable-saved:'+id;
async function listSlots(){
  if(!game)await connect();
  const slots=await game.slots();
  ctx.slots=slots.map(s=>({...s,current:s.id===getPref(last),saved:Number(getPref(stamp(s.id)))||0}))
    .sort((a,b)=>b.saved-a.saved);
}
async function init(create,selected) {
  const id=create?crypto.randomUUID().replaceAll('-',''):selected;
  if(!validId(id)){
    message('No se puede abrir este guardado anterior. Se conservan sus datos.','warn');
    return;
  }
  const director=create?ctx.directorDraft:null;
  await task(create?'Creando partida':'Cargando partida',async()=>{
    if(!game)await connect();
    let view;
    try{view=await game.read(id)}
    catch(error){if(error.message!=='UNIVERSE_NOT_FOUND')throw error}
    if(create&&view){message('La partida ya existe. Usá Continuar partida.','warn');return}
    if(!create&&!view){message('No existe esa partida. Podés crearla.','warn');return}
    if(create){
      const seed=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      const edition={universeId:id,mode:TOP14_SQUADS};
      view=await game.create({edition,seed,constraints:[],managedTeamId:ctx.teamChoice});
      setPref(stamp(id),String(Date.now()));
    }
    updateCareer(view);resetCoach(ctx);
    if(!ctx.club){
      const previous=getPref(legacyPref+id);
      ctx.teamChoice=view.clubs.some(c=>c.teamId===previous)?previous:view.clubs[0].teamId;
    }
    const saved=syncAttempt();
    setPref(last,id);
    const draft=readDraft();
    ctx.designation=draft;
    ctx.shortlist=readShortlist();
    ctx.scoutTeam='';
    ctx.scoutPosition='';
    ctx.onlyShortlist=false;
    ctx.clubDetail=null;
    ctx.inspectedClub=null;
    ctx.tactic=Object.hasOwn(tacticLabels,draft?.tactic)?draft.tactic:'balanced';
    ctx.penalty=Object.hasOwn(penaltyLabels,draft?.penalty)?draft.penalty:'AUTO';
    ctx.redCardMode=Object.hasOwn(redCardLabels,draft?.redCardMode)?draft.redCardMode:'PERMANENT';
    ctx.panels={};
    ctx.academyFocus='SKILLS';
    ctx.academyLevel='M19';
    ctx.academySquad='A';
    ctx.tab='Inicio';
    if(saved.kind==='PENDING')message('Operación pendiente recuperada. Reintentala antes de continuar.','warn');
    else if(saved.kind==='INVALID')message('El intento guardado está dañado. La partida queda protegida contra cambios.','error');
    else message('');
    ctx.directorDraft=null;
  });
  if(director&&ctx.view?.universeId===id)await saveDirector(director);
}
async function saveDirector(d){
  if(await execute(command('LIFE',{op:'director',key:JSON.stringify(d),value:0}))){
    ctx.directorDraft=null;
    message('DT guardado en esta partida.');
  }
}

async function refresh() {
  updateCareer(await game.read(ctx.view.universeId));
  return syncAttempt();
}

async function execute(command) {
  if(ctx.blocked&&!ctx.pending)return false;
  if(!ctx.pending){
    try{saveAttempt(command)}
    catch(error){message(error.message,'warn');return false}
    ctx.pending=command;
  }
  return task('Guardando y verificando operación',async()=>{
    let outcome;
    try{outcome=await game.execute(command)}
    catch(error){
      ctx.blocked=true;
      message('No se pudo confirmar la operación ('+friendly(error)+'). Reintentá el mismo comando.','error');
      return false;
    }
    ctx.blocked=true;
    try{await refresh()}
    catch(error){
      message('No se pudo actualizar la partida. Reintentá la operación guardada.','error');
      return false;
    }
    if(!['COMMITTED','REPLAY','REJECTED','STALE_REVISION','IDEMPOTENCY_CONFLICT'].includes(outcome.kind)){
      message('Respuesta desconocida. El intento se conservó para reintentar.','error');
      return false;
    }
    if(!clearPref(attempts+command.universeId)){
      message('No se pudo limpiar el intento persistido. No inicies otra operación.','error');
      return false;
    }
    if(outcome.receipt?.accepted)setPref(stamp(command.universeId),String(Date.now()));
    ctx.pending=null;
    ctx.blocked=false;
    const notices={
      COMMITTED:['Guardado confirmado','ok'],REPLAY:['Operación ya registrada. Vista actualizada.','ok'],
      REJECTED:['Operación rechazada: '+(outcome.receipt?.reasonCodes??[]).map(code=>errorLabels[code]??code).join(', '),'error'],
      STALE_REVISION:['La partida cambió en otra pestaña. Revisá la vista actualizada.','warn'],
      IDEMPOTENCY_CONFLICT:['La operación entró en conflicto con otra pestaña.','warn']
    };
    const [noticeText,noticeTone]=notices[outcome.kind];
    message(noticeText,noticeTone);
    return outcome.kind==='COMMITTED'||outcome.kind==='REPLAY'&&outcome.receipt?.accepted;
  });
}

function command(type,payload) {
  return {universeId:ctx.view.universeId,commandId:crypto.randomUUID(),expectedRevision:ctx.view.revision,type,payload};
}

function stopReplay(keepAudio=false) {
  if(!keepAudio)silence();
  cancelAnimationFrame(replayFrame);
  if(ctx.report)ctx.report.running=false;
}

// The shell is rebuilt on navigation. Remember the scroll containers of
// this exact button, including horizontally scrolled juvenile tables.
function rememberPosition(button){
  const offsets=[];
  for(let el=button;el&&el!==app;el=el.parentElement)offsets.push([el.scrollLeft,el.scrollTop]);
  return offsets;
}
function returnToButton(selector,offsets){
  render(selector);
  let el=app.querySelector(selector);
  for(const [x,y] of offsets){
    if(!el||el===app)break;
    el.scrollLeft=x;el.scrollTop=y;
    el=el.parentElement;
  }
}

function toTab(tab,focus=true) {
  if(tab!=='Configuración')ctx.directorDraft=null;
  if(feedback.dataset.tone==='ok')message('');
  stopReplay();
  ctx.profile=null;
  ctx.inspectedClub=null;
  ctx.report=null;
  ctx.inspectSlot=null;
  ctx.article=null;
  ctx.tab=tab;
  ctx.calendarRound=null;
  if(ctx.compact)ctx.menu=false;
  render(focus?'[aria-current="page"]':undefined);
  window.scrollTo(0,0);
}

async function selectFixture(fixtureId) {
  if(ctx.pending||ctx.blocked){message('Resolvé la operación pendiente antes de preparar el equipo.');return}
  if(status(ctx).own?.fixtureId!==fixtureId){message('Prepará el XV cuando se abra esa fecha.');return}
  toTab('Táctica',false);
  await task('Preparando el XV',async()=>{
    await refresh();
    if(ctx.blocked||status(ctx).own?.fixtureId!==fixtureId)throw Error('La fecha cambió. Revisá el calendario.');
    const selection=await game.selection(ctx.view.universeId,fixtureId);
    if(selection.status!=='READY')throw Error(selection.reason??selection.status);
    if(selection.revision!==ctx.view.revision){await refresh();throw Error('Actualizá el XV para esta fecha.')}
    const own=selection.teams.find(t=>t.teamId===ctx.club);
    const starters=own.starters.map(p=>p.playerId);
    const bench=own.bench.map(p=>p.playerId);
    const draft=readDraft();
    const squad=ctx.view.players.filter(p=>p.teamId===ctx.club);
    if(draft?.fixtureId===fixtureId&&Array.isArray(draft.starters)&&draft.starters.length===15&&Array.isArray(draft.bench)&&draft.bench.length===bench.length){
      const ids=new Set([...draft.starters,...draft.bench]);
      if(ids.size===15+bench.length&&[...starters,...bench].every(id=>ids.has(id))){
        ctx.lineup={...leadership(draft.starters,draft),fixtureId,starters:draft.starters,bench:draft.bench,minutes:draft.minutes??{},launcher:draft.launcher??10};
        message('XV cargado.','ok');
        return;
      }
    }
    ctx.lineup={...leadership(starters,ctx.view.life??draft),fixtureId,starters,bench,minutes:{}};
    saveDraft();
    message('XV sugerido listo para editar.','ok');
  });
}

function buildReportState(f,report,replay=false,extra={}){
  const plan=replayTimeline(report);
  const cards=report.frames.flatMap(({period,clockMs,events:[e]})=>e.card?[{
    ...e,start:(period-1)*2400000+clockMs,home:e.teamId===f.homeTeamId}]:[]);
  const moments=replayIndex(report.frames,plan.timeline);
  return {f,...report,...plan,cards,moments,watched:replay?-1:report.frames.length,scoreHistory:scoreByFrame(report),beats:matchBeats(report),selected:0,elapsed:0,running:false,
    motion:null,celebration:null,broadcast:replay,live:false,payload:null,...extra};
}

async function showReport(fixtureId,replay=false) {
  const f=ctx.view.fixtures.find(row=>row.fixtureId===fixtureId&&row.status==='COMPLETED');
  if(!f)return;
  stopReplay();
  ctx.profile=null;
  ctx.inspectedClub=null;
  await task('Cargando el informe',async()=>{
    const report=await game.matchReport(ctx.view.universeId,fixtureId);
    ctx.report=buildReportState(f,report,replay);
    setReplaySegment(0);
    message(report.replaySource==='events'?'Resumen según el acta original. La grabación exacta no está disponible.':replay?'Guardado confirmado':'',replay?'ok':'');
  });
  if(replay&&ctx.report?.f.fixtureId===fixtureId&&!matchMedia('(prefers-reduced-motion: reduce)').matches)startReplay();
  window.scrollTo(0,0);
}

function setReplaySegment(index,continuous=false){
  const report=ctx.report,segment=report.timeline[index];
  if(!segment)return;
  const previous=continuous&&report.segment?.period===segment.period?report.motion?.state:null;
  if(!continuous||segment.checkpoint||report.segment?.period!==segment.period){
    report.meeting=report.celebration=report.cardShownUntil=null;
  }
  report.segment=segment;
  report.selected=index;
  if(index===report.endIndex&&!report.live&&!report.review)report.broadcast=false;
  report.elapsed=0;
  report.motion=segment.samples?trackedMotion(segment):
    segment.checkpoint?null:prepareMotion(report,segment,previous);
  const first=report.motion?.samples[0].index??segment.frameIndex;
  if(!continuous){
    report.seen=segment.checkpoint?first:first-1;
    // Highlight segments repeat the previous (fast) segment's final sample.
    if(!report.review)report.soundThrough=segment.samples&&report.timeline[index-1]?.samples?first:first-1;
  }
  if(segment.checkpoint){
    const last=report.timeline[index-1];
    if(last?.samples)report.currentDots=trackedMotion(last).samples.at(-1).dots;
    report.watched=Math.max(report.watched,first);
    watchLive(report);
  }
  displayedCue=null;
}

function reviewAt(position,clip=null,play=false){
  const r=ctx.report;
  const point=r.motion&&motionAt(r.motion,r.elapsed);
  const resume=r.review?.resume??{index:r.selected,elapsed:r.elapsed,play:r.running,seen:r.seen,
    motion:r.motion,clockMs:point?.clockMs,playMs:point?.playMs,cardShownUntil:r.cardShownUntil,meeting:r.meeting};
  const returning=!!r.review&&!clip;
  stopReplay(play&&!r.timeline[position.index].checkpoint);
  r.review=clip?{...liveClip(r,clip),done:false,resume}:null;
  setReplaySegment(position.index);
  r.elapsed=position.elapsed;
  if(r.motion)r.seen=motionAt(r.motion,r.elapsed).index;
  if(!r.review)r.soundThrough=r.seen;
  if(returning){
    r.seen=resume.seen;r.cardShownUntil=resume.cardShownUntil;r.meeting=resume.meeting;
  }
  render();
  if(play&&r.motion)startReplay();
}

function leaveReview(){
  const pos=ctx.report?.review?.resume;
  if(pos)reviewAt(pos,null,pos.play);
}
function syncLiveBench(report,now){
  if(!report.live)return;
  const card=app.querySelector('.live-bench-card');
  if(!card)return;
  const locked=benchLocked(report);
  if(locked!==card.classList.contains('bench-locked')){
    // Rebuild the confirmation controls as well as the bench on catch-up.
    render();return;
  }
  if(locked)return;
  const currentMin=Math.min(79,Math.max(1,Math.ceil(now/60000)));
  if(report.sidePanel!=='bench')return;
  if(report._benchMin!==currentMin||report._benchFrame!==report.seen&&
      report.frames.slice((report._benchFrame??-1)+1,report.seen+1).some(row=>
        row.events[0].type==='SUBSTITUTION'&&row.events[0].teamId===ctx.club)){
    const drawer=card.closest('.match-drawer'),scroll=drawer.scrollTop;
    card.outerHTML=liveBenchPanel(ctx,report,false);
    drawer.scrollTop=scroll;
  }
  report._benchMin=currentMin;
  report._benchFrame=report.seen;
}

function syncShout(report,tick){
  const status=app.querySelector('#order-clock');
  if(!status)return;
  const {text,index}=shoutState(report,tick);
  if(status.textContent===text)return;
  status.textContent=text;
  for(const b of app.querySelectorAll('[data-call]')){
    if(b.dataset.call==='-1')b.disabled=index<0;
    else b.setAttribute('aria-pressed',String(index===Number(b.dataset.call)));
  }
}
function paintReplay(sample=motionAt(ctx.report.motion,ctx.report.elapsed)){
  const report=ctx.report;
  const scene=report.meeting?{...meetingPose(report.meeting),elapsed:report.meeting.elapsed,choice:report.meeting.choice}:null;
  if(!scene&&report.cardShownUntil?.period===report.segment.period&&sample.playMs<report.cardShownUntil.ms&&
     ['YELLOW','RED'].includes(sample.official?.signal)){
    sample={...sample,official:{...sample.official,signal:null}};
  }
  const instant=report.review?.automatic?report.review:null;
  const cue=broadcastCue(report,sample.index,ctx.replayMode);
  if(ctx.audio&&report.running){
    // Stay on the live mix through the referee, supporters and instant replay.
    const source=report.review?.resume;
    const beat=report.beats[source?.seen]??report.beats[sample.index];
    const time=source?.playMs??source?.clockMs??sample.playMs??sample.clockMs;
    const period=report.frames[source?.seen??sample.index].period;
    const levels=[0,1].map(side=>reaction(beat,time,period,side).level);
    report.standStyles??=report.teams.map(team=>standStyle(team.teamId));
    volume(report.crowd,levels,ctx.gains,cue,report.standStyles);
  }
  drawPitch(sample,instant?'close':ctx.replayCamera,scene);
  const clock=app.querySelector('#replay-clock');
  const matchTime=matchClock({period:report.segment.period,clockMs:instant?.resume.clockMs??sample.clockMs});
  if(clock.textContent!==matchTime)clock.textContent=matchTime;
  const now=(report.segment.period-1)*2400000+(instant?.resume.clockMs??sample.clockMs);
  const pendingCard=scene&&!scene.shown?(report.segment.period-1)*2400000+report.frames[report.meeting.index].clockMs:null;
  const cards=report.cards.filter(c=>c.start!==pendingCard&&c.start<=now&&(c.ruling.until==null||c.ruling.until>now));
  const cardText=cards.map(c=>{
    const remaining=c.ruling.until==null?0:Math.max(0,Math.ceil((c.ruling.until-now)/1000));
    const timer=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
    const badge=c.card==='RED'?(c.ruling.redKind==='RED_20_MIN'&&c.ruling.until!=null?"🟥20' "+timer:'🟥'):'🟨 '+timer;
    return (c.home?'L':'V')+c.number+' '+badge;
  }).join(' · ');
  const sanctions=app.querySelector('#sanctions');
  const advantage=sample.official?.advantage;
  const reason=sample.official?.foulReason;
  const fault={MAUL_SIDE:'Entrada lateral',MAUL_BLOCK:'Obstrucción',MAUL_NO_BIND:'Sin vincular',MAUL_PULL:'Derrumbe',MAUL_OFFSIDE:'Offside'}[reason];
  const beneficiary=report.teams[0].teamId===sample.official?.benefit?'Local':'Visita';
  const notice=advantage?(cardText?cardText+' · ':'')+'Ventaja de '+(advantage==='SCRUM'?'scrum':'penal')+' · '+beneficiary+(fault?' · '+fault:''):cardText;
  if(sanctions.textContent!==notice)sanctions.textContent=notice;
  const pace=app.querySelector('#replay-pace');
  const slow=instant&&sample.playMs/1000>=instant.slowFrom;
  const paceLabel=slow?'Cámara lenta':!scene&&!report.celebration&&!report.review&&report.segment.fast&&ctx.replayMode==='director'?'Cámara rápida':'';
  if(instant){
    const label=app.querySelector('.broadcast-label');
    const text=slow?'REPETICIÓN · 0,55×':'REPETICIÓN';
    if(label.textContent!==text)label.textContent=text;
  }
  if(pace.textContent!==paceLabel)pace.textContent=paceLabel;
  report.currentDots=sample.dots;
  report.currentTime=now;
  const carrier=app.querySelector('#phase-title');
  const name=scene?scene.label:report.celebration?.remaining<=report.celebration?.stand?
    'Tribuna · '+ctx.view.clubs.find(c=>c.teamId===report.celebration.teamId)?.name:ballLabel(report,sample);
  if(carrier.textContent!==name)carrier.textContent=name;
  const banner=app.querySelector('#replay-try');
  const teamId=report.celebration?.tryScored&&report.celebration.teamId;
  if(!teamId){if(!banner.hidden)banner.hidden=true;}
  else if(banner.hidden){
    const own=teamId===report.managedTeamId;
    banner.dataset.tone=own?'own':'rival';
    const scoreEvent=report.frames[report.celebration.index].events[0];
    const scorer=scoreEvent.actorIds[0];
    banner.textContent=scoreEvent.kind==='PENALTY_TRY'?'TRY PENAL':own?'¡TRY!':'TRY RIVAL';
    if(scorer&&scoreEvent.kind!=='PENALTY_TRY'){
      const label=document.createElement('span');
      label.textContent=playerName(scorer);
      banner.append(label);
    }
    banner.hidden=false;
  }
  const alert=app.querySelector('#injury-alert');
  const medical=report.medicalNotice;
  if(!report.review&&medical&&performance.now()<medical.expires){
    if(alert.textContent!==medical.text)alert.textContent=medical.text;
    alert.hidden=false;
  }else alert.hidden=true;
  watchLive(report);
  syncLiveBench(report,now);
  if(report.sidePanel==='shouts'&&!instant)syncShout(report,Math.floor(sample.playMs/200));
  if(displayedCue===sample.index)return;
  displayedCue=sample.index;
  const boardIndex=instant?.resume.seen??sample.index;
  const possession=report.frames[boardIndex]?.teamId;
  if(report.live&&report.sidePanel==='plan'&&!instant){
    const status=app.querySelector('#sideline');
    if(status){
      const text=sideline(ctx,report,boardIndex);
      if(status.textContent!==text)status.textContent=text;
    }
  }
  for(const side of app.querySelectorAll('[data-side]')){
    side.classList.toggle('on-ball',side.dataset.side===possession);
    side.setAttribute('aria-label',side.title+(side.dataset.side===possession?' en posesión':''));
  }
  if(report.sidePanel==='stats'&&!instant){
    const board=app.querySelector('#live-stats');
    if(board)board.innerHTML=matchCounts(report,sample.index);
  }
  const select=app.querySelector('#replay-jump');
  report.watched=Math.max(report.watched,sample.index);
  if(select){
    for(let i=select.options.length-1;i<report.moments.length;i++){
      const cue=report.moments[i];
      if(cue.index>report.watched)break;
      const team=ctx.view.clubs.find(c=>c.teamId===cue.team);
      select.add(new Option(cue.title+(team?' · '+team.name:''),String(i)));
    }
    const disabled=select.options.length===1;
    if(select.disabled!==disabled){
      select.disabled=disabled;
      prepareChoices(select.parentElement);
    }
  }
  const {score}=replayCue(report,boardIndex);
  if(report.windIndex!==sample.index){
    report.windIndex=sample.index;
    let i=sample.index;
    while(i>0&&!report.frames[i].events[0].weather)i--;
    const w=report.frames[i].events[0].weather;
    const label=app.querySelector('#match-wind');
    if(label&&w){
      const arrow='→↘↓↙←↖↑↗'[(Math.round(Math.atan2(w.y,w.x)*4/Math.PI)+8)%8];
      label.textContent='Viento '+arrow+' '+Math.round(3.6*Math.hypot(w.x,w.y))+' km/h';
    }
  }
  app.querySelector('#replay-score').textContent=score[report.f.homeTeamId]+' : '+score[report.f.awayTeamId];
}

function confirmJump(r,half,trigger){
  const resume=r.running;
  stopReplay();
  replayButton();
  const overlay=document.createElement('div');
  overlay.className='jump-prompt';
  overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="jump-title" class="panel">
    <h2 id="jump-title">¿Saltar al ${half?'entretiempo':'final del partido'}?</h2>
    <p>${r.live?'No podrás hacer cambios durante el tramo que saltees.':'La reproducción avanzará hasta ese momento.'}</p>
    <div><button type="button" data-action="jump-cancel">Cancelar</button>
    <button type="button" class="primary" data-action="jump-confirm">Saltar a ${half?'40:00':'80:00'}</button></div>
  </section>`;
  const behind=[...app.children].filter(el=>!el.inert);
  for(const el of behind)el.inert=true;
  app.append(overlay);
  overlay.querySelector('button').focus({preventScroll:true});
  overlay.addEventListener('click',event=>{
    event.stopPropagation();
    const action=event.target.closest('button')?.dataset.action;
    if(!action&&event.target!==overlay)return;
    overlay.remove();
    for(const el of behind)el.inert=false;
    if(ctx.report!==r)return;
    if(action==='jump-confirm'){
      setReplaySegment(half?r.halfIndex:r.endIndex);
      render('[data-action="replay-toggle"]');
    }else{
      trigger.focus({preventScroll:true});
      if(resume)startReplay();
    }
  });
}

function replayButton(){
  if(cinema)reveal();
  const report=ctx.report,button=app.querySelector('[data-action="replay-toggle"]');
  if(button)button.textContent=report.running?'Pausar':
    report.review?.done?'Repetir':report.selected===report.endIndex?'Volver a ver':
    report.selected===report.halfIndex?'2º tiempo':'Reproducir';
}

function nextSegment(report,index){
  if(report.review||ctx.replayMode!=='highlights')return index;
  while(index<report.endIndex&&report.timeline[index].fast)index++;
  return index;
}

function startReplay(){
  const report=ctx.report;
  if(!report||report.running||app.inert||(report.live&&report.selected===report.endIndex))return;
  if(document.hidden){suspended=report;return}
  if(!report.motion){
    setReplaySegment(nextSegment(report,report.selected===report.endIndex?0:report.selected+1));
    render('[data-action="replay-toggle"]');
  }
  if(report.review?.done){reviewAt(report.review.start,report.review,true);return;}
  if(!report.review&&report.motion&&report.segment.fast&&ctx.replayMode==='highlights'){
    setReplaySegment(nextSegment(report,report.selected));
    render('[data-action="replay-toggle"]');
  }
  if(!report.motion)return;
  report.running=true;
  replayButton();
  let last=performance.now();
  const drawDue=ctx.quality==='battery'?batteryFrameGate(last):null;
  const tick=now=>{
    if(ctx.report!==report||ctx.busy||!report.running){stopReplay();return;}
    if(document.hidden){suspend();return}
    if(drawDue&&!drawDue(now)){
      replayFrame=requestAnimationFrame(tick);return;
    }
    const elapsed=Math.max(0,Math.min(.16,(now-last)/1000));
    drawPitch?.observeFrame(now-last);
    last=now;
    if(report.meeting){
      const scene=report.meeting;
      scene.elapsed+=elapsed*ctx.replaySpeed;
      if(scene.elapsed>=scene.duration){
        if(scene.card)report.cardShownUntil={period:report.segment.period,ms:scene.tick*200+3500};
        report.meeting=null;
      }
    }
    if(report.celebration){
      report.celebration.remaining-=elapsed;
      if(report.celebration.remaining<=0){
        const {index,tryScored}=report.celebration;
        report.celebration=null;
        const clip=tryScored&&ctx.autoTries&&tryReplay(report,index);
        if(clip&&advanceLive({motion:report.motion,seen:report.seen,elapsed:report.elapsed},report.frames,1)){
          report.lastReplay=index;
          reviewAt(clip.start,clip,true);
          return;
        }
      }
    }
    if(report.review?.automatic&&!advanceLive(report.review.resume,report.frames,elapsed)){
      leaveReview();return;
    }
    const current=report.frames[report.seen];
    const action=current?.events[0];
    const clock=report.motion.samples[0].clockMs+report.elapsed*1000;
    const upcoming=report.frames[report.seen+1];
    // Compress the dead time placing the tee, never the attempt or grounding.
    const placing=!report.review&&report.segments&&ctx.replayMode!=='full'&&upcoming?.events[0].type==='POSTS_KICK'&&
      (action?.kind==='TRY'||action?.type==='PENALTY_DECISION')&&clock-current.clockMs>1800&&
      upcoming.clockMs-clock>3500;
    // The run-up starts 1.8–2.4 seconds before the kick. Protect the
    // whole camera sequence from director compression, including entry.
    const sequence=(report.phaseModel===COVER_XV||report.phaseModel===HUDDLE_XV)&&ctx.cinema&&!ctx.reduced&&ctx.replaySpeed<=2&&
      action?.kind==='TRY'&&upcoming?.events[0].type==='POSTS_KICK';
    const left=sequence?(upcoming.clockMs-clock)/1000:Infinity;
    const ring=sequence&&left<=14.5&&left>3.5&&ctx.replayMode!=='full';
    const fast=!report.review&&ctx.replayMode==='director'&&report.segment.fast;
    // Don't multiply director compression by the user's full speed again.
    const review=report.review;
    const slow=review?.automatic&&(report.motion.samples[0].playMs/1000+report.elapsed)>=review.slowFrom;
    const clipSpeed=review?.automatic?(slow ? .55 : 1):review?.speed??1;
    const focused=report.celebration||report.meeting;
    const speed=review?clipSpeed:focused?ctx.replaySpeed:ring?(ctx.replaySpeed===1&&left>10.5?1.25:1.9):fast?Math.min(48,ctx.replaySpeed*(report.segments?38:12)):
      placing?Math.min(16,ctx.replaySpeed*8):ctx.replaySpeed;
    const maxStep=left>14.5?Math.max(.001,left-14.5):Infinity;
    const step=placing?Math.min(elapsed*speed,maxStep,(upcoming.clockMs-clock-3000)/1000):elapsed*speed;
    report.elapsed=Math.min(report.motion.duration,report.elapsed+step);
    const end=report.review?.end;
    const done=end&&(end.index===report.selected&&report.elapsed>=end.elapsed||
      report.timeline[end.index].checkpoint&&end.index===report.selected+1&&report.elapsed>=report.motion.duration);
    if(done&&end.index===report.selected)report.elapsed=end.elapsed;
    const sample=motionAt(report.motion,report.elapsed);
    if(!review){
      for(const key of ['meeting','celebration']){
        if(report[key]&&hasResumed(report.frames,report[key].index,sample.index))report[key]=null;
      }
      if(consolidated(report.phaseModel)&&report.motion.step){
        const scene=refereeMeeting(report.frames,report.teams,report.seen,sample.index);
        if(scene&&!hasResumed(report.frames,scene.index,sample.index)){
          report.meeting=scene;
          report.celebration=null;
        }
      }
    }
    // A single accelerated frame can cross more than one event.
    const previousSeen=report.seen;
    const tryIndex=review?null:scoringFrame(report.frames,report.seen,sample.index);
    report.seen=Math.max(report.seen,sample.index);
    if(!review){
      for(let i=Math.max(0,previousSeen+1);i<=sample.index;i++){
        const event=report.frames[i].events[0];
        if(event.injury)report.medicalNotice={text:'✚ '+playerName(event.actorIds[0])+' · '+event.injury.kind+' · '+injuryLength(event.injury),expires:performance.now()+4500};
      }
    }
    const cinema=ctx.cinema&&!ctx.reduced&&ctx.replayCamera!=='full';
    const index=tryIndex??(!review&&cinema&&!report.celebration?
      standFrame(report.frames,previousSeen,sample.index):null);
    if(index!==null&&!hasResumed(report.frames,index,sample.index)){
      report.meeting=null;
      const {teamId,type}=report.frames[index].events[0];
      const side=report.teams.findIndex(t=>t.teamId===teamId);
      const fans=side?report.crowd?.visitors:report.crowd?.local;
      const quick=ctx.replaySpeed>2;
      if(tryIndex!==null){
        const stand=cinema&&fans>0?(quick?1.45:2.4):0;
        report.celebration={index,teamId,side,type,tryScored:true,stand,remaining:(stand?1.95:1.1)+stand};
      }else if(fans>0){
        const comeback=report.beats[index].last?.comeback;
        const stand=(comeback?2.4:type==='KICK_TOUCH'?1.95:1.4)*(quick?.65:1);
        report.celebration={index,teamId,side,type,tryScored:false,stand,remaining:stand+.32};
      }
    }
    paintReplay(sample);
    if(done&&review.automatic){leaveReview();return;}
    if(done){report.review.done=true;stopReplay();replayButton();return;}
    if(report.elapsed>=report.motion.duration){
      const next=nextSegment(report,report.selected+1);
      setReplaySegment(next,next===report.selected+1);
      if(report.segment.checkpoint){
        stopReplay();
        render();
        return;
      }
      paintReplay();
    }
    replayFrame=requestAnimationFrame(tick);
  };
  replayFrame=requestAnimationFrame(tick);
}

function buildMatchPayload(f,manual){
  const payload={fixtureId:f.fixtureId,...(ctx.view.mode==='TOP14'&&!f.stage?{matchday:1}:{})};
  if(manual){
    const {starters,bench}=ctx.lineup;
    const minutes=bench.map(id=>ctx.lineup.minutes[id]??0);
    payload.selection={starters,bench,...leadership(starters,ctx.lineup),launcher:ctx.lineup.launcher??10,...(minutes.some(Boolean)||Object.keys(ctx.lineup.minutes).length?{minutes}:{})};
    payload.tactic=ctx.tactic;
    payload.phaseModel=COVER_XV;
    if(ctx.view.mode==='TOP14')payload.medical=1;
    if(ctx.view.coach?.book.library?.v===2&&ctx.view.coach.book.library.moves.length)payload.execution=5;
    payload.penalty=ctx.penalty;
    if(ctx.redCardMode==='RED_20_MIN')payload.redCardMode='RED_20_MIN';
  }
  return payload;
}

function unsavedPlan(){
  return ctx.view.mode==='TOP14'&&ctx.savedPlan!==JSON.stringify(ctx.coachDraft);
}
async function play(f,manual) {
  if(!f||ctx.pending||ctx.blocked)return;
  if(status(ctx).training.length){
    toTab('Entrenamiento');
    message('Resolvé los entrenamientos de la fecha antes de jugar.','warn');
    return;
  }
  if(manual&&ctx.lineup?.fixtureId!==f.fixtureId){await selectFixture(f.fixtureId);return}
  if(manual&&unsavedPlan()&&!confirm('Hay ajustes sin guardar. ¿Jugar con el último plan guardado?'))return;
  const payload=buildMatchPayload(f,manual);
  if(await execute(command('PLAY',payload))&&manual)await showReport(f.fixtureId,true);
}

async function playLive(f) {
  if(!f||ctx.pending||ctx.blocked)return;
  if(status(ctx).training.length){
    toTab('Entrenamiento');
    message('Resolvé los entrenamientos de la fecha antes de dirigir el partido.','warn');
    return;
  }
  if(ctx.lineup?.fixtureId!==f.fixtureId){await selectFixture(f.fixtureId);return}
  if(unsavedPlan()&&!confirm('Hay ajustes sin guardar. ¿Dirigir con el último plan guardado?'))return;
  stopReplay();
  ctx.profile=null;
  ctx.inspectedClub=null;
  const payload=buildMatchPayload(f,true);
  if(!ctx.view.coach&&ctx.view.mode==='TOP14')payload.sideline=1;
  await task('Abriendo partido en vivo',async()=>{
    const report=await game.previewMatch(ctx.view.universeId,payload);
    ctx.report=buildReportState(f,report,true,{live:true,payload});
    setReplaySegment(0);
    message('');
  });
  if(ctx.report?.live&&!matchMedia('(prefers-reduced-motion: reduce)').matches)startReplay();
  window.scrollTo(0,0);
}

async function applyLiveSub(benchIndex,minute,order=null,adjustment=null,request=0,shout=null) {
  const r=ctx.report;
  if(!r?.live||!ctx.lineup||ctx.busy||benchLocked(r)||r.selected===r.endIndex)return;
  const benchId=ctx.lineup.bench[benchIndex];
  if(order===null?!benchId:!ctx.view.coach&&!(r.payload.sideline&&shout!==null))return;
  const wasRunning=r.running;
  const atHalf=r.selected===r.halfIndex;
  const period=r.segment.period;
  const prior=r.timeline.slice(0,r.selected).filter(s=>s.period===period).reduce((n,s)=>n+s.durationMs/1000,0);
  const curSec=prior+r.elapsed;
  const watched=r.watched;
  stopReplay();
  let payload;
  const previousMinutes=ctx.lineup.minutes;
  if(order!==null){
    payload=structuredClone(r.payload);
    const changes=payload.changes??=[];
    const at=atHalf?0:Math.floor((r.motion?motionAt(r.motion,r.elapsed).playMs:0)/200)+1;
    const half=atHalf?2:period,prev=changes.at(-1);
    if(prev&&prev[0]===half&&prev[1]>=at)changes.pop();
    if(changes.length>=24){message('Se alcanzaron las 24 órdenes del partido.','warn');if(wasRunning)startReplay();return}
    if(shout!==null){
      const index=prev?.[2]??ctx.view.coach?.book.active??0;
      const plan=!prev||prev[3]===null?null:prev[3]??ctx.view.coach?.book.plans[index]??null;
      changes.push(shout===-1?[half,at,index,plan]:[half,at,index,plan,0,shout]);
    }else changes.push(request===-1?[half,at,order,null]:request?[half,at,order,adjustment,request]:adjustment?[half,at,order,adjustment]:[half,at,order]);
  }else{
  const ownTeam=r.teams.find(t=>t.teamId===ctx.club);
  const minutesMap={};
  for(const id of ctx.lineup.bench)minutesMap[id]=0;
  if(Object.keys(ctx.lineup.minutes).length){
    for(const [id,m] of Object.entries(ctx.lineup.minutes))minutesMap[id]=m;
  }else{
    for(const s of ownTeam?.plannedSubstitutions??[]){
      minutesMap[s.inPlayerId]=Math.min(79,Math.max(1,(s.period-1)*40+Math.round(s.notBeforeClockMs/60000)));
    }
  }
  minutesMap[benchId]=minute;
  ctx.lineup.minutes=minutesMap;
  payload=buildMatchPayload(r.f,true);
  if(r.payload.sideline)payload.sideline=1;
  if(r.payload.changes)payload.changes=r.payload.changes;
  ctx.lineup.minutes=previousMinutes;
  }
  await task(shout===null?'Aplicando cambio en el banco':'Transmitiendo la indicación',async()=>{
    const report=await game.previewMatch(ctx.view.universeId,payload);
    {
      const seen=Math.max(r.seen??0,r.watched??0);
      if(JSON.stringify(report.frames.slice(0,seen+1))!==JSON.stringify(r.frames.slice(0,seen+1)))
        throw Error('La orden afectaría una jugada ya vista.');
    }
    if(order===null){
      ctx.lineup.minutes=Object.fromEntries(ctx.lineup.bench.map((id,i)=>[id,payload.selection.minutes[i]]));
      saveDraft();
    }
    const next=buildReportState(r.f,report,true,{live:true,payload,sidePanel:r.sidePanel});
    next.watched=Math.min(watched,next.frames.length-1);
    next.lastReplay=r.lastReplay;
    ctx.report=next;
    if(atHalf){
      setReplaySegment(next.halfIndex);
    }else{
      const pos=replayPosition(next.timeline,period,curSec);
      setReplaySegment(pos.index);
      next.elapsed=pos.elapsed;
      if(next.motion)next.seen=motionAt(next.motion,next.elapsed).index;
    }
    message(shout===-1?'Grito cancelado.':shout!==null?shouts[shout][0]+' · Desde la próxima fase':request===-1?'Reglas automáticas desde la próxima fase.':order!==null?'Plan '+'ABC'[order]+' solicitado para la próxima fase.':minute>0?`Cambio programado (${playerName(benchId)} desde ${minute}'). Se aplicará en la próxima interrupción válida.`:`Cambio cancelado para ${playerName(benchId)}.`,'ok');
  });
  if(wasRunning&&ctx.report?.motion)startReplay();
}

async function confirmLiveMatch() {
  const r=ctx.report;
  if(!r?.live||r.selected!==r.endIndex||!r.payload||ctx.pending||ctx.blocked||benchLocked(r))return;
  stopReplay();
  const fixtureId=r.f.fixtureId;
  const payload=r.payload;
  if(await execute(command('PLAY',payload))){
    await showReport(fixtureId,false);
    if(ctx.report&&!ctx.report.live){setReplaySegment(ctx.report.endIndex);render()}
    message('Resultado oficial confirmado y guardado.','ok');
  }
}

async function playRivals(info) {
  if(info.knockout){
    const f=info.pending[0];
    if(f&&!info.own&&await execute(command('PLAY',{fixtureId:f.fixtureId}))){
      ctx.panels.competition=3;
      toTab('Competencias');
    }
    return;
  }
  if(ctx.view.mode!=='TOP14'){await play(info.pending[0],false);return}
  if(info.own){message('Disputá primero el partido de tu club.');return}
  await execute(command('RIVALS',{round:info.round}));
}

async function closeRound() {
  const info=status(ctx);
  if(info.finished||info.knockout||ctx.pending||ctx.blocked)return;
  if(info.pending.length&&!confirm('¿Cerrar la fecha con '+info.pending.length+' partidos pendientes? Quedarán sin resultado.'))return;
  const dispositions=info.pending.map(f=>({fixtureId:f.fixtureId,status:'NOT_PLAYED',reason:'Cierre explícito de fecha'}));
  await execute(command('CLOSE_WEEK',{day:info.closeDay,dispositions,clubManagement:true}));
}

async function saveTraining(rest) {
  if(ctx.pending||ctx.blocked)return;
  const day=Number(app.querySelector('#training-day')?.value);
  ctx.minutes=app.querySelector('#minutes')?.value??ctx.minutes;
  const minutes=Number(ctx.minutes);
  if(!status(ctx).training.includes(day)||!rest&&(!Number.isInteger(minutes)||minutes<1||minutes>100)){
    message('Ingresá entre 1 y 100 minutos para una sesión pendiente.');
    return;
  }
  const playerId=app.querySelector('#practice-player')?.value;
  const slot=Number(app.querySelector('#practice-slot')?.value);
  const plan=rest?null:{focus:ctx.focus,minutes,...(playerId&&ctx.focus!=='RECOVERY'?{playerId,slot}:{})};
  const split=plan&&ctx.view.coach?.book.library?.v===2&&ctx.split;
  if(split&&ctx.study===ctx.secondary){message('Elegí dos áreas de entrenamiento diferentes.','warn');return}
  const study=split?[[ctx.study,100-split*25],[ctx.secondary,split*25]]:ctx.study;
  if(await execute(command('TRAIN',{day,plan,...(plan&&ctx.view.coach?{study}:{})})))ctx.trainingDay=0;
}

async function runDay(){
  const w=ctx.view.staff?.week;
  if(!w||w.done>=4||ctx.pending||ctx.blocked)return;
  if(ctx.camp.draft?.dirty||ctx.camp.draft?.edit){message('Confirmá o descartá los cambios de la semana.','warn');return}
  if(await execute(command('SESSION_DAY',{start:w.start,day:w.done+1}))){
    const report=ctx.view.staff.week.reports.at(-1);
    message(report.alerts[0]??(report.sessions.length+' bloques · '+report.sessions.reduce((n,r)=>n+r.absent.length,0)+' ausencias'),report.alerts.length?'warn':'ok');
  }
}
async function advance() {
  if(ctx.pending||ctx.blocked){message('Resolvé la operación pendiente antes de continuar.');return}
  const info=status(ctx);
  if(info.finished){
    if(ctx.view.mode==='TOP14'&&ctx.view.season<2099&&window.confirm('¿Iniciar la temporada '+(ctx.view.season+1)+' con un calendario generado? La tabla y los resultados anteriores quedarán en el Centro de datos.')){
      if(await execute(command('NEXT_SEASON',{}))){
        ctx.lineup=null;ctx.trainingDay=0;ctx.allDates=false;ctx.panels={};toTab('Inicio');
      }
    }
    return;
  }
  if(ctx.camp?.draft?.dirty||ctx.camp?.draft?.edit){
    ctx.camp.trainingTab=1;toTab('Entrenamiento');message('Confirmá el borrador o descartalo antes de avanzar.','warn');return;
  }
  if(info.training.length){
    if(ctx.view.staff?.week){await runDay();return}
    if(ctx.tab==='Entrenamiento'&&ctx.camp?.trainingTab){
      ctx.camp.trainingTab=1;render();message('Confirmá la semana o elegí Sesión rápida.','warn');return;
    }
    if(ctx.tab==='Entrenamiento'&&!ctx.report)await saveTraining(false);
    else toTab('Entrenamiento');
    return;
  }
  if(info.own){
    if(ctx.tab==='Táctica'&&ctx.lineup?.fixtureId===info.own.fixtureId&&!ctx.report){await play(info.own,true);return}
    await selectFixture(info.own.fixtureId);
    return;
  }
  const rival=info.pending[0];
  if(rival){
    toTab('Calendario',false);
    await playRivals(info);
    return;
  }
  stopReplay();
  ctx.report=null;
  await closeRound();
  if(ctx.view.cup){ctx.panels.competition=3;toTab('Competencias')}
  else toTab('Inicio');
}

function updateAttendance() {
  const panel=app.querySelector('#training-attendance');
  if(panel)panel.innerHTML=trainingAttendance(ctx);
}

app.addEventListener('input',event=>{
  const input=event.target;
  if(input.dataset.dt){previewDT(ctx,input);return}
  if(input.id==='minutes'){ctx.minutes=input.value;updateAttendance()}
});
function refreshEditor(id){
  const top=app.querySelector('.xv-editor')?.parentElement.scrollTop??0;
  render(id?'#'+id:null);
  const pane=app.querySelector('.xv-editor')?.parentElement;
  if(pane)pane.scrollTop=top;
}
app.addEventListener('change',event=>{
  const input=event.target;
  if(input.dataset.dt){previewDT(ctx,input);return}
  if(input.dataset.feature&&ctx.faceDraft){previewFace(ctx.faceDraft,input);return}
  if(input.dataset.camp){campChange(ctx,input,render);return}
  if(input.dataset.filterDrill){
    const panel=input.closest('.drill-list');
    const filters=Array.from(panel.querySelectorAll('[data-filter-drill]'));
    let count=0;
    for(const item of panel.querySelectorAll('[data-shirt]')){
      item.hidden=filters.some(f=>f.value&&!item.dataset[f.dataset.filterDrill].split(' ').includes(f.value));
      if(!item.hidden)count++;
    }
    panel.querySelector('[data-sample]').textContent=count+' secuencias'+(count<5?' · muestra chica':'');
    return;
  }

  if(input.dataset.coach){
    adjust(ctx,input.dataset.coach,Number(input.value));
    if(['split','chapter','job'].includes(input.dataset.coach))render('#'+input.id);
    else if(!['study','secondary'].includes(input.dataset.coach))refreshEditor(input.id);
    return;
  }
  if(input.dataset.gain!=null){
    ctx.gains[input.dataset.gain]=Number(input.value);
    setPref('urba-gain'+input.dataset.gain,input.value);return;
  }
  if(input.id==='cinema'||input.id==='audio'){
    ctx[input.id]=input.checked;
    setPref('urba-'+input.id,input.checked?'on':'off');
    if(input.id==='audio')input.checked?unlock():silence();
    return;
  }
  if(input.id==='graphics-quality'){
    ctx.quality=input.value;
    setPref('urba-graphics',ctx.quality);
    return;
  }
  if(input.id==='default-speed'){ctx.replaySpeed=Number(input.value);setPref('urba-speed',input.value)}
  if(input.id==='default-camera'){ctx.replayCamera=input.value;setPref('urba-camera',input.value)}
  if(input.id==='reverse-landscape'){
    ctx.reverseLandscape=input.checked;
    document.body.classList.toggle('reverse-landscape',input.checked);
    if(!setPref('urba-reverse-landscape',input.checked?'1':'0'))message('El giro solo se aplicará a esta sesión.','warn');
    return;
  }
  if(input.id==='reduce-motion'){
    ctx.reduced=input.checked;setPref('urba-reduce',ctx.reduced?'1':'0');
    document.body.classList.toggle('reduced',ctx.reduced);
  }
  if(input.id==='minutes'){ctx.minutes=input.value;updateAttendance()}
  if(input.name==='career-team'){
    ctx.teamChoice=input.value;
    previewDT(ctx,input);
  }
  if(input.id==='club-detail'){ctx.clubDetail=input.value;render('#club-detail')}
  if(input.id==='auto-tries'||input.id==='match-tries'){
    ctx.autoTries=input.checked;setPref('urba-try-replays',ctx.autoTries?'on':'off');return;
  }
  if(input.id==='review-speed'&&ctx.report?.review){ctx.report.review.speed=Number(input.value);return;}
  if(input.id==='replay-jump'&&input.value!==''){
    if(!canBrowse(ctx.report))return;
    const clip=ctx.report.moments[Number(input.value)];
    if(clip&&clip.index<=ctx.report.watched)reviewAt(clip.start,clip,true);
    return;
  }
  if(input.id==='replay-speed'){ctx.replaySpeed=Number(input.value);return;}
  if(input.id==='replay-camera'){
    ctx.replayCamera=input.value;
    if(ctx.report?.motion)paintReplay();
    return;
  }
  if(input.id==='replay-mode'&&ctx.report){
    if(ctx.report.review)return;
    if(input.value==='quick'){
      stopReplay();setReplaySegment(ctx.report.endIndex);render('#replay-mode');
    }else{
      ctx.replayMode=input.value;
      if(input.value==='highlights'&&ctx.report.segment.fast){
        const wasRunning=ctx.report.running;
        const index=nextSegment(ctx.report,ctx.report.selected);
        stopReplay(wasRunning&&!ctx.report.timeline[index].checkpoint);setReplaySegment(index);render('#replay-mode');
        if(wasRunning)startReplay();
      }else if(ctx.report.motion)paintReplay();
    }
    return;
  }
  if(input.id==='fixture-round'){ctx.calendarRound=Number(input.value);ctx.allDates=false;render('#fixture-round');return}
  if(input.id==='columns'){ctx.columns=input.value;ctx.sortBy='position';ctx.reverse=false;render('#columns')}
  if(input.id==='position'){ctx.filter=input.value;render('#position')}
  if(input.id==='official-club'){ctx.officialClub=input.value===''?null:Number(input.value);render('#official-club')}
  if(input.id==='official-round'){ctx.officialRound=Number(input.value);render('#official-round')}
  if(input.id==='scout-team'){ctx.scoutTeam=input.value;render('#scout-team')}
  if(input.id==='scout-position'){ctx.scoutPosition=input.value;render('#scout-position')}
  if(input.id==='scout-shortlist'){ctx.onlyShortlist=input.checked;render('#scout-shortlist')}
  if(input.id==='training-focus'){ctx.focus=input.value;updateAttendance()}
  if(input.id==='training-day'){ctx.trainingDay=Number(input.value);render('#training-day')}
  if(['captain','vice'].includes(input.id)&&ctx.lineup){
    const alt=input.id==='captain'?'vice':'captain';
    if(input.value===ctx.lineup[alt])ctx.lineup[alt]=ctx.lineup[input.id];
    ctx.lineup[input.id]=input.value;saveDraft();render('#'+input.id);return;
  }
  if(input.id==='launcher'&&ctx.lineup){ctx.lineup.launcher=Number(input.value);saveDraft()}
  if(input.id==='tactic-preset'){ctx.tactic=input.value;saveDraft();render('#tactic-preset')}
  if(input.id==='penalty-choice'){ctx.penalty=input.value;saveDraft()}
  if(input.id==='red-card-mode'){ctx.redCardMode=input.value;saveDraft()}
  if(input.id==='review-round'){ctx.reviewRound=Number(input.value);render('#review-round');return}
  if(input.id==='academy-focus'){ctx.academyFocus=input.value}
  if(input.dataset.replace!==undefined&&ctx.lineup){
    const id=ctx.lineup.bench[Number(input.dataset.replace)];
    if(!id)return;
    ctx.lineup.minutes[id]=Number(input.value);
    saveDraft();render('[data-replace="'+input.dataset.replace+'"]');return;
  }
  if(input.dataset.slot!==undefined&&ctx.lineup){
    const index=Number(input.dataset.slot);
    const benchIndex=ctx.lineup.bench.indexOf(input.value);
    const source=benchIndex<0?ctx.lineup.starters:ctx.lineup.bench;
    const origin=source.indexOf(input.value);
    if(origin<0)return;
    delete ctx.lineup.minutes[input.value];
    [ctx.lineup.starters[index],source[origin]]=[input.value,ctx.lineup.starters[index]];
    Object.assign(ctx.lineup,leadership(ctx.lineup.starters,ctx.lineup));
    saveDraft();
    render('[data-slot="'+index+'"]');
  }
});

app.addEventListener('scroll',event=>{
  const rail=event.target;
  if(rail.matches?.('.front-news .press-slider')&&rail.clientWidth){
    const current=1+Math.round(rail.scrollLeft/rail.clientWidth);
    const indicator=rail.parentElement.querySelector('.front-tools small');
    const label=current+' / '+rail.children.length;
    if(indicator.textContent!==label)indicator.textContent=label;
  }
},true);
app.addEventListener('click',async event=>{
  if(ctx.audio&&(ctx.report||ctx.tab==='Táctica'||ctx.tab==='Configuración'||ctx.tab==='Calendario'||ctx.tab==='Competencias'))unlock();
  const face=event.target.closest('[data-edit-face]');
  if(face&&!ctx.busy&&!ctx.pending&&!ctx.blocked){
    event.preventDefault();
    ctx.faceDraft=beginFace(decodeURIComponent(face.dataset.editFace));
    if(ctx.faceDraft)openFace();
    return;
  }
  const button=event.target.closest('button[data-action]')??
    event.target.closest('tr[data-team-row],tr[data-youth-team]')?.querySelector('[data-action="club-inspect"]');
  if(!button||ctx.busy)return;
  const action=button.dataset.action;
  if(action==='camp'){
    if(ctx.pending||ctx.blocked)return;
    await campClick(ctx,button,{render,message,toTab,run:runDay,save:x=>execute(command('STAFF',{...x,roster:2}))});
    return;
  }
  if(action==='coach-reset'){resetCoach(ctx);render();return}
  if(action==='coach-save'||action==='coach-clear'){
    if(ctx.pending||ctx.blocked)return;
    if(action==='coach-clear'&&!confirm('¿Borrar los tres planes y su familiaridad? Los partidos confirmados se conservan.'))return;
    const {job,chapter,edit}=ctx;
    await execute(command('COACH',{book:action==='coach-save'?ctx.coachDraft:null}));
    if(action==='coach-save'&&ctx.view.coach){
      Object.assign(ctx,{job,chapter,edit});
      render('#xv-chapter');
    }
    return;
  }
  if(action==='line-add'||action==='line-delete'){
    adjust(ctx,action,Number(button.dataset.index));refreshEditor();return;
  }
  if(action==='cancel-order'){await applyLiveSub(null,0,ctx.view.coach.book.active,null,-1);return}
  if(action==='board'){
    if(ctx.blocked||ctx.pending)return;
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    openBoard(ctx,b=>execute(command('COACH',{book:b})),(book,seed,system)=>{
      const f=status(ctx).own;
      if(!f)throw Error('Abrí la siguiente fecha para ensayar.');
      const payload=ctx.lineup?.fixtureId===f.fixtureId?buildMatchPayload(f,true):
        {fixtureId:f.fixtureId,tactic:ctx.tactic,phaseModel:COVER_XV,penalty:ctx.penalty};
      return game.previewMatch(ctx.view.universeId,payload,{book,seed,system});
    },playerName);
    return;
  }
  if(action==='live-call'){
    const i=Number(button.dataset.plan);
    const p=ctx.report.payload.changes?.at(-1)?.[3]??ctx.view.coach.book.plans[i];
    await applyLiveSub(null,0,i,p,Number(button.dataset.move));return;
  }
  if(action==='drill-clip'){
    const r=ctx.report,p=r?.phases[Number(button.dataset.phase)];
    if(p?.move&&canBrowse(r)){
      const start=replayPosition(r.timeline,p.period,Math.max(0,p.tick*.2-1));
      const end=replayPosition(r.timeline,p.period,(r.frames[p.end]?.tick??p.tick+45)*.2+1);
      reviewAt(start,{title:p.name,index:p.at,period:p.period,start,end},true);
    }
    return;
  }
  if(action==='chalk'){
    const svg=button.querySelector('svg'),box=svg.getBoundingClientRect();
    const pos=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if(!box.width||!event.detail)return;
    adjust(ctx,'distance',Math.max(0,Math.min(4,Math.round((pos.x-48)/46)-1)));
    adjust(ctx,'start',Math.max(0,Math.min(3,Math.round((pos.y-68)/21)-1)));
    refreshEditor();return;
  }
  if(action==='xv-clip'){
    const r=ctx.report,m=r?.moments[Number(button.dataset.clip)];
    if(m&&canBrowse(r)&&m.index<=r.watched)reviewAt(m.start,m,true);
    return;
  }
  if(action==='shout'){
    const index=Number(button.dataset.call);
    if(index===-1||shouts[index])await applyLiveSub(null,0,0,null,0,index);
    return;
  }
  if(action==='live-adjust'){
    const i=Number(button.dataset.plan);
    const p=structuredClone(ctx.report.payload.changes?.at(-1)?.[3]??ctx.view.coach.book.plans[i]);
    for(const el of app.querySelectorAll('[data-during]')){
      const key=el.dataset.during.slice(7);
      if(key.startsWith('role'))p.jobs[Number(key.slice(4))][0]=Number(el.value);
      else p[key]=Number(el.value);
    }
    await applyLiveSub(null,0,i,p);return;
  }
  if(action==='live-plan'){await applyLiveSub(null,0,Number(button.dataset.plan));return}
  if(action==='more-scout'){moreScouts(button);return}
  if(action==='pane'){
    const {group,index}=button.dataset;
    if(group==='lineup')ctx.inspectSlot=null;
    ctx.panels[group]=Number(index);
    render('[data-group="'+group+'"][data-index="'+index+'"]');return;
  }
  if(action==='sort'){
    const key=button.dataset.key;
    ctx.reverse=key===(ctx.sortBy??'position')?!ctx.reverse:!['name','position','status'].includes(key);
    ctx.sortBy=key;
    render('[data-key="'+key+'"]');return;
  }
  if(action==='entry'){ctx.directorDraft=null;ctx.entry=button.dataset.view;render();return}
  if(action==='fullscreen'){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await enterFullscreen();
    }catch{message('Este navegador gestiona la pantalla completa.','warn')}
    render();return;
  }
  if(action==='match-panel'&&ctx.report){
    if(ctx.report.review?.automatic)return;
    const box=app.querySelector('.replay-layout');
    const next=button.dataset.panel===box.dataset.panel?'':button.dataset.panel;
    ctx.report.sidePanel=box.dataset.panel=next;
    if(next==='bench')ctx.report._benchMin=null;
    for(const item of box.querySelectorAll('[data-action="match-panel"]'))
      item.setAttribute('aria-pressed',String(item.dataset.panel===next));
    displayedCue=null;resizePitch();return;
  }
  if(action==='cinema'){await screenMode(!cinema);return;}
  if(action==='slot'||action==='remove-slot'){
    const slot=ctx.slots[Number(button.dataset.index)];
    if(!slot||slot.unreadable)return;
    if(action==='slot')return init(false,slot.id);
    if(storedAttempt(slot.id).kind!=='NONE'){message('Recuperá el guardado pendiente antes de eliminar la partida.','warn');return;}
    if(!window.confirm('¿Eliminar la partida de '+slot.name+' del '+slot.simDate+'? Se borrará de este navegador y no se puede deshacer.'))return;
    await task('Actualizando partidas',async()=>{
      try{
        await game.remove(slot.id,slot.checksum);
        for(const key of [legacyPref,'urba-manager-draft:','urba-manager-shortlist:', 'urba-playable-saved:'])clearPref(key+slot.id);
        if(getPref(last)===slot.id)clearPref(last);
        message('Partida eliminada.','ok');
      }finally{await listSlots();}
    });return;
  }
  if(action==='save-local'){
    if(ctx.blocked||ctx.pending)return;
    await task('Verificando partida',async()=>{
      const latest=await game.read(ctx.view.universeId);
      if(latest.revision!==ctx.view.revision){message('La partida cambió en otra pestaña. Volvé a abrirla.','warn');return;}
      if(ctx.lineup&&!setPref(draftKey(),JSON.stringify({...ctx.lineup,tactic:ctx.tactic,penalty:ctx.penalty,redCardMode:ctx.redCardMode})))throw Error('No se pudo guardar el XV.');
      setPref(stamp(latest.universeId),String(Date.now()));
      message('Guardado local verificado.','ok');
    });return;
  }
  if(action==='cancel-face'){closeFace();return}
  if(action==='reset-face'&&ctx.faceDraft){ctx.faceDraft=beginFace(ctx.faceDraft.id,true);openFace();return}
  if(action==='save-face'&&ctx.faceDraft){
    const {id,values,original}=ctx.faceDraft;
    closeFace();
    await execute(command('LIFE',{op:'face',key:id,value:original?null:values}));return;
  }
  if(action==='cancel-dt'){
    ctx.directorDraft=null;
    render();return;
  }
  if(action==='save-dt')return saveDirector(ctx.directorDraft??ctx.view.life.director??defaultCoach);
  if(action==='leave')ctx.directorDraft=null;
  if(action==='create'){await init(true);return}
  if(action==='retry'){if(ctx.pending)await execute(ctx.pending);return}
  if(action==='leave'){
    if(ctx.pending||ctx.blocked){message('Resolvé la operación pendiente antes de cambiar de partida.','warn');return}
    stopReplay();
    if(ctx.view?.mode==='CLASSIC')ctx.teamChoice=defaultTeam;
    Object.assign(ctx,{view:null,club:null,profile:null,inspectedClub:null,report:null,lineup:null,entry:'main',menu:null,filter:'',allDates:false,trainingDay:0});
    message('');
    await task('Buscando partidas',async()=>{await listSlots();message('');});
    return;
  }
  if(action==='claim'){await execute(command('MANAGE',{teamId:ctx.teamChoice}));return}
  if(action==='refresh'){await task('Verificando guardado',async()=>{const saved=await refresh();message(saved.kind==='NONE'?'Vista actualizada.':'Hay una operación pendiente o dañada.',saved.kind==='NONE'?'ok':'warn')});return}
  if(action==='menu'){ctx.menu=!(ctx.menu??!ctx.compact);render('[data-action="menu"]');return}
  if((action==='tab'&&button.dataset.tab==='Noticias'||action==='article'||action==='news-back')&&
     ctx.view?.life?.articles.some(a=>!a.read)){
    if(!await execute(command('LIFE',{op:'readEdition',key:'',value:0})))return;
  }
  if(action==='tab'){
    if(button.dataset.tab==='Táctica'&&status(ctx).own&&!ctx.lineup)await selectFixture(status(ctx).own.fixtureId);
    else toTab(button.dataset.tab);
    return;
  }
  if(action==='article'){
    const key=button.dataset.id,article=ctx.view.life.articles.find(a=>a.articleId===key);
    if(!article)return;
    if(ctx.tab==='Inicio'){ctx.pressFilter='Todas';ctx.pressPage=1}
    ctx.article=key;ctx.tab='Noticias';ctx.menu=false;render();return;
  }
  if(action==='news-filter'){ctx.pressFilter=button.dataset.filter;ctx.pressPage=1;render();return}
  if(action==='news-back'){ctx.article=null;render();return}
  if(action==='news-more'){
    const page=app.querySelector('.page-content'),scroll=page.scrollTop;
    ctx.pressPage=(ctx.pressPage??1)+1;render();app.querySelector('.page-content').scrollTop=scroll;return;
  }
  if(action==='slide'){
    const rail=app.querySelector('.press-slider'),step=Number(button.dataset.step);
    const count=rail.children.length;
    const index=(Math.round(rail.scrollLeft/rail.clientWidth)+step+count)%count;
    rail.scrollTo({left:index*rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;
  }
  if(action==='life'){
    const {op,key,value}=button.dataset;
    const captain=ctx.view.life.captain;
    if(await execute(command('LIFE',{op,key,value:Number(value)}))&&ctx.lineup&&ctx.view.life.captain!==captain){
      Object.assign(ctx.lineup,leadership(ctx.lineup.starters,ctx.view.life));saveDraft();
    }
    return;
  }
  if(action==='advance'){await advance();return}
  if(action==='club-inspect'){
    const id=button.dataset.team;
    if(!ctx.view.table.some(t=>t.teamId===id))return;
    ctx.inspectedClub={id,offsets:rememberPosition(button)};
    ctx.panels.clubFile=0;
    render('[data-action="club-return"]');return;
  }
  if(action==='club-return'){
    const {id,offsets}=ctx.inspectedClub;
    ctx.inspectedClub=null;
    returnToButton('[data-action="club-inspect"][data-team="'+CSS.escape(id)+'"]',offsets);return;
  }
  if(action==='profile'){
    if(ctx.inspectedClub)ctx.inspectedClub.playerOffsets=rememberPosition(button);
    ctx.profile=button.dataset.player;render();window.scrollTo(0,0);return;
  }
  if(action==='profile-back'){
    const id=ctx.profile;
    ctx.profile=null;
    if(ctx.inspectedClub)returnToButton('.pane-body:not([hidden]) [data-player="'+CSS.escape(id)+'"]',ctx.inspectedClub.playerOffsets);
    else render();
    return;
  }
  if(action==='shortlist'){toggleShortlist(button.dataset.player);return}
  if(action==='selection'){await selectFixture(button.dataset.fixture);return}
  if(action==='position'||action==='attributes'||action==='roles'){
    const slot=Number(button.dataset.position)-1;
    const roles=ctx.view.mode==='TOP14'&&(action==='roles'||(action==='position'&&ctx.panels.lineup));
    ctx.panels.lineup=roles?3:0;
    ctx.inspectSlot=roles?null:slot;
    if(roles){ctx.chapter=2;ctx.job=slot}
    render(roles?'#xv-job0':'.starter-head button');
    return;
  }
  if(action==='train-preset'){
    ctx.minutes=button.dataset.minutes;
    render('[data-action="train-preset"][data-minutes="'+ctx.minutes+'"]');
    return;
  }
  if(action==='bench-auto'&&ctx.lineup){
    ctx.lineup.minutes={};saveDraft();render();return;
  }
  if(action==='bench'){
    const i=Number(button.dataset.index), j=i+Number(button.dataset.step);
    [ctx.lineup.bench[i],ctx.lineup.bench[j]]=[ctx.lineup.bench[j],ctx.lineup.bench[i]];
    saveDraft();render();return;
  }
  if(action==='round'){ctx.calendarRound=Number(button.dataset.round);ctx.allDates=false;render();return}
  if(action==='session'){ctx.trainingDay=Number(button.dataset.day);render('[data-day="'+ctx.trainingDay+'"]');return}
  if(action==='all-dates'){ctx.allDates=!ctx.allDates;render('[data-action="all-dates"]');return}
  if(action==='report'){await showReport(button.dataset.fixture);return}
  if(action==='report-back'){if(canBrowse(ctx.report))toTab(ctx.tab);return}
  if(action==='review-back'){leaveReview();return}
  if(action==='rewind'){
    const r=ctx.report;
    if(!canBrowse(r)||!r.segments)return;
    const period=r.segment.period;
    const prior=r.timeline.slice(0,r.selected).filter(s=>s.period===period).reduce((n,s)=>n+s.durationMs/1000,0);
    const pos=replayPosition(r.timeline,period,prior+r.elapsed-10);
    reviewAt(pos,null,r.running);return;
  }
  if(action==='replay-half'||action==='replay-end'){
    const r=ctx.report;
    if(!r||r.review||(action==='replay-half'&&r.selected>=r.halfIndex))return;
    if(!app.querySelector('.jump-prompt'))confirmJump(r,action==='replay-half',button);
    return;
  }
  if(action==='replay-toggle'){
    if(ctx.report.running){stopReplay();replayButton();}
    else startReplay();
    return;
  }
  if(action==='live-sub'){await applyLiveSub(Number(button.dataset.bench),Number(button.dataset.minute));return}
  if(action==='live-sub-cancel'){await applyLiveSub(Number(button.dataset.bench),0);return}
  if(action==='confirm-live'){await confirmLiveMatch();return}
  if(ctx.pending||ctx.blocked)return;
  if(action==='review-game'){
    ctx.reviewRound=Number(button.dataset.round);
    ctx.panels.youth=4;
    render('#review-round');return;
  }
  if(action==='review-play'){
    const slider=app.querySelector('#review-minute');
    if(reviewTimer)pauseReview();
    else reviewTimer=setInterval(()=>{
      if(document.hidden||app.inert){pauseReview();showMinute(Number(slider.value));return}
      showMinute(Number(slider.value)+1);
    },350);
    showMinute(Number(slider.value)%70);return;
  }
  if(action==='academy-level'){
    if(ctx.panels.youth===4)ctx.panels.youth=0;
    ctx.academyLevel=button.dataset.level;ctx.academySquad='A';
    render('[data-level="'+ctx.academyLevel+'"]');return;
  }
  if(action==='academy-squad'){
    if(ctx.panels.youth===4)ctx.panels.youth=0;
    ctx.academySquad=button.dataset.squad;
    render('[data-squad="'+ctx.academySquad+'"]');return;
  }
  if(action==='academy-path'){
    await execute(command('ACADEMY_PATH',{level:ctx.academyLevel,path:button.dataset.path}));return;
  }
  if(action==='academy-play'){
    const next=ctx.view.academyGroups?.[ctx.academyLevel]?.next;
    if(next)await execute(command('ACADEMY_PLAY',{round:next.round,focus:ctx.academyFocus,level:ctx.academyLevel}));
    return;
  }
  if(action==='academy-intake'){await execute(command('ACADEMY_INTAKE',{}));return}
  if(action==='finance-action'){
    let decision=button.dataset.decision;
    if(decision.startsWith('REQUEST_')){
      const reason=app.querySelector('#reason-'+decision.slice(8))?.value;
      if(!reason){message('Elegí una justificación para el proyecto.','warn');return}
      decision+='_'+reason;
    }
    if(decision==='RELEASE_GRANT'&&!confirm('¿Devolver el aporte? Podrás volver a solicitar fondos desde el mes siguiente al pedido.'))return;
    if(decision==='CANCEL_DEAL'&&!confirm('¿Rescindir el contrato y pagar la salida indicada?'))return;
    if(decision.startsWith('SIGN_')&&!confirm('¿Firmar este contrato? Solo podés tener un sponsor a la vez.'))return;
    await execute(command('FINANCE_ACTION',{action:decision}));return;
  }
  if(action==='academy-promote'){
    const prospectId=button.dataset.player;
    const replacesId=button.closest('form')?.querySelector('select')?.value;
    if(replacesId&&confirm('¿Subir a este juvenil al plantel superior y liberar el lugar elegido?'))await execute(command('ACADEMY_PROMOTE',{prospectId,replacesId}));
    return;
  }
  if(action==='train'||action==='skip-training'){await saveTraining(action==='skip-training');return}
  if(action==='play-live'){await playLive(status(ctx).own);return}
  if(action==='play'){await play(status(ctx).own,true);return}
  if(action==='simulate-rival'){
    if(status(ctx).own){message('Disputá primero el partido de tu club.','warn');return}
    await playRivals(status(ctx));return;
  }
  if(action==='close')await closeRound();
});

app.addEventListener('error',event=>{
  if(event.target.matches?.('.real-crest img'))event.target.hidden=true;
},true);
window.addEventListener('beforeunload',event=>{
  if(ctx.pending||ctx.busy){event.preventDefault();event.returnValue=''}
});
orient();
render();
// IndexedDB can finish between touchstart and click. Keep the entry
// buttons (and an already opened club picker) mounted throughout startup.
function refreshWelcome(){
  if(ctx.busy||ctx.view||!ctx.slots.length||(ctx.entry??'main')!=='main')return;
  // Inserting Continue moves the other targets. Finish a tap first.
  if(app.querySelector('.entry-link:active')){
    requestAnimationFrame(refreshWelcome);
    return;
  }
  const menu=app.querySelector('.main-choices');
  menu.querySelector('[data-view=load]').disabled=false;
  app.querySelector('.load-career').insertAdjacentHTML('afterbegin',savedGames(ctx));
  const resume=resumeButton(ctx);
  if(resume&&!menu.querySelector('[data-action=slot]'))menu.insertAdjacentHTML('afterbegin',resume);
}
listSlots().then(refreshWelcome).catch(()=>message('No se pudieron leer las partidas de este navegador.'));

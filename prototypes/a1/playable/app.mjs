import {openCareer} from '../career/career.mjs';
import {TOP14_RATED,realTeamId} from '../competition/catalog.mjs';
import {bindPitch} from './pitch.mjs';
import {motionAt,prepareMotion,trackedMotion} from './match-motion.mjs';
import {shell, status, tacticLabels, penaltyLabels, trainingAttendance} from './desk.mjs';
import {matchHighlights,replayCue,scoreByFrame} from './replay.mjs';
import {SPATIAL_PHASE_MODEL} from '../match/spatial-laws.mjs';

const app=document.querySelector('#app');
const feedback=document.querySelector('#feedback');
const db='urba-playable-v1';
const last='urba-playable-last';
const attempts='urba-playable-attempts:';
const legacyPref='urba-playable-pref:';
const defaultTeam=realTeamId(10);
const validId=id=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(id);
const errorLabels={
  MANAGER_SCOPE:'La acción queda fuera del club que dirigís',
  MANAGER_POSITION:'Revisá el puesto de cada titular',
  MANAGER_LINEUP:'Revisá el XV y los ocho suplentes',
  ROSTER_UNAVAILABLE:'Hay jugadores sin disponibilidad para el partido',
  MINUTES_SHORTFALL:'El equipo no puede cubrir los minutos del partido',
  MATCH_INTERRUPTED:'El partido quedó interrumpido y no se confirmó un resultado',
  PENDING_WEEK_CLOSURE:'Primero cerrá la fecha actual',
  PLAYER_CLOCK:'Ese día ya pasó',
  ACADEMY_FIXTURE:'La fecha de Juveniles ya se jugó o cambió',
  FINANCE_ACTION:'Esa decisión ya no está disponible',
  FINANCE_CASH:'La caja no alcanza para cubrir el costo inicial',
  ACADEMY_INTAKE:'El ingreso de M15 de este mes ya está registrado o terminó la temporada',
  ACADEMY_PROMOTION:'Ese jugador o puesto ya no está disponible para la promoción',
};
const getPref=key=>{try{return localStorage.getItem(key)}catch{return null}};
const setPref=(key,value)=>{try{localStorage.setItem(key,value);return true}catch{return false}};
const clearPref=key=>{try{localStorage.removeItem(key);return true}catch{return false}};

const ctx={
  view:null,club:null,tab:'Inicio',busy:false,pending:null,blocked:false,menu:false,
  idInput:getPref(last)||'',mode:'TOP14',teamChoice:defaultTeam,filter:'',profile:null,lineup:null,
  tactic:'balanced',penalty:'AUTO',academyFocus:'SKILLS',academyLevel:'M19',academySquad:'A',focus:'DEFENSE',minutes:'60',trainingDay:0,report:null,allDates:false,
  shortlist:[],scoutTeam:'',scoutPosition:'',onlyShortlist:false,replaySpeed:1,officialRound:1,officialClub:null
};
let game;
let replayCut=0;
let replayFrame;
let drawPitch;
let displayedCue;

function storedAttempt(id) {
  const raw=getPref(attempts+id);
  if(raw===null)return {kind:'NONE'};
  try{
    const c=JSON.parse(raw);
    const valid=c&&typeof c==='object'&&Object.keys(c).sort().join(',')==='commandId,expectedRevision,payload,type,universeId'&&
      c.universeId===id&&typeof c.commandId==='string'&&c.commandId.length>0&&Number.isInteger(c.expectedRevision)&&c.expectedRevision>=0&&
      ['TRAIN','PLAY','CLOSE_WEEK','MANAGE','RIVALS','ACADEMY_PLAY','ACADEMY_PROMOTE','ACADEMY_INTAKE','ACADEMY_PATH','FINANCE_ACTION'].includes(c.type)&&c.payload&&typeof c.payload==='object'&&!Array.isArray(c.payload);
    return valid?{kind:'PENDING',command:c}:{kind:'INVALID'};
  }catch{return {kind:'INVALID'}}
}

function saveAttempt(command) {
  if(storedAttempt(command.universeId).kind!=='NONE')throw Error('Ya existe una operación sin resolver en esta partida. Actualizá y reintentá el comando guardado.');
  if(!setPref(attempts+command.universeId,JSON.stringify(command)))throw Error('Habilitá el almacenamiento local para guardar la operación.');
}

function render(focus) {
  app.setAttribute('aria-busy',String(ctx.busy));
  app.innerHTML=shell(ctx);
  if(ctx.report?.motion){
    drawPitch=bindPitch(app,ctx.report.teams);
    displayedCue=null;
    paintReplay();
  }
  if(focus)app.querySelector(focus)?.focus({preventScroll:true});
}

function message(text) {
  feedback.textContent=text;
}

function friendly(error) {
  return errorLabels[error?.message]??error?.message??String(error);
}

async function task(label,fn,focus) {
  if(ctx.busy)return;
  ctx.busy=true;
  render();
  message(label+'…');
  try{return await fn()}
  catch(error){message('Error: '+friendly(error))}
  finally{
    ctx.busy=false;
    render(focus);
  }
}

function syncAttempt() {
  const saved=storedAttempt(ctx.view.universeId);
  ctx.pending=saved.kind==='PENDING'?saved.command:null;
  ctx.blocked=saved.kind!=='NONE';
  return saved;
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
  if(!setPref(scoutKey(),JSON.stringify(ids))){message('No se pudo guardar el seguimiento.');return}
  ctx.shortlist=ids;
  render();
}

function saveDraft() {
  if(ctx.lineup)setPref(draftKey(),JSON.stringify({...ctx.lineup,tactic:ctx.tactic,penalty:ctx.penalty}));
}

function updateCareer(view) {
  ctx.view=view;
  ctx.club=view.managedTeamId;
  if(ctx.lineup){
    const ids=new Set([...ctx.lineup.starters,...ctx.lineup.bench]);
    if(!view.fixtures.some(f=>f.fixtureId===ctx.lineup.fixtureId&&f.status==='PENDING')||
      !view.players.filter(p=>p.teamId===ctx.club).every(p=>ids.has(p.playerId)))ctx.lineup=null;
  }
}

async function init(create) {
  const id=(app.querySelector('#universe')?.value??ctx.idInput).trim();
  if(!validId(id)){
    message('Ingresá un nombre de hasta 32 caracteres, sin espacios ni tildes. Ejemplo: mi-primera-temporada.');
    return;
  }
  ctx.idInput=id;
  await task(create?'Creando partida':'Cargando partida',async()=>{
    game??=await openCareer(db);
    let view;
    try{view=await game.read(id)}
    catch(error){if(error.message!=='UNIVERSE_NOT_FOUND')throw error}
    if(create&&view){message('La partida ya existe. Usá Continuar partida.');return}
    if(!create&&!view){message('No existe esa partida. Podés crearla.');return}
    if(create){
      const seed=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      const edition=ctx.mode==='TOP14'?{universeId:id,mode:TOP14_RATED}:{universeId:id,clubCount:4};
      view=await game.create({edition,seed,constraints:[],managedTeamId:ctx.teamChoice});
    }
    updateCareer(view);
    if(!ctx.club){
      const previous=getPref(legacyPref+id);
      ctx.teamChoice=view.clubs.some(c=>c.teamId===previous)?previous:view.clubs[0].teamId;
    }
    const saved=syncAttempt();
    setPref(last,id);
    const draft=readDraft();
    ctx.shortlist=readShortlist();
    ctx.scoutTeam='';
    ctx.scoutPosition='';
    ctx.onlyShortlist=false;
    ctx.clubDetail=null;
    ctx.tactic=Object.hasOwn(tacticLabels,draft?.tactic)?draft.tactic:'balanced';
    ctx.penalty=Object.hasOwn(penaltyLabels,draft?.penalty)?draft.penalty:'AUTO';
    ctx.academyFocus='SKILLS';
    ctx.academyLevel='M19';
    ctx.academySquad='A';
    ctx.tab='Inicio';
    if(saved.kind==='PENDING')message('Operación pendiente recuperada. Reintentala antes de continuar.');
    else if(saved.kind==='INVALID')message('El intento guardado está dañado. La partida queda protegida contra cambios.');
    else message('');
  });
}

async function refresh() {
  updateCareer(await game.read(ctx.view.universeId));
  return syncAttempt();
}

async function execute(command) {
  if(ctx.blocked&&!ctx.pending)return false;
  if(!ctx.pending){
    try{saveAttempt(command)}
    catch(error){message(error.message);return false}
    ctx.pending=command;
  }
  return task('Guardando y verificando operación',async()=>{
    let outcome;
    try{outcome=await game.execute(command)}
    catch(error){
      ctx.blocked=true;
      message('No se pudo confirmar la operación ('+friendly(error)+'). Reintentá el mismo comando.');
      return false;
    }
    ctx.blocked=true;
    try{await refresh()}
    catch(error){
      message('No se pudo actualizar la partida. Reintentá la operación guardada.');
      return false;
    }
    if(!['COMMITTED','REPLAY','REJECTED','STALE_REVISION','IDEMPOTENCY_CONFLICT'].includes(outcome.kind)){
      message('Respuesta desconocida. El intento se conservó para reintentar.');
      return false;
    }
    if(!clearPref(attempts+command.universeId)){
      message('No se pudo limpiar el intento persistido. No inicies otra operación.');
      return false;
    }
    ctx.pending=null;
    ctx.blocked=false;
    const notices={
      COMMITTED:'Guardado confirmado',REPLAY:'Operación ya registrada. Vista actualizada.',
      REJECTED:'Operación rechazada: '+(outcome.receipt?.reasonCodes??[]).map(code=>errorLabels[code]??code).join(', '),
      STALE_REVISION:'La partida cambió en otra pestaña. Revisá la vista actualizada.',
      IDEMPOTENCY_CONFLICT:'La operación entró en conflicto con otra pestaña.'
    };
    message(notices[outcome.kind]);
    return outcome.kind==='COMMITTED'||outcome.kind==='REPLAY'&&outcome.receipt?.accepted;
  });
}

function command(type,payload) {
  return {universeId:ctx.view.universeId,commandId:crypto.randomUUID(),expectedRevision:ctx.view.revision,type,payload};
}

function stopReplay() {
  cancelAnimationFrame(replayFrame);
  clearTimeout(replayCut);
  if(ctx.report){ctx.report.running=false;ctx.report.waiting=false;}
}

function toTab(tab,focus=true) {
  stopReplay();
  ctx.profile=null;
  ctx.report=null;
  ctx.tab=tab;
  ctx.menu=false;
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
    if(draft?.fixtureId===fixtureId&&Array.isArray(draft.starters)&&draft.starters.length===15&&Array.isArray(draft.bench)&&draft.bench.length===8){
      const ids=new Set([...draft.starters,...draft.bench]);
      if(ids.size===23&&squad.every(p=>ids.has(p.playerId))&&draft.starters.every((id,i)=>squad.find(p=>p.playerId===id)?.position===i+1)){
        ctx.lineup={fixtureId,starters:draft.starters,bench:draft.bench};
        message('XV cargado.');
        return;
      }
    }
    ctx.lineup={fixtureId,starters,bench};
    saveDraft();
    message('XV sugerido listo para editar.');
  });
}

async function showReport(fixtureId,replay=false) {
  const f=ctx.view.fixtures.find(row=>row.fixtureId===fixtureId&&row.status==='COMPLETED');
  if(!f)return;
  stopReplay();
  ctx.profile=null;
  await task('Cargando el informe',async()=>{
    const report=await game.matchReport(ctx.view.universeId,fixtureId);
    const highlights=report.clips??matchHighlights(report.frames);
    if(report.clips){
      const half=report.frames.findIndex(frame=>frame.period===1&&frame.events[0].type==='PERIOD_END');
      const end=report.frames.length-1;
      for(const [index,period,title] of [[half,1,'Entretiempo'],[end,2,'Final del partido']]){
        const at=highlights.findIndex(item=>item.period>period);
        highlights.splice(at<0?highlights.length:at,0,{index,start:index,end:index,period,title,checkpoint:true});
      }
    }
    ctx.report={f,...report,highlights,scoreHistory:scoreByFrame(report),selected:0,elapsed:0,running:false,motion:null};
    setReplayClip(replay?0:report.clips?highlights.length-1:0);
    message(replay?'Guardado confirmado':'');
  });
  if(replay&&ctx.report?.f.fixtureId===fixtureId&&!matchMedia('(prefers-reduced-motion: reduce)').matches)startReplay();
  window.scrollTo(0,0);
}

function setReplayClip(index){
  const report=ctx.report,highlight=report?.highlights[index];
  if(!highlight)return false;
  stopReplay();
  report.selected=index;
  report.elapsed=0;
  report.motion=highlight.samples?trackedMotion(highlight):
    highlight.checkpoint?null:prepareMotion(report,highlight);
  return true;
}

function paintReplay(){
  const report=ctx.report;
  const sample=motionAt(report.motion,report.elapsed);
  drawPitch(sample);
  const range=app.querySelector('#clip-time');
  if(range)range.value=Math.round(report.elapsed*1000);
  const clock=app.querySelector('#clip-clock');
  const seconds=report.elapsed.toFixed(1)+' / '+report.motion.duration.toFixed(1)+' s';
  if(clock.textContent!==seconds)clock.textContent=seconds;
  if(report.clips){
    const seconds=Math.floor(sample.clockMs/1000)+(report.highlights[report.selected].period-1)*2400;
    app.querySelector('#replay-clock').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }
  if(displayedCue===sample.index)return;
  displayedCue=sample.index;
  const {clock:matchTime,score,title,detail,teamId}=replayCue(report,sample.index);
  if(!report.clips)app.querySelector('#replay-clock').textContent=matchTime;
  app.querySelector('#phase-title').textContent=title;
  app.querySelector('#phase-outcome').textContent=detail;
  app.querySelector('#replay-side').textContent=ctx.view.clubs.find(c=>c.teamId===teamId)?.name??'';
  app.querySelector('#replay-score').textContent=score[report.f.homeTeamId]+' : '+score[report.f.awayTeamId];
}

function replayButton(){
  const button=app.querySelector('[data-action="replay-toggle"]');
  if(button)button.textContent=ctx.report.running?'Pausar':!ctx.report.motion?
    (ctx.report.selected>=ctx.report.highlights.length-1?'Volver a ver':'Seguir al segundo tiempo'):
    ctx.report.elapsed>=ctx.report.motion.duration?'Volver a ver':'Reproducir';
}

function startReplay(){
  const report=ctx.report;
  if(!report||report.running)return;
  if(!report.motion&&report.clips){
    const next=report.selected>=report.highlights.length-1?0:report.selected+1;
    setReplayClip(next);render('[data-action="replay-toggle"]');
  }
  if(!report.motion)return;
  if(report.elapsed>=report.motion.duration)report.elapsed=0;
  report.running=true;
  replayButton();
  let last=performance.now();
  const tick=now=>{
    if(ctx.report!==report||ctx.busy||!report.running){stopReplay();return}
    report.elapsed=Math.min(report.motion.duration,report.elapsed+Math.min(.05,(now-last)/1000)*ctx.replaySpeed);
    last=now;
    paintReplay();
    if(report.elapsed<report.motion.duration)replayFrame=requestAnimationFrame(tick);
    else{
      stopReplay();replayButton();
      if(report.clips&&report.selected<report.highlights.length-1){
        report.waiting=true;
        const link=app.querySelector('#clip-cut');
        link.textContent=report.highlights[report.selected+1].checkpoint?report.highlights[report.selected+1].title:'Siguiente momento destacado';
        replayCut=setTimeout(()=>{
          if(ctx.report!==report||!report.waiting)return;
          setReplayClip(report.selected+1);render();
          if(report.motion)startReplay();
        },850);
      }
    }
  };
  replayFrame=requestAnimationFrame(tick);
}

async function play(f,manual) {
  if(!f||ctx.pending||ctx.blocked)return;
  if(status(ctx).training.length){
    toTab('Entrenamiento');
    message('Resolvé los entrenamientos de la fecha antes de jugar.');
    return;
  }
  const payload={fixtureId:f.fixtureId};
  if(manual){
    if(ctx.lineup?.fixtureId!==f.fixtureId){await selectFixture(f.fixtureId);return}
    const {starters,bench}=ctx.lineup;
    payload.selection={starters,bench};
    payload.tactic=ctx.tactic;
    payload.phaseModel=SPATIAL_PHASE_MODEL;
    payload.penalty=ctx.penalty;
  }
  if(await execute(command('PLAY',payload))&&manual)await showReport(f.fixtureId,true);
}

async function playRivals(info) {
  if(ctx.view.mode!=='TOP14'){await play(info.pending[0],false);return}
  if(info.own){message('Disputá primero el partido de tu club.');return}
  await execute(command('RIVALS',{round:info.round}));
}

async function closeRound() {
  const info=status(ctx);
  if(info.finished||ctx.pending||ctx.blocked)return;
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
  const plan=rest?null:{focus:ctx.focus,minutes};
  if(await execute(command('TRAIN',{day,plan})))ctx.trainingDay=0;
}

async function advance() {
  if(ctx.pending||ctx.blocked){message('Resolvé la operación pendiente antes de continuar.');return}
  const info=status(ctx);
  if(info.finished)return;
  if(info.training.length){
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
  toTab('Inicio');
}

function updateAttendance() {
  const panel=app.querySelector('#training-attendance');
  if(panel)panel.innerHTML=trainingAttendance(ctx);
}

app.addEventListener('input',event=>{
  const input=event.target;
  if(input.id==='clip-time'&&ctx.report?.motion){
    stopReplay();
    ctx.report.elapsed=input.value===input.max?ctx.report.motion.duration:input.valueAsNumber/1000;
    paintReplay();
    replayButton();
  }
  if(input.id==='universe')ctx.idInput=input.value;
  if(input.id==='minutes'){ctx.minutes=input.value;updateAttendance()}
});
app.addEventListener('change',event=>{
  const input=event.target;

  if(input.id==='minutes'){ctx.minutes=input.value;updateAttendance()}
  if(input.name==='career-team')ctx.teamChoice=input.value;
  if(input.id==='career-mode'){
    ctx.mode=input.value;
    ctx.teamChoice=ctx.mode==='TOP14'?defaultTeam:'fictional-club-01-first';
    render('#career-mode');
  }
  if(input.id==='club-detail'){ctx.clubDetail=input.value;render('#club-detail')}
  if(input.id==='position'){ctx.filter=input.value;render('#position')}
  if(input.id==='official-club'){ctx.officialClub=input.value===''?null:Number(input.value);render('#official-club')}
  if(input.id==='official-round'){ctx.officialRound=Number(input.value);render('#official-round')}
  if(input.id==='scout-team'){ctx.scoutTeam=input.value;render('#scout-team')}
  if(input.id==='scout-position'){ctx.scoutPosition=input.value;render('#scout-position')}
  if(input.id==='scout-shortlist'){ctx.onlyShortlist=input.checked;render('#scout-shortlist')}
  if(input.id==='replay-speed'){ctx.replaySpeed=Number(input.value);return}
  if(input.id==='training-focus'){ctx.focus=input.value;updateAttendance()}
  if(input.id==='training-day'){ctx.trainingDay=Number(input.value);updateAttendance()}
  if(input.id==='tactic-preset'){ctx.tactic=input.value;saveDraft();render('#tactic-preset')}
  if(input.id==='penalty-choice'){ctx.penalty=input.value;saveDraft()}
  if(input.id==='academy-focus'){ctx.academyFocus=input.value}
  if(input.dataset.slot!==undefined&&ctx.lineup){
    const index=Number(input.dataset.slot);
    const benchIndex=ctx.lineup.bench.indexOf(input.value);
    if(benchIndex<0)return;
    [ctx.lineup.starters[index],ctx.lineup.bench[benchIndex]]=[input.value,ctx.lineup.starters[index]];
    saveDraft();
    render('[data-slot="'+index+'"]');
  }
});

app.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-action]');
  if(!button||ctx.busy)return;
  const action=button.dataset.action;
  if(action==='create'||action==='load'){await init(action==='create');return}
  if(action==='retry'){if(ctx.pending)await execute(ctx.pending);return}
  if(action==='leave'){
    if(ctx.pending||ctx.blocked){message('Resolvé la operación pendiente antes de cambiar de partida.');return}
    stopReplay();
    Object.assign(ctx,{view:null,club:null,profile:null,report:null,lineup:null,menu:false,filter:'',allDates:false,trainingDay:0});
    message('');
    render('#universe');
    return;
  }
  if(action==='claim'){await execute(command('MANAGE',{teamId:ctx.teamChoice}));return}
  if(action==='refresh'){await task('Verificando guardado',async()=>{const saved=await refresh();message(saved.kind==='NONE'?'Vista actualizada.':'Hay una operación pendiente o dañada.')});return}
  if(action==='menu'){ctx.menu=!ctx.menu;render('[data-action="menu"]');return}
  if(action==='tab'){toTab(button.dataset.tab);return}
  if(action==='advance'){await advance();return}
  if(action==='profile'){ctx.profile=button.dataset.player;render();window.scrollTo(0,0);return}
  if(action==='profile-back'){ctx.profile=null;render();return}
  if(action==='shortlist'){toggleShortlist(button.dataset.player);return}
  if(action==='selection'){await selectFixture(button.dataset.fixture);return}
  if(action==='position'){
    const slot=Number(button.dataset.position)-1;
    if(!ctx.lineup){const f=status(ctx).own;if(f)await selectFixture(f.fixtureId)}
    const select=app.querySelector('[data-slot="'+slot+'"]');
    select?.scrollIntoView({block:'nearest'});select?.focus();
    return;
  }
  if(action==='bench'){
    const i=Number(button.dataset.index), j=i+Number(button.dataset.step);
    [ctx.lineup.bench[i],ctx.lineup.bench[j]]=[ctx.lineup.bench[j],ctx.lineup.bench[i]];
    saveDraft();render();return;
  }
  if(action==='all-dates'){ctx.allDates=!ctx.allDates;render('[data-action="all-dates"]');return}
  if(action==='report'){await showReport(button.dataset.fixture);return}
  if(action==='report-back'){toTab(ctx.tab);return}
  if(action==='replay-half'||action==='replay-end'){
    const {highlights}=ctx.report;
    const index=action==='replay-end'?highlights.length-1:highlights.findIndex(item=>item.checkpoint&&item.period===1);
    if(setReplayClip(index))render('[data-action="replay-toggle"]');
    return;
  }
  if(action==='replay-toggle'){
    if(ctx.report.waiting){stopReplay();setReplayClip(ctx.report.selected+1);render();}
    if(ctx.report.running){stopReplay();replayButton()}
    else startReplay();
    return;
  }
  if(['replay-highlight','replay-next','replay-prev'].includes(action)){
    const selected=action==='replay-highlight'?Number(button.dataset.highlight):ctx.report.selected+(action==='replay-next'?1:-1);
    if(setReplayClip(selected)){
      render('[data-action="replay-toggle"]');
      if(action==='replay-highlight'&&matchMedia('(max-width:850px)').matches){
        app.querySelector('.replay-view').scrollIntoView({block:'start'});
      }
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)startReplay();
    }
    return;
  }
  if(ctx.pending||ctx.blocked)return;
  if(action==='academy-level'){
    ctx.academyLevel=button.dataset.level;ctx.academySquad='A';
    render('[data-level="'+ctx.academyLevel+'"]');return;
  }
  if(action==='academy-squad'){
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
  if(action==='finance-action'){await execute(command('FINANCE_ACTION',{action:button.dataset.decision}));return}
  if(action==='academy-promote'){
    const prospectId=button.dataset.player;
    const replacesId=button.closest('form')?.querySelector('select')?.value;
    if(replacesId&&confirm('¿Subir a este juvenil al plantel superior y liberar el lugar elegido?'))await execute(command('ACADEMY_PROMOTE',{prospectId,replacesId}));
    return;
  }
  if(action==='train'||action==='skip-training'){await saveTraining(action==='skip-training');return}
  if(action==='play'){await play(status(ctx).own,true);return}
  if(action==='simulate-rival'){
    if(status(ctx).own){message('Disputá primero el partido de tu club.');return}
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
render();

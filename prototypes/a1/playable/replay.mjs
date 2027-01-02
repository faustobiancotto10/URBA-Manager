import {repertoire as moves} from '../players/rugby-profile.mjs';
import {playbackRanges} from '../match/highlights.mjs';

const boundaries=new Set(['PERIOD_END','MATCH_END','RESTART','SUBSTITUTION','STOPPAGE','SCRUM','LINEOUT']);
const buildup=new Set(['PASS','OFFLOAD','CARRY','EVASION','TACKLE','RUCK','PENALTY_DECISION','BOX_KICK']);
const limits={break:2,steal:2};

// Keep fractional refresh intervals instead of starting a new 33 ms wait
// after each late callback. Never schedule catch-up draws after a long gap.
export function batteryFrameGate(start){
  const period=1000/30;
  let next=start+period;
  return now=>{
    if(now+1<next)return false;
    next+=period;
    if(next<=now+1)next=now+period;
    return true;
  };
}

export function matchClock(frame){
  const seconds=Math.floor(Math.min(2400000,frame.clockMs)/1000)+(frame.period-1)*2400;
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}

export function matchHighlights(frames){
  const candidates=[];
  const events=frames.map(frame=>frame.events[0]);
  for(const [index,event] of events.entries()){
    const {type,kind}=event;
    const prev=events[index-1],next=events[index+1];
    const meaningfulCarry=prev?.type==='CARRY'?Math.abs(prev.meters??(frames[index-1].x-frames[index-1].fromX)/100):0;
    let title,group,rank=0,end=index;
    if(type==='SCORE'&&kind==='TRY'){
      title=meaningfulCarry>20?'Escapada de '+Math.round(meaningfulCarry)+' m y try':'Try';
      group='score';
      if(next?.type==='CONVERSION_ATTEMPT')end=index+(events[index+2]?.kind==='CONVERSION'?2:1);
    }else if(type==='GOAL_ATTEMPT'){
      title=event.success?'Penal convertido':'Penal desviado';group='score';
      if(next?.kind==='PENALTY_GOAL')end++;
    }else if(type==='EVASION'){
      title='Quiebre'+(meaningfulCarry>=5?' de '+Math.round(meaningfulCarry)+' m':'');group='break';rank=meaningfulCarry;
    }else if(type==='TURNOVER'&&event.reason==='CONTACT_LOSS'&&Math.min(frames[index].x,10000-frames[index].x)<2200){
      title='Recuperación cerca del ingoal';group='steal';rank=-Math.min(frames[index].x,10000-frames[index].x);
    }else continue;

    let start=index;
    const context=type==='SCORE'?4:(group==='steal'||group==='break')?3:1;
    while(start>0&&index-start<context&&frames[start-1].period===frames[index].period&&buildup.has(events[start-1].type))start--;
    if(group!=='score'){
      while(end+1<frames.length&&end-index<5&&frames[end+1].period===frames[index].period){
        const after=events[end+1];
        if(boundaries.has(after.type)||after.type==='PENALTY_DECISION')break;
        end++;
        if(after.type==='RUCK'&&after.outcome!=='LOST'||after.type==='TURNOVER'||after.type==='SCORE')break;
      }
    }
    const minute=Math.max(1,Math.ceil(frames[index].clockMs/60000))+(frames[index].period-1)*40;
    candidates.push({start,end,index,minute,title,group,rank,teamId:event.teamId,actorId:event.actorIds?.[0]??null});
  }
  const clips=candidates.filter(clip=>clip.group==='score');
  for(const group of Object.keys(limits)){
    const options=candidates.filter(clip=>clip.group===group).sort((a,b)=>b.rank-a.rank||a.index-b.index);
    let added=0;
    for(const clip of options){
      if(clips.some(other=>clip.index>=other.start&&clip.index<=other.end))continue;
      clips.push(clip);
      if(++added===limits[group])break;
    }
  }
  return clips.sort((a,b)=>a.index-b.index);
}

export function scoreByFrame(report){
  const score=Object.fromEntries(report.teams.map(team=>[team.teamId,0]));
  return report.frames.map(frame=>{
    const event=frame.events[0];
    if(event.type==='SCORE')score[event.teamId]+=event.points;
    return {...score};
  });
}
export function replayScores(report,index){
  if(report.scoreHistory)return report.scoreHistory[index];
  const score=Object.fromEntries(report.teams.map(team=>[team.teamId,0]));
  for(let i=0;i<=index;i++)for(const event of report.frames[i].events){
    if(event.type==='SCORE')score[event.teamId]+=event.points;
  }
  return score;
}

const labels={
  QUICK_THROW:'Tiro rápido al line', CHARGE_DOWN:'Patada tapada',PENALTY_TRY:'Try penal · 7 puntos',MARK:'Mark · free kick', RESTART:'Salida', CARRY:'Acarreo', PASS:'Pase', OFFLOAD:'Descarga', LINE_BREAK:'Quiebre',
  EVASION:'Evasión', TACKLE:'Tackle', MAUL:'Maul', RUCK:'Ruck', SCRUM:'Scrum', LINEOUT:'Lineout',
  KICK:'Patada', BOX_KICK:'Cajón', HIGH_BALL:'Disputa aérea', KICK_TOUCH:'Touch',
  INFRINGEMENT:'Penal', PENALTY_TOUCH:'Penal al touch', GOAL_ATTEMPT:'Patada a los palos',
  DROP_ATTEMPT:'Drop a los palos', CONVERSION_ATTEMPT:'Conversión',
  TRY:'Try', CONVERSION:'Conversión', PENALTY_GOAL:'Penal a los palos', DROP_GOAL:'Drop a los palos'
};

export function replayCue(report,index){
  const frame=report.frames[index],event=frame.events[0];
  const contact={BAR:'Travesaño',POST:'Poste',SHORT:'Quedó corta',BLOCK:'Patada tapada'};
  const foul=event.type==='PENALTY_DECISION'?report.frames[index-1]?.events[0]:event;
  const calls={MAUL_SIDE:'Entrada lateral al maul',MAUL_PULL:'Derrumbe del maul',MAUL_BLOCK:'Obstrucción en maul',MAUL_OFFSIDE:'Offside en maul',MAUL_NO_BIND:'Entrada sin vincular',LINEOUT_CONTACT:'Interferencia en el lineout',DELIBERATE_KNOCK:'Knock-on deliberado',HOLDING_ON:'Retención',HIGH_TACKLE:'Tackle alto',LATE_HANDS:'Manos en el ruck',RUCK_OFFSIDE:'Offside',OFF_FEET:'Fuera de pie',SIDE_ENTRY:'Entrada lateral',NOT_ROLLING:'No liberar',SCRUM_PENALTY:'Penal de scrum'};
  const restartChoices={RETAKE:'Se repite',SCRUM:'Scrum',LINEOUT:'Lineout',QUICK_THROW:'Tiro rápido'};
  const title=event.type==='RESTART_FAULT'?(event.reason==='RESTART_SHORT'?'Salida corta':'Salida directa al touch')+' · '+restartChoices[event.choice]:
    event.type==='SCRUM'&&event.uncontested?'Scrum sin disputa':
    event.toss?'Sorteo · '+(event.toss.choice==='KICK'?'eligió patear':'eligió campo'):event.type==='ADVANTAGE'?(event.outcome==='OVER'?'Terminó la ventaja':event.kind==='SCRUM'?'Ventaja de scrum':'Ventaja de penal'):
    event.intent==='CHIP'?'Sombrerito':event.combination==='BACK_DOOR'?'Pase por detrás':
    event.combination==='TRAIL_IN'?'Entrada por dentro':event.combination==='CUT'?'Corte en ángulo':
    event.reason==='COUNTER_RUCK'?'Contraruck · recuperación':event.counter?'Contraruck resistido':
    event.outcome==='BUMP'?'Topetazo':event.outcome==='DOMINANT'?'Tackle dominante':event.reason==='INTERCEPTION'?'Intercepción':event.reason==='FORWARD_PASS'?'Pase forward':foul?.type==='INFRINGEMENT'?(calls[foul.reason]??'Penal')+(foul.ruling?.warning?' · Aviso al capitán':''):
    event.type.endsWith('_ATTEMPT')&&!event.success?(contact[event.impact]??'Desviada'):
    event.reason==='TOUCH_DOWN'?'Anulada':event.reason==='TOUCH_IN_GOAL'?'Touch en ingoal':event.reason==='DEAD_LINE'?'Pelota muerta':event.reason==='DOUBT'?'Apoyo simultáneo':
    event.kind==='DROP_22'?'Salida de 22':event.intent==='FIELD'?'Penal al campo':event.reason==='HELD_UP'?'Pelota arriba':event.kind==='GOAL_DROP'?'Salida de ingoal':event.type==='POSTS_KICK'?
    (event.kind==='CONVERSION'?'Conversión':event.kind==='DROP'?'Drop a los palos':'Patada a los palos'):
    event.type==='KICK_TOUCH'&&event.fifty?'50:22':
    event.type==='SKILL'?moves[event.move]?.label??'Evasión':
    labels[event.kind]??labels[event.type]??'';
  return {title,clock:matchClock(frame),score:replayScores(report,index)};
}

import {officiate,motionAt} from './match-motion.mjs';
import {isLawsModel} from '../match/spatial-laws.mjs';
export function replayTimeline(report){
  const {frames,segments}=report;
  const half=frames.findIndex(frame=>frame.period===1&&frame.events[0].type==='PERIOD_END');
  const end=frames.length-1;
  const highlights=segments?null:matchHighlights(frames);
  const timeline=[];
  for(const [period,start,stop] of [[1,0,half],[2,half+1,end]]){
    const parts=segments?segments.filter(segment=>segment.period===period):
      playbackRanges(start,stop,highlights.filter(clip=>frames[clip.index].period===period),20)
        .map(range=>({...range,period,continuous:true}));
    timeline.push(...parts,{period,checkpoint:period===1?'Entretiempo':'Fin del partido',frameIndex:stop});
  }
  if(segments&&isLawsModel(report.phaseModel))officiate(timeline,frames,report.teams);
  return {timeline,halfIndex:timeline.findIndex(item=>item.checkpoint&&item.period===1),endIndex:timeline.length-1};
}

export function scoringFrame(frames,after,through){
  for(let index=Math.max(0,after+1);index<=through;index++){
    const event=frames[index].events[0];
    if(event.type==='SCORE'&&['TRY','PENALTY_TRY'].includes(event.kind))return index;
  }
  return null;
}

// Cut away only on a confirmed dead ball. A live break or tackle must
// never hide the next pass. Scan the interval crossed by fast playback.
export function standFrame(frames,after,through){
  for(let index=through;index>after&&index>=0;index--){
    const event=frames[index].events[0];
    if(event.type==='SCORE'&&['CONVERSION','PENALTY_GOAL'].includes(event.kind))return index;
    if(event.type==='KICK_TOUCH'&&event.fifty)return index;
  }
  return null;
}

export function scoringTry(frames,after,through){
  const index=scoringFrame(frames,after,through);
  return index===null?null:frames[index].events[0].teamId;
}

// Tick time survives a stopped match clock. Segments share a boundary sample.
export function replayPosition(timeline,period,seconds){
  let elapsed=Math.max(0,seconds);
  for(const [index,part] of timeline.entries()){
    if(part.period!==period)continue;
    if(part.checkpoint)return {index,elapsed:0};
    if(elapsed<=part.durationMs/1000)return {index,elapsed};
    elapsed-=part.durationMs/1000;
  }
  throw Error('REPLAY_PERIOD');
}
export function replayIndex(frames,timeline){
  const moments=[],step=timeline[0]?.sampleMs/1000;
  if(!step)return moments;
  for(const [index,frame] of frames.entries()){
    const {events:[e],period,tick}=frame;
    if(!Number.isInteger(tick))continue;
    const title=e.kind==='PENALTY_TRY'?'Try penal':e.type==='SCORE'&&e.kind==='TRY'?'Try':e.card?'Tarjeta':
      e.type==='GOAL_ATTEMPT'?'Penal a los palos':e.type==='DROP_ATTEMPT'?'Drop':
      e.type==='LINE_BREAK'?'Quiebre':e.reason==='INTERCEPTION'?'Intercepción':
      e.fifty?'50:22':e.reason==='HELD_UP'?'Try evitado':'';
    if(!title)continue;
    const seconds=tick*step;
    let start=seconds-18;
    for(let i=index-1;i>=0&&frames[i].period===period&&frames[i].tick*step>=start;i--){
      if(['RESTART','SCRUM','LINEOUT','STOPPAGE'].includes(frames[i].events[0].type)){
        start=Math.max(start,frames[i].tick*step-2);break;
      }
    }
    moments.push({title:matchClock(frame)+' · '+title,index,team:e.teamId,period,
      start:replayPosition(timeline,period,start),end:replayPosition(timeline,period,seconds+2)});
  }
  return moments;
}

// Match clocks can stop at 40:00 while a phase continues. Compare timeline
// positions instead, including the half-time and full-time checkpoints.
export function beforePosition(index,elapsed,other){
  return !!other&&(index<other.index||index===other.index&&elapsed+.000001<other.elapsed);
}
export function benchLocked(report){
  return !!report.review||beforePosition(report.selected,report.elapsed,report.liveEdge);
}
export function watchLive(report){
  if(!report.live||benchLocked(report))return;
  report.liveEdge={index:report.selected,elapsed:report.elapsed};
}
export function liveClip(report,clip){
  const edge=report.liveEdge;
  if(!edge||!beforePosition(edge.index,edge.elapsed,clip.end))return clip;
  return {...clip,end:{...edge}};
}

// The directed preview and the first viewing of a simulated game run forward.
// Only a confirmed archive supports free navigation.
export const canBrowse=report=>!!report&&!report.live&&!report.broadcast&&!report.review;
export function tryReplay(report,index){
  if(!report.broadcast||report.review||index<=(report.lastReplay??-1)||index>report.seen)return null;
  const frame=report.frames[index],event=frame?.events[0];
  const step=report.timeline[0]?.sampleMs/1000;
  if(!step||!Number.isInteger(frame?.tick)||event.type!=='SCORE'||event.kind!=='TRY')return null;
  const seconds=frame.tick*step;
  const start=replayPosition(report.timeline,frame.period,seconds-6);
  const end={index:report.selected,elapsed:report.elapsed};
  if(!beforePosition(start.index,start.elapsed,end))return null;
  return {automatic:true,index,period:frame.period,team:event.teamId,start,end,
    title:matchClock(frame)+' · Try',slowFrom:Math.max(0,seconds-1.6)};
}

// The director may change angles only while play is still dead. Administrative
// markers on the same action don't start a second camera sequence.
export function hasResumed(frames,after,through){
  for(let i=after+1;i<=through;i++){
    if(!['STOPPAGE','PENALTY_DECISION'].includes(frames[i].events[0].type))return true;
  }
  return false;
}

// An instant replay borrows time from setting the tee. Return to the live
// image before the run-up, any new event or the end of this continuous clip.
export function advanceLive(resume,frames,dt){
  const motion=resume.motion;
  const elapsed=resume.elapsed+dt;
  if(elapsed>=motion.duration)return false;
  const sample=motionAt(motion,elapsed);
  const next=frames[resume.seen+1];
  if(sample.index!==resume.seen||next?.period===frames[resume.seen].period&&
      next.tick!=null&&next.tick*200-sample.playMs<=3500)return false;
  resume.elapsed=elapsed;
  resume.clockMs=sample.clockMs;
  resume.playMs=sample.playMs;
  return true;
}

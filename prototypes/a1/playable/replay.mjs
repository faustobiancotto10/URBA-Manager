const boundaries=new Set(['PERIOD_END','MATCH_END','RESTART','SUBSTITUTION','STOPPAGE','SCRUM','LINEOUT']);
const buildup=new Set(['PASS','OFFLOAD','CARRY','EVASION','TACKLE','RUCK','PENALTY_DECISION','BOX_KICK']);
const limits={break:2,pod:2,backs:2,contact:2,steal:2,kick:2};

export function matchClock(frame){
  const seconds=Math.floor(frame.clockMs/1000)+(frame.period-1)*2400;
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}

export function matchHighlights(frames){
  const candidates=[];
  const events=frames.map(frame=>frame.events[0]);
  for(const [index,event] of events.entries()){
    const {type,kind,pattern,outcome}=event;
    const prev=events[index-1],next=events[index+1];
    const meaningfulCarry=prev?.type==='CARRY'?Math.abs(prev.meters??(frames[index-1].x-frames[index-1].fromX)/100):0;
    let title,group,rank=0,end=index;
    if(type==='SCORE'&&kind==='TRY'){
      title=meaningfulCarry>20?'Escapada de '+Math.round(meaningfulCarry)+' m y try':'Try';
      group='score';
    }else if(type==='GOAL_ATTEMPT'){
      title=event.success?'Penal convertido':'Penal desviado';group='score';
      if(next?.kind==='PENALTY_GOAL')end++;
    }else if(type==='EVASION'){
      title='Quiebre'+(meaningfulCarry>=5?' de '+Math.round(meaningfulCarry)+' m':'');group='break';rank=meaningfulCarry;
    }else if(type==='PASS'&&pattern==='POD'){
      title='Trío de forwards';group='pod';
      rank=next?.type==='CARRY'?4:0;
    }else if(type==='PASS'&&pattern==='WIDE'||type==='OFFLOAD'){
      title=type==='OFFLOAD'?'Pase en el contacto':'Ataque de backs';group='backs';rank=type==='OFFLOAD'?3:1;
      if(next?.type==='CARRY')rank+=2;
    }else if(type==='TACKLE'&&outcome==='DOMINANT'){
      title='Tackle positivo';group='contact';rank=index%7;
    }else if(type==='TURNOVER'&&event.reason==='CONTACT_LOSS'){
      title='Recuperación en el contacto';group='steal';rank=-Math.min(frames[index].x,10000-frames[index].x);
    }else if(type==='HIGH_BALL'||type==='PENALTY_TOUCH'){
      title=type==='HIGH_BALL'?'Disputa aérea':'Penal al touch';group='kick';rank=type==='HIGH_BALL'?2:1;
    }else continue;

    let start=index;
    const context=type==='SCORE'?4:(group==='contact'||group==='steal'||group==='break')?3:1;
    while(start>0&&index-start<context&&frames[start-1].period===frames[index].period&&buildup.has(events[start-1].type))start--;
    if(group!=='score'){
      while(end+1<frames.length&&end-index<5&&frames[end+1].period===frames[index].period){
        const after=events[end+1];
        if(boundaries.has(after.type)||after.type==='PENALTY_DECISION')break;
        end++;
        if(after.type==='RUCK'&&after.outcome!=='LOST'||after.type==='TURNOVER'||after.type==='SCORE')break;
      }
    }
    if(type==='PENALTY_TOUCH'&&next?.type==='LINEOUT')end=index+1;
    if(type==='PASS'&&end===index)continue;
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
  if(!clips.length){
    const index=events.findIndex(event=>event.type==='CARRY'||event.type==='PASS');
    if(index>=0){
      const event=events[index],next=events[index+1];
      clips.push({start:index,end:next?.type==='TACKLE'?index+1:index,index,
        minute:Math.max(1,Math.ceil(frames[index].clockMs/60000))+(frames[index].period-1)*40,
        title:event.type==='CARRY'?'Acarreo':'Pase',group:'open',teamId:event.teamId,actorId:event.actorIds?.[0]});
    }
  }
  return clips.sort((a,b)=>a.index-b.index);
}

export function replayScores(report,index){
  const score=Object.fromEntries(report.teams.map(team=>[team.teamId,0]));
  for(let i=0;i<=index;i++)for(const event of report.frames[i].events){
    if(event.type==='SCORE')score[event.teamId]+=event.points;
  }
  return score;
}

const descriptions={
  PASS:['Pase','El receptor se ofrece detrás del portador.'],
  POD:['Trío de forwards','Un receptor y dos apoyos ofrecen líneas cortas.'],
  WIDE:['Ataque de backs','El portador abre la pelota. Los apoyos corren a distinta profundidad.'],
  LINK:['Enlace','El medio conecta el juego cercano con la siguiente línea.'],
  EVASION:['Evasión','El portador cambia de ángulo y deja atrás al primer defensor.'],
  TACKLE:['Tackle','El defensor cierra el canal y lleva al portador al suelo.'],
  HELD:['Contacto de pie','El portador sigue de pie y puede descargar.'],
  DOMINANT:['Tackle positivo','El defensor gana el contacto y corta el avance.'],
  OFFLOAD:['Descarga','El portador suelta la pelota antes de que se cierre el contacto.'],
  RUCK:['Ruck','Los apoyos llegan por detrás y protegen la salida de la pelota.'],
  LOST:['Ruck disputado','La defensa gana la carrera por la pelota.'],
  CONTACT_LOSS:['Recuperación en el contacto','Se ilustra la disputa con una pesca tras el tackle.'],
  TURNOVER:['Cambio de posesión','El equipo que defendía sale con la pelota.'],
  PENALTY_DECISION:['Penal','El equipo elige cómo reanudar.'],
  GOAL_ATTEMPT:['Penal a los palos','La pelota vuela hacia los postes.'],
  CONVERSION_ATTEMPT:['Conversión','Intento a los palos después del try.'],
  PENALTY_TOUCH:['Penal al touch','El pateador busca el lateral.'],
  BOX_KICK:['Cajón','El medio levanta la pelota y los perseguidores van a disputarla.'],
  HIGH_BALL:['Disputa aérea','Perseguidor y receptor convergen en la recepción.'],
  KICK:['Patada','Los perseguidores corren mientras la pelota viaja.'],
  LINEOUT:['Lineout','El equipo disputa la salida desde el lateral.'],
  TRY:['Try','La pelota se apoya en el ingoal.'],
  PENALTY_GOAL:['Penal convertido','Tres puntos.'],
  CONVERSION:['Conversión','Dos puntos.']
};

export function replayCue(report,index){
  const frame=report.frames[index],event=frame.events[0];
  const direction=(event.teamId===report.teams[0].teamId)===(frame.period===1)?1:-1;
  const meters=Math.round((frame.x-frame.fromX)/100*direction*10)/10;
  const carry=['Acarreo',meters>0?'Avance de '+meters+' m.':meters<0?'El contacto le cuesta '+Math.abs(meters)+' m.':'La defensa sostiene la línea.'];
  const [title,detail]=event.type==='CARRY'?carry:
    descriptions[event.kind]??descriptions[event.pattern]??descriptions[event.outcome]??descriptions[event.reason]??descriptions[event.type]??['Fase de juego',''];
  return {title,detail,clock:matchClock(frame),teamId:event.teamId??frame.teamId,score:replayScores(report,index)};
}

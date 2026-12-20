const boundaries=new Set(['PERIOD_END','MATCH_END','RESTART','SUBSTITUTION','STOPPAGE','SCRUM','LINEOUT']);
const buildup=new Set(['PASS','OFFLOAD','CARRY','EVASION','TACKLE','RUCK','PENALTY_DECISION','BOX_KICK']);
const limits={break:2,steal:2};

export function matchClock(frame){
  const seconds=Math.floor(frame.clockMs/1000)+(frame.period-1)*2400;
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

const descriptions={
  PULLBACK:['Pase por la espalda','El forward conecta con el apoyo que viene en profundidad.'],
  INSIDE:['Pase interno','El apoyo ataca por dentro de la carrera del portador.'],
  OUTSIDE:['Pase externo','El portador encuentra al compañero abierto por fuera.'],
  LINE_BREAK:['Quiebre de línea','El portador supera la primera línea. La cobertura intenta cerrar el espacio.'],
  RECEPTION:['Recepción','El receptor llega a la pelota y continúa la fase.'],
  PICKUP:['Pelota disponible','El apoyo levanta la pelota y vuelve a ponerla en juego.'],
  FORMED:['Ruck formado','Los apoyos disputan la pelota de pie sobre el punto de contacto.'],
  INTERCEPTION:['Intercepción','Un defensor corta la trayectoria del pase y sale con la pelota.'],
  JACKAL:['Pesca','Un defensor que llegó de pie levanta la pelota antes de que se forme el ruck.'],
  COUNTER_RUCK:['Contra-ruck','La defensa desplaza a los apoyos y gana la pelota.'],
  HANDLING_ERROR:['Error de manejo','La recepción queda suelta.'],
  KNOCK_ON:['Knock-on','La pelota cae hacia adelante. Introduce el equipo rival.'],
  KICK_TOUCH:['Touch','La pelota cruza el lateral y se prepara el lineout.'],
  POSTS_KICK:['Patada a los palos','La pelota sale hacia los postes.'],
  DROP_ATTEMPT:['Drop a los palos','El apertura busca sumar tres puntos.'],
  DROP_GOAL:['Drop convertido','Tres puntos.'],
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
  CONTACT_LOSS:['Recuperación en el contacto','El equipo que defendía se queda con la pelota.'],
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
    event.type==='KICK_TOUCH'&&event.fifty?['50:22','Picó adentro y salió en las 22 rivales. El equipo que pateó conserva el lineout.']:
    event.type==='POSTS_KICK'&&event.kind==='CONVERSION'?['Conversión','El pateador apunta desde la línea del apoyo del try.']:
    event.type==='CONVERSION_ATTEMPT'||event.type==='GOAL_ATTEMPT'||event.type==='DROP_ATTEMPT'
      ?[event.type==='CONVERSION_ATTEMPT'?'Conversión':event.type==='DROP_ATTEMPT'?'Drop a los palos':'Penal a los palos',event.success?'Adentro.':'Afuera.']:
    descriptions[event.kind]??descriptions[event.pattern]??descriptions[event.outcome]??descriptions[event.reason]??descriptions[event.type]??['Fase de juego',''];
  return {title,detail,clock:matchClock(frame),teamId:event.teamId??frame.teamId,score:replayScores(report,index)};
}

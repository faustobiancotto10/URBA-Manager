import {clubMedia} from './club-media.mjs';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const lanes=[0,38,42,46,52,57,29,70,51,48,59,12,64,77,88,50];
const phases=[0,27,31,35,56,60,66,71,74,49,55,18,65,77,89,50];
const patterns={
  POD:'Trío de forwards',WIDE:'Apertura hacia los backs',LINK:'Enlace con el medio scrum',
  CARRY:'Acarreo',EVASION:'Defensor superado',TACKLE:'Tackle',OFFLOAD:'Pase en el contacto',RUCK:'Ruck',TURNOVER:'Cambio de posesión',
  KICK:'Juego al pie',BOX_KICK:'Cajón del medio scrum',HIGH_BALL:'Disputa aérea',PENALTY_TOUCH:'Penal al touch',
  LINEOUT:'Lineout',SCRUM:'Scrum',RESTART:'Reinicio',INFRINGEMENT:'Infracción en el ruck',
  TRY:'Try',CONVERSION:'Conversión',PENALTY_GOAL:'Penal convertido',
  PENALTY_DECISION:'Decisión de penal',GOAL_ATTEMPT:'Patada a los palos',CONVERSION_ATTEMPT:'Intento de conversión',
  PERIOD_END:'Fin del tiempo',MATCH_END:'Final del partido',STOPPAGE:'Juego detenido',SUBSTITUTION:'Cambio'
};

export function pitchMarkup({teams}){
  const lines=[8,22,40,50,60,78,92].map(x=>'<i class="field-line line-'+x+'"></i>').join('');
  return '<div class="phase-field">'+lines+'<i class="posts left"></i><i class="posts right"></i><i class="half-dot"></i>'+
    teams.flatMap((team,i)=>team.starters.map(({position})=>'<span class="rugby-dot '+(i?'away':'home')+
      '" data-dot="'+i+'-'+position+'"><b>'+position+'</b></span>')).join('')+
    '<svg class="kick-flight" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path/></svg>'+
    '<span id="ball" class="oval-ball"></span><span class="pitch-overlay" id="pitch-overlay"></span></div>';
}

function actorLayout(report){
  const active = report.teams.map(team=>new Map(team.starters.map(p=>[p.position,{id:p.playerId,number:p.position}])));
  const slots = report.teams.map(team=>new Map(team.bench.map((p,i)=>[p.playerId,i+16])));
  for(let i=0;i<=report.index;i++){
    const event=report.frames[i].events[0];
    if(event.type!=='SUBSTITUTION')continue;
    const team=report.teams.findIndex(t=>t.teamId===event.teamId);
    const incoming=event.actorIds[1];
    if(team>=0)active[team].set(event.position,{id:incoming,number:slots[team].get(incoming)??event.position});
  }
  return active;
}

function outcomeFor(event,frame,home){
  const direction=(event.teamId===home)===(frame.period===1)?1:-1;
  const gain=Math.round((event.meters??0)*direction*10)/10;
  switch(event.type){
    case 'PASS': return event.pattern==='POD'?'Pase al bloque de tres. Dos forwards acompañan al receptor.'
      :event.pattern==='WIDE'?'Pelota hacia el espacio exterior. La defensa se desplaza.'
      :'Pase completado. El equipo conserva la posesión.';
    case 'CARRY': return gain>0?('+'+gain+' m. El portador gana terreno.'):gain<0?(gain+' m. La defensa empuja el ataque hacia atrás.'):'El portador no gana terreno.';
    case 'EVASION':return 'El portador supera al primer defensor. Llega una segunda cobertura.';
    case 'RUCK':return event.outcome==='LOST'?'Posesión perdida en el contacto.':'Posesión asegurada en el contacto. El ataque puede reorganizarse.';
    case 'TURNOVER':return 'Cambia la posesión. El equipo que defendía pasa al ataque.';
    case 'TACKLE':return event.outcome==='DOMINANT'?'El defensor domina el contacto y pone la pelota bajo presión en el ruck.':
      event.outcome==='HELD'?'El defensor sujeta al portador, que todavía tiene opción de pase.':'El defensor lleva al portador al piso. El apoyo llega a disputar el ruck.';
    case 'OFFLOAD':return 'El portador suelta la pelota en el contacto y el apoyo mantiene vivo el ataque.';
    case 'KICK':return event.outcome==='TOUCH'?('+'+gain+' m. Sale al touch.'):'Patada de '+gain+' m. El rival puede recuperar.';
    case 'BOX_KICK':return 'El medio scrum levanta un cajón de '+gain+' m desde el ruck.';
    case 'HIGH_BALL':return event.outcome==='REGAINED'?'El perseguidor recupera la pelota en el aire.':'El receptor rival gana la disputa aérea.';
    case 'PENALTY_TOUCH':return gain>0?'Gana '+gain+' m y conserva el lanzamiento del lineout.':'Lineout propio a cinco metros del ingoal.';
    case 'PENALTY_DECISION':return event.choice==='GOAL'?'El equipo elige patear a los palos.':event.choice==='TOUCH'?'El equipo busca el lineout con lanzamiento propio.':'El equipo elige jugar rápido.';
    case 'GOAL_ATTEMPT':case 'CONVERSION_ATTEMPT':return event.success?'La pelota pasa entre los palos.':'La patada queda afuera.';
    case 'SCORE':return '+'+event.points+' puntos.';
    case 'SCRUM':case 'LINEOUT':return event.outcome==='STOLEN'?'El rival roba la pelota.':'La pelota sale para el equipo que tenía la introducción.';
    case 'RESTART':return event.kind==='KICKOFF'?'Salida desde mitad de cancha.':'Vuelve a estar en juego.';
    default:return '';
  }
}

export function projectPhase(report){
  const frame=report.frames[report.index], event=frame.events[0], active=actorLayout(report);
  const playing=event.type==='SCORE'?event.teamId:frame.teamId??frame.priorTeamId??event.teamId;
  const attackIndex=report.teams.findIndex(t=>t.teamId===playing);
  const x=8+frame.x/10000*84, beforeX=8+frame.fromX/10000*84;
  const positions=new Map();
  for(const group of active)for(const [slot,p] of group)positions.set(p.id,slot);
  const main=event.actorIds[0], target=event.actorIds[1];
  const recent=report.frames.slice(Math.max(0,report.index-9),report.index+1).reverse()
    .find(f=>f.events[0].type==='PASS'&&f.events[0].teamId===playing)?.events[0];
  const phasePattern=event.pattern??recent?.pattern??'LINK';
  const previous=report.frames[report.index-1]?.events[0];
  const carrier=event.carrierId??(event.type==='RUCK'?main:null);
  const baseLane=lanes[positions.get(carrier??target??main)??0]||50;
  const lane=clamp(baseLane+(event.type==='TACKLE'&&previous?.type==='EVASION'?(baseLane>50?-10:10):0),8,92);
  const ballLane=event.type==='PASS'?lane:
    event.type==='GOAL_ATTEMPT'||event.type==='CONVERSION_ATTEMPT'?50:
    event.type==='PENALTY_TOUCH'||event.type==='KICK'&&event.outcome==='TOUCH'?5:
    event.type==='EVASION'?clamp(lane+(lane>50?-10:10),8,92):lane;
  const setPiece=event.type==='SCRUM'||event.type==='LINEOUT';
  const dots=active.flatMap((group,i)=>[...group].map(([slot,player])=>{
    const direction=(i===0)===(frame.period===1)?1:-1;
    const attack=i===attackIndex;
    const depth=attack?(slot<=8?5:slot===15?19:slot===9?3:10):(slot===15?17:slot>=11?8:5);
    const wide=phasePattern==='WIDE';
    let dx=x-direction*depth, dy=attack?phases[slot]:lanes[slot];
    if(attack&&slot<=8){
      const pod=[36,36,63,36,63,17,83,63];
      dy=clamp((wide?pod[slot-1]:pod[slot-1]*.7+ballLane*.3)+((slot%3)-1)*5,8,92);
      dx+=((slot%3)-1)*2*direction;
    }
    if(!attack&&slot!==15){
      // Spread the defensive line across the active channel instead of stacking behind the ball.
      dy=clamp(dy*.8+ballLane*.2,7,93);
      dx+=((slot%4)-1)*1.3*direction;
    }
    if(setPiece&&slot<=8){
      dx=x-direction*(2+Math.floor((slot-1)/3)*2.2);
      dy=event.type==='LINEOUT'?11+slot*5:ballLane+(slot%3-1)*6;
    }
    if(['PASS','OFFLOAD'].includes(event.type)&&player.id===target){dx=x-direction*1.2;dy=ballLane}
    if(['CARRY','EVASION','SCORE','KICK','BOX_KICK','PENALTY_TOUCH','GOAL_ATTEMPT','CONVERSION_ATTEMPT'].includes(event.type)&&player.id===main){
      dx=['KICK','BOX_KICK','PENALTY_TOUCH','GOAL_ATTEMPT','CONVERSION_ATTEMPT'].includes(event.type)?beforeX:x;
      dy=event.type==='EVASION'?ballLane:lane;
    }
    if(event.type==='TACKLE'&&player.id===main){dx=x+direction*.7;dy=ballLane+3}
    if(event.type==='TACKLE'&&player.id===event.carrierId){dx=x;dy=ballLane-2}
    if(event.type==='HIGH_BALL'&&(player.id===main||player.id===event.contenderId)){
      dx=x+direction*(player.id===main?0:1.8);dy=ballLane+(player.id===main?-2:4);
    }
    if(player.id===event.defenderId){dx=x+direction*6;dy=ballLane+(lane>50?10:-10)}
    return {key:i+'-'+slot,x:clamp(dx,3,97),y:clamp(dy,5,95),number:player.number,
      active:event.actorIds.includes(player.id)||player.id===event.contenderId||event.type==='TACKLE'&&player.id===event.carrierId,
      beaten:player.id===event.defenderId};
  }));
  const color=report.teams.map((team,i)=>clubMedia[team.teamId]?.color??(i?'#ee9a62':'#7bd0ff'));
  // Similar dominant colours need a clearly different away marker.
  const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
  const a=rgb(color[0]),b=rgb(color[1]);
  if(Math.hypot(...a.map((value,index)=>value-b[index]))<86)color[1]='#ef8965';
  const direction=(event.teamId===report.teams[0].teamId)===(frame.period===1)?1:-1;
  const kick=['GOAL_ATTEMPT','CONVERSION_ATTEMPT'].includes(event.type);
  const ballX=kick?(direction===1?94:6):x;
  const ballY=kick?(event.success?50:34):ballLane;
  const title=event.type==='TACKLE'&&event.outcome==='DOMINANT'?'Tackle dominante':patterns[event.kind]??patterns[event.pattern]??patterns[event.type]??'Fase de juego';
  const airborne=kick||['KICK','BOX_KICK','PENALTY_TOUCH'].includes(event.type);
  const apex=Math.max(4,Math.min(lane,ballY)-18);
  const flight=airborne?`M ${beforeX} ${lane} Q ${(beforeX+ballX)/2} ${apex} ${ballX} ${ballY}`:'';
  const kickPath=airborne?{x:beforeX,y:lane,apex}:null;
  return {dots,color,ballX,ballY,title,flight,kickPath,outcome:outcomeFor(event,frame,report.teams[0].teamId),
    overlay:event.type==='SCORE'?patterns[event.kind]:event.type==='EVASION'?'Evasión':kick?(event.success?'¡Adentro!':'Afuera'):''};
}

export function updatePitch(root,phase,duration=0){
  const field=root.querySelector('.phase-field');
  if(!field)return;
  field.style.setProperty('--replay-move',Math.round(duration*.96)+'ms');
  field.style.setProperty('--home-dot',phase.color[0]);
  field.style.setProperty('--away-dot',phase.color[1]);
  for(const dot of phase.dots){
    const node=field.querySelector('[data-dot="'+dot.key+'"]');
    if(!node)continue;
    node.style.left=dot.x+'%';node.style.top=dot.y+'%';
    node.firstElementChild.textContent=dot.number;
    node.classList.toggle('in-play',dot.active);
    node.classList.toggle('beaten',dot.beaten);
  }
  const ball=field.querySelector('#ball');
  for(const animation of ball.getAnimations())if(!animation.transitionProperty)animation.cancel();
  ball.style.transition=phase.kickPath?'none':'';
  ball.style.left=phase.ballX+'%';ball.style.top=phase.ballY+'%';
  if(phase.kickPath&&duration&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const {x,y,apex}=phase.kickPath;
    const path=Array.from({length:9},(_,index)=>{
      const t=index/8;
      return {left:x+(phase.ballX-x)*t+'%',top:((1-t)*(1-t)*y+2*t*(1-t)*apex+t*t*phase.ballY)+'%'};
    });
    ball.animate(path,{duration:duration*.95,easing:'ease-out'});
  }
  field.querySelector('.kick-flight path').setAttribute('d',phase.flight);
  field.querySelector('#pitch-overlay').textContent=phase.overlay;
  root.querySelector('#phase-title').textContent=phase.title;
  root.querySelector('#phase-outcome').textContent=phase.outcome;
}

import {readMaul,physical,endAt,crossing,ruling,defenceChoice,finishChoice,timing,makeSeparation,savesTouch} from './world.mjs';
import {routeAt,pickMove,joint} from './playbook.mjs';
import {resolve,duty,shirt,routeCall,chooseLine,observe} from './strategy.mjs';
import {preferredFoot,approach as kickApproach,lineCall,linePlace,quickPair,restartOption,restartFault,specialistFor,scrumPack} from './set-play.mjs';
import {strike,flightPoint} from './place-kick.mjs';
import {clearGate,readContest,penaltyRead,cornerRead,prepareWaves,noteRelease,connection} from './continuity.mjs';
import {grounding,kickShape,wrapDistance,readPhase,bindWorkers,passingWindow,chooseLane,contactDrive,formationTarget,touchMark} from './unit.mjs';
import {leadPass,planPhase,shapeAttack,shapeDefence} from './collective.mjs';
import {chooseOpenPlay} from './decision.mjs';
import {referee,matchPolicy,tackleRisk,advantageDecision} from './discipline.mjs';
import {playerVariation,moves,repertoire,buildTraits,playerStyle,rugbyProfile,selectFootwork,withClubStyle} from '../players/rugby-profile.mjs';
import {strideAt} from './stride.mjs';
import {rebuildPod,distribution} from './pods.mjs';
import {mass,steer,exchange,recoverAfterMiss} from "./contact.mjs";
import {captain,matchCaptain,fieldTarget,secondPenalty} from './penalty.mjs';
import {cleanRun,breakRead,chooseDuel,fend,approach} from './duels.mjs';
import {conditions,aerialRead,classifyPass,classifyKick,passReleaseLegal,createBall3D,stepBall3D} from './ball-physics.mjs';
import {chargeDown,probableTry,zone,corridor,compareOutlet,considerDrop} from './reading.mjs';
import {consolidated,liveSpaceModel,contactModel,COVER_XV,HUDDLE_XV,variedModel,IDENTITY,DUELS,PHASE_PLAY,metres,withinPosts,TEMPO_MODEL,FOOTWORK_MODEL,isFlowLawsModel,isLawsModel,LAWS_MODEL,CONTINUITY_MODEL,isUnitModel,COLLECTIVE_MODEL,isTacticalModel,TICK_MS,HALF_MS,WIDTH,clamp,distance,progress,point,pitch,coordinates,direction,passIsLegal,kickOffside,kickRetreat,fiftyTwentyTwo} from './spatial-laws.mjs';

const dt=TICK_MS/1000;
const podSlots=[1,2,3,4,5,6,7,8];
const lanes=[0,22,28,34,40,46,52,57,63,32,38,5,22,49,65,35];
const forwardRoles=[1,2,3,4,5,8,6,7];
const axis=(n)=>Math.round(n*100)/100;
const goalY=35;
const spot=p=>point(axis(p.x),axis(p.y));
const nearest=(group,p)=>[...group].sort((a,b)=>distance(a,p)-distance(b,p)||a.slot-b.slot);
// Keep the sort's tie breaker, but evaluate the distance only once per candidate.
function closest(group,point){
  let best,minimum=Infinity;
  for(const q of group){
    const d=distance(q,point);
    if(d<minimum||d===minimum&&q.slot<best.slot){best=q;minimum=d;}
  }
  return best;
}
const mix=(x,y,t)=>x+(y-x)*t;

// Position policy is evaluated every tick. Acceleration, carrier and contest
// state survive every decision, pass, ruck and change of possession.
export function moveAthlete(p,target,pace,boost=1,outside=false){
  const x=target.x-p.x,y=target.y-p.y,d=Math.hypot(x,y);
  const moving=Math.hypot(p.vx,p.vy);
  // Stop at the mark instead of overshooting and reversing at 5 Hz.
  if(p.parking&&d<(p.arrival??.11)&&moving<1.65){p.vx=p.vy=0;return;}
  const idle=p.build&&p.settle&&moving<.9&&d<(p.idle?.72:.36);
  if(p.build)p.idle=!!idle;
  const rawMax=p.tempo?Math.min(9.15,p.speed*pace*(1-clamp((p.sprint-2.4)*.039,0,.21))):boost>1?Math.min(9.15,p.speed*pace):p.speed*pace;
  const speed=idle?0:Math.min(rawMax,p.parking?d*3:Infinity,Math.sqrt(d*(p.build?2*p.brake*(boost>1?boost:1):9)));
  const vx=d>0?x*speed/d:0,vy=d>0?y*speed/d:0;
  const dx=vx-p.vx,dy=vy-p.vy;
  const corner=p.build&&moving>.8?Math.abs(vx*p.vy-vy*p.vx)/(moving*(speed||1)):0;
  const baseForce=p.build?((speed<moving?p.brake:p.acceleration)*(1-p.load*.24)*
    (1+corner*(p.profile.agility-12)*.034)/p.build.inertia):p.acceleration;
  const force=p.tempo?baseForce*clamp(boost,.8,1.85):boost>1?baseForce*boost:baseForce;
  const response=p.world&&!p.parking?clamp(1+(p.profile.acceleration-11)*.012*(1-moving/p.speed)
    -(moving>speed?0:.22*(moving/p.speed)**2)-(p.hasBall?.035:0),.71,1.19):1;
  const change=Math.min(1,force*response*dt/(Math.hypot(dx,dy)||1));
  if(p.physical&&!p.parking&&p.freeRun&&speed>0)steer(p,vx,vy,dt,boost);
  else {p.vx+=dx*change;p.vy+=dy*change;}
  if(p.world){
    p.x=clamp(p.x+p.vx*dt,-30,130);p.y=clamp(p.y+p.vy*dt,-24,94);
    return;
  }
  p.x=clamp(p.x+p.vx*dt,0,100);
  p.y=clamp(p.y+p.vy*dt,outside?-.6:.35,outside?70.6:69.65);
  if(p.x===0&&p.vx<0||p.x===100&&p.vx>0)p.vx=0;
  if(!outside&&(p.y===.35&&p.vy<0||p.y===69.65&&p.vy>0))p.vy=0;
}

export function simulateSpatial({input,pins,rosters,snapshots,scope,prefix,rand,tactics,coaching,capture,trace}){
  const intelligent=isTacticalModel(input.phaseModel);
  const coverXV=input.phaseModel===COVER_XV;
  const v16=contactModel(input.phaseModel),v15=variedModel(input.phaseModel);
  const v14=liveSpaceModel(input.phaseModel),separate=v14&&makeSeparation();
  const v13=consolidated(input.phaseModel);
  const v12=v13||input.phaseModel===IDENTITY;
  let restricted=null,readNow=null;
  const audit=typeof trace==='function'?trace:null;
  const v11=v12||input.phaseModel===DUELS;
  const v10=v11||input.phaseModel===PHASE_PLAY;
  const v9=v10||input.phaseModel===TEMPO_MODEL;
  const v8=v9||input.phaseModel===FOOTWORK_MODEL;
  const v7=isFlowLawsModel(input.phaseModel);
  const laws=isLawsModel(input.phaseModel),waves=laws||input.phaseModel===CONTINUITY_MODEL;
  const unit=isUnitModel(input.phaseModel);
  const collective=unit||input.phaseModel===COLLECTIVE_MODEL;
  const phases=[],orders=[],lineIndex=[0,0];
  const scouting=[0,1].map(()=>({count:0,passes:0,kicks:0,wide:0}));
  function prepareOrders(side,origin,source){
    for(const n of [0,1]){
      const t=resolve(coaching[n],teamTactics[n],{period,tick,source:n===side?source:'DEFENCE',
        field:progress(origin.x,dir(n)),numbers:own(n).length-own(1-n).length,
        left:(2-period)*2400+(HALF_MS-clock)/1000,margin:scores[n]-scores[1-n]});
      const read=scouting[n].read;
      if(n!==side&&read){
        t.adaptation=read;
        if(read==='Fondo')t.deep=2;
        if(read==='Bandas'){t.span=2;t.system=2}
        if(read==='Presión al 10')t.ten=1;
        if(read==='Interior')t.span=0;
      }
      t.duties=t.jobs.map((_,i)=>duty(t,i+1));
      t.cleaning=coaching[n].book.library?.v===2&&t.jobs.some(j=>j[3]!==1);
      orders[n]=t;
    }
  }
  let plan=null,canClear=false,ruckSpeed=0;
  const calls=[0,0],lastMove=[0,0],handled=[null,null];
  function endMove(reason){
    if(!plan?.drill)return;
    const r=plan.record;
    if(reason)r.abort=reason;
    else r.finished=true;
    r.end=events.length;
    plan.drill=null;
  }
  // Select before the forwards feed. The physical open side is measured at
  // the restart, independently of the next open-play phase's preferred edge.
  function stageBacks(c,t,side,kind,where){
    const change=c.changes.findLast(([h,k])=>h<period||h===period&&k<=tick);
    const request=change?.[4]&&handled[side]!==change?change[4]:0;
    const m=pickMove(c,t,kind,progress(where.x,dir(side)),calls[side]+1,lastMove[side],request,rand);
    const stage={m,request,change,index:t.index};
    if(!m)return stage;
    const scrum=kind==='SCRUM',sign=dir(side),edge=where.y<35?1:-1;
    const nine=formationTarget(kind,{slot:9},where,sign,true);
    const base=scrum?pitch(where.x-sign*4.08,where.y):nine;
    const way=edge*m.side;
    const [pivot]=m.routes[0];
    const offsets=m.routes.map(route=>way*(route[0][0]-pivot[0]));
    const low=Math.min(-1,...offsets),high=Math.max(1,...offsets);
    const left=Math.min(1,(base.y-1)/-low),right=Math.min(1,(69-base.y)/high);
    // Move the whole line back if the shallowest runner would be offside.
    const depth=Math.max(0,(scrum?8.2:10.2)-sign*(where.x-base.x)-
      Math.min(...m.routes.slice(1).map(r=>r[0][1]-pivot[1])));
    const project=(x,y)=>{
      const lateral=way*(x-pivot[0]);
      return pitch(base.x-sign*(depth+y-pivot[1]),base.y+lateral*(lateral<0?left:right));
    };
    const targets=m.routes.map(r=>project(r[0][0],r[0][1]));
    return {...stage,way,project,targets};
  }
  function startMove(c,t,entry,origin,stage){
    const {side,source}=entry;
    const change=stage?stage.change:c.changes.findLast(([h,k])=>h<period||h===period&&k<=tick);
    const request=change?.[4]&&handled[side]!==change?change[4]:0;
    calls[side]++;
    // A steal has no prepared backline for the new attacking side.
    if(c.execution===5&&!stage&&(source==='SCRUM'||source==='LINEOUT'))return;
    const m=stage?(stage.index===t.index?stage.m:null):
      pickMove(c,t,source,progress(origin.x,dir(side)),calls[side],lastMove[side],request,rand);
    lastMove[side]=m?.id??0;
    if(request){
      entry.request=request;
      if(!m){
        entry.response=period!==change[0]||tick-change[1]>600?'Descartada · venció':'Pospuesta · origen o zona';
        if(entry.response.startsWith('Descartada'))handled[side]=change;
        return;
      }
      entry.response='Aceptada';handled[side]=change;
    }
    if(!m)return;
    Object.assign(entry,{route:true,move:m.id,version:m.version,name:m.name,steps:[],startX:Math.round(origin.x*100)});
    const group=own(side),actors=m.routes.map((_,i)=>group.find(p=>p.slot===9+i));
    const required=new Set(m.actions.flatMap(a=>a[1]<4?[a[0],a[2]]:[a[0]]));
    if([...required].some(n=>!actors[n-9])){entry.abort='Dorsal ausente';return}
    const work=c.work?.[m.id],way=stage?.way??plan.way*m.side;
    const delays=actors.map((p,i)=>{
      const row=work?.players[p?.id],skill=row?.role===i+9?row.skill:0;
      let together=work?.together??0;
      if(c.book.library.v===2&&work?.pairs&&p){
        const partners=m.actions.filter(a=>a[1]<4&&(a[0]===i+9||a[2]===i+9))
          .map(a=>actors[(a[0]===i+9?a[2]:a[0])-9]).filter(Boolean);
        if(partners.length)together=partners.reduce((s,q)=>s+joint(work.pairs,p.id,q.id),0)/partners.length;
      }
      return Math.round((100-skill)*.025+(100-together)*.015+(p?.load??0)*2);
    });
    entry.delay=delays.reduce((a,b)=>a+b,0);
    const coordinated=c.book.library.v===2;
    plan.drill={m,actors,delays,way,index:0,pending:null,coordinated,work,level:0};
    if(coordinated)entry.compiler=2;
    if(coordinated&&(c.execution===4||c.execution===5)){
      entry.compiler=c.execution;
      if(stage){
        plan.drill.stage=stage;
        entry.setup=stage.targets.slice(1).map(p=>[axis(p.x),axis(p.y)]);
      }
      // All selected moves get the formation and passing lanes. V3 only
      // organised trained calls. In V4 each link has its own timing.
      plan.drill.committed=true;
    }
    if(coordinated&&c.execution===3){
      entry.compiler=3;
      const involved=actors.filter(p=>p&&required.has(p.slot));
      const familiarity=involved.reduce((n,p)=>n+(work?.players[p.id]?.skill??0),0)/involved.length;
      const handling=involved.reduce((n,p)=>n+p.skill.passing+p.profile.decisions,0)/(2*involved.length);
      const practice=((work?.together??0)+familiarity)/2;
      // A trained group commits to the sequence more often. Success is
      // never rolled here: each pass, catch and tackle is still simulated.
      const fluency=clamp(practice/32,0,1)*clamp((handling-5)/6,0,1);
      plan.drill.committed=fluency>=1||fluency>0&&rand()<fluency;
    }
  }
  function stepDone(){
    const d=plan.drill;
    const continuation=d.coordinated&&d.branch&&d.m.forks?.[d.index];
    if(continuation){
      // The ball has actually been caught on the alternative. No suspended
      // original route survives, and all targets still go through locomotion.
      d.m=continuation;d.level++;d.index=0;d.branch=false;d.released=tick;
      d.depart=null;d.lane=null;d.kind=null;
    }else if(d.branch||++d.index===d.m.actions.length){endMove();return}
    d.pending=null;d.target=null;d.step=null;d.since=tick;
    d.readAt=null;d.uncertainty=0;
  }
  // Project the actual catch using the same inertia, run speed and flight
  // duration as launchPass. Never move the receiver or change the ball.
  function passingPoint(p,q,sign){
    const d=plan.drill;
    if(d.returnSide&&d.returnTo===q.slot&&d.returnSide*(q.y-p.y)<1.2)return;
    const wrap=d.m.actions[d.index+2]?.[2]===q.slot&&d.m.actions[d.index+1]?.[0]===q.slot;
    // The centre cuts in as the passer rounds the back. Start that angle
    // during the flight, leaving the defence free to close the channel.
    const pivot=d.m.actions[d.index+1]?.[2]===p.slot;
    const outside=Math.sign(q.y-p.y)||d.way;
    const through=wrap?pitch(q.x+sign*.4,q.y+d.way*4):
      pivot?pitch(q.x+sign*1.4,q.y-outside*3.2):pitch(q.x+sign*5,q.y+q.vy*.35);
    const runner={...q};
    const ticks=d=>Math.max(2,Math.ceil(clamp(d/(16+p.skill.passing*.37),.24,.95)/dt));
    for(let i=1;i<=5;i++){
      moveAthlete(runner,through,.78*(1-q.load*.29));
      if(i<2)continue;
      const depth=sign*(p.x-runner.x);
      if(depth<-.65||depth>10.5)continue;
      const aim=pitch(p.x-sign*Math.max(.32,depth),runner.y);
      if(ticks(distance(p,aim))===i&&passIsLegal(spot(p),spot(aim),sign,p.skill.passing-.05))
        return {aim,through};
    }
  }
  function directMove(){
    const d=plan.drill,{m,actors,delays,way}=d,r=plan.record;
    const committed=d.committed;
    if(committed&&d.grounded&&d.grounded.down<=tick&&plan.released!=null&&!d.grounded.offside){
      plan.bound?.delete(d.grounded);
      d.grounded=null;
    }
    const released=plan.released!=null&&!d.awaitNine,elapsed=released?(tick-(d.released??plan.released))*dt:0;
    const [actor,kind,to,at,tolerance,condition,alt,trigger,priority]=m.actions[d.index];
    if(d.actors.some(p=>p&&p.absent))return endMove('Cambio o tarjeta');
    if(plan.broken||period!==r.period)return endMove('Fase desordenada');
    if(d.pending&&(d.pending.absent||tick-d.depart>9))return endMove('Pase no recibido');
    if(!d.pending&&elapsed*10>at+tolerance)return endMove('Ventana vencida');
    for(const [i,p] of actors.entries()){
      if(!p||p.absent||p.offside||p.checked>tick||p.down>tick||plan.bound?.has(p)||(!released&&i===0))continue;
      let phaseTime=released?Math.max(0,elapsed+.55-delays[i]*dt):0;
      const path=m.routes[i];
      if(d.coordinated&&released){
        // Training reduces scatter around a shared start, not the target
        // receiving depth. Wait for the actual ball before running a loop.
        const scatter=delays[i]*dt*.38;
        phaseTime=Math.max(0,elapsed+.18-scatter);
        const previous=m.actions[d.index-1];
        if(p.slot===to&&previous?.[0]===to&&d.depart!=null){
          phaseTime=previous[3]/10+(tick-d.depart)*dt+.48-scatter;
        }
      }
      const spot=routeAt(path,phaseTime);
      const placed=d.stage?.project(spot.x,spot.y);
      let y=placed?.y??(plan.mark.y+way*spot.x);
      if(committed&&!placed){
        // Scale the running lines together near touch so the 10, 12 and
        // 13 do not stack up against the same boundary on the short side.
        const room=way*spot.x>0?69-plan.mark.y:plan.mark.y-1;
        y=clamp(plan.mark.y+way*spot.x*clamp(room/19,.45,1),1,69);
      }
      if(y<.5||y>69.5)continue;
      if(p===carrier){d.lane=y;continue}
      if(d.pending===p)continue;
      let x=placed?.x??(plan.mark.x-plan.sign*spot.y);
      const loop=d.coordinated&&released&&d.depart!=null&&
        (d.pending?m.actions[d.index+1]?.[2]===p.slot&&actor===p.slot:
          p.slot===to&&m.actions[d.index-1]?.[0]===to);
      if(loop&&!committed){
        const pivot=d.pending??carrier;
        if(pivot){
          // Round the back of the actual receiver. The runner still needs
          // time to get across and the carrier may choose another outlet.
          const along=way*(p.y-pivot.y);
          const offset=clamp(way*(y-pivot.y),2.8,7);
          y=clamp(pivot.y+way*offset,1,69);
          x=pivot.x-plan.sign*(along<1.8?3.6:2.2);
        }
      }else if(d.coordinated&&released&&carrier&&carrier.side===r.side&&p.slot===to&&kind<4){
        const gap=Math.abs(carrier.y-p.y);
        const depth=clamp(.8+gap*.20+Math.max(0,p.vx*plan.sign)*.4,1.4,6.8);
        const behind=plan.sign*(carrier.x-x);
        if(behind<depth)x=carrier.x-plan.sign*depth;
      }
      if(committed&&!loop){
        // Stay staggered behind the link until the preceding ball is away.
        const next=m.actions[d.index+1];
        const ref=d.pending?flight?.land:carrier;
        if(ref&&d.pending&&next?.[2]===p.slot&&m.actions[d.index+2]?.[2]===d.pending.slot){
          // Keep the inside centre close enough for the pivot to loop around.
          y=clamp(ref.y+clamp(y-ref.y,-4,4),1,69);
        }
        if(!placed&&(!released||!d.index&&!d.pending)&&m.actions.some(a=>a[2]===p.slot))x=plan.mark.x-plan.sign*Math.max(path[0][1],(p.slot===to?6.5:8.5)+(m.side===-1?1.5:0));
        if(ref&&(d.pending?next?.[2]:to)===p.slot){
          const depth=clamp(1.4+Math.abs(ref.y-y)*.20,1.9,5);
          if(plan.sign*(ref.x-x)<depth)x=ref.x-plan.sign*depth;
        }
      }
      if(committed&&loop){
        const pivot=d.pending??carrier;
        if(pivot){
          const ref=d.pending&&flight?flight.land:pivot;
          y=clamp(ref.y+(d.returnSide||way)*4.2,1,69);
          x=ref.x-plan.sign*2;
        }
      }
      send(p,pitch(x,y),loop?1:released?clamp(spot.pace/7,.35,1):.94,committed&&loop?1.4:committed&&!released?1.22:1);
    }
    if(!released||!carrier||d.pending||carrier.side!==r.side)return;
    if(carrier!==actors[actor-9]){
      // The jumper or pick runner still needs to find the 9. A recovery by
      // the intended first receiver can start directly on that link.
      if(!d.index&&carrier.slot<=8&&['LINEOUT','SCRUM','MAUL'].includes(r.source))return;
      if(!d.index&&m.actions[1]?.[0]===carrier.slot){
        d.index++;r.entry=carrier.slot;d.since=tick;return;
      }
      return endMove('Otro portador');
    }
    if(!r.started)r.started=events.length;
    if(d.step)return;
    const node=routeAt(m.routes[actor-9],elapsed).node;
    const readyAt=[elapsed*10>=at,tick>=(d.since??plan.released)+1,elapsed*10>=m.routes[actor-9][1]?.[4],node>0,tick>=(d.depart??plan.released)+2][trigger];
    // A returning runner can be read early inside the selected window.
    const early=committed&&d.returnSide&&d.returnTo===to&&trigger===1?Math.min(4,tolerance/4):0;
    if(!readyAt||elapsed*10<at-4-early)return;
    if(d.coordinated&&d.index>0&&d.since!=null&&tick===d.since)return;
    const primary=actors[to-9],secondary=actors[alt-9];
    if((r.compiler===4||r.compiler===5)&&kind<3&&primary){
      // Read once per link, including a new fork. A late release can cost
      // the window, invite a tackle or change which receiver is available.
      if(d.readAt==null){
        const familiarity=p=>{
          const row=d.work?.players[p.id];
          return row?.role===p.slot?row.skill:0;
        };
        const pair=d.work?.pairs?joint(d.work.pairs,carrier.id,primary.id):d.work?.together??0;
        const practice=(familiarity(carrier)+familiarity(primary)+2*pair)/4;
        const handling=(carrier.skill.passing+carrier.profile.decisions+primary.skill.passing)/3;
        const hesitation=clamp(1.2-(handling-10)*.08-practice*.042+carrier.load*.35,0,1.8);
        // Less time training together leaves uncertainty about the lead.
        // The normal pressure, handling, fatigue and wind model still applies.
        d.uncertainty=clamp(1-practice/36,0,1)*clamp((19-handling)*.1,.15,1);
        d.readAt=tick+Math.floor(hesitation+rand());
      }
      if(tick<d.readAt)return;
    }
    const free=q=>q&&!q.absent&&!q.offside&&q.down<=tick&&!plan.bound?.has(q)&&distance(q,carrier)<28&&
      (!d.coordinated||q.checked<=tick&&Math.abs(q.y-carrier.y)>=1.2&&
        (committed&&kind<3?passingPoint(carrier,q,plan.sign):leadPass(carrier,q,plan.sign,plan.roles.get(q))));
    const near=closest(defenders,carrier);
    const pressure=near?distance(near,carrier):20;
    const reading=(carrier.profile.vision+carrier.profile.decisions-20)*.06;
    const allow=[true,pressure<=5+reading,pressure>=4-reading,ruckSpeed<=3,primary&&defenders.some(p=>distance(p,primary)<4)][condition];
    if(kind<4&&(!free(primary)||!allow)&&!free(secondary)){
      if(elapsed*10>=at+tolerance-2)endMove(allow?'Receptor no disponible':'Condición no cumplida');
      return;
    }
    if(kind>=4&&!allow)return;
    d.branch=kind<4&&(!free(primary)||!allow);
    d.target=d.branch?secondary:primary;
    d.kind=d.branch?0:kind;d.priority=priority;
    d.step={actor,kind:d.kind,to:d.target?.slot??to,branch:!!d.branch,at:events.length};
    if(d.coordinated)d.step.level=d.level;
    r.steps.push(d.step);
    if(kind===4||kind===5){
      if(kind===4&&primary)plan.feint={y:clamp(carrier.y+Math.sign(carrier.y-primary.y)*3,2,68),ends:tick+3,p:carrier};
      d.step.kept=true;stepDone();
    }
  }
  function organise(side,origin,retain,source='RUCK',stage){
    endMove(source==='RUCK'?'Tackle o ruck':source==='INTERCEPTION'?'Intercepción':source==='TURNOVER'?'Pérdida':'Nueva fase');
    if(coaching)prepareOrders(side,origin,source);
    const previous=retain?plan:null;
    plan=planPhase(own(side),own(1-side),origin,dir(side),tacticsOf(side),tick,retain?plan:null,v9,v10,
      v12?(input.launcher?.teamId===teams[side]?input.launcher.slot:10):null);
    if(v10){
      // Remember net gain over consecutive phases. A good last carry alone
      // need not erase three phases of retreat.
      plan.history=[...(previous?.history??[]),progress(origin.x,dir(side))].slice(-6);
    }
    if(v10)plan.shortRuns=previous&&carrier?.slot<=8&&previous.passers.size<=1?(previous.shortRuns??0)+1:0;
    plan.side=side;plan.layers=v11;
    if(coaching){
      const t=orders[side];
      plan.backCount=orders[1-side].deep+1;
      const entry={side,period,tick,clock,source:source??'OPEN',index:t.index,reason:t.reason,
        defence:orders[1-side].index,shape:plan.shape,at:events.length,route:false,delivered:false};
      if(orders[1-side].adaptation)entry.adaptation=orders[1-side].adaptation;
      phases.push(entry);
      plan.record=entry;
      if(coaching[side].book.library?.v===2){
        // Collect before individual timing shifts. The two waves are assigned
        // delays 0 and 5 by planPhase. Sample actual XY, not role targets.
        const pods=[[],[]];
        for(const [p,r] of plan.roles)if(p.slot<=8&&['inside','tip','outside'].includes(r.job))
          pods[Number(r.delay===5)].push(p);
        entry.gaps=pods.map(players=>{
          let sum=0,count=0;
          for(let i=1;i<players.length;i++)for(let j=0;j<i;j++){
            sum+=distance(players[i],players[j]);count++;
          }
          return count?Math.round(100*sum/count):null;
        });
      }
      for(const [p,r] of plan.roles){
        if(p.slot===9)continue;
        const j=t.duties[p.slot-1];
        r.depth=clamp(r.depth+[-2,0,2,-4,4][t.depth]-j.support*.65,1.8,16);
        r.y=clamp(r.y+(r.y-35)*(t.width-.5)*.33+Math.sign(r.y-origin.y)*j.space*.78,2,68);
        const knowledge=coaching[side].individual?.[p.id]?.[t.index];
        const delay=knowledge?Math.round((t.f[2]-knowledge[2])/50):0;
        r.delay=Math.max(0,r.delay+delay+Math.round((50-t.f[0])/40+(50-t.f[2])/55-j.support*.55));
      }
      if(coaching[side].book.library?.moves.length)startMove(coaching[side],t,entry,origin,stage);
      if(!entry.move&&routeCall(t,source,progress(origin.x,dir(side)),ruckSpeed)){
        const target=bySlot(side,shirt(t,'receiver')),dummy=bySlot(side,shirt(t,'decoy'));
        entry.route=true;
        if(target?.slot===shirt(t,'receiver')&&dummy?.slot===shirt(t,'decoy')&&target!==carrier&&
          !target.offside&&target.down<=tick&&dummy.down<=tick&&distance(target,origin)<35){
          plan.pattern={target,dummy,until:tick+26+Math.round(t.f[5]/12)};
        }else entry.abort='Ausencia o distancia';
      }
    }
    if(unit)readPhase(plan,previous,source,tacticsOf(side),own(side),own(1-side),tick);
    if(waves)prepareWaves(plan,own(1-side),tacticsOf(side),ruckSpeed>4);
    if(v13){
      const field=progress(origin.x,dir(side)),t=tacticsOf(side);
      const left=(2-period)*2400+(HALF_MS-clock)/1000;
      const behind=scores[side]<scores[1-side];
      plan.zone=zone(field);
      plan.urgent=left<360&&behind;
      plan.exit=field<=28&&(!plan.urgent||field<12)&&t.kickBias+.25*(ruckSpeed>3)+.25*(field<=15)>.48;
      for(const [a,r] of plan.roles){
        if(r.job==='pivot'&&plan.exit){
          r.depth=clamp(field-1,4,10+t.kickBias*4);
          r.delay+=2;
        }
        if(plan.urgent&&r.delay>1)r.delay--;
      }
    }
  }
  const teams=[pins.homeTeamId,pins.awayTeamId];
  const winner=v13?Number(rand()<.5):0;
  const first=v13&&rand()<.5?1-winner:winner;
  const toss={winner:teams[winner],choice:first===winner?'KICK':'END',first:teams[first]};
  const leaders=[null,null];
  function elect(){
    if(!v13)return;
    for(const side of [0,1]){
      const choice=input.leaders?.teamId===teams[side]?input.leaders:null;
      const list=own(side);
      const weight=p=>p.profile.decisions*2+p.skill.passing+p.skill.defense-5*p.load;
      leaders[side]=list.find(p=>p.id===choice?.captain)??list.find(p=>p.id===choice?.vice)??
        list.sort((a,b)=>weight(b)-weight(a))[0];
    }
  }
  const teamTactics=intelligent?teams.map(team=>withClubStyle(tactics[team],team)):null;
  const events=[],track=[[],[]];

  const form=[0,1].map(()=>({lines:0,throws:0,drive:0,scrum:0,tries:0}));
  const scores=[0,0],meters=new Map([...snapshots].map(([id,s])=>[id,{ms:0,limit:s.allowedMinutes*60000}]));
  let period=1,tick=0,clock=0,mode='SETUP',possession=null;
  let players=[],carrier=null,mark=point(50,35),ball={...mark,z:0};
  let field=coordinates(mark),lastTouch=null,phase=0,flight=null,contest=null,restart=null,attempt=null;
  let attackers=[],defenders=[],targets=new Map(),carryStart=null,carryClock=0,ready=0,breakUntil=0;
  let allowed5022=false,openAt=0,elapsedLive=0,phaseStart=mark,attackOrigin=mark,previousDodge=null,abort=null,recycled=false,breakCandidate=null;
  const dir=side=>direction(teams[side],teams[0],period);
  let advantage=null;
  const rulingFor=referee(matchPolicy(input)),excluded=new Map(),banned=new Set(),redPending=new Map();
  const time=()=>(period-1)*HALF_MS+clock;
  const weatherSeed=playerVariation(scope.fixtureId+'#'+scope.universeId);
  const weather=()=>v12?conditions(weatherSeed,time()/1000):null;
  const own=side=>players.filter(p=>p.side===side&&!p.absent);
  const bySlot=(side,n)=>{
    const exact=players.find(p=>p.side===side&&p.slot===n&&!p.absent);
    if(exact||!laws)return exact;
    const group=own(side);
    const alternatives=(v7?{2:[1,3,6,7],4:[5,6,8,7],8:[6,7,5,4],9:[10,12,7,11,14],10:[12,15,13,14]}:
      {2:[1,3,6],4:[5,7,8],8:[6,7,5],9:[12,13,11],10:[15,14,13]})[n]??[14,11,15];
    return alternatives.map(slot=>group.find(p=>p.slot===slot)).find(Boolean)??group[0];
  };
  const into=(side,x)=>dir(side)===1?x:100-x;
  const age=()=>tick-openAt;
  const tacticsOf=side=>orders[side]??teamTactics?.[side]??tactics[teams[side]];
  const resetTargets=()=>{targets=new Map();};
  const send=(p,target,pace=1,boost=1)=>{if(p)targets.set(p,{target,pace,boost});};
  const live=()=>possession!==null;
  function emit(type,side,payload={},actors=[],where=ball,next=possession){
    if(plan?.drill&&['INTERCEPTION','HANDLING_ERROR','INFRINGEMENT','SUBSTITUTION','TURNOVER','TOUCH','KNOCK_ON','TACKLE'].includes(type))
      endMove(({INTERCEPTION:'Intercepción',HANDLING_ERROR:'Error de manos',INFRINGEMENT:'Infracción',SUBSTITUTION:'Cambio',TURNOVER:'Pérdida',TOUCH:'Touch',KNOCK_ON:'Knock-on',TACKLE:'Tackle'})[type]);
    if(v13&&['INFRINGEMENT','SUBSTITUTION','PENALTY_DECISION','RESTART'].includes(type)){
      elect();
      payload.leaders=leaders.map(p=>p?.id??null);
      if(type==='RESTART'&&payload.kind==='KICKOFF'&&period===1)payload.toss=toss;
    }
    if(v13&&(next===null||type==='TACKLE'))restricted=null;
    if(v14&&(where.x<0||where.x>100||where.y<0||where.y>70))payload.world=spot(where);
    const after=coordinates(v14&&payload.world?payload.world:where),number=events.length+1,previous=events.at(-1);
    const eventId='m-'+prefix+'-'+number;
    events.push({...scope,eventId,sequence:number,phaseId:'phase-'+period+'-'+phase,payloadVersion:2,
      payload:{...payload,...(v12&&type==='RESTART'?{weather:weather()}:{}),tick},type,period,clockMs:clock,teamId:side===null?null:teams[side],
      actorIds:actors.map(p=>p.id),causeEventIds:previous?[previous.eventId]:[],
      fieldBefore:field,fieldAfter:after,ballStatusBefore:live()?'LIVE':'DEAD',
      ballStatusAfter:next===null?'DEAD':'LIVE',possessionBefore:live()?teams[possession]:null,
      possessionAfter:next===null?null:teams[next]});
    if(audit)audit({eventId,tick,period,type,team:teams[side],actor:actors[0]?.id,detail:events.at(-1).payload});
    if((side===0||side===1)&&coaching?.[1-side]?.scouting)
      observe(scouting[1-side],type,where.y,coaching[1-side].scouting);
    field=after;possession=next;return eventId;
  }
  function player(id,side,slot,number,p){
    const s=snapshots.get(id),outside=[11,13,14,15].includes(slot),forward=slot<=8;
    const profile=intelligent?(s.rugby??rugbyProfile({...s,position:slot},v15)):null;
    const build=waves?buildTraits(id,v16?s.eligiblePositions[0]:slot,v15):null;
    const style=v11?playerStyle(id,profile,slot):null;
    return {qualified:!v16||slot>3||s.frontRowEligibility.includes(slot),physical:v16,world:v14,meter:meters.get(id),build,style,...(v9?{tempo:true,sprint:0}:{}),absent:(excluded.get(side*16+slot)??0)>time(),brake:waves?4.05+profile.agility*.175:0,id,side,slot,number,x:p.x,y:p.y,vx:0,vy:0,
      speed:v9?clamp(3.25+profile.speed*.315+(build.stride-1)*1.6-(build.width-1)*2.25,4.8,9.12):waves?clamp(3.8+profile.speed*.267+(build.stride-1)*1.9-(build.width-1)*1.35,5.15,8.73):profile?4.25+profile.speed*.217:(forward?6.1:outside?8.05:7.0)+(s.attributes.carry-10)*.074,
      acceleration:v9?1.9+profile.acceleration*.30:waves?2.15+profile.acceleration*.257:profile?3.25+profile.acceleration*.172:forward?4.5:5.4,skill:s.attributes,down:0,checked:0,offside:false,
      profile,load:v9&&meters.get(id).load!==undefined?meters.get(id).load*.84:profile?clamp((s.fatigueByDomain?.RUNNING??0)*.44,0,.55):0,footwork:null,attemptedSkill:false};
  }
  function restartRead(side){
    const sign=dir(side),w=weather(),team=own(side),opponents=own(1-side);
    const urgent=period===2&&clock>1950000&&scores[side]<scores[1-side];
    const width=tacticsOf(side).width;
    const calls=[];
    for(const [intent,depth,y] of [['HANG',13,17],['HANG',13,53],['ANGLE',20,v13?4.5:8],
      ['ANGLE',20,v13?65.5:62],['DEEP',35,23],['DEEP',35,47],['MID',24,35]]){
      const target=point(50+sign*depth,y);
      const nearby=nearest(opponents,target).slice(0,2);
      const gap=distance(nearby[0],target);
      const chasers=team.filter(p=>p.slot!==10&&p.slot!==15).sort((a,b)=>
        Math.abs(lanes[a.slot]-y)-Math.abs(lanes[b.slot]-y)).slice(0,3);
      const aerial=p=>p.skill.passing*.05+p.build.height+p.profile.decisions*.04-p.load;
      const edge=Math.max(...chasers.map(aerial))-Math.max(...nearby.map(aerial));
      const value=Math.min(10,gap)*.085+(intent==='HANG'?edge+Number(urgent)*1.7+.35:
        intent==='DEEP'?tacticsOf(side).kickBias+sign*w.x*.08:Number(intent==='ANGLE')*width)-
        Math.abs(w.y)*Math.abs(y-35)*.002+rand()*.96;
      const preference=['','DEEP','ANGLE','MID','HANG'][tacticsOf(side).set?.restart];
      calls.push({intent,target,chasers,value:value+(preference===intent?1.15:0)});
    }
    return calls.sort((a,b)=>b.value-a.value)[0];
  }
  function setupTargets(side,where,kind){
    for(const p of players){
      const standard=kind==='KICKOFF'||kind==='SCORE_RESTART';
      const sign=dir(p.side),taking=p.side===side;
      const deep=standard&&!taking?([11,14,15].includes(p.slot)?24:13):taking?4:12;
      const offset=standard?lanes[p.slot]:clamp(where.y+(lanes[p.slot]-35)*(kind==='LINEOUT'?.72:.85),3,67);
      if(v12&&standard&&taking){
        const call=restart.kick??=restartRead(side);
        const lane=call.chasers.indexOf(p);
        send(p,pitch(where.x-sign*(lane>=0?1.4:p.slot===15?13:5),
          lane>=0?call.target.y+3*(lane-1):offset),.9);
      }else send(p,pitch(where.x-sign*deep,offset),.75);
    }
  }
  function open(p,{newPossession=false,fromRuck=false,preserveOrigin=false,source,stage}={}){
    if(v13&&restricted!==p.side)restricted=null;
    if(v9)p.power=null;
    if(v10)p.duelDraw=null;
    if(v14){
      p.finishY=null;
      if(entry){
        entry.last=p.id;
        if(p.side!==(entry.controller??entry.side))entry.changes++;
        entry.controller=p.side;
        if(!flight?.restartKind)entry.played=true;
      }
    }
    carrier=p;mode='OPEN';flight=null;contest=null;attempt=null;openAt=tick;ready=tick+3;
    previousDodge=null;breakUntil=0;breakCandidate=null;p.footwork=null;p.attemptedSkill=false;carryStart=spot(p);carryClock=v13?tick*TICK_MS:clock;recycled=fromRuck;
    if(collective){
      // A playmaker who saw the pass coming can redistribute on the catch.
      if(fromRuck)ready=tick+2;
      else if(!newPossession&&plan&&plan.side===p.side){
        const role=plan.roles.get(p)?.job;
        const read=p.profile.decisions+p.profile.vision-p.load*10;
        if(['pivot','sweep','tip','unders','wrap'].includes(role)||read>=26)
          ready=tick+(read>=21?1:2);
      }
      if(newPossession||!plan||plan.side!==p.side){
        organise(p.side,p,false,source??events.at(-1)?.type,stage);
        if(unit&&source==='SCRUM')ready=tick+1;
        canClear=progress(p.x,dir(p.side))<=22;
        ruckSpeed=0;
      }
      if(plan.drill?.stage&&!plan.drill.index&&p.slot<=8)plan.drill.awaitNine=true;
      if(plan.drill?.awaitNine&&p.slot===9){
        plan.drill.awaitNine=false;
        plan.drill.released=tick;
      }
      if(plan.released===null)plan.released=tick;
    }
    if(newPossession){
      attackOrigin=spot(p);
      phaseStart=spot(p);
      allowed5022=progress(p.x,dir(p.side))<50&&lastTouch!==p.side;
      phase++;
      elapsedLive=0;
    }else if(fromRuck&&!preserveOrigin){
      phaseStart=spot(mark);
      phase++;
    }
    for(const player of players)player.offside=!!player.retreat;
  }
  function carry(){
    if(!carrier||!carryStart||distance(carryStart,carrier)<.29)return;
    const to=spot(carrier),from=carryStart;
    emit('CARRY',carrier.side,{actorId:carrier.id,metersDelta:axis(to.x-from.x),from,to,elapsedMs:Math.max(TICK_MS,(v13?tick*TICK_MS:clock)-carryClock)},[carrier],to);
    carryStart=to;carryClock=v13?tick*TICK_MS:clock;
  }
  function beginSetup(kind,side,where,wait=22){
    if(v14)entry=finish=residual=null;
    if(coaching)prepareOrders(side,where,kind);
    endMove('Pelota detenida');
    if(collective)plan=null;
    const from={...ball};
    if(intelligent)wait+=({SCRUM:70,LINEOUT:45,SCORE_RESTART:95,DEAD_BALL_RESTART:15}[kind]??0);
    if(unit){
      // Travel, line call, binding, feed and restarts consume match time.
      // Keep the pre-v4 clock for already confirmed games.
      const walk=Math.max(...players.filter(p=>!p.absent&&p.slot<=8).map(p=>distance(p,where)/2.4));
      const hurry=period===2&&clock>2040000&&scores[side]<scores[1-side];
      if(kind==='LINEOUT'||kind==='SCRUM'){
        // Assembly starts as the pack arrives. Keep only the final call
        // after the slowest front row has covered its actual distance.
        if(v11){
          const arrive=Math.max(...players.filter(p=>!p.absent&&p.slot<=9).map(p=>
            distance(p,formationTarget(kind,p,where,dir(p.side),true))/(p.speed*.48*(1-p.load*.29))));
          // Let both packs set and bind after travel. Shorten the call late
          // when chasing a score, independently of open-play speed.
          if(v15)wait=Math.ceil((arrive+(kind==='SCRUM'?13:7)*(hurry?.8:1))/dt);
          else wait=Math.ceil((arrive+(kind==='SCRUM'?5.4:3.2)+(hurry?0:1.1))/dt);
        }
        const bind=kind==='SCRUM'?42:18;
        if(!v11)wait=Math.ceil((bind+walk+(1-tacticsOf(side).pace)*12)*(hurry?.8:1)/dt);
        if(kind==='SCRUM')where=point(clamp(where.x,5,95),clamp(where.y,15,55));
      }
    }
    restart={kind,side,where,awarded:tick,at:tick+wait,from,placeAt:tick};
    if(v11&&kind==='LINEOUT'){
      const called=chooseLine(tacticsOf(side),progress(where.x,dir(side)),own(side),lineIndex[side]++);
      const pack=coaching?.[side]?.pack;
      const call=restart.call=lineCall(own(side),own(1-side),where,dir(side),pack?{...called,pack}:called,rand,orders[1-side]);
      if(call&&called!==orders[side])call.exit=called.maul;
      if(call)restart.at=Math.max(restart.at,tick+12+Math.ceil(Math.max(...call.groups.flat().map(p=>
        distance(p,linePlace(call,p,where,dir(p.side)))/(.48*p.speed*(1-p.load*.29))))/dt));
    }
    const c=coaching?.[side];
    if(c?.execution===5&&c.book.library?.moves.length&&(kind==='SCRUM'||kind==='LINEOUT'))
      restart.stage=stageBacks(c,orders[side],side,kind,where);
    mode='SETUP';flight=null;contest=null;carrier=null;attempt=null;
    mark=where;
    for(const player of players){if(v10)player.falseRead=null;player.offside=false;player.retreat=null;player.down=0;}
  }
  // A specialist takes the nominated player's place on the roster and
  // binds at the missing front-row position. The card clock keeps running.
  const covers=new Map();
  function coverChange(side,r,out,id,front,returning){
    const slot=out.slot;
    const number=input.teams.find(t=>t.teamId===teams[side]).bench.findIndex(p=>p.playerId===id);
    const next=player(id,side,slot,number<0?slot:16+number,out);
    if(returning){
      const entry=covers.get(out.id);
      r.bench.set(out.id,entry.positions);
      covers.delete(out.id);
    }else{
      covers.set(id,{front,side,nominated:out.id,positions:r.bench.get(id)});
      r.bench.delete(id);
    }
    players[players.indexOf(out)]=next;
    r.active.delete(out.id);r.active.set(next.id,slot);
    emit('SUBSTITUTION',side,{reason:returning?'FRONT_RETURN':'FRONT_COVER',front,position:slot,
      outPlayerId:out.id,inPlayerId:id},[out,next],ball,null);
    if(restart?.call){
      const call=restart.call;
      if(call.hook===out)call.hook=next;
      for(const g of [...call.groups,...call.lifters,call.jumpers]){
        const j=g.indexOf(out);if(j>=0)g[j]=next;
      }
    }
  }
  function serviceFrontRow(side,r){
    for(const [id,c] of covers){
      if(c.side!==side)continue;
      const key=side*16+c.front;
      if(time()<(redPending.get(key)?.readyAt??excluded.get(key)??0))continue;
      const out=players.find(p=>p.id===id);
      if(!out.absent)coverChange(side,r,out,c.nominated,c.front,true);
    }
    if(mode!=='SETUP'||restart.kind!=='SCRUM')return;
    for(const front of [1,2,3]){
      const key=side*16+front;
      if(!(excluded.get(key)>time())||redPending.get(key)?.readyAt<=time()||
        own(side).some(p=>covers.get(p.id)?.front===front))continue;
      const id=specialistFor(front,r.bench,snapshots);
      const out=own(side).filter(p=>[6,7,4,5].includes(p.slot)&&!covers.has(p.id))
        .sort((a,b)=>Number(a===leaders[side])-Number(b===leaders[side])||b.slot-a.slot)[0];
      if(id&&out)coverChange(side,r,out,id,front,false);
    }
  }
  function substitutions(){
    for(let side=0;side<2;side++){
      const r=rosters.get(teams[side]);
      if(v13)serviceFrontRow(side,r);
      while(r.plan[r.index]){
        const s=r.plan[r.index];
        const due=s.period<period||s.period===period&&s.notBeforeClockMs<=clock||
          period===1&&clock===HALF_MS&&s.period===2&&s.notBeforeClockMs===0;
        if(!due)break;
        const out=players.find(p=>p.id===s.outPlayerId);
        if(v13&&(!out||!r.bench.has(s.inPlayerId))){r.index++;continue;}
        const slot=out.slot;
        const number=input.teams.find(t=>t.teamId===teams[side]).bench.findIndex(p=>p.playerId===s.inPlayerId)+16;
        // Cancel a change due while the outgoing player was excluded.
        if(v11&&(excluded.get(side*16+slot)??0)>(s.period-1)*HALF_MS+s.notBeforeClockMs){r.index++;continue;}
        const next=player(s.inPlayerId,side,slot,number,out);
        if(v11&&restart?.call){
          const c=restart.call;
          if(c.hook===out)c.hook=next;
          for(const g of [...c.groups,...c.lifters,c.jumpers]){
            const i=g.indexOf(out);
            if(i!==-1)g[i]=next;
          }
        }
        if(v13)players[players.indexOf(out)]=next;
        emit('SUBSTITUTION',side,{outPlayerId:out.id,inPlayerId:next.id,position:slot,...(s.injury?{injury:s.injury}:{})},[out,next],ball,null);
        if(!v13)players[players.indexOf(out)]=next;
        r.active.delete(out.id);r.active.set(next.id,slot);r.bench.delete(next.id);r.index++;
      }
      if(v11&&redPending.size){
        for(const [slotKey,entry] of [...redPending.entries()]){
          if(entry.side!==side||time()<entry.readyAt)continue;
          const out=players.find(p=>p.id===entry.outId);
          if(!out){redPending.delete(slotKey);continue;}
          const benchIds=[...r.bench.keys()];
          const pick=benchIds.find(id=>r.bench.get(id)?.has(entry.slot))??(entry.slot>3?benchIds[0]:null);
          if(!pick)continue;
          const number=input.teams.find(t=>t.teamId===teams[side]).bench.findIndex(p=>p.playerId===pick)+16;
          excluded.delete(slotKey);redPending.delete(slotKey);
          const next=player(pick,side,entry.slot,number,point(50,.15));
          if(v13)players[players.indexOf(out)]=next;
          emit('SUBSTITUTION',side,{outPlayerId:out.id,inPlayerId:next.id,position:entry.slot,reason:'RED_20_MIN'},[out,next],ball,null);
          if(!v13)players[players.indexOf(out)]=next;
          r.active.delete(out.id);r.active.set(next.id,entry.slot);r.bench.delete(next.id);
        }
      }
    }
  }
  function dropBall(p,left){
    const z=left>2?1.05:left===2?.81:left===1?0:.12;
    return {...spot(p),z};
  }
  function setup(){
    substitutions();
    const {kind,side,where}=restart;
    const taker=restart.claimant?own(side).find(a=>a.id===restart.claimant)??bySlot(side,9):restart.tap?closest(own(side).filter(a=>a.checked<=tick),where)??bySlot(side,9):bySlot(side,['KICKOFF','SCORE_RESTART','DROP_22','GOAL_DROP'].includes(kind)?10:9);
    if(restart.tap){
      if(restart.claimant)for(const d of own(1-side)){
        const line=clamp(where.x+dir(side)*10,0,100);
        if(dir(side)*(line-d.x)>0){send(d,point(line,d.y));d.retreat={x:where.x,tap:true};d.offside=true;}
      }
      // The quick tap preserves the attacking shape at the infringement.
      for(const a of own(side))send(a,pitch(where.x-dir(side)*2.4,a.y),.54);
    }else setupTargets(side,where,kind);
    if(kind==='GOAL_DROP'){
      for(const p of players)send(p,point(p.side===side?where.x-(v14?dir(side)*1.5:0):where.x+dir(side)*(9+p.slot%4*4),v14&&p.slot===15?44:lanes[p.slot]),.8);
    }
    send(taker,where,.85);
    // Use the mark and local space to bring forwards or lineout receivers to the restart.
    if(kind==='LINEOUT'||kind==='SCRUM'){
      const call=restart.call;
      let packs=v13&&kind==='SCRUM'?[0,1].map(s=>scrumPack(own(s),covers)):null;
      const bindings=new Map();
      if(packs){
        if(packs.some(g=>g.uncontested))packs=[0,1].map(s=>scrumPack(own(s),covers,true));
        for(const pack of packs)for(const [n,p] of pack.bySlot)bindings.set(p,n);
        restart.bindings=bindings;
      }
      const receiver=call?.jumpers[0]??packs?.[side].bySlot.get(8)??bySlot(side,kind==='LINEOUT'?4:8),sign=dir(side);
      const thrower=call?.hook??bySlot(side,kind==='LINEOUT'?2:9);
      if(unit){
        const until=restart.at-tick;
        let assembling=false;
        for(const p of players){
          const slot=bindings.get(p)??p.slot;
          const start=p.side===side&&slot>=10&&!p.absent&&restart.stage?.targets?.[slot-9];
          if(start){
            send(p,start,.85);
            if(distance(p,start)>.35||Math.hypot(p.vx,p.vy)>.55)assembling=true;
            continue;
          }
          const anchor=call&&p.slot<=8?linePlace(call,p,where,dir(p.side),until):formationTarget(kind,slot===p.slot?p:{...p,slot},where,dir(p.side),v9);
          if(v13&&p.side===side&&slot===10&&progress(where.x,sign)<=27){
            const depth=Math.min(progress(where.x,sign)+(v14?7:-.8),10+4*tacticsOf(side).kickBias);
            const lane=kind==='SCRUM'?where.y+(where.y<35?8:-8):where.y<35?20:50;
            send(p,(v14?physical:pitch)(where.x-sign*depth,lane),.62);continue;
          }
          if(v10&&slot<=8){
            // Walk into the gap once on the call. Keep shirt order and one
            // fixed mark during the wait instead of chasing adjacent bodies.
            const stand=kind==='SCRUM'?clamp((until-12)/10,0,1)*1.38:0;
            const shuffle=kind==='LINEOUT'&&p.slot!==2?clamp((until-4)/8,0,1)*(where.y<35?1:-1)*1.15:0;
            send(p,pitch(anchor.x-dir(p.side)*stand,anchor.y+shuffle),.48);
          }else send(p,anchor,.48);
        }
        if(kind==='SCRUM'){
          send(thrower,pitch(where.x,where.y+3.2),.6);
          send(bySlot(1-side,9),pitch(where.x+sign*3.95,where.y+3.1),.6);
        }else if(v14){
          const outside=point(where.x,where.y<35?-.48:70.48);
          send(thrower,outside,.72);
          const d=distance(thrower,outside);
          if(d<.32){
            restart.gripAt??=tick;
            const prep=clamp((tick-restart.gripAt)/5,0,1);
            restart.holder=thrower;
            ball={x:mix(where.x,thrower.x,prep),y:mix(where.y,thrower.y,prep),z:prep*(1.12+clamp((tick-restart.at+5)/4,0,1))};
          }
          if(d>.32||tick-(restart.gripAt??tick)<6)return;
        }else send(thrower,where,.6);
        if(assembling){
          // Bound the wait if a card or injury prevents assembly.
          if(tick<restart.at+70)return;
          restart.stage.m=null;
        }
      }else{
        send(thrower,where,.88);
        send(receiver,pitch(where.x-sign*1.2,where.y+(where.y>35?-1:1)*(kind==='LINEOUT'?7:0)),.82);
        for(const p of players.filter(p=>podSlots.includes(p.slot)&&p!==receiver&&p!==thrower)){
          const n=p.slot;
          const x=kind==='LINEOUT'?where.x-dir(p.side)*1.6:where.x-dir(p.side)*(2+Math.floor(n/3)*1.3);
          const y=kind==='LINEOUT'?where.y+(where.y>35?-1:1)*(5+(n%6)*2):where.y+(n%3-1)*1.7;
          send(p,pitch(x,y),.75);
        }
      }
      if(tick<restart.at||distance(thrower,unit?targets.get(thrower).target:where)>1||distance(receiver,targets.get(receiver).target)>1)return;
      const rival=1-side;
      const uncontested=packs?.some(g=>g.uncontested);
      const front=s=>own(s).filter(p=>(bindings.get(p)??p.slot)<=3);
      if(v7&&kind==='SCRUM'&&!uncontested){
        const frontPower=s=>front(s).reduce((n,p)=>n+(p.skill.ruck+p.skill.carry)*(1-p.load*.45),0);
        const demand=n=>orders[n]?.scrum===1?1.32:1;
        const diff=(frontPower(side)-frontPower(rival))*Math.max(demand(side),demand(rival));
        if(Math.abs(diff)>2.5&&rand()<clamp((Math.abs(diff)-2.5)*.022,0,.12)){
          const winnerSide=diff>0?side:rival,loserSide=1-winnerSide;
          const offender=front(loserSide).sort((a,b)=>a.skill.ruck*(1-a.load)-b.skill.ruck*(1-b.load))[0]??own(loserSide)[0];
          mark=where;ball={...mark,z:0};
          awardPenalty(offender,winnerSide,'SCRUM_PENALTY');return;
        }
      }
      if(v14&&kind==='LINEOUT'&&call){
        // Use the same release error for the flight, competing pods and ruling.
        call.error=(rand()+rand()-1)*(.37+4.6*call.notStraight);
        call.crooked=call.contest&&Math.abs(call.error)>.53;
      }
      if(!v14&&v11&&kind==='LINEOUT'&&call&&rand()<call.notStraight){
        const fifteen=point(clamp(where.x,5,95),where.y<35?15:55);
        mark=fifteen;ball={...where,z:0};
        emit('STOPPAGE',null,{reason:'NOT_STRAIGHT',offenderId:thrower.id},[thrower],where,null);
        beginSetup('SCRUM',rival,fifteen,135);return;
      }
      const jumper=call?call.jumpers[1]:unit&&kind==='SCRUM'?bySlot(rival,8):closest(own(rival).filter(p=>p.slot<=8),receiver);
      // A beaten contesting jumper reaching across the gap can impede the catch.
      if(v10&&(!call||call.contest)&&kind==='LINEOUT'&&jumper.slot!==2&&distance(receiver,jumper)<2.1){
        const late=receiver.skill.ruck-jumper.skill.ruck+jumper.load*6;
        if(late>1&&rand()<clamp(late*(20-jumper.profile.decisions)*.0015,0,.105)){
          mark=point(where.x,where.y<35?15:55);
          awardPenalty(jumper,side,'LINEOUT_CONTACT');return;
        }
      }
      const steal=uncontested?false:call?call.contest&&distance(receiver,jumper)<2.35&&rand()<(v14?clamp(call.steal+sign*call.error*.37,.01,.84):call.steal):(unit&&kind==='SCRUM'||distance(receiver,jumper)<5)&&rand()<clamp(.14+(jumper.skill.ruck-receiver.skill.ruck)*.02,.045,.26);
      const winner=steal?jumper:receiver;
      if(v16&&kind==='SCRUM'&&!uncontested)for(const team of [0,1])
        form[team].scrum=.65*form[team].scrum+.35*(team===winner.side?1:-1);
      if(waves&&kind==='LINEOUT'){form[side].throws++;if(!steal)form[side].lines++;}
      emit(kind,winner.side,{...(packs?{packs:packs.map(g=>[...g.bySlot].map(([slot,a])=>({slot,id:a.id})))}:{}),...(uncontested?{uncontested:true}:{}),...(call?{line:{count:call.count,target:call.target,contest:call.contest,move:call.move}}:{}),feedTeamId:teams[side],winnerTeamId:teams[winner.side],receiverId:winner.id,
        outcome:steal?'STOLEN':'RETAINED'},[winner,thrower],where,null);
      const aim=v14&&call?point(where.x+call.error,winner.y):spot(winner);
      launchPass(thrower,winner,'SET_PIECE',false,true,aim);
      if(v14&&kind==='LINEOUT'){
        ball={...spot(thrower),z:2.12};
        if(call)call.air=flight.end-tick;
      }
      if(unit){
        flight.source=kind;
        if(!steal&&restart.stage)flight.stage=restart.stage;
        if(call){flight.call=call;flight.peak=9.81*((flight.end-tick)*dt)**2/8;}
        if(kind==='SCRUM')flight.peak=0;
      }
      return;
    }
    if(v13&&['SCORE_RESTART','DROP_22','GOAL_DROP'].includes(kind)){
      // A replacement ball is handed to the taker after the goal camera cut.
      const ready=tick>=restart.at&&distance(taker,where)<=.08&&
        (kind!=='SCORE_RESTART'||!players.some(p=>!p.absent&&p!==taker&&
          (p.side===side?dir(side)*(p.x-where.x)>-.15:dir(side)*(p.x-where.x)<10)));
      if(ready)restart.dropAt??=tick+6+playerVariation(taker.id)%4;
      restart.holder=taker;
      ball=dropBall(taker,(restart.dropAt??Infinity)-tick);
      if(!ready||tick<restart.dropAt)return;
    }
    if(v12&&kind==='SCORE_RESTART'&&players.some(p=>!p.absent&&p!==taker&&
      (p.side===side?dir(side)*(p.x-where.x)>-.15:dir(side)*(p.x-where.x)<10)))return;
    if(tick<restart.at||distance(taker,where)>1||distance(ball,where)>.1)return;
    if(kind==='GOAL_DROP'||kind==='DROP_22'){
      if(distance(taker,where)>.08)return;
      emit('RESTART',side,{kind,teamId:teams[side],carrierId:taker.id},[taker],where,side);
      lastTouch=side;open(taker,{newPossession:true});allowed5022=false;
      launchKick(taker,'RESTART',pitch(into(side,(kind==='DROP_22'?46:24)+taker.skill.kicking*.8),18+rand()*34));
    }else if(kind==='KICKOFF'||kind==='SCORE_RESTART'){
      emit('RESTART',side,{kind,teamId:teams[side],carrierId:taker.id},[taker],where,side);
      lastTouch=side;open(taker,{newPossession:true});allowed5022=false;
      if(v13&&kind==='KICKOFF'){
        mode='FIRST_DROP';restart.dropAt=tick+7+playerVariation(taker.id)%4;
        ball=dropBall(taker,7);return;
      }
      if(v12){launchKick(taker,'RESTART',restart.kick.target,restart.kick.intent);return;}
      launchKick(taker,'RESTART',pitch(where.x+dir(side)*(15+rand()*10),14+rand()*42));
    }else{
      emit('RESTART',side,{kind,teamId:teams[side],carrierId:taker.id},[taker],where,side);
      lastTouch=1-side;open(taker,{newPossession:true,...(coaching&&restart.tap&&!restart.claimant?{source:'QUICK_TAP'}:{})});
    }
  }

  function defensiveTargets(side,reference,ruck=false){
    if(collective&&plan?.side===1-side&&mode!=='LOOSE'&&flight?.kind!=='KICK'){
      const waiting=mode==='CONTACT'||mode==='PICKUP';
      shapeDefence(plan,own(side),own(1-side),reference,carrier??flight?.receiver,tick,tacticsOf(side),waiting,send,v15,v16,coverXV&&mode==='OPEN');
      return;
    }
    const sign=dir(side),attack=1-side,otherSign=dir(attack);
    const line=reference.x-sign*(ruck?2.7:4.5),pressure=tacticsOf(side).defensivePressure;
    // The line folds as a unit. Backfield coverage survives kicks and phase changes.
    const linePlayers=own(side).filter(p=>p.slot!==15&&p.slot!==(reference.y<35?14:11));
    const ordered=[...linePlayers].sort((a,b)=>a.y-b.y||a.slot-b.slot);
    const candidates=linePlayers.filter(p=>p.down<=tick&&p.checked<=tick);
    const room=100-progress(reference.x,otherSign);
    const nearGoal=intelligent&&room<20;
    const eligible=nearGoal?candidates.filter(p=>otherSign*(p.x-reference.x)>=-1.25):candidates;
    const engaged=nearest(eligible.length?eligible:candidates,reference).slice(0,nearGoal?3:2);
    const fullback=bySlot(side,15),wing=bySlot(side,reference.y<35?14:11);
    for(const [i,p] of ordered.entries()){
      const fraction=(i+1)/(ordered.length+1);
      const center=clamp(nearGoal?35+(fraction-.5)*52+(reference.y-35)*.57:
        (i+1)*70/(ordered.length+1)+(reference.y-35)*.34,2.5,67.5);
      const rush=(pressure-.5)*2.8;
      const chase=engaged.includes(p)&&!ruck;
      const gap=distance(p,reference);
      const bend=chase?Math.min(gap*.23,2.6):0;
      const x=chase?reference.x+otherSign*bend:line+sign*rush;
      send(p,pitch(x,chase?reference.y+clamp((p.y-reference.y)*.24,-1.1,1.1):center),chase?1:.82+pressure*.12);
    }
    const recovery=nearGoal?Math.min(5,room*.35):breakUntil>tick?4:15;
    send(fullback,pitch(line-sign*Math.min(room*.6,recovery),mix(reference.y,35,nearGoal?.12:.32)),.94);
    send(wing,pitch(line-sign*Math.min(room*.45,11),clamp(mix(lanes[wing.slot],reference.y,.22),3,67)),.88);
  }

  function attackTargets(side,reference,halves=false){
    if(collective&&plan?.side===side&&mode!=='LOOSE'&&flight?.kind!=='KICK'){
      shapeAttack(plan,carrier,reference,tick,tacticsOf(side),send);
      if(plan.drill)directMove();
      if(plan.pattern){
        const {target,dummy,until}=plan.pattern,t=orders[side];
        if(plan.broken||tick>until||target.absent||target.offside||target.down>tick||plan.bound?.has(target)||
            carrier&&closest(defenders,carrier)&&distance(closest(defenders,carrier),carrier)<1.9){
          plan.record.abort='Presión o desorden';plan.pattern=null;
        }else{
          const lane=plan.way*5*(t.distance+1),turn=clamp((tick-plan.record.tick-5)/10,0,1);
          const angle=[0,-4,4,2][t.route]*plan.way*turn;
          if(target!==carrier)send(target,pitch(reference.x-plan.sign*(3*(1+t.start)+(t.route===3?3:0)-turn*2),
            plan.mark.y+lane+angle),.97);
          if(dummy!==carrier&&!dummy.offside&&!plan.bound?.has(dummy))send(dummy,
            pitch(reference.x-plan.sign*1.5,plan.mark.y+lane*.53),.95);
        }
      }
      return;
    }
    const sign=dir(side),attack=tacticsOf(side),anchor=phaseStart;
    const lane=clamp(anchor.y,12,58);
    const openSide=lane<35?1:-1;
    const podLane=clamp(lane+openSide*9,8,62);
    const nextLane=clamp(podLane+openSide*15,8,62);
    for(const p of own(side).filter(p=>p.slot<=8)){
      const role=forwardRoles.indexOf(p.slot);
      const pod=Math.floor(role/3),place=(role+phase)%3-1;
      const center=pod===0?podLane:nextLane;
      const wing=role===6?8:62;
      const recent=carrier&&carrier.slot<=8&&Math.floor(forwardRoles.indexOf(carrier.slot)/3)===pod&&distance(p,carrier)<11&&p!==carrier;
      const spread=4.3+attack.width*1.6;
      const y=recent?carrier.y+(p.y<carrier.y?-1:1)*spread:
        role<6?center+place*spread:wing;
      const takeLine=carrier&&carrier.slot===9&&place===0&&role<6;
      const depth=(recent?2.7:pod===0?5:7)+(takeLine?-2:Math.abs(place)*1.4);
      send(p,pitch(reference.x-sign*depth,clamp(y,3,67)),takeLine?.94:.82);
    }
    for(const p of own(side).filter(p=>p.slot>8)){
      const gap=p.slot===9?3:p.slot===10?(intelligent?4.6:7):p.slot===15?(intelligent?10.5:14):intelligent?6.1:9;
      const base=lanes[p.slot];
      const shift=base+(lane-35)*(1-attack.width*.65)*.7;
      const support=carrier&&p.slot>=11&&p.slot<=14&&distance(p,carrier)<12;
      const y=p.slot===9?reference.y+2.1:p.slot===10?clamp(podLane+openSide*2.8,5,65):
        support?carrier.y+(p.y<carrier.y?-1:1)*7.5:shift;
      const depth=gap+(halves?1:0)+(p.slot===13?1.5:0);
      send(p,pitch(reference.x-sign*depth,clamp(y,3,67)),.82);
    }
  }
  function space(p,side){
    const sign=dir(side);
    const nose=pitch(p.x+sign*6,p.y);
    let barrier=12,nearestGap=Infinity;
    for(const d of defenders){
      if(!(d.down<=tick&&d.checked<=tick))continue;
      nearestGap=Math.min(nearestGap,distance(d,p));
      if(sign*(d.x-p.x)>-1)barrier=Math.min(barrier,distance(d,nose));
    }
    return barrier*.6+(nearestGap===Infinity?6:Math.min(12,nearestGap)*.4);
  }
  function optionsFor(p,offload=false){
    const sign=dir(p.side),attack=tacticsOf(p.side);
    const read=space(p,p.side);
    const lane=collective?defenders.filter(d=>d.down<=tick&&!d.offside&&d.checked<=tick):null;
    return attackers.flatMap(q=>{
      if(q===p||q.down>tick||q.offside||collective&&q.checked>tick||v7&&plan?.bound?.has(q))return [];
      if(collective){
        const role=plan.roles.get(q);
        const route=leadPass(p,q,sign,role);
        if(!route||Math.abs(q.y-p.y)<(offload||waves&&p.slot<=8?1.2:2.1))return [];
        const {depth,to}=route;
        const backward=Math.max(0,sign*(plan.mark.x-p.x));
        if(backward+depth>8.5&&q.slot!==10&&!(v12&&role?.job==='pivot'))return [];
        const inside=plan.way*(to.y-p.y)<0;
        const close=q.slot<=8&&Math.abs(to.y-p.y)<11;
        const link=p.slot<=8&&q.slot>8&&depth>2;
        const shape=offload?'OFFLOAD':link?'PULLBACK':close?p.slot===9?'POD':inside?'INSIDE':'OUTSIDE':'WIDE';
        const intercept=lane.some(d=>{
          const u=(d.y-p.y)/(to.y-p.y);
          return u>.06&&u<1&&Math.abs(d.x+d.vx*route.time*u-mix(p.x,to.x,u))<1.6;
        });
        const outlet=[9,10,15].includes(q.slot)&&q.skill.kicking>=9;
        const window=space(pitch(to.x+sign*3,to.y),p.side)-read;
        const vision=p.profile.vision/15;
        const path=clamp(sign*q.vx,-3,5)*.46+(role?.job==='tip'?1:0)+(inside?-.34:.22);
        const quality=unit?passingWindow(plan,p,q,to,route.time,lane,tick):0;
        const linkRead=waves?connection(plan,p,q,to,lane):null;
        const pivot=v12&&role?.job==='pivot'&&p.slot===9&&!offload&&!intercept;
        let net=0;
        if(v13&&!offload&&readNow?.p===p){
          const risk=compareOutlet(p,q,to,lane,sign,tick,readNow.run,route.time,readNow.released);
          if(audit)readNow.alternatives.push({target:q.id,shape,...risk});
          if(!risk.viable)return [];
          net=clamp(risk.net*.21,-1.6,1.6)+(plan.exit&&pivot&&outlet?1.4:0);
        }
        const gain=pivot?clamp((q.profile.vision+q.skill.passing-14)*.13+attack.width*1.25,0,3.5):0;
        if(v12&&!offload&&plan.roles.get(p)?.job==='pivot'&&intercept&&window<1&&p.profile.decisions>=10)return [];
        let preference=0;
        if(coaching){
          const j=attack.duties[p.slot-1],dest=attack.duties[q.slot-1];
          preference=j.pass*.65+dest.space*.3+(attack.passing-1)*clamp((distance(p,q)-9)*.22,-1.3,1.3)
            +(j.free+attack.freedom-1)*clamp(window*.16,-.6,.6)+(plan.exit&&q.slot===shirt(attack,'kicker')?2:0);
          const d=plan.drill;
          if(d&&q.slot>=9){
            if(d.step&&d.target===q&&!intercept&&d.kind<4&&offload===(d.kind===3)){
              // A planned loop is a genuine outlet. Undo the default trailing
              // runner discount only when he is behind and the lane is open.
              if(plan.passers.has(q)&&depth>0&&window>=-1)preference+=3;
              preference+=2+d.priority+(d.kind===1&&distance(p,q)>10||d.kind===2&&depth>3?1:0);
            }else if(d.m.routes[q.slot-9][1]?.[3]===1)preference-=2;
          }
          if(plan.pattern&&!intercept)preference+=q===plan.pattern.target?3+attack.f[5]*.035:q===plan.pattern.dummy?-2:0;
          else if(plan.record?.abort)preference+=attack.alternative===0?-2:attack.alternative===1&&distance(p,q)<8?2:q.slot===12?1:0;
        }
        const value=preference+net+gain+(offload?0:distribution(plan,p,q,to,tick))+(linkRead?.bonus??0)+quality+window*vision+path+(close?attack.carryBias*2:attack.width*1.65)+
          (link?1:0)+(p.slot===9&&recycled?2.6:0)+(offload?.85:0)-
          (intercept?4*vision:0)-depth*.18-distance(to,p)*.055;
        return [{q,to:spot(to),shape,depth,backtracking:backward,kickingOutlet:outlet,value}];
      }
      const depth=sign*(p.x-q.x),lateral=Math.abs(q.y-p.y);
      const predicted=spot(pitch(q.x+q.vx*.32,q.y+q.vy*.32));
      if(depth<.8||depth>12||lateral<(offload?1.3:2.1)||!passIsLegal(spot(p),predicted,sign,p.skill.passing))return [];
      const backtracking=Math.max(0,sign*(phaseStart.x-p.x));
      if(intelligent&&depth>Math.max(4,10-backtracking*.7))return [];
      const close=q.slot<=8&&lateral<9;
      const link=p.slot<=8&&q.slot>=9&&depth>=3;
      const shape=offload?'OFFLOAD':link?'PULLBACK':close&&p.slot!==9
        ?((q.y-p.y)*(p.y-phaseStart.y)<0?'INSIDE':'OUTSIDE'):close?'POD':'WIDE';
      const lead=space(predicted,p.side)-read+Math.min(4,lateral*.16)*(attack.width-.25)+(close?attack.carryBias*1.9:0);
      const tail=distance(predicted,p)*.13+depth*.1;
      return [{q,to:predicted,shape,depth,backtracking,kickingOutlet:q.slot>=9&&q.skill.kicking>=10,value:lead-tail+(p.slot===9&&age()<12?2.5:0)+(offload?2:0)+(q.slot===10&&link?1.4:0)}];
    }).sort((a,b)=>b.value-a.value||a.q.slot-b.q.slot);
  }

  function launchPass(p,q,pattern,offload=false,setPiece=false,end=spot(q),meta=null){
    const from=spot(p),to=spot(end),seconds=clamp(distance(from,to)/(16+p.skill.passing*.37),.24,.95);
    const scrum=unit&&setPiece&&restart.kind==='SCRUM';
    const frames=v14&&setPiece&&!scrum?clamp(Math.round((.24+distance(from,to)/19+(restart.call?.contest?.1:0))/dt),3,5):v11&&setPiece&&!scrum?Math.ceil((.36+distance(from,to)/32)/dt):scrum?Math.round(19+12*(1-tacticsOf(q.side).pace)+q.load*5):Math.max(2,Math.ceil(seconds/dt));
    if(!setPiece){
      carry();
      if(unit)plan.passers.add(p);
    }
    if(plan?.drill&&!setPiece&&!(p.slot<=8&&q.slot===9&&!plan.drill.index)){
      const d=plan.drill;
      if(!d.step||d.kind>=4||q!==d.target||offload!==(d.kind===3))endMove('Distribución libre');
      else{
        plan.record.sent=d.step.sent=events.length;
        d.pending=q;d.depart=tick;
      }
    }
    if(plan?.pattern&&!setPiece&&plan.pattern.target===q){
      plan.record.sent=events.length;plan.pattern=null;
    }
    const type=setPiece?'SET_PIECE_FEED':offload?'OFFLOAD':'PASS';
    const link=waves&&!setPiece?connection(plan,p,q,to,defenders.filter(d=>!d.offside&&d.checked<=tick&&d.down<=tick)).name:null;
    if(waves&&!setPiece)noteRelease(plan,p,q,tick,offload);
    if(v10&&!setPiece&&!offload){
      // Match the predicted acceleration in leadPass on the release tick,
      // instead of leaving the receiver on his previous braking target.
      send(q,pitch(to.x+dir(p.side)*4,to.y+q.vy*.36),.95);
    }
    const route=v9&&!setPiece&&!offload?plan.routes.get(q)?.task:null;
    const combination=['TRAIL_IN','BACK_DOOR','CUT','RETURN'].includes(route)?route:null;
    const unitInfo=v10&&!setPiece&&plan.pod&&p.slot===9?{
      direction:plan.way,unitIds:plan.pod.map(a=>a.id),outletId:plan.outlet?.id??null}:null;
    const passInfo=v11&&!setPiece?classifyPass({from,to,shape:pattern,offload,release:meta?.release,errant:!!meta?.errant}):null;
    const delivery=setPiece?restart.kind:passInfo?passInfo.delivery:offload?'OFFLOAD':distance(from,to)>8?'SPIN':'HANDS';
    const v11Meta=v11?{
      delivery,
      ...(passInfo?{spinType:passInfo.spinType,carrierVx:Math.round(p.vx*10)/10}:{}),
      ...(meta?.release?{release:meta.release}:{}),
      ...(meta?.hands?{hands:meta.hands}:{}),
      ...(meta?.errant?{errant:true}:{})
    }:{};
    const wind=v12&&!setPiece&&frames>=4?weather():null;
    // Execution error at the hands, before wind. Keep intended route for
    // validation. An opponent can still get a benefit from a bad delivery.
    let released=to,forward=false;
    if(v12&&!setPiece){
      const pressure=Math.max(0,3.8-Math.min(10,...defenders.filter(d=>!d.offside&&d.down<=tick).map(d=>distance(d,p))));
      const difficulty=pressure*.31+Number(offload)*.8+Number(!!meta?.errant)*1.2+frames*.12+p.load;
      const uncertainty=plan?.drill?.pending===q?plan.drill.uncertainty??0:0;
      const spread=Math.max(0,difficulty+uncertainty-(p.skill.passing+p.profile.decisions)*.036);
      const error=spread*(rand()+rand()+rand()-1.5);
      const sign=dir(p.side);
      released=spot(point(clamp(to.x+sign*error,v14?-10:0,v14?110:100),to.y));
      forward=sign*(released.x-from.x)-clamp(sign*p.vx*frames*dt*.58,0,1.35)>.06;
    }
    const drift=.046*(frames*dt)**2;
    const catchAt=wind?spot(point(clamp(released.x+wind.x*drift,v14?-10:0,v14?110:100),clamp(released.y+wind.y*drift,0,70))):released;
    emit(type,p.side,{actorId:p.id,targetId:q.id,pattern,...v11Meta,...unitInfo,...(combination?{combination}:{}),...(link?{link}:{}),from,to,...(v12&&!setPiece?{released,forward,catchAt,carrierVx:p.vx}:{}),...(wind?{weather:wind}:{}),airMs:frames*TICK_MS},[p,q],from,possession);
    flight={kind:'PASS',wind,forward,start:tick,end:tick+frames,from,land:released,side:p.side,kicker:p,receiver:q,
      peak:setPiece?2.6:v11?(passInfo?.peak??9.81*(frames*dt)**2/8):.37,setPiece,orig:possession,penalty:false,
      ...(v11?{delivery,spinType:passInfo?.spinType??'FLAT',errant:!!meta?.errant,carrierVx:p.vx}:{})};
    carrier=null;mode='FLIGHT';lastTouch=p.side;
  }

  function kickPlan(p,kind,gap){
    const sign=dir(p.side),field=progress(p.x,sign);
    const wish=orders[p.side]?.foot;
    if(p.slot===9&&(wish===1||wish===4&&field<70))kind='BOX';
    const contestable=wish===4&&kind!=='BOX'&&field<70;
    if(wish===2)kind='TERRITORY';
    const tactical22=wish===8&&allowed5022&&field>=30&&field<50&&p.skill.kicking>=10&&gap>3|| (waves?kind!=='BOX'&&allowed5022&&cornerRead(p,sign,defenders,gap,tacticsOf(p.side),tick):field>=33&&field<50&&allowed5022&&p.skill.kicking>=10);
    const exitValue=v12?clamp((canClear?.67:.18)+.16*(gap<4)+tacticsOf(p.side).kickBias*.15-
      Math.abs(weather().y)*.025,.08,.95):collective&&!canClear?.28:.67;
    const touch=kind!=='BOX'&&(wish===3&&canClear||field<22&&rand()<exitValue||tactical22&&(waves||rand()<.57));
    const edge=p.y>35?70:0;
    const kickDistance=contestable?16+p.skill.kicking*.4:kind==='BOX'?14+p.skill.kicking*.52:18+p.skill.kicking*1.34;
    const spread=waves&&tactical22?clamp(22-p.skill.kicking+p.load*8+Math.max(0,5-gap),3,16):0;
    const aimX=tactical22&&touch?(waves?83+(rand()-.5)*spread:81+rand()*9):field+kickDistance+(rand()-.5)*12;
    const depth=into(p.side,clamp(aimX,8,v14&&!touch?107:98));
    const safeLanes=[7,19,35,51,63].map(y=>({y,space:closest(defenders,point(depth,y))}))
      .map(entry=>({y:entry.y,value:(entry.space?distance(entry.space,point(depth,entry.y)):17)-(waves?Math.max(0,Math.abs(entry.y-p.y)-20):0)}))
      .sort((a,b)=>b.value-a.value);
    const lane=plan?.drill?.kind===6&&plan.drill.target?plan.drill.target.y:wish===7&&field>30&&gap>3?(p.y<35?62:8):kind==='BOX'?clamp(p.y+(p.y<35?1:-1)*(5+rand()*7),5,65):safeLanes[0].y;
    const error=(rand()-.5)*(21-p.skill.kicking)*(1.03+Math.max(0,4-gap)*.22);
    const aim=touch?(waves&&tactical22?clamp(edge+(edge===0?-1:1)*1.4+error*.65,-6,76):edge+(edge===0?-1:1)*4):clamp(lane+error,3,67);
    const intent=contestable&&!touch?'CONTEST':field<=22?'EXIT':tactical22&&touch?'FIFTY_OPTION':kind==='BOX'?'CONTEST':'SPACE';
    launchKick(p,kind==='BOX'?'BOX':'TERRITORY',point(depth,aim),intent);
  }

  function intelligentMove(p,opponent,gap,bestLane,spaceHere){
    if(p.attemptedSkill||p.footwork||p.checked>tick||!opponent||gap<(v8?1.95:1.75)||gap>(v11?10:v10?(p.profile.stars===5?10:6.8):v8?4.15:4.4)||age()<(collective?2:5))return;
    if(waves&&(dir(p.side)*(opponent.x-p.x)<.25||Math.abs(opponent.y-p.y)>3||
        dir(p.side)*(p.vx-opponent.vx)<.6))return;
    if(!collective&&tick%4!==p.slot%4)return;
    const outlet=v9?optionsFor(p).find(o=>Math.abs(o.q.y-p.y)>2.6&&o.depth<6):null;
    const wing=v9&&[11,14].includes(p.slot)&&Math.min(p.y,70-p.y)<13&&
      !defenders.some(q=>q!==opponent&&q.down<=tick&&q.checked<=tick&&distance(p,q)<5);
    const support=v9?!!outlet:attackers.some(q=>q!==p&&distance(q,p)<8&&!q.offside&&dir(p.side)*(q.x-p.x)<1);
    // A runner closing at 10 m/s needs to start before the old 4 m gate.
    const closing=dir(p.side)*(p.vx-opponent.vx);
    // Two changes of support require a read before the single-step window.
    // An early decision uses the same skill draw, not another lottery each tick.
    const ttc=(gap-1.6)/Math.max(1,closing);
    const early=v11&&ttc>.36&&ttc<1.05||v10&&p.profile.stars===5&&ttc>=.72&&ttc<=1.14&&
      Math.abs(p.y-opponent.y)<2.35&&Math.min(p.y,70-p.y)>4;
    const window=early?3.4:v10?gap-clamp((closing-4)*.4,0,2.65):gap;
    if(v11){
      if(gap<2.05||ttc<.22||ttc>1.08||defenders.some(q=>q!==opponent&&!q.offside&&
          q.down<=tick&&q.checked<=tick&&distance(p,q)<2.65))return;
    }else if(v10&&(window>4.1||gap<2.35||defenders.some(q=>q!==opponent&&!q.offside&&
        q.down<=tick&&q.checked<=tick&&distance(p,q)<3.25)))return;
    const random=v10&&p.profile.stars===5?(p.duelDraw??=[rand(),rand()]):[rand(),rand()];
    const flank=Math.sign(bestLane-p.y)||Math.sign(p.y-opponent.y)||plan?.way||1;
    const cover=v11&&defenders.some(q=>q!==opponent&&!q.offside&&q.down<=tick&&q.checked<=tick&&
      distance(q,{x:p.x+dir(p.side)*4,y:p.y+flank*3})<3.5);
    // Evaluate open ground beyond the opponent rather than counting
    // that very opponent as cover for the exit channel.
    const room=v11?defenders.filter(d=>d!==opponent&&!d.offside&&d.down<=tick&&d.checked<=tick)
      .reduce((r,d)=>Math.min(r,Math.hypot(d.x-p.x-dir(p.side)*5,d.y-p.y-flank*3.5)),flank>0?70-p.y:p.y):0;
    const move=v11?chooseDuel(p.profile,{ttc,space:room,
      speed:Math.hypot(p.vx,p.vy),support,load:p.load,edge:wing||Math.min(p.y,70-p.y)<14,
      outside:(p.y-35)*flank>0,cover,drift:Math.abs(opponent.vy),slot:p.slot,boldness:p.style?.boldness??.5,random}):selectFootwork(p.profile,{gap:window,support,lateral:spaceHere,load:p.load,random,v8,wing,
      allowDouble:!v10||early});
    if(!v11&&early&&move!=='DOUBLE_STEP'&&gap>4.1)return;
    if(v11){if(move||ttc<=.52)p.attemptedSkill=true;}
    else if(v10||!v8||gap<=3.55||move)p.attemptedSkill=true;
    if(!move)return;
    const {turn}=repertoire[move],lane=p.y===opponent.y?(p.y>35?-1:1):p.y>opponent.y?1:-1;
    let chosenLane=Math.sign(bestLane-p.y)||lane;
    if(v9){
      const shoulder=opponent.y+opponent.vy*.35;
      const read=side=>space(pitch(p.x+dir(p.side)*4,p.y+side*3.2),p.side)
        +clamp(side*(p.y-shoulder),-2,2)+(chosenLane===side?.65:0)
        -(p.y+side*3.5<1||p.y+side*3.5>69?8:0);
      chosenLane=move==='DUMMY_PASS'?-Math.sign(outlet.q.y-p.y):read(1)>read(-1)?1:-1;
    }
    if(v11&&move!=='DUMMY_PASS')chosenLane=flank;
    p.footwork={move,lane:chosenLane,turn,started:tick,until:tick+(v8&&move==='DOUBLE_STEP'?10:9),defender:opponent,tested:false,beat:false};
    carry();
    emit('SKILL',p.side,{move,...(v9&&move==='DUMMY_PASS'?{decoyId:outlet.q.id}:{}),stars:p.profile.stars,defenderId:opponent.id,...(v8?{lane:chosenLane}:{})},[p],p);
  }
  function safeOutlet(p,target,sign){
    const flightTime=distance(p,target)/(11+p.skill.passing*.32);
    return !defenders.some(d=>{
      if(d.down>tick||d.checked>tick||d.offside)return false;
      const u=clamp((d.y-p.y)/(target.y-p.y||1),.15,1);
      const t=flightTime*u;
      return Math.hypot(d.x+d.vx*t-mix(p.x,target.x,u),d.y+d.vy*t-mix(p.y,target.y,u))<1.5||
        Math.hypot(d.x+d.vx*flightTime-target.x-sign*1.6,d.y+d.vy*flightTime-target.y)<2.3;
    });
  }
  function feedNine(p,drill){
    const nine=drill.actors[0];
    if(!nine||nine.absent||nine.offside||nine.down>tick||
        !passIsLegal(spot(p),spot(nine),dir(p.side),p.skill.passing-.05))return false;
    launchPass(p,nine,'INSIDE',false,false,spot(nine));
    flight.through=spot(nine);
    send(nine,flight.through,.5);
    return true;
  }
  // The log keeps a bounded field position for older consumers. world and
  // entry retain the unprojected contact and the sequence across the try line.
  let entry=null,finish=null,residual=null,landing=null;
  function noteEntry(pos,source){
    const end=endAt(pos.x);
    if(end===null){entry=null;return}
    if(entry?.end!==end)entry={...source,end,tick,last:source.player,played:false,changes:0};
  }
  function stopGoal(reason,pos,actor,defence=null,delayed=false){
    if(advantage&&judgeAdvantage(pos,false,true))return;
    const end=pos.x<50?0:100,defender=into(0,0)===end?0:1;
    const source=entry??{side:actor.side,action:'CARRY',player:actor.id,from:spot(pos),end,tick};
    const rule=ruling({reason,entry:source,defender,end,y:axis(pos.y),delayed});
    if(carrier)carry();
    const actors=defence?[actor,defence]:[actor];
    emit('STOPPAGE',null,{reason,entry:{...source},restart:rule.kind,options:rule.options??[rule.kind],
      feedTeamId:teams[rule.side],where:rule.where,defender:teams[defender],delayed,
      actorId:actor.id,ground:reason==='TOUCH_DOWN',finish:finish?.style??null},actors,pos,null);
    deadRestart(rule.kind,rule.side,rule.where,rule.kind==='SCRUM'?130:105);
  }
  function deadRestart(kind,side,where,wait){
    const b=flight?.ball3d;
    const landing=flight?.kind==='KICK'&&!b;
    const seconds=landing?Math.max(dt,(flight.end-flight.start)*dt):1;
    const tail=b?structuredClone(b):createBall3D({...ball,
      vx:landing?(ball.x-flight.from.x)/seconds:carrier?.vx??0,
      vy:landing?(ball.y-flight.from.y)/seconds:carrier?.vy??0,
      vz:landing?-4.905*seconds:0,spin:landing?seconds*13:0});
    beginSetup(kind,side,where,wait);
    restart.coast=tail;restart.placeAt=tick+4;
    entry=finish=null;
  }
  function checkBall(f){
    const prev=f.lastBall??f.from;
    const hit=f.ball3d?.out??ball;
    const last=f.hand??f.spill??f.kicker;
    const src=f.origin??{side:f.side,action:f.spill?'SPILL':'LOOSE',player:last?.id??null,from:spot(f.from)};
    noteEntry(hit,f.hand?{action:f.deflect,side:f.hand.side,player:f.hand.id,from:spot(prev)}:src);
    f.lastBall={...ball};
    const outside=hit.y<=0||hit.y>=70;
    if(outside&&!f.plane){
      const edge=hit.y<35?0:70,t=clamp((edge-prev.y)/((hit.y-prev.y)||1),0,1);
      f.plane=spot(point(mix(prev.x,hit.x,t),edge));
    }else if(!outside)f.plane=null;
    if(outside&&hit.z>0&&hit.z<=2.45&&!f.saved&&!f.penalty&&!f.restartKind){
      // Stay in play by tapping back rather than taking possession outside.
      const p=closest(players.filter(p=>!p.absent&&!p.offside&&p.down<=tick&&p!==f.kicker),hit);
      if(p&&distance(p,hit)<1.04&&p.profile.decisions-p.load*5>10&&
        savesTouch({feetInside:p.y>0&&p.y<70,jumpInside:p.prevY>0&&p.prevY<70&&hit.z>1.7,plane:true,held:false})){
        f.hand=p;f.handTick=tick;f.handHeight=axis(hit.z);f.saved=true;f.deflect='TAP_BACK';
        f.ball3d=createBall3D({...hit,vx:p.vx*.4,vy:hit.y<35?5:-5,vz:1.6,spinType:'WOBBLE'});
        f.loose=true;f.start=tick;f.expires=tick+12;mode='LOOSE';return true;
      }
    }
    const contact=crossing(prev,hit,true);
    if(!contact)return false;
    const who=last??closest(own(f.side),ball);
    if(f.spill&&endAt(f.from.x)===null){if(!judgeAdvantage(ball,false,true))knockOn(f.spill,f.from,true);return true}
    if(contact.kind!=='TOUCH'){
      stopGoal(contact.kind,hit,who);return true;
    }
    const edge=f.plane??point(hit.x,hit.y<35?0:70);
    edge.x=clamp(edge.x,0,100);
    if(f.restartKind&&!f.ball3d?.bounces){f.release.payload.touchPlane=edge;ball={...edge,z:0};failedRestart(f,'RESTART_TOUCH');return true}
    if(f.origin&&f.release&&!f.hand){
      const bounced=!!f.ball3d?.bounces;
      const fifty=fiftyTwentyTwo(f.origin.from,edge,dir(f.side),{bounced,eligible:f.eligible});
      const gain=fifty||dir(f.side)*(edge.x-(advantage?.origin.x??edge.x))>=18;
      if(advantage&&judgeAdvantage(edge,gain,!gain))return true;
      const side=f.penalty||fifty?f.side:1-f.side;
      const mark=touchMark(f.origin.from,edge,dir(f.side),bounced,canClear,f.penalty);
      emit('KICK_TOUCH',f.side,{lineX:mark.x,noGain:mark.noGain,clear:canClear,bounced,contact:spot(hit),
        fifty,feedTeamId:teams[side],kickerId:f.kicker.id},[f.kicker],edge,null);
      if(!f.penalty&&!fifty&&distance(edge,ball)<1.5){
        const pair=quickPair(mark.x,edge,dir(side),own(side),own(1-side),tick);
        if(pair){ball={...edge,z:0};if(tryQuick(side,mark.x,pair))return true}
      }
      deadRestart('LINEOUT',side,point(mark.x,edge.y===0?1:69),115);
      restart.protected=!!f.penalty&&!bounced;
    }else{
      if(advantage&&judgeAdvantage(edge,false,true))return true;
      emit('STOPPAGE',null,{reason:'CARRIER_TOUCH',offenderId:who.id,loose:true,contact:spot(hit)},[who],edge,null);
      deadRestart('LINEOUT',1-who.side,point(clamp(edge.x,5,95),edge.y===0?1:69),110);
    }
    return true;
  }
  function heldBoundary(p){
    const from={x:p.prevX??p.x,y:p.prevY??p.y};
    const out=crossing(from,p);
    if(out){
      if(mode==='MAUL')contest.drive.exit=out.kind;
      if(out.kind!=='TOUCH'){
        noteEntry(out,{side:p.side,action:'CARRY',player:p.id,from:spot(from)});
        stopGoal(out.kind,out,p);return true;
      }
      if(advantage&&judgeAdvantage(out,false,true))return true;
      carry();
      const edge=point(out.x,out.y<35?0:70);
      emit('STOPPAGE',null,{reason:'CARRIER_TOUCH',offenderId:p.id,contact:spot(p),at:axis(out.t)},[p],edge,null);
      deadRestart('LINEOUT',1-p.side,point(clamp(edge.x,5,95),edge.y===0?1:69),110);
      return true;
    }
    noteEntry(p,{side:p.side,action:'CARRY',player:p.id,from:spot(from)});
    return false;
  }
  function ownGoal(p){
    const sign=dir(p.side);
    const q=closest(defenders.filter(a=>!a.offside&&a.down<=tick&&a.checked<=tick),p);
    const gap=q?distance(q,p):99;
    if(q)send(q,p,1);
    const choice=p.slot===10&&p.side===entry.side&&entry.action==='PASS'&&gap>1.3?'CLEAR':defenceChoice({own:entry.side===p.side,gap,closing:q?.speed??6,space:Math.abs(p.x-entry.end),
      speed:p.speed,decisions:p.profile.decisions,load:p.load,late:period===2&&clock>2100000,
      behind:scores[p.side]<scores[1-p.side],kicking:p.skill.kicking});
    if(choice==='GROUND'||Math.abs(p.x-entry.end)>8){
      startFinish(p,'TOUCH_DOWN');return;
    }
    if(choice==='CLEAR'){kickPlan(p,'TERRITORY',gap);return}
    send(p,point(p.x+sign*11,p.y+(p.y<35?3:-3)),1);
  }
  function startFinish(p,style){
    finish={style,start:tick,due:tick+timing[style],direction:dir(p.side),speed:axis(Math.hypot(p.vx,p.vy))};
    p.finishY??=p.y;
    mode='FINISH';resolveFinish(p);
  }
  function resolveFinish(p){
    const a=finish,sign=a.direction,remain=a.due-tick;
    const race=nearest(defenders.filter(q=>q.down<=tick&&!q.offside&&q.checked<=tick),p);
    const q=race[0],gap=q?distance(p,q):100;
    for(const d of race.slice(0,3))send(d,p,1);
    if(a.style==='TOUCH_DOWN'){
      if(!entry){mode='OPEN';finish=null;return}
      send(p,p,.12);
      ball={...spot(p),z:remain?.62:0};
      if(!remain)stopGoal(gap<.7?'HELD_UP':'TOUCH_DOWN',ball,p,gap<.7?q:null,tick-entry.tick>5);
      return;
    }
    const dive=a.style.includes('DIVE')||a.style==='SLIDE';
    send(p,physical(p.x+sign*3,p.y),Math.max(.02,a.speed/p.speed*(dive?.9:.48)));
    const reach=a.style==='REACH'?.79:dive?.83:.39;
    const x=p.x+sign*reach*(1-remain/timing[a.style]);
    ball={x,y:p.y,z:Math.max(0,.78*remain/timing[a.style])};
    if(gap<1.22){
      a.marker=q.id;
      const leverage=q.skill.defense+q.profile.balance*.34-q.load*6+
        (race[1]&&distance(p,race[1])<1.6?4:0)+sign*(q.x-p.x)*2;
      const grip=p.skill.carry+p.profile.balance*.4-p.load*6+a.speed*.4;
      if(leverage>grip+1&&gap<.99)a.held=q;
      if(leverage>grip+5&&gap<.75&&p.skill.passing<13)a.lost=true;
    }
    if(remain>0)return;
    if(progress(x,sign)<100){finish=null;mode='OPEN';return}
    noteEntry(ball,{action:'CARRY',side:p.side,player:p.id,from:spot(p)});
    if(endAt(x)!==null&&(x>=110||x<=-10)){stopGoal('DEAD_LINE',ball,p);return}
    if(a.lost){stopGoal('KNOCK_ON',ball,p);return}
    if(a.held&&distance(p,a.held)<1.5){ball.z=.68;stopGoal('HELD_UP',ball,p,a.held);return}
    residual={player:p,until:tick+(dive?4:2)};
    scoreTry(p,ball,a.style);finish=null;
  }
  function goalRace(p,range,contact=false){
    const sign=dir(p.side),speed=Math.hypot(p.vx,p.vy);
    const q=closest(defenders.filter(a=>a.down<=tick&&!a.offside&&a.checked<=tick),p);
    const gap=q?distance(p,q):100,edge=Math.min(p.y,70-p.y);
    const loose=tick-p.looseAt<=1;
    if(!contact&&range>0&&(speed<4.6||sign*p.vx<3||range>1.1||edge<.6))return false;
    p.finishY??=p.y;
    if(!contact&&!loose&&range>0&&gap>5.3&&(edge<26||p.profile.flair<12)){
      send(p,physical(p.x+sign*4,p.y+Math.sign(35-p.y)*1.7),1);
      return true;
    }
    if(!contact&&!loose&&range<=0&&range>-5.8&&gap>4.6&&edge<26&&tick-entry.tick<12){
      const cut=point(p.x+sign*1.4,p.y+Math.sign(35-p.y)*5);
      if(!q||distance(q,cut)/q.speed>5/p.speed+.28){
        for(const d of defenders)send(d,cut,1);
        send(p,cut,.96);ball={...spot(p),z:.72};return true;
      }
    }
    // Project the nearest defender to the grounding instant. A chaser
    // losing ground should not force the same dive as a closing cover.
    const projected=v15&&q?Math.hypot(q.x-p.x+(q.vx-p.vx)*.35,q.y-p.y+(q.vy-p.vy)*.35):gap;
    const style=finishChoice({projected:v15?projected:undefined,range,contact,loose,edge,speed,gap,centred:Math.abs(p.finishY-p.y)>2,
      forward:sign*p.vx,balance:p.profile.balance});
    startFinish(p,style);return true;
  }
  function running(){
    const p=carrier,side=p.side,axisDir=dir(side),attack=tacticsOf(side);
    const ballSpot=spot(p);
    attackTargets(side,ballSpot);defensiveTargets(1-side,ballSpot,recycled&&age()<4);
    const inHalf=progress(p.x,axisDir)<50,range=100-progress(p.x,axisDir);
    if(!inHalf&&progress(attackOrigin.x,axisDir)<50)allowed5022=false;
    if(collective&&range<78)canClear=false;
    if(unit&&range<50)allowed5022=false;
    if(breakCandidate&&axisDir*(p.x-breakCandidate.x)>=6.5){
      emit('LINE_BREAK',side,{defenderId:breakCandidate.defender.id,gap:breakCandidate.gap},[p],p);
      breakCandidate=null;
    }
    if(v14){
      if(range>=100){ownGoal(p);return}
      // Resolve contact swept through the last tick before committing to
      // grounding, but never award a tackle after crossing the goal line.
      if(coverXV&&range>0&&range<=1.1&&tick>openAt){
        const marker=closest(defenders.filter(d=>d.down<=tick&&d.checked<=tick&&!d.offside&&wrapDistance(p,d)<1.42),p);
        if(marker){collision(p,marker);return}
      }
      if(range<=1.1&&goalRace(p,range))return;
      if(range>2)p.finishY=null;
    }else if(p.x===(axisDir===1?100:0)){
      if(v12){mode='FINISH';p.finishY=p.y;p.finishSpeed=p.approachSpeed??Math.hypot(p.vx,p.vy);finishRun(p);return;}
      scoreTry(p);return;
    }
    let bestLane=clamp(p.y,2.5,67.5),best=-Infinity;
    if(tick>=ready){
      for(const offset of [0,-4,4,-8,8]){
        const y=clamp(p.y+offset,2.5,67.5),destination=pitch(p.x+axisDir*(breakUntil>tick?10:5),y);
        const value=space(destination,side)-Math.abs(offset)*.17-Math.abs(y-35)*.025;
        if(value>best){best=value;bestLane=y;}
      }
    }
    if(unit&&tick>=ready)bestLane=chooseLane(plan,p,defenders,tick);
    if(plan?.drill?.lane!=null)bestLane=mix(bestLane,plan.drill.lane,.65);
    if(plan?.feint?.p===p&&tick<plan.feint.ends)bestLane=mix(bestLane,plan.feint.y,.7);
    if(v9&&p.slot<=8&&!p.footwork&&age()>=1){
      const shoulder=closest(defenders.filter(d=>!d.offside&&d.down<=tick&&d.checked<=tick&&
        axisDir*(d.x-p.x)>.25&&Math.abs(d.y-p.y)<3.3),p);
      if(shoulder&&distance(p,shoulder)<7&&!p.power){
        const edge=p.skill.carry-shoulder.skill.defense+(p.build.width-1)*7-p.load*4;
        const help=attackers.some(a=>a!==p&&!plan.bound.has(a)&&a.down<=tick&&distance(p,a)<6);
        if(help&&edge+attack.carryBias*6+(range<8?2:0)>3.4)p.power=shoulder;
      }
      if(p.power&&axisDir*(p.power.x-p.x)>0){
        const offset=Math.sign(p.y-p.power.y)||plan.way;
        bestLane=clamp(p.power.y+offset*.66,1,69);
      }else p.power=null;
    }
    const base=v9&&plan.source==='SCRUM'&&plan.base===p&&plan.passers.size===0;
    const halfback=base&&!plan.eight&&age()<5||recycled&&age()<(collective?3:7)&&(p.slot===9||p.slot===10);
    if(halfback)send(p,pitch(p.x,p.y),.45);
    else send(p,{x:clamp(p.x+axisDir*(breakUntil>tick?13:9),v14?-9:0,v14?109:100),y:bestLane},.91+attack.pace*.09);
    // A pivot saving time for the outside runner must bend before giving
    // the ball. Waiting until the catch leaves him several metres ahead.
    if(waves&&plan.roles.get(p)?.job==='pivot'&&attack.width>.46&&age()<=3&&
        [...plan.routes].some(([a,r])=>r.task==='CUT'&&distance(a,p)<9)){
      send(p,pitch(p.x+axisDir*1.2,p.y+plan.way*3.6),.64);
    }
    if(base&&plan.eight&&age()<5){
      const short=plan.releaseSide;
      send(p,pitch(p.x+axisDir*3.4,p.y-short*5.5),.9);
      send(bySlot(side,9),pitch(p.x-axisDir*2.6,p.y+plan.releaseSide*3.7),.84);
    }
    const loop=waves&&plan.wave.returns.entries().next().value;
    const crossing=loop&&loop[1].q===p&&tick<loop[1].until&&distance(loop[0],p)<10;
    if(crossing&&age()<7){
      const behind=axisDir*(p.x-loop[0].x);
      send(p,pitch(p.x+axisDir*(behind<1?6:2.6),loop[1].inside),behind<1?.96:.64);
    }
    const defender=closest(defenders.filter(q=>q.down<=tick&&q.checked<=tick&&!q.offside),p);
    const gap=defender?distance(p,defender):70;
    // Cancel the pattern when the last cover cannot reach the scoring line,
    // or apply post-break intelligence (draw & pass, duel last defender, protect).
    const br=v11&&!halfback&&!p.footwork?breakRead(p,defenders,attackers,axisDir,tick,range):null;
    if(v13){
      const run=corridor(p,defenders,axisDir,tick);
      const released=!halfback&&(breakUntil>tick||plan.broken||axisDir*(p.x-plan.mark.x)>5||axisDir*p.vx>3&&run.free>8);
      readNow={p,run,released,alternatives:audit?[]:null};
    }
    const explain=(action,why,more={})=>{
      if(audit&&v13)audit({type:'READ',tick,period,clock,actor:p.id,slot:p.slot,x:p.x,y:p.y,phase,side,
        score:scores[side]-scores[1-side],zone:zone(100-range),shape:plan.shape,role:plan.roles.get(p)?.job,
        gap,space:readNow.run.free,marker:readNow.run.marker?.id,goal:readNow.run.goal,source:plan.source,
        alternatives:readNow.alternatives,action,why,...more});
    };
    if(v14&&base&&!plan.eight&&!plan.drill&&range>=90){
      const ten=bySlot(side,10);
      if(ten!==p&&ten.down<=tick&&!ten.offside){
        const pocket=physical(p.x-axisDir*6.3,p.y+(p.y<35?7:-7));
        send(ten,pocket,.89);
        const to=physical(ten.x+ten.vx*.38,ten.y+ten.vy*.38);
        if(tick>=ready&&axisDir*(p.x-to.x)>1.5&&passIsLegal(p,to,axisDir,p.skill.passing-.05)){
          explain('PASS','SCRUM_EXIT',{target:ten.id});
          launchPass(p,ten,'SCRUM_EXIT',false,false,to);
          flight.through=to;return;
        }
      }
    }
    const clear=v13?readNow.run.goal||readNow.released&&readNow.run.free>=12:
      v12&&axisDir*p.vx>3&&range<40&&cleanRun(p,defenders,axisDir,tick,range)||br?.kind==='SCORE_RUN';
    if(clear)send(p,point(into(side,100),p.y),1.09,1.42);
    if(v11&&br&&!clear&&(breakUntil>tick||plan?.broken)){
      if(br.kind==='DRAW_AND_PASS'&&br.support&&br.defender){
        const fixY=mix(p.y,br.defender.y,.28);
        send(p,pitch(p.x+axisDir*9,fixY),1.04,1.25);
        if(tick>=ready&&distance(p,br.defender)<5.1&&distance(p,br.defender)>1.75&&
            passIsLegal(spot(p),spot(br.support),axisDir,p.skill.passing-.05)){
          const target=pitch(br.support.x+br.support.vx*.24,br.support.y+br.support.vy*.24);
          if((!v13||compareOutlet(p,br.support,target,defenders,axisDir,tick,readNow.run,.45,true).viable)&&
            (!v12||safeOutlet(p,target,axisDir))&&passIsLegal(spot(p),target,axisDir,p.skill.passing-.05)){
            explain('PASS','DRAW',{target:br.support.id});launchPass(p,br.support,'WIDE',false,false,spot(target));return;
          }
        }
      }else if(br.kind==='PROTECT'&&br.defender&&!p.power){
        p.power=br.defender;
      }
    }
    if(advantage){
      if(v7)advantage.maxGain=Math.max(advantage.maxGain??0,axisDir*(p.x-advantage.origin.x));
      judgeAdvantage(p,gap>4&&Math.hypot(p.vx,p.vy)>3);
    }
    if(intelligent){
      if(p.footwork&&tick>p.footwork.until)p.footwork=null;
      if(!(plan?.drill?.committed&&plan.drill.m.actions[plan.drill.index][1]<3)&&!clear&&!p.power&&!p.footwork&&!crossing&&tick>=ready&&(!collective||!halfback&&gap<(v11?10:v10?(p.profile.stars===5?10:6.8):v8?4.15:waves?4.35:3.8)&&Math.hypot(p.vx,p.vy)>2))intelligentMove(p,defender,gap,bestLane,best);
      if(p.footwork){
        const {move,started,lane,turn}=p.footwork;
        const t=tick-started;
        if(v8){
          const agi=clamp((p.profile.agility-10)*.06,-.2,.45);
          let reach=9,lateral=lane*turn,pace=1.04,boost=1.4;
          if(v10){
            const step=strideAt(move,(t+.5)*dt,v11);
            reach=5;lateral=lane*reach*step.lateral;
            pace=step.pace;boost=step.boost;
          }else if(v9&&move==='DUMMY_PASS'){
            reach=t<2?4:9;lateral=lane*(t<2?-.95:3.4);pace=t<2?.6:1.09;boost=1.65;
          }else if(v9&&move==='SIDE_STEP'){
            reach=t<2?3.1:t<4?4:10;
            lateral=lane*(t===0?-1.65:t<4?5.15:1.35);
            pace=t===0?.38:t===1?.68:t<5?1.14:1.04;boost=1.85;
          }else if(move==='SIDE_STEP'){
            if(t===0){reach=3.0;lateral=-lane*.85;pace=.64;boost=2.3;}
            else if(t===1){reach=4.2;lateral=lane*5.4;pace=1.09;boost=3.05+agi;}
            else if(t===2){reach=6.5;lateral=lane*4.1;pace=1.14;boost=2.8+agi*.8;}
            else if(t<=6){reach=11.5;lateral=lane*1.4;pace=1.16;boost=2.55+agi*.7;}
            else{reach=9;lateral=lane*.7;pace=1.05;boost=1.3;}
          }else if(move==='DOUBLE_STEP'){
            if(t===0){reach=3.2;lateral=-lane*3.3;pace=.70;boost=2.5;}
            else if(t===1){reach=3.6;lateral=-lane*3.2;pace=.86;boost=2.3;}
            else if(t<=3){reach=4.4;lateral=lane*5.6;pace=1.10;boost=3.1+agi;}
            else if(t<=8){reach=11.5;lateral=lane*1.5;pace=1.16;boost=2.55+agi*.7;}
            else{reach=9;lateral=lane*.6;pace=1.05;boost=1.3;}
          }else if(move==='GOOSE_STEP'){
            if(t===0){reach=5.2;lateral=lane*.45;pace=.35;boost=2.6;}
            else if(t===1){reach=5.6;lateral=lane*1.5;pace=.52;boost=2.3;}
            else if(t===2){reach=8.2;lateral=lane*3.0;pace=1.12;boost=3.05+agi;}
            else if(t<=6){reach=12;lateral=lane*1.2;pace=1.17;boost=2.8+agi*.75;}
            else{reach=9;lateral=lane*.6;pace=1.06;boost=1.35;}
          }else if(move==='PACE'){
            if(t===0){reach=7;lateral=lane*.5;pace=.44;boost=2.2;}
            else if(t===1){reach=8;lateral=lane*.8;pace=.58;boost=2.0;}
            else if(t<=6){reach=11.5;lateral=lane*1.0;pace=1.15;boost=2.5;}
          }else if(move==='BODY_FEINT'){
            if(t===0){reach=3.2;lateral=-lane*1.2;pace=.68;boost=2.2;}
            else if(t<=2){reach=4.6;lateral=lane*3.9;pace=1.08;boost=2.6+agi*.6;}
            else if(t<=6){reach=10.5;lateral=lane*1.2;pace=1.13;boost=2.2;}
          }else{
            reach=move==='SWERVE'?6.5:7.5;lateral=lane*turn;pace=t<2?.98:1.06;boost=1.4;
          }
          send(p,pitch(p.x+axisDir*reach,clamp(p.y+lateral,2.5,67.5)),pace,boost);
          const triggerTick=v11&&['IN_OUT','OUT_IN','STOP_GO'].includes(move)?2:move==='DOUBLE_STEP'&&v10?3:move==='DOUBLE_STEP'?2:1;
          const d=p.footwork.defender;
          if(!v10&&move==='GOOSE_STEP'&&t===1&&d&&d.down<=tick&&d.checked<=tick&&!d.offside&&distance(p,d)<4.4){
            // Defenders momentarily check their feet against the mid-air goose-step hitch.
            d.vx*=.68;
          }
          if(!p.footwork.tested&&t===triggerTick&&d&&d.down<=tick&&d.checked<=tick&&!d.offside&&
              distance(p,d)<(v11?6.4:v10&&move==='DOUBLE_STEP'?5.6:4.1)&&axisDir*(d.x-p.x)>-.2&&
              (v11||['SIDE_STEP','DOUBLE_STEP','GOOSE_STEP','BODY_FEINT','PACE'].includes(move)||v9&&move==='DUMMY_PASS')){
            p.footwork.tested=true;
            const supportCover=defenders.some(q=>q!==d&&q.down<=tick&&q.checked<=tick&&!q.offside&&distance(p,q)<4.2);
            const attackEdge=(p.profile.agility+p.profile.acceleration*.85+p.profile.flair*.35-p.load*12)-
              (d.skill.defense+d.profile.decisions*.95-d.load*10);
            const moveBonus=move==='DOUBLE_STEP'?.09:move==='GOOSE_STEP'?.08:move==='SIDE_STEP'?.07:.02;
            const commit=v9?clamp(-d.vy*lane*.035+(move==='DUMMY_PASS'?(p.skill.passing-d.profile.decisions)*.015:0),-.1,.14):0;
            const winChance=clamp(.22+commit+attackEdge*.015+moveBonus-(supportCover?.12:0),.06,.45);
            if(v10){
              // A false read changes the support leg and the closing line.
              // The marker is still eligible to tackle until physically beaten.
              const cue=strideAt(move,t*dt);
              const cueStrength=Math.max(cue.load,cue.push,cue.hop,cue.check,move==='DUMMY_PASS'?.81:move==='SWERVE'?.52:0);
              const wrong=rand()<winChance*cueStrength;
              p.footwork.beat=wrong;
              if(wrong){
                d.falseRead={until:tick+(v16?clamp(Math.round(3.2-.08*(d.profile.decisions+d.profile.agility)+d.load*2),1,3):d.profile.decisions>13?2:3),lane,move};
                d.reaction='WRONG';
              }
            }else if(rand()<winChance){
              p.footwork.beat=true;
              d.checked=tick+(move==='DOUBLE_STEP'?6:5);
              d.reaction='WRONG';
              d.vy=clamp(d.vy-lane*(move==='GOOSE_STEP'?1.3:2.5),-4.8,4.8);
              if(move==='GOOSE_STEP')d.vx*=.4;
            }
          }
          if(v10&&d.falseRead?.until>tick&&d===defender&&distance(d,p)<5){
            const hitch=move==='GOOSE_STEP'||move==='PACE'||move==='STOP_GO';
            if(v16){
              const react=clamp((d.profile.decisions+d.skill.defense)/40-d.load*.28,.2,.9);
              send(d,pitch(p.x+axisDir*.7,p.y-lane*(hitch?.45:1.55)*(1-react)),.48+react*.35);
            }else send(d,pitch(d.x-axisDir*1.2,d.y-lane*(hitch?.55:3.1)),hitch?.24:.69,1.4);
          }
          const evadeTick=move==='DOUBLE_STEP'?5:3;
          if(t>=evadeTick&&axisDir*(p.x-d.x)>.55&&distance(p,d)>(p.footwork.beat?1.65:2.05)){
            const avoided=d;
            p.footwork=null;breakUntil=tick+13;
            emit('EVASION',side,{defenderId:avoided.id,...(v16?{response:'CLEAN'}:{})},[p],p);
            breakCandidate??={defender:avoided,x:p.x,gap:axis(clamp(best,3.5,12))};
          }
        }else{
          const bias=move==='DOUBLE_STEP'&&t<3?-lane:lane;
          const pace=waves?move==='GOOSE_STEP'?(t<2?.46:1.03):move==='PACE'?(t<2?.49:1.06):
            move==='DOUBLE_STEP'?(t<4?.72:1):move==='SIDE_STEP'&&t<2?.74:1:(move==='GOOSE_STEP'||move==='PACE')&&t<3?.55:1.06;
          const reach=waves?move==='SIDE_STEP'?3:move==='DOUBLE_STEP'?2.7:move==='SWERVE'?6:move==='BODY_FEINT'?4:9:9;
          send(p,pitch(p.x+axisDir*reach,clamp(p.y+bias*turn,2.5,67.5)),pace);
          if(t>=5&&axisDir*(p.x-p.footwork.defender.x)>.7&&distance(p,p.footwork.defender)>2.1){
            const avoided=p.footwork.defender;
            p.footwork=null;breakUntil=tick+13;
            emit('EVASION',side,{defenderId:avoided.id,...(v16?{response:'CLEAN'}:{})},[p],p);
            breakCandidate??={defender:avoided,x:p.x,gap:axis(clamp(best,3.5,12))};
          }
        }
      }
    }
    if(unit&&tick>openAt&&!halfback){
      const marker=defenders.filter(d=>d.down<=tick&&d.checked<=tick&&!d.offside&&distance(d,p)<5)
        .map(d=>({d,gap:wrapDistance(p,d)})).sort((a,b)=>a.gap-b.gap)[0];
      if(marker){
        const {d}=marker;
        const planted=axisDir*(d.x-p.x)>.3&&Math.abs(d.vy)<2;
        const reach=1.54+clamp((d.skill.defense-9)*.024-d.load*.2,-.15,.22)+(planted?.16:0);
        if(marker.gap<=reach){collision(p,d);return;}
      }
    }
    if(gap<(intelligent&&range<18?1.82:1.55)&&tick>openAt&&(!halfback||age()>=4)){
      collision(p,defender);return;
    }
    const drill=plan?.drill;
    if(drill?.awaitNine){
      if(feedNine(p,drill))return;
      if(age()<5)return;
      endMove('Salida al 9 bloqueada');
    }
    if(plan?.drill?.committed&&!p.footwork){
      const [actor,kind]=drill.m.actions[drill.index];
      if(kind<3&&actor===p.slot&&!(clear&&range<8)){
        const q=drill.target;
        const pass=q&&!q.absent&&!q.offside&&q.down<=tick&&q.checked<=tick&&!plan.bound.has(q)&&passingPoint(p,q,axisDir);
        if(pass&&age()>=1){
          explain('PASS','PLAYBOOK',{target:q.id});
          launchPass(p,q,'WIDE',false,false,pass.aim);
          flight.through=pass.through;
          send(q,pass.through,.78);
          drill.returnSide=0;
          if(!drill.branch&&drill.m.actions[drill.index+1]?.[2]===p.slot){
            drill.returnSide=Math.sign(pass.aim.y-p.y)||drill.way;
            drill.returnTo=p.slot;
            send(p,pitch(pass.aim.x-axisDir*2,pass.aim.y+drill.returnSide*4.2),1,1.4);
          }
          return;
        }
        if(gap>2.3||age()<2){
          const returning=drill.m.actions[drill.index-1]?.[0]===drill.m.actions[drill.index][2];
          send(p,pitch(p.x+axisDir*1.6,returning?p.y-(drill.returnSide||drill.way)*2:drill.lane??p.y),returning?.82:.48);
          return;
        }
      }
    }
    if(clear&&v13&&audit&&(age()===1||age()%5===0))explain('CARRY',readNow.run.goal?'OPEN_GOAL':'OPEN_LANE');
    const rehearsed=plan?.drill?.coordinated&&plan.drill.step&&plan.drill.kind<3&&
      plan.drill.index>0&&age()>=1&&p.profile.decisions+p.profile.vision>=18;
    if(clear||tick<ready&&!rehearsed)return;
    if(collective&&(p.footwork||!rehearsed&&!crossing&&(tick-ready)%(waves&&gap<5?2:4)!==0))return;
    if(base&&plan.eight&&age()<8&&gap>2.6&&plan.insideRoom)return;
    if(base&&age()<=6){
      const outlets=optionsFor(p).filter(o=>o.q.slot>=10&&o.depth<8.1)
        .sort((a,b)=>b.value+((v12?plan.roles.get(b.q)?.job==='pivot':b.q.slot===10)?3:0)-a.value-((v12?plan.roles.get(a.q)?.job==='pivot':a.q.slot===10)?3:0));
      const out=outlets[0];
      if(out&&(!plan.eight||gap<3.8&&out.value>1.6)&&
        (range<78||attack.kickBias<.58||gap<3.4)){
        explain('PASS','SCRUM_EXIT',{target:out.q.id});launchPass(p,out.q,'SCRUM_EXIT',false,false,out.to);return;
      }
      if(!plan.eight&&gap>3&&age()<5&&range<78)return;
    }
    if(!v9&&unit&&plan.source==='SCRUM'&&plan.passers.size===0&&tick===ready){
      const nine=optionsFor(p).find(option=>option.q.slot===9);
      if(nine&&attack.carryBias<.7){launchPass(p,nine.q,'SCRUM_EXIT',false,false,nine.to);return;}
    }
    if(waves&&plan.pick===p&&recycled&&age()<6)return;
    if(crossing&&gap>2.4&&age()<9&&(loop[1].flank*(loop[0].y-p.y)<1.2||axisDir*(p.x-loop[0].x)<1))return;
    const brokenRun=!v13&&v12&&!halfback&&axisDir*p.vx>3.4&&(breakUntil>tick||axisDir*(p.x-plan.mark.x)>6);
    const bestPass=optionsFor(p).find(o=>!brokenRun||safeOutlet(p,o.to,axisDir)&&
      gap<6&&space(pitch(o.to.x+axisDir*2,o.to.y),side)>space(p,side)+.6);
    if(brokenRun&&gap>6)return;
    const safe=coaching&&p.slot===shirt(attack,'kicker')||p.slot===9||p.slot===10||p.slot===15;
    if(intelligent){
      if(!collective&&(p.footwork||tick%5!==p.slot%5))return;
      const field=100-range,spaceHere=Math.max(0,best),support=attackers.filter(q=>q!==p&&q.down<=tick&&!q.offside&&distance(p,q)<9).length;
      const deep=defenders.filter(q=>progress(q.x,axisDir)>field+17).length;
      const score=scores[side]-scores[1-side];
      const canKick=(safe||field<=22&&p.skill.kicking>=9)&&range>22&&gap>(collective&&halfback?1.95:2.55)&&
        age()>=(collective&&recycled?2:field<=22?3:6)&&(field<=22||recycled||elapsedLive>=7||deep<2);
      // A chip is a chase, not a default clearance. Read grass behind a
      // connected line and require a runner who was onside at the strike.
      if(v9&&!advantage&&p.slot>=10&&range>14&&range<47&&gap>2.9&&gap<6.4&&
          p.skill.kicking>=9&&age()>=2&&!plan.chipRead){
        const channel=clamp(p.y+Math.sign(bestLane-p.y)*3,3,67);
        const landing=pitch(p.x+axisDir*12,channel);
        const line=defenders.filter(d=>d.down<=tick&&!d.offside&&axisDir*(d.x-p.x)>0&&
          axisDir*(d.x-p.x)<7&&Math.abs(d.y-channel)<8);
        const cover=defenders.some(d=>d.down<=tick&&distance(d,landing)<6.3);
        const chase=attackers.some(a=>!a.offside&&!kickOffside(a,p,axisDir)&&a.down<=tick&&
          a.checked<=tick&&axisDir*a.vx>2.5&&distance(a,landing)<2.1*a.speed);
        if(line.length>=2&&chase&&!cover){
          plan.chipRead=true;
          if(rand()<clamp((attack.foot===6?.35:0)+attack.kickBias*.13+(p.profile.vision+p.skill.kicking-18)*.009-p.load*.08,.015,attack.foot===6?.51:.16)){
            const error=(rand()-.5)*(20-p.skill.kicking)*.52;
            launchKick(p,'TERRITORY',pitch(landing.x+axisDir*error*.45,landing.y+error),'CHIP');return;
          }
        }
      }
      // V11 grubber kick: low grass-skimming kick behind a rushing defensive line in the attacking 22.
      if(v11&&!advantage&&p.slot>=10&&range>6&&range<24&&gap>2.1&&gap<5.8&&
          p.skill.kicking>=10&&age()>=2&&!plan.grubberRead){
        const channel=clamp(p.y+Math.sign(bestLane-p.y)*3.5,4,66);
        const landing=pitch(p.x+axisDir*Math.min(13,range-2),channel);
        const flatLine=defenders.filter(d=>d.down<=tick&&!d.offside&&axisDir*(d.x-p.x)>0&&
          axisDir*(d.x-p.x)<5.5&&Math.abs(d.y-channel)<7);
        const deepCover=defenders.some(d=>d.down<=tick&&distance(d,landing)<5.2);
        const chaser=attackers.some(a=>a!==p&&!a.offside&&!kickOffside(a,p,axisDir)&&a.down<=tick&&
          a.checked<=tick&&distance(a,landing)<15);
        if(flatLine.length>=2&&chaser&&!deepCover){
          plan.grubberRead=true;
          if(rand()<clamp((attack.foot===5?.35:0)+.05+attack.kickBias*.11+(p.profile.vision+p.skill.kicking-20)*.009-p.load*.06,.02,attack.foot===5?.53:.18)){
            const err=(rand()-.5)*(19-p.skill.kicking)*.42;
            launchKick(p,'TERRITORY',pitch(landing.x+axisDir*err*.35,landing.y+err),'GRUBBER');return;
          }
        }
      }
      const nearby=collective?attackers.filter(q=>q!==p&&q.down<=tick&&q.checked<=tick&&
        !q.offside&&distance(p,q)<9&&axisDir*(q.x-p.x)<0).length:support;
      const trapped=v10&&plan.history.length>=5&&field<55&&field-plan.history[0]<4;
      if(v13&&age()>=2&&considerDrop(p,{range,gap,left:(2-period)*2400+(HALF_MS-clock)/1000,
        margin:score,crosswind:weather().y,phase:plan.history.length,advantage,restricted:restricted===side,
        blocked:bestPass?.value>7&&clock<2320000||p.skill.kicking<10})){
        explain('DROP','POINTS_IN_RANGE');carry();startPosts('DROP',p,ballSpot,null);return;
      }
      const choice=chooseOpenPlay({unit,stalled:trapped?Math.max(3,plan.stalled):plan?.stalled,openField:unit&&gap>6&&spaceHere>5,
        distributing:halfback||rehearsed&&bestPass?.q===plan.drill.target||unit&&plan.passers.size===0&&[9,10].includes(p.slot),field,support:nearby,space:spaceHere,gap,score,remaining:(2-period)*2400+(HALF_MS-clock)/1000,
        load:p.load,pressure:Math.max(0,(7-gap)/7),pass:bestPass,canKick,collective,ruckSpeed,box:canKick&&recycled&&p.slot===9&&age()<13,
        grass:Math.max(0,5-deep),kicking:p.skill.kicking,tactic:coaching?{...attack,kickBias:clamp(attack.kickBias+
          (plan?.drill?.kind===6?.5:0)+(attack.duties[p.slot-1].territorial?.24:0)+(p.slot===shirt(attack,'kicker')?.16:0)+(attack.f[3]-50)*.001,0,1)}:attack,vision:p.profile.vision,decision:p.profile.decisions},rand());
      if(advantage&&bestPass&&bestPass.value>1&&p.profile.vision>=10&&gap<5){
        explain('PASS','ADVANTAGE',{target:bestPass.q.id});launchPass(p,bestPass.q,bestPass.shape,false,false,bestPass.to);return;
      }
      if(v13&&audit)explain(choice,plan.exit?'EXIT_PLATFORM':plan.urgent?'CHASE_SCORE':'OPEN_PLAY',{target:bestPass?.q.id});
      if(choice==='KICK'||choice==='BOX'){
        if(v7&&advantage){
          if(advantage.kind==='SCRUM'){
            if(gap>2.4){advantage.maxGain=Math.max(advantage.maxGain??0,6);judgeAdvantage(p,true,false);if(v8&&advantage)advantage.kicked=true;}
            else if(judgeAdvantage(p,false,true))return;
          }else advantage.kicked=true;
        }else if(judgeAdvantage(p,false,true))return;
        kickPlan(p,choice,gap);return;}
      if(choice==='PASS'&&bestPass){launchPass(p,bestPass.q,bestPass.shape,false,false,bestPass.to);return;}
    }else if(safe&&range>23&&gap>3&&age()>=4){
      const thinBackfield=defenders.filter(q=>progress(q.x,axisDir)>progress(p.x,axisDir)+15).length<3;
      const probability=attack.kickBias*(inHalf?.045:.025)+(thinBackfield?.019:0)+(recycled&&p.slot===9?.031:0);
      if(rand()<probability){
        const mark22=inHalf&&progress(p.x,axisDir)>=34&&allowed5022;
        const fromRuck=p.slot===9&&recycled&&age()<12&&elapsedLive>5;
        const box=fromRuck&&!mark22&&rand()<.63;
        const edge=p.y>35?70:0;
        const towardTouch=(mark22&&rand()<.53)||(!box&&rand()<.17);
        const raw=mark22&&towardTouch?81+rand()*13:progress(p.x,axisDir)+(box?16+rand()*9:23+rand()*18);
        const aim=towardTouch?edge+(edge===0?-1:1)*4:clamp(p.y+(rand()-.5)*38,5,65);
        launchKick(p,box?'BOX':'TERRITORY',point(into(side,clamp(raw,12,97)),aim));
        return;
      }
    }
    if(!v13&&p.slot>=9&&p.skill.goalKicking>=13&&phase>1&&range>=14&&range<38&&Math.abs(p.y-35)<18&&gap>4.3&&age()>6&&
      (period===2&&clock>2020000&&Math.abs(scores[side]-scores[1-side])<=3||elapsedLive>=14)&&rand()<.017){
      if(judgeAdvantage(p,false,true))return;
      carry();startPosts('DROP',p,ballSpot,null);return;
    }
    if(!intelligent&&bestPass&&(p.slot===9||age()>=5)&&p.checked<=tick&&
      (gap<5||bestPass.value>1.5||p.slot===9)&&
      rand()<clamp((halfback?.65:.21)+attack.width*.16+bestPass.value*.05,.06,.88)){
      launchPass(p,bestPass.q,bestPass.shape,false,false,bestPass.to);return;
    }
  }

  function collision(p,q){
    const side=p.side,sign=dir(side),gain=carryStart?sign*(p.x-carryStart.x):0;
    const pressure=tacticsOf(q.side).defensivePressure;
    const footwork=p.slot<=8?.17:.22;
    const behind=sign*(p.x-q.x)>.6;
    const strength=p.skill.carry-q.skill.defense;
    const cover=defenders.some(d=>d!==q&&d.down<=tick&&d.checked<=tick&&(!waves||!d.offside)&&sign*(d.x-q.x)>1&&
      Math.abs(d.y-q.y)<5&&distance(p,d)<8);
    const activeMove=intelligent?p.footwork:null;
    const squareHit=unit&&!behind&&sign*q.vx<.2&&Math.abs(q.y-p.y)<1.1;
    const supportHit=unit&&defenders.some(d=>d!==q&&d.down<=tick&&d.checked<=tick&&!d.offside&&distance(d,p)<2.7);
    const moveLift=v10&&activeMove?(activeMove.beat?.065:0):activeMove?(v8&&activeMove.tested&&!activeMove.beat?.06:.17-moves[activeMove.move].difficulty*.021):0;
    const chance=intelligent?clamp((.095+(v15&&!cover&&!supportHit?.06:0))+strength*.015+(p.profile.agility+p.profile.balance-22)*.007-p.load*.21+
      moveLift+(behind?.15:0)-(cover?.08:0),.025,.52):
      clamp(footwork+strength*.015+(behind?.12:0)+(p.slot<=8?.02:0)-(cover?.09:0),.06,.43);
    if(intelligent)p.footwork=null;
    const planted=waves&&squareHit&&Math.abs(q.vy)<2.4;
    const split=waves&&activeMove&&tick-activeMove.started>=2&&
      (Math.abs(p.vy-q.vy)>2||Math.abs(q.y-p.y)>.9);
    const foul=laws&&tackleRisk(p,q,sign,split,rand,v7,v13?{square:squareHit,behind}:null);
    if(foul){
      if(!v13)advantage=null;
      carry();mark=spot(p);ball={...mark,z:0};carrier=null;
      if(v13&&probableTry(p,q,defenders,sign,tick)){
        foul.prevented=p.id;
        foul.danger=Math.max(1,foul.danger);
      }
      awardPenalty(q,side,'HIGH_TACKLE',foul);return;
    }
    const read=waves?clamp((q.skill.defense+q.profile.decisions-20)*.024-q.load*.35,-.3,.35):0;
    const escape=waves?(planted?.5:1)*(supportHit?.32:cover?.7:1)*(1-read)*(activeMove&&!split?.54:1):unit?(squareHit?.56:1)*(supportHit?.48:1):1;
    const powerCharge=v11&&!supportHit&&!behind&&(p.power===q||p.build.width>q.build.width+.04&&sign*p.vx>4.0&&p.skill.carry>=q.skill.defense);
    const hit=v16?exchange(p,q,sign):null;
    if(hit){
      for(const r of [p,q])r.load=clamp(r.load+(.00045+.0022*hit.shock)/mass(r),0,.68);
    }
    const impulse=v16?(powerCharge?hit.edge*1.65:0):(v11?powerCharge:v10&&p.power===q&&!supportHit&&!behind)?
      sign*(p.vx+q.vx)+(p.build.width-q.build.width)*(v11?6.2:6)+strength*.48+(q.load-p.load)*3:0;
    const arm=v11&&fend(p,q,sign,supportHit,rand);
    if(arm){
      p.fending={...arm,until:tick+3};
      if(arm.result==='CLEAR'&&hit?.grip>.82)arm.result='PARTIAL';
      if(arm.result==='CLEAR'){
        q.reaction='CLIP';q.checked=tick+5;
        q.vy=arm.side*1.9;q.vx*=.43;p.vx*=.86;
        carry();
        emit('EVASION',side,{defenderId:q.id,outcome:'HANDOFF',fend:arm.result},[p],p);
        breakCandidate={defender:q,x:p.x,gap:axis(clamp(space(p,side),3.5,12))};
        ready=tick+2;return;
      }
    }
    const bumpThreshold=v11?2.55:3;
    const bump=impulse>bumpThreshold&&rand()<clamp((impulse-bumpThreshold)*(v11?.068:.062),0,.44);
    const escapeChance=chance*escape+(v9&&p.power&&!supportHit?clamp(.047+strength*.009+sign*p.vx*.005,.01,.15):0);
    if(bump||!arm&&rand()<escapeChance*(hit?clamp(1.54-1.08*hit.grip+hit.edge*.044,.4,1.55):1)){
      let response;
      carry();
      q.checked=tick+12;
      if(hit&&!bump)response=recoverAfterMiss(p,q,hit,tick,sign);
      else if(waves){
        const crossed=q.vy*(p.y-q.y)<-1.3;
        const dive=behind&&Math.abs(q.vx-p.vx)>5&&q.profile.balance-q.load*6<12;
        const partial=!crossed&&!dive&&distance(p,q)<1.35;
        q.checked=tick+(dive?11:crossed?6:partial?4:3);
        q.reaction=dive?'FALL':crossed?'WRONG':partial?'CLIP':'MISS';
        if(dive)q.down=tick+8;
        if(partial&&!(v12&&bump)){p.vx*=.64;p.vy*=.7;}
      }
      if(bump){
        if(v12)q.recoil=tick+4;
        const fall=impulse>(v11?5.4:6.4)&&q.profile.balance-q.load*5<(v11?12.5:12);
        q.checked=tick+(fall?9:(v11?6:5));q.reaction=fall?'FALL':(v11?'CLIP':'MISS');
        if(fall)q.down=tick+(v11?7:6);
        const exchange=clamp(impulse*(v11?.37:.35),v11?1.25:1.1,v11?3.2:3);
        q.vx=sign*exchange;q.vy=(q.y>=p.y?1:-1)*(v11?1.45:1.35);
        p.vx*=v11?.71:.69;p.power=null;p.impact=tick+(v11?4:3);
      }
      const lane=q.y<p.y?1:-1;
      const gap=space(pitch(p.x+sign*7,p.y+lane*3),side);
      if(gap>=3.5&&gain>=.5&&(!previousDodge||tick-previousDodge>8)){
        previousDodge=tick;breakUntil=tick+18;
        breakCandidate??={defender:q,x:p.x,gap:axis(gap)};
        emit('EVASION',side,{defenderId:q.id,...(bump?{outcome:'BUMP'}:response?{response}:{})},[p],p);
      }else emit('EVASION',side,{defenderId:q.id,...(bump?{outcome:'BUMP'}:response?{response}:{})},[p],p);
      ready=tick+2;
      return;
    }
    carry();
    const stopped=v9&&squareHit&&!split&&sign*q.vx<-.5;
    const dominant=hit?!behind&&arm?.result!=='PARTIAL'&&hit.edge+(rand()-.5)*1.5<-.64:v11&&arm?.result==='PARTIAL'?false:v9?!behind&&rand()<clamp(.08+(stopped?.29:squareHit?.14:0)+
      (supportHit?.16:0)-strength*.025-sign*(p.vx+q.vx)*.031+(p.load-q.load)*.23-
      (p.power?.095:0)+(p.attemptedSkill&&!split?.08:0),.015,.74):rand()<clamp((squareHit?.48:.27)-strength*.018+pressure*.12-(behind?.23:0),.08,.53);
    if(!v14&&(p.y<2.3||p.y>67.7)&&rand()<.20+(dominant?.34:.12)){
      if(judgeAdvantage(p,false,true))return;
      const edge=point(p.x,p.y<35?0:70);
      emit('STOPPAGE',null,{reason:'CARRIER_TOUCH',offenderId:p.id},[p],edge,null);
      beginSetup('LINEOUT',1-side,point(clamp(edge.x,5,95),edge.y===0?1:69),120);
      return;
    }
    const support=optionsFor(p,true).find(option=>!collective||
      distance(p,option.q)<7&&option.depth<4&&option.value>1.6);
    const unload=!dominant&&support&&support.value>-.5&&rand()<clamp(.21+(p.skill.passing-10)*.025+(v11?((p.style?.boldness??.5)-(p.style?.security??.5))*.12:0),.07,.44);
    if(v11){
      ball={...spot(p),z:.95};
      const line=approach(p,q,sign);
      const margin=hit?hit.edge*1.72:sign*(p.vx*.8+q.vx)+(strength+(p.profile.balance-q.profile.balance)*.6)*.33+
        (p.build.width-q.build.width)*5+(q.load-p.load)*4+(p.power?1.75:0);
      const extra=arm?.result==='PARTIAL'?.95:arm?.result==='DELAY'?.35:0;
      // Momentum carries an isolated runner beyond first contact. A
      // second tackler can still arrest the drive in driveTackle.
      const surge=v15&&!supportHit?clamp((sign*p.vx-2)*.18,0,.8):0;
      const metres=hit?clamp(.35+hit.edge*.55+extra+(behind?.38:0)-hit.grip*.28,-2.8,3.8):
        dominant?-clamp(1.53-margin*.19+(squareHit?.4:0),.92,3.25):
        clamp(.52+margin*.21+(behind?.7:0)+extra+surge,.12,3.65);
      const ticks=4+Math.round(Math.abs(metres)*1.24+extra*2+(Math.abs(margin)<1.4?2:0));
      const contact={...(hit?{shock:axis(hit.shock),grip:axis(hit.grip)}:{}),angle:line.angle,goalLine:progress(p.x,sign)>94,flank:line.flank,
        duel:dominant?'DRIVEN_BACK':metres>1.6?'ADVANCE':'WRESTLE',ticks};
      emit('TACKLE',1-side,{power:!!p.power,carrierId:p.id,tacklerIds:[q.id],
        outcome:dominant?'DOMINANT':'GROUNDED',contact,...(arm?{fend:arm.result}:{})},[q],p);
      const drive={metres,ticks},start=spot(p);
      // Preserve some approach velocity. The opposing impulses are applied
      // during the drive, not as a jump to the final contact point.
      const vx=clamp(hit?hit.vx:(p.vx*.64+q.vx*.36),-4.3,4.3);
      if(hit){
        line.drift=clamp(hit.vy*.5,-1.7,1.7);
        p.vy=mix(p.vy,hit.vy,hit.grip);q.vy=mix(q.vy,hit.vy,hit.grip);
      }
      p.vx=vx;q.vx=mix(q.vx,vx,.7);
      contest={p,q,start,started:tick,drive,line,event:events.at(-1),contact,
        release:unload?Math.min(ticks,2+Math.floor(rand()*(ticks-1))):0,
        finish:v14?physical(p.x+sign*metres,p.y+line.drift*ticks*.17+
          (p.vy*.32+q.vy*.27+clamp(p.y-q.y,-1,1)*(dominant?1.3:.6))):pitch(p.x+sign*metres,p.y+line.drift*ticks*.17)};
      mode='DRIVE';return;
    }
    emit('TACKLE',1-side,{...(v9?{power:!!p.power}:{}),carrierId:p.id,tacklerIds:[q.id],outcome:dominant?'DOMINANT':unload?'HELD':'GROUNDED'},[q],p);
    if(unit&&!unload){
      const drive=contactDrive(p,q,sign,dominant);
      if(v9){
        const margin=sign*(p.vx+q.vx)+(p.skill.carry-q.skill.defense)*.38+
          (p.build.width-q.build.width)*4+(q.load-p.load)*4+(p.power?1.65:0)-(supportHit?1.6:0);
        drive.metres=dominant?-clamp(1.22-margin*.16+(squareHit?.4:0),.55,3.1):
          clamp(.58+margin*.17+(behind?.55:0),.18,3.4);
        drive.ticks=4+Math.round(Math.abs(drive.metres)*1.36);
      }
      // Impulse at the wrap. Both players share the collision velocity,
      // then drive against one another. Free-running inertia would carry even
      // a dominated runner several metres past the tackler.
      const impact=v9?sign*drive.metres/(drive.ticks*dt):clamp((p.vx+q.vx)*.35,-1.9,1.9);
      p.vx=q.vx=impact;
      p.vy=q.vy=(p.vy+q.vy)*.2;
      contest={p,q,started:tick,drive,finish:pitch(p.x+sign*drive.metres,p.y+p.vy*.13)};
      mode='DRIVE';return;
    }
    q.down=tick+(unload?10:18);
    if(unload){
      launchPass(p,support.q,support.shape,true,false,support.to);return;
    }
    mark=pitch(p.x+(dominant?-sign*.32:0),p.y);
    p.down=tick+22;mode='CONTACT';
    contest={p,q,started:tick,cleaners:[],guards:[],formed:false,mark};
    if(collective){
      organise(side,mark,true);
      canClear=progress(mark.x,sign)<=22;
    }
    if(progress(mark.x,sign)<50)allowed5022=true;
    carrier=null;ball={...mark,z:0};
  }

  function driveTackle(){
    const {p,q,drive,started,finish}=contest,sign=dir(p.side);
    attackTargets(p.side,p);defensiveTargets(q.side,p);
    if(v11){
      const {line,contact,event,release}=contest,elapsed=tick-started;
      const left=Math.max(.2,(drive.ticks-elapsed)*dt);
      const attach=defenders.filter(d=>d!==q&&!d.offside&&d.down<=tick&&d.checked<=tick&&
        distance(d,p)<1.65&&distance(d,q)>1.12&&
        // Commit only from a free shoulder when another defensive
        // responsibility does not outweigh the gain of a second hit.
        (d.y-p.y)*line.flank<.12&&(drive.metres>-.65||progress(p.x,sign)>93)&&
        (!attackers.some(a=>a!==p&&distance(a,d)<3&&distance(a,q)>3)||p.power));
      if(!contest.help&&attach.length&&elapsed<drive.ticks-1){
        const helper=closest(attach,p);
        contest.help=helper;
        contact.assist=elapsed===1?'DOUBLE':'JOIN';
        contact.joinTick=elapsed;
        event.payload.tacklerIds.push(helper.id);event.actorIds.push(helper.id);
        const push=clamp((helper.skill.defense+helper.profile.balance)*.031,.3,.95)*left;
        if(v16){
          const assist=exchange(p,helper,sign);
          helper.load=clamp(helper.load+.0015*(1+assist.shock),0,.68);
          drive.metres-=Math.min(push*mass(helper)*assist.grip,Math.max(0,drive.metres+.45)*.7);
          p.vx=mix(p.vx,assist.vx,.34);
        }else drive.metres-=Math.min(push,Math.abs(drive.metres)*.53);
        finish.x=clamp(contest.start.x+sign*drive.metres,v14?-8:.1,v14?108:99.9);
      }
      // The secondary defender locks the opposite shoulder with clear separation
      // so both tacklers remain visually distinct and cannot immediately jackal.
      if(contest.help)send(contest.help,pitch(finish.x+sign*.46,finish.y-line.flank*1.28),.60,1.42);
      const pace=clamp(distance(p,finish)/left,.2,3.9);
      send(p,finish,pace/p.speed,1.76);
      send(q,(v14?physical:pitch)(finish.x+line.x*1.06,finish.y+line.y*1.16),clamp((pace+.86)/q.speed,.36,.9),1.57);
      if(elapsed===release&&progress(p.x,sign)<99.1){
        const minVal=(coaching?(1-orders[p.side].offload)*1.4:0)+(contest.help?2.15:1.05)+((p.style?.security??.5)-(p.style?.boldness??.5))*.55;
        const outlet=optionsFor(p,true).find(o=>o.value>minVal&&
          o.depth<4.4&&distance(o.q,p)<7&&distance(o.q,q)>1.65);
        if(outlet){
          const pressured=Boolean(contest.help||p.load>.42||(drive.metres<.4&&elapsed>=drive.ticks-2));
          const errant=pressured&&rand()<clamp(.22-(p.skill.passing-10)*.016+(contest.help?.08:0),.05,.34);
          // Failed offload attempt under heavy double wrap: ball stays pinned into contact/ruck.
          if(errant&&contest.help&&rand()<.22){
            contact.offloadAttempt='FAILED';
          }else{
            const rel=elapsed===drive.ticks?'GROUND':elapsed>=drive.ticks-2?'FALL':
              (contest.help||drive.metres<.45)?'UNBALANCED':'UPRIGHT';
            const hands=(rel==='FALL'||contest.help||(rel==='UNBALANCED'&&p.profile.flair>=13))?1:2;
            contact.release=rel;
            contact.hands=hands;
            if(errant)contact.errant=true;
            event.payload.outcome='HELD';
            if(contest.help)contest.help.down=tick+6;
            p.down=tick+(rel==='GROUND'?10:8);q.down=tick+9;
            carryStart=null;
            const aim=errant?pitch(Math.min(outlet.to.x,p.x-sign*.25),outlet.to.y+(rand()-.5)*1.7):outlet.to;
            const target=passReleaseLegal(spot(p),aim,sign,p.skill.passing,p.vx,.45,true)?aim:outlet.to;
            launchPass(p,outlet.q,outlet.shape,true,false,target,{release:rel,hands,errant});
            contest=null;return;
          }
        }
      }
      if(elapsed>=drive.ticks||p.x===into(p.side,100)){
        if(contest.help)contest.help.down=tick+7;
        contact.net=axis(sign*(p.x-contest.start.x));
        if(contact.net<-.45){
          event.payload.outcome='DOMINANT';contact.duel='DRIVEN_BACK';
        }else{
          event.payload.outcome='GROUNDED';
          contact.duel=contact.net>1.45?'ADVANCE':'WRESTLE';
        }
      }
    }else{
    const pace=Math.abs(drive.metres)/drive.ticks/dt;
    send(p,finish,pace/p.speed);const shoulder=laws?(contest.shoulder??=q.y<p.y?-.43:.43):0;
    send(q,pitch(finish.x+sign*(laws?.88:.6),finish.y+shoulder),.51);
    if(v7){
      const assist=defenders.find(d=>d!==q&&d.down<=tick&&d.checked<=tick&&!d.offside&&distance(p,d)<1.8);
      if(assist)send(assist,pitch(finish.x+sign*.78,finish.y-shoulder*1.35),.54);
    }
    }
    ball={...spot(p),z:.95*(1-(tick-started)/drive.ticks)};
    if(v14){
      const field=progress(p.x,sign);
      if(field>=100||field>=99.27&&tick-started>=drive.ticks){goalRace(p,100-field,true);return}
      if(field<=0&&tick-started>=drive.ticks){stopGoal('HELD_UP',p,p,q);return}
    }
    if(p.x!==into(p.side,100)&&tick-started<drive.ticks)return;
    const help=defenders.some(d=>d!==q&&d.down<=tick&&d.checked<=tick&&!d.offside&&distance(p,d)<1.6);
    const finishType=v14?null:grounding(p,q,help,sign,drive);
    if(finishType==='GROUND'){scoreTry(p,point(into(p.side,100),p.y));return;}
    // A tackle itself is not the end of advantage. If the side is over
    // the mark with cleaners arriving first, evaluate the next recycle.
    if(advantage){
      const gain=sign*(p.x-advantage.origin.x);
      const first=closest(attackers.filter(a=>a!==p&&a.down<=tick&&!a.offside),p);
      const canRecycle=finishType!=='HELD_UP'&&gain>0&&first&&distance(first,p)<3.5&&!help;
      if(v7){
        advantage.phases=(advantage.phases??0)+1;
        advantage.maxGain=Math.max(advantage.maxGain??0,gain);
        const stop=finishType==='HELD_UP'||(advantage.kind==='SCRUM'
          ?(advantage.phases>=2&&gain<4||!canRecycle&&gain<1)
          :(advantage.phases>=3&&advantage.maxGain<10||advantage.phases>=2&&gain<=0&&!canRecycle));
        if(judgeAdvantage(p,canRecycle,stop))return;
      }else if(judgeAdvantage(p,canRecycle,!canRecycle))return;
    }
    if(finishType==='HELD_UP'){
      carry();
      const line=point(into(p.side,100),axis(p.y));
      ball={...line,z:.8};
      emit('STOPPAGE',null,{reason:'HELD_UP',carrierId:p.id,defenderId:q.id,feedTeamId:teams[q.side]},[p,q],line,null);
      beginSetup('GOAL_DROP',q.side,point(line.x,35),110);
      return;
    }
    carry();mark=spot(p);p.down=tick+14;q.down=tick+12;
    if(v16){
      const recover=r=>Math.round(clamp(2+contest.contact.shock*3+r.load*4-r.profile.balance*.24,0,6));
      p.down=tick+12+recover(p);q.down=tick+10+recover(q);
    }
    contest={p,q,started:tick,cleaners:[],guards:[],formed:false,mark};
    organise(p.side,mark,true);
    canClear=progress(mark.x,sign)<=22;
    allowed5022=progress(mark.x,sign)<50;
    carrier=null;mode='CONTACT';ball={...mark,z:0};
  }

  function contact(){
    const {p,q,started}=contest,side=p.side,sign=dir(side),past=tick-started;
    attackTargets(side,mark,true);defensiveTargets(1-side,mark,true);
    if(v7&&past>=2&&q.down<=tick+8)send(q,pitch(mark.x+sign*.35,mark.y+(q.y<mark.y?-2.1:2.1)),.62);
    const available=group=>nearest(group.filter(actor=>actor!==p&&actor!==q&&actor.down<=tick&&!actor.offside),mark);
    const friendly=available(attackers).filter(a=>a.slot!==9&&sign*(a.x-mark.x)<=.9&&
      (!collective||a.checked<=tick&&!(p.slot===9&&a.slot===10)));
    const rival=available(defenders).filter(a=>sign*(a.x-mark.x)>=-.45&&(!collective||a.checked<=tick));
    if(collective){
      // Commit the closest cleaner and a second if the other side contests.
      // Once bound, they cannot simultaneously be first receiver or tackler.
      if(!contest.bound){
        if(plan.drill?.committed){
          // Keep the distributor and receivers free when another support
          // can reach the gate. Never unbind a player clearing the ruck.
          const drill=plan.drill;
          drill.grounded=p;
          const needs=new Set(drill.m.actions.flatMap(a=>[a[0],a[2]]));
          const cost=a=>distance(a,mark)+(needs.has(a.slot)?5:0)-(orders[side].jobs[a.slot-1][3]-1)*1.25;
          friendly.sort((a,b)=>cost(a)-cost(b));
        }else if(orders[side]?.cleaning){
          const cost=a=>distance(a,mark)-(orders[side].jobs[a.slot-1][3]-1)*1.25;
          friendly.sort((a,b)=>cost(a)-cost(b));
        }
        const first=rival[0],support=friendly[0];
        const def=orders[1-side],att=orders[side];
        const challenge=first&&(!def||def.dispute!==0||!support)&&(!support||distance(first,mark)<distance(support,mark)+1.8+(def?(def.dispute-1)*1.1+def.duties[first.slot-1].ruck*.32+(def.discipline-1)*.35:0));
        const second=unit&&rival[1]&&distance(rival[1],mark)<5&&
          (!friendly[1]||distance(rival[1],mark)<distance(friendly[1],mark))&&
          rival[1].skill.ruck+tacticsOf(1-side).defensivePressure*5>=12;
        // Commit a second body only when he can hit through the gate together
        // with the first. Otherwise keep him in the defensive line.
        const join=v9?second&&Math.abs(rival[1].y-mark.y)<2.7&&
          sign*(rival[1].x-mark.x)>.35&&distance(rival[1],mark)-distance(first,mark)<1.3&&
          rival[1].skill.ruck+first.skill.ruck+(tacticsOf(1-side).defensivePressure-.5)*5>=20:
          friendly.length<2||second;
        const opponents=challenge?rival.slice(0,join?2:1):[];
        contest.bound={attack:friendly.slice(0,att?.clean===2?2:att?.clean===0?1:challenge?2:1),defence:opponents};
        if(unit)bindWorkers(plan,[p,q,...contest.bound.attack,...opponents],tick);
        if(v10)rebuildPod(plan,tick);
      }
      friendly.splice(0,friendly.length,...contest.bound.attack);
      rival.splice(0,rival.length,...contest.bound.defence);
    }
    if(waves){
      const place=(group,axis)=>group.slice(0,2).forEach((a,i)=>{
        const push=v9?(contest.shove??0):0;
        const y=group.length>1?(i?-1:1)*(v7?(axis<0?.78:.84):laws?.92:.62):0;
        const depth=v7?(axis<0?1.12+i*.52:1.08+i*.52):(laws?(i?1.29:.88):(i?1.2:.76));
        send(a,pitch(mark.x+axis*depth-sign*push,mark.y+y),.91);
      });
      place(friendly,-sign);place(rival,sign);
    }
    if(!waves)for(const a of friendly.slice(0,2))send(a,pitch(mark.x-sign*.9,mark.y+(a.y<mark.y?-.55:.55)),.93);
    if(!waves)for(const a of rival.slice(0,2))send(a,pitch(mark.x+sign*.9,mark.y+(a.y<mark.y?-.55:.55)),.89);
    const scrumHalf=bySlot(side,9);
    let next=scrumHalf===p?bySlot(side,10):scrumHalf;
    if(waves&&progress(mark.x,sign)>91){
      if(!contest.pick){
        const free=available(attackers).filter(a=>a.slot<=8&&!friendly.includes(a)&&a.checked<=tick&&
          sign*(a.x-mark.x)<.2&&distance(a,mark)<9);
        const openEdge=defenders.filter(d=>d!==q&&distance(d,mark)<4&&sign*(d.x-mark.x)>0).length===0;
        if(free.length&&(!openEdge||distance(next,mark)>3||tacticsOf(side).carryBias>.5))contest.pick=free[0];
      }
      if(contest.pick){send(next,pitch(mark.x-sign*3,mark.y+plan.way*3),.7);next=contest.pick;}
    }
    if(v9){
      const standIn=available(attackers).find(a=>!friendly.includes(a)&&a.checked<=tick&&sign*(a.x-mark.x)<.25);
      if(!contest.half&&standIn&&(next.down>tick||friendly.includes(next)||next.checked>tick||
          past>=7&&distance(next,mark)>5&&distance(standIn,mark)<3.8))contest.half=standIn;
      next=contest.half??next;
      contest.distributor=next;
      send(next,pitch(mark.x-sign*(2.61+(contest.shove??0)),mark.y+.18*plan.way),.97);
    }else send(next,pitch(mark.x-sign*1.9,mark.y+.75),.92);
    const cleaners=friendly.filter(a=>distance(a,mark)<=2.2+(contest.shove??0)).slice(0,2);
    const guards=rival.filter(a=>distance(a,mark)<=2.2).slice(0,2);
    contest.cleaners=cleaners;contest.guards=guards;
    if(waves){
      let outcome=readContest(contest,cleaners,guards,tick,sign,v7);
      let offender=guards[0];
      if(v7&&!outcome&&past===4&&!contest.notRollChecked&&distance(q,mark)<1.15&&q.load>.34&&q.profile.decisions<9.5){
        contest.notRollChecked=true;
        if(rand()<.08){outcome='NOT_ROLLING';offender=q;}
      }
      if(outcome==='JACKAL'){recover(contest.fisher,outcome);return;}
      if(outcome==='HOLDING_ON'){
        if(advantage&&judgeAdvantage(mark,false,true))return;
        awardPenalty(p,1-side,outcome);return;
      }
      if(v7&&['LATE_HANDS','SIDE_ENTRY','NOT_ROLLING'].includes(outcome)){
        if(advantage&&advantage.side===side){awardPenalty(offender,side,outcome);return;}
        if(!advantage&&cleaners.length&&distance(next,mark)<5.5){playOn(offender,side,outcome,mark);}
        else{awardPenalty(offender,side,outcome);return;}
      }else{
        if(outcome&&advantage&&(!v13||outcome!=='OFF_FEET')&&judgeAdvantage(mark,false,true))return;
        if(laws&&outcome==='LATE_HANDS'&&cleaners.length&&distance(next,mark)<5){
          playOn(guards[0],side,outcome,mark);
        }else if(outcome){awardPenalty(guards[0],side,outcome);return;}
      }
    }
    if(!contest.formed&&cleaners.length&&guards.length){
      if(unit)contest.engaged=tick;
      contest.formed=true;
      emit('RUCK',side,{outcome:'FORMED',retainedByTeamId:null},[...cleaners,...guards],mark);
    }
    const jackal=guards[0];
    if(!waves&&past===8&&!contest.formed&&jackal&&cleaners.length===0&&rand()<clamp(.21+(jackal.skill.ruck-p.skill.ruck)*.025,.09,.42)){
      recover(jackal,'JACKAL');return;
    }
    if(unit&&!waves&&guards.length>0&&!contest.formed&&past===6&&guards.length>cleaners.length&&
      distance(guards[0],mark)<1.45&&(!friendly[0]||distance(friendly[0],mark)>5.5&&guards[0].skill.ruck>p.skill.ruck)){
      recover(guards[0],'JACKAL');return;
    }
    if(unit&&cleaners.length&&!contest.secured)contest.secured=tick;
    const resistance=unit?guards.reduce((n,d)=>n+d.skill.ruck*(1-d.load),0)-
      cleaners.reduce((n,a)=>n+a.skill.ruck*(1-a.load),0):0;
    // The nine can play once the contest has settled and the ball has
    // reached the last feet. A second arriving defender slows the clean.
    const clearance=unit&&contest.formed?Math.ceil(5+guards.length*2+clamp(resistance*.42,-4,8)):0;
    let legalRelease=unit?Math.min(39,Math.max(0,(contest.engaged??contest.secured??tick)-started)+
      Math.ceil(7+(1-tacticsOf(side).pace)*8+clearance+(plan.stalled>1?3:0))):20+Math.floor((1-tacticsOf(side).pace)*8)+(cleaners.length<2?6:0);
    if(v9){
      // The race to arrive and to clear happens during presentation, not after it.
      // A single fisher is resolved above. Two square, bound defenders can drive.
      const pair=contest.formed&&guards.length===2&&guards.every(g=>g.skill.ruck>=8)&&
        (!contest.engaged||contest.counter||tick-contest.engaged<=4)&&guards.every(g=>g.down<=tick&&
        sign*(g.x-mark.x)>-.35&&Math.abs(g.y-mark.y)<1.5);
      if(pair){
        const force=group=>group.reduce((n,a)=>n+(a.skill.ruck+.38*a.profile.balance)*(1-a.load*.42),0);
        // Low, settled cleaners keep leverage. Late support can stop the drive.
        const reserve=friendly.filter(a=>!cleaners.includes(a)&&distance(a,mark)<3.5).length;
        const leverage=force(guards)-force(cleaners)-reserve*7-4.1+clamp((contest.firstClean-contest.engaged)*.8,-4,0);
        contest.counter=true;
        contest.shove=clamp((contest.shove??0)+clamp((leverage-1.25)*.035,-.16,.145),0,1.05);
        if(contest.shove>=.92&&tick-contest.engaged>=7){
          const won=closest(guards,mark);
          if(distance(won,mark)<1.45){
            for(const a of cleaners)a.checked=tick+5;
            recover(won,'COUNTER_RUCK');return;
          }
        }
      }
      const secure=(contest.secured??tick)-started;
      const pace=v13?clamp(tacticsOf(side).pace+(coaching?(orders[side].release-1)*.32:0)+(plan.urgent?.23:period===2&&clock>2100000&&scores[side]>scores[1-side]?-.22:0),0,1):tacticsOf(side).pace;
      const pressure=contest.counter?8:contest.formed?3:0;
      const contestTime=contest.formed?(contest.engaged-started)+clamp(4+Math.ceil(resistance*.32),3,10):0;
      legalRelease=Math.min(29,Math.max(Math.ceil((v15&&!contest.formed?5:6)+(1-pace)*4)+pressure,secure+3,contestTime));
      if(v12){
        const settled=clearGate(contest,cleaners,guards,sign,pace);
        if(settled<1&&past<29)legalRelease=Math.max(legalRelease,past+Math.ceil((1-settled)*6));
        if(!cleaners.length&&guards.length&&past>=12&&contest.hands)legalRelease=past;
      }
      // Present to the last foot. Keep the half out of the two cleaners.
      // A secured ball cannot roll forward again if cover arrives late.
      const present=contest.presentation=Math.max(contest.presentation??0,clamp((past-legalRelease+4)/4,0,1));
      const base=pitch(mark.x-sign*(1.62+(contest.shove??0)),mark.y);
      ball={x:mix(mark.x,base.x,present),y:base.y,z:0};
      if(past<legalRelease||distance(next,base)>1.3&&past<25)return;
    }else if(past<legalRelease||distance(next,mark)>2.5&&past<39)return;
    if(unit&&guards.length&&!cleaners.length){recover(guards[0],v9?'JACKAL':'COUNTER_RUCK');return;}
    if(!v9&&unit&&guards.length===2&&cleaners.length===2&&resistance>3&&past<=legalRelease+1&&
      guards.every(g=>distance(g,mark)<1.6)&&resistance>p.profile.balance*.7){
      recover(guards[0],'COUNTER_RUCK');return;
    }
    if(!waves&&guards.length>cleaners.length&&rand()<(intelligent?.23:.15)+.05*(guards.length-cleaners.length)){
      recover(guards[0],'COUNTER_RUCK');return;
    }
    const infringer=collective?available(defenders).find(a=>distance(a,mark)<3.5&&sign*(a.x-mark.x)<1.8):guards[0];
    if(unit&&contest.formed&&guards.length&&past===legalRelease&&
      guards.some(g=>sign*(g.x-mark.x)<.1&&Math.abs(g.y-mark.y)>1.3)){
      const offender=guards.find(g=>sign*(g.x-mark.x)<.1&&Math.abs(g.y-mark.y)>1.3);
      awardPenalty(offender,side,'RUCK_OFFSIDE');return;
    }
    if(!waves&&infringer&&rand()<.042){
      awardPenalty(infringer,side,'RUCK_OFFSIDE');return;
    }
    const outlet=v9?ball:mark;
    if(past>=65&&distance(next,outlet)>2.8){
      if(judgeAdvantage(mark,false,true))return;
      emit('STOPPAGE',null,{reason:'UNPLAYABLE',feedTeamId:teams[side]},[],mark,null);
      beginSetup('SCRUM',side,pitch(clamp(mark.x,5,95),clamp(mark.y,5,65)),150);
      return;
    }
    if(distance(next,outlet)>2.8){
      const nearestFriend=available(attackers).find(a=>distance(a,outlet)<=1.85&&(!v9||!friendly.includes(a)&&a.checked<=tick));
      if(!nearestFriend)return;
      releaseRuck(nearestFriend);return;
    }
    releaseRuck(next);
  }
  function releaseRuck(p){
    const side=p.side;
    if(collective){
      ruckSpeed=(tick-contest.started)*dt;
      if(waves)plan.wave.slow=ruckSpeed>4;
      for(const bound of [...contest.cleaners,...contest.guards]){
        if(bound!==p){bound.checked=tick+7;if(v9)bound.boundUntil=tick+3;}
      }
    }
    if(waves)plan.pick=contest.pick===p?p:null;
    emit('RUCK',side,{...(v9?{contest:contest.counter?'counter':contest.formed?'contested':'clean',counter:!!contest.counter}:{}),...(waves?{recycleMs:(tick-contest.started)*TICK_MS,pick:plan.pick===p}:{}),outcome:'RETAINED',retainedByTeamId:teams[side]},[p],v9?ball:mark);
    // The half must reach the mark. The pickup is resolved at that position.
    if(distance(p,v9?ball:mark)>1.3){
      mode='PICKUP';contest={p,mark};return;
    }
    open(p,{fromRuck:true});
  }
  function pickup(){
    const p=contest.p,side=p.side,sign=dir(side);
    attackTargets(side,mark);defensiveTargets(1-side,mark,true);
    const base=v9?ball:mark;
    send(p,pitch(base.x-sign*.65,base.y),.9);
    if(distance(p,base)<1.05){emit('PICKUP',side,{actorId:p.id},[p],p);open(p,{fromRuck:true});}
  }
  function playOn(offender,side,reason,where){
    const kind=['KNOCK_ON','FORWARD_PASS'].includes(reason)?'SCRUM':'PENALTY';
    const origin=spot(where);
    advantage={offender,side,kind,reason,origin,...(v7?{started:tick,phases:0,maxGain:0,kicked:false}:{})};
    emit('ADVANTAGE',side,{kind,reason,origin,outcome:'PLAY'},[offender],where);
  }
  function closeAdvantage(where,outcome,detail={}){
    const {offender,side,kind,reason,origin}=advantage;
    advantage=null;
    emit('ADVANTAGE',side,{kind,reason,origin,outcome,...detail},[offender],where);
  }
  function judgeAdvantage(p,free=false,stopped=false){
    if(!advantage)return false;
    const {offender,side,reason,kind,origin}=advantage;
    const gain=dir(side)*(p.x-origin.x);
    const outcome=advantageDecision(kind,gain,free,plan?.passers?.size>0,stopped,v7);
    if(outcome==='PLAY')return false;
    carry();
    closeAdvantage(p,outcome);
    if(outcome==='OVER')return false;
    // A recalled advantage can bypass beginSetup (kick at goal or touch).
    // The failed grounding no longer owns either the ball or a replay pose.
    if(v16)finish=null;
    carrier=null;flight=null;contest=null;mark=origin;
    if(v12&&reason==='FORWARD_PASS')forwardScrum(offender,origin);
    else if(kind==='SCRUM')knockOn(offender,origin,true);
    else awardPenalty(offender,side,reason);
    return true;
  }
  function recover(p,reason,location=ball){
    if(judgeAdvantage(location,false,true))return;
    const prior=possession;
    lastTouch=prior;
    emit('TURNOVER',p.side,{fromTeamId:teams[prior],toTeamId:teams[p.side],reason},[p],location,p.side);
    open(p,{newPossession:true,source:'TURNOVER'});
  }
  function forwardScrum(p,origin){
    emit('STOPPAGE',null,{reason:'FORWARD_PASS',offenderId:p.id},[p],origin,null);
    beginSetup('SCRUM',1-p.side,pitch(clamp(origin.x,5,95),clamp(origin.y,5,65)),135);
  }
  function knockOn(p,fumble=ball,recall=false){
    if(v14&&!recall&&progress(fumble.x,dir(p.side))>=100){stopGoal('KNOCK_ON',fumble,p);return}
    if(!recall&&laws){
      if(judgeAdvantage(fumble,false,true))return;
      const catcher=closest(own(1-p.side).filter(d=>!d.offside&&d.checked<=tick&&d.down<=tick),fumble);
      if(catcher&&distance(catcher,fumble)<(v7?2.6:1.5)&&possession===p.side){
        if(v7){p.checked=tick+6;p.reaction='WRONG';}
        recover(catcher,'LOOSE_BALL',fumble);
        playOn(p,catcher.side,'KNOCK_ON',fumble);return;
      }
    }
    emit('STOPPAGE',null,{reason:'KNOCK_ON',offenderId:p.id},[p],fumble,null);
    beginSetup('SCRUM',1-p.side,pitch(clamp(fumble.x,5,95),clamp(fumble.y,5,65)),135);
  }

  function launchKick(p,kind,to,intent=null){
    if(kind!=='PENALTY')carry();
    const wind=weather();
    if(v12){
      const duration=kind==='BOX'?4:kind==='RESTART'?3.65:intent==='CHIP'?2:intent==='GRUBBER'?.5:3;
      const factor=.066*duration**2;
      const scatter=(1.1-p.skill.kicking/24+p.load)* (intent==='CHIP'?5:kind==='PENALTY'?6:v13&&kind==='RESTART'?4.6:1.4);
      const dx=wind.x*factor+(rand()+rand()-1)*scatter;
      const dy=wind.y*factor+(rand()+rand()-1)*scatter;
      const depth=progress(p.x,dir(p.side));
      const min=!v13&&kind==='RESTART'&&Math.abs(depth-50)<1?60.2:depth;
      to=point(into(p.side,clamp(progress(to.x+dx,dir(p.side)),min,Math.max(depth,v14?111:99.7))),to.y+dy);
    }
    const from=spot(p),side=p.side,sign=dir(side),edge=to.y<=0?0:to.y>=70?70:null;
    const distanceToLand=distance(from,to);
    const duration=coaching&&kind==='TERRITORY'&&intent==='CONTEST'?3.95:v12&&intent==='CHIP'?clamp(1.85+distanceToLand*.025+(rand()-.5)*.65,2,2.75):
      v12&&kind==='RESTART'?intent==='DEEP'?3.15:intent==='HANG'?4.15:3.65:
      intent==='CHIP'||intent==='GRUBBER'?2:laws?clamp(kind==='BOX'?3.45+distanceToLand*.03:kind==='RESTART'?3.7:
      1.46+distanceToLand/(18+p.skill.kicking*.32)+p.load*.3,2,4.45):
      kind==='BOX'?3.2+distanceToLand*.045:2.1+distanceToLand*.058;
    const direct=collective&&kind==='TERRITORY'&&intent==='EXIT'&&canClear&&progress(from.x,sign)<=22;
    const missedBounce=unit&&edge!==null&&!direct&&kind==='TERRITORY'&&
      rand()<clamp((18-p.skill.kicking)*.018+p.load*.19,.025,.4);
    const indirect=kind==='TERRITORY'&&edge!==null&&!direct&&!missedBounce;
    const rate=edge===null?1:v14&&edge===from.y?0:(edge-from.y)/(to.y-from.y);
    const exit=spot(point(mix(from.x,to.x,rate),edge??to.y));
    const bounce=indirect?spot(point(mix(from.x,exit.x,waves?.86:.77),mix(from.y,exit.y,waves?.85:.80))):null;
    // Positions are stored in centimetres. A bounce 4.5 mm inside
    // touch rounds onto the line, which is out, not an in-field bounce.
    if(v14&&bounce)bounce.y=clamp(bounce.y,.01,69.99);
    const land=bounce??exit;
    const ticks=Math.ceil((intelligent?Math.min(duration,6.4):duration)/dt);
    const eligible=allowed5022&&kind==='TERRITORY';
    const offside=own(side).filter(q=>q!==p&&(kickOffside(q,p,sign)||q.retreat));
    const type=kind==='BOX'?'BOX_KICK':'KICK';
    const kickInfo=v11?classifyKick({kind,intent,from,land}):null;
    if(v12&&kickInfo.kickStyle==='TERRITORY')kickInfo.spinType='TUMBLE';
    emit(type,side,{actorId:p.id,kind,...(wind?{weather:wind}:{}),...(intent?{intent}:{}),...(kickInfo?{kickStyle:kickInfo.kickStyle,spinType:kickInfo.spinType}:{}),from,to:exit,land,bounce,airMs:ticks*TICK_MS,eligible,
      metersDelta:axis(exit.x-from.x),line:offside.map(q=>({id:q.id,x:axis(q.x),retreating:!!q.retreat}))},[p],from);
    if(plan?.drill?.kind===6){plan.drill.step.kicked=events.length-1;stepDone()}
    endMove('Patada libre');
    if(collective)plan=null;
    lastTouch=side;
    const grubber3d=v11&&intent==='GRUBBER'?createBall3D({
      x:from.x,y:from.y,z:.45,
      vx:(land.x-from.x)/(ticks*dt)*1.12,vy:(land.y-from.y)/(ticks*dt)*1.12,vz:2.4,
      spinType:'TUMBLE',state:'KICK',seed:tick+p.slot*31
    }):null;
    flight={kind:'KICK',wind,organised:v12&&kind==='RESTART',from,land,exit,bounce,side,kicker:p,start:tick,end:tick+ticks,peak:kickInfo?kickInfo.peak:kind==='BOX'?12:kind==='RESTART'?10:13,
      offside:new Set(offside),tenMetres:new Set(offside.filter(q=>sign*(land.x-q.x)<10)),releasedAt:new Map(),touch:edge!==null,eligible,style:kind,
      ...(kickInfo?{kickStyle:kickInfo.kickStyle,spinType:kickInfo.spinType,intent,ball3d:grubber3d}:{})};
    if(v13&&kind==='RESTART'){
      flight.restartKind=restart.kind;
      // Let an obviously short kick drop. A marginal one can still be taken.
      const depth=progress(land.x,sign);
      flight.leaveShort=!flight.touch&&restartFault(restart.kind,depth)&&
        depth<59.4&&['KICKOFF','SCORE_RESTART'].includes(restart.kind);
    }
    if(v12&&!flight.touch&&!grubber3d){
      // Aim at the descending ball, not its shadow at the end of flight.
      const T=ticks*dt;
      const u=.5+Math.sqrt(Math.max(0,.25-2.15/(4.905*T*T)));
      flight.window={x:mix(from.x,land.x,u),y:mix(from.y,land.y,u),u};
    }
    if(v14){
      flight.origin={action:kind==='RESTART'?'RESTART':'KICK',side,player:p.id,from,kind};
      flight.release=events.at(-1);
      if(edge!==null&&!bounce&&!grubber3d)flight.land=to;
    }
    for(const q of offside)q.offside=true;
    if(kind==='PENALTY')flight.penalty=true;
    carrier=null;mode='FLIGHT';
  }
  function chase(f){
    const side=f.side,sign=dir(side),chasePoint=v12&&f.loose?ball:f.window??f.land;
    if(unit)kickShape(v12?{...f,land:chasePoint,chase:orders[side]?.chase}:f,own(side),own(1-side),sign,tick,send);
    else {attackTargets(1-side,chasePoint);defensiveTargets(side,chasePoint,true);}
    if(v11){
      // Assign support once. Recomputing y = .72*y + .28*land.y every tick
      // had collapsed the whole receiving side onto the catch.
      if(!f.cover){
        const backs=own(1-side).filter(a=>a.down<=tick&&!a.offside)
          .sort((a,b)=>distance(a,chasePoint)/a.speed-distance(b,chasePoint)/b.speed);
        const rest=backs.slice(3).sort((a,b)=>a.y-b.y);
        f.cover=backs.slice(0,3).map((a,i)=>[a,i?3.2:0,i?clamp(chasePoint.y+(i===1?-4:4),1,69):chasePoint.y]);
        rest.forEach((a,i)=>f.cover.push([a,a.slot===15?14:a.slot>9?8+i%3*1.6:4+i%3,
          3+(i+.5)*64/rest.length]));
      }
      for(const [a,depth,y] of f.cover)send(a,pitch(chasePoint.x+sign*depth,y),depth?.79:1);
    }
    if(v12&&f.intent==='CHIP'&&!f.loose&&tick-f.start<=2){
      // Plant and follow through before resuming a sprint. The covering
      // defender can already be moving while the kicker regains balance.
      send(f.kicker,pitch(f.from.x+sign*1.4,f.from.y),.43);
    }
    const legal=own(side).filter(p=>!f.offside.has(p));
    const first=nearest(legal,chasePoint).slice(0,3);
    if(!unit)for(const p of first)send(p,pitch(chasePoint.x-sign*.25,clamp(chasePoint.y+(p.y-chasePoint.y)*.12,1,69)),1);
    for(const p of f.offside){
      const atKick=f.tenMetres.has(p);
      const ten=atKick||sign*(f.land.x-p.x)<10;
      const behind=!p.retreat&&legal.some(q=>sign*(q.x-p.x)>.07);
      const retreat=behind&&(!ten||sign*(p.x-f.land.x)<=-10);
      if(retreat){f.offside.delete(p);f.releasedAt.set(p.id,{tick,x:axis(p.x),by:legal.filter(q=>sign*(q.x-p.x)>.07).map(q=>({id:q.id,x:axis(q.x)}))[0]});p.offside=false;}
      else send(p,pitch(kickRetreat(f,sign),p.y),.90);
    }
    if(f.leaveShort&&!f.reached)for(const p of own(1-side)){
      if(distance(p,chasePoint)<9)send(p,pitch(into(1-side,38),p.y),.64);
    }
    if(v14&&!f.leaveShort){
      const target=f.loose?ball:f.window??f.land;
      for(const side of [0,1]){
        const player=closest(own(side).filter(p=>p.down<=tick&&!p.offside&&!f.offside.has(p)),target);
        if(!player)continue;
        const look=f.loose?clamp(.1+player.profile.decisions*.029-player.load*.22,.08,.64):0;
        send(player,physical(target.x+(f.ball3d?.vx??0)*look,clamp(target.y+(f.ball3d?.vy??0)*look,.25,69.75)),1);
      }
    }
    if(unit)return;
    const receivers=nearest(own(1-side).filter(p=>p.down<=tick),chasePoint);
    for(const [i,p] of receivers.slice(0,3).entries()){
      const offset=i===0?0:i===1?-2.5:3.5;
      send(p,pitch(chasePoint.x+sign*offset,chasePoint.y+(p.y<chasePoint.y?-1:1)*Math.abs(offset)),i===0?1:.86);
    }
  }
  function tryQuick(side,lineX,pair){
    if(!pair||clock===HALF_MS)return false;
    const {thrower,receiver}=pair;
    const edge=spot(ball);
    restart={kind:'QUICK_THROW',side,where:edge,lineX,thrower,receiver,at:tick+20};
    mode='QUICK';flight=null;contest=null;carrier=null;
    mark=edge;
    for(const p of players){p.retreat=null;p.offside=false;}
    return true;
  }
  function quickThrow(){
    const {thrower,receiver,side,where,lineX,at}=restart;
    const inward=where.y===0?1:-1;
    const destination=point(where.x,where.y-inward*.55);
    send(thrower,destination,.95);
    send(receiver,receiver,0);
    for(const d of own(1-side))send(d,pitch(receiver.x+dir(side)*5,d.y),.57);
    const pair=quickPair(lineX,where,dir(side),[thrower,receiver],own(1-side),tick);
    if(tick>=at||!pair||pair.thrower!==thrower){
      beginSetup('LINEOUT',side,point(lineX,where.y+inward));return;
    }
    if(distance(thrower,destination)>.28)return;
    thrower.vx=thrower.vy=0;
    restart.ready??=tick+3;
    ball={...where,z:1.7};
    if(tick<restart.ready)return;
    const to=spot(receiver),frames=Math.ceil((.15+distance(where,to)/23)/dt);
    emit('QUICK_THROW',side,{actorId:thrower.id,targetId:receiver.id,from:where,to,lineX,
      feetY:axis(thrower.y),airMs:frames*TICK_MS,delivery:'HANDS'},[thrower,receiver],where,null);
    flight={kind:'PASS',source:'QUICK_THROW',quick:true,setPiece:true,from:where,land:to,
      kicker:thrower,receiver,side,orig:null,start:tick,end:tick+frames,peak:1.05};
    mode='FLIGHT';
  }
  function failedRestart(f,reason){
    const side=1-f.side,sign=dir(f.side),kind=f.restartKind;
    const line=kind==='GOAL_DROP'?5:kind==='DROP_22'?22:50;
    const x=into(f.side,line);
    const lineX=clamp(into(f.side,Math.min(line,progress(ball.x,sign))),5,95);
    const pair=reason==='RESTART_TOUCH'?quickPair(lineX,ball,-sign,own(side),own(f.side),tick):null;
    const power=s=>own(s).filter(p=>p.slot<=3).reduce((n,p)=>n+p.skill.ruck*(1-p.load*.4),0);
    const tactic=tacticsOf(side);
    const choice=restartOption(reason,power(side)-power(f.side),tactic.pace,tactic.width,pair&&clock<HALF_MS);
    emit('RESTART_FAULT',side,{reason,choice,kind,lineX,kickerId:f.kicker.id},[f.kicker],ball,null);
    if(choice==='QUICK_THROW'&&tryQuick(side,lineX,pair))return;
    if(choice==='LINEOUT')beginSetup('LINEOUT',side,point(lineX,ball.y===0?1:69));
    else if(choice==='RETAKE')beginSetup(line===50?'SCORE_RESTART':kind,f.side,
      point(into(f.side,kind==='GOAL_DROP'?0:line),f.from.y),30);
    else beginSetup('SCRUM',side,point(x,line===50?35:clamp(f.from.y,15,55)));
    restart.protected=true;
  }
  function advanceFlight(){
    const f=flight,ratio=clamp((tick-f.start)/(f.end-f.start),0,1);
    if(f.kind==='KICK')chase(f);
    if(v10&&f.kind==='POSTS'&&f.attempt.kind!=='CONVERSION'){
      // A missed low kick can be fielded on the goal line. Move cover
      // before the ball arrives, without looking at the resolved outcome.
      const point=pitch(f.land.x,mix(35,f.land.y,ratio));
      const back=closest(own(1-f.side).filter(p=>p.down<=tick),point);
      if(back)send(back,point,.93);
    }
    if(v10&&f.kind==='POSTS'&&tick-f.start<=4){
      send(f.kicker,pitch(f.from.x+dir(f.side)*2.3,f.from.y+(35-f.from.y)*.1),.55);
    }
    if(unit&&f.setPiece){
      for(const player of players)send(player,player,0);
      if(f.source==='SCRUM'){
        const sign=dir(f.receiver.side),nine=bySlot(f.receiver.side,9);
        if(v9){
          // Follow the ball down the channel, round the flank, then square up
          // behind the eighth man's feet before deciding who will lift.
          const round=ratio<.35;
          send(nine,pitch(f.land.x-sign*(round?.46:.94),f.land.y+(round?3.12:.12)),.84);
        }else send(nine,pitch(f.land.x-sign*1.65,f.land.y+3.1),.65);
      }
    }else if(f.kind==='PASS'){
      attackTargets(f.side,f.land);
      // The defence can read the ball and receiver, never the exact catch
      // before release. Recognition improves as the ball crosses the line.
      if(collective&&!f.setPiece){
        const anticipation=ratio+.24*ratio*(1-ratio);
        defensiveTargets(1-f.side,point(mix(f.from.x,f.land.x,anticipation),mix(f.from.y,f.land.y,anticipation)));
      }else defensiveTargets(1-f.side,f.land);
      if(collective&&!f.setPiece){
        const loop=waves&&plan.wave.returns.get(f.kicker);
        const through=loop?pitch(f.land.x+dir(f.side)*3.7,loop.inside):
          pitch(f.land.x+dir(f.side)*5.4,f.land.y+f.receiver.vy*.38);
        const distributor=waves&&plan.roles.get(f.receiver)?.job==='pivot'&&tacticsOf(f.side).width>.46;
        if(f.through)send(f.receiver,f.through,.78);
        else send(f.receiver,through,distributor?.62:.98);
      }else send(f.receiver,f.land,.98);
    }
    const bounce=f.bounce||f.loose;
    const arc=bounce?(laws?Math.round(.77*(f.end-f.start))/(f.end-f.start):.77):1;
    const from=ratio>arc?f.land:f.from,to=ratio>arc?(f.exit??f.land):f.land;
    const travel=ratio>arc?(ratio-arc)/(1-arc):ratio/arc;
    const seconds=(f.end-f.start)*dt*(ratio>arc?1-arc:arc);
    const peak=laws&&f.kind==='KICK'?9.81*seconds*seconds/8:ratio>arc?(f.loose?.85:1.55):f.peak;
    if(v11&&f.ball3d){
      const stepRes=stepBall3D(f.ball3d,dt,{world:v14,weather:f.wind,players:players.filter(p=>(!v13||!p.absent&&!p.offside)&&p.down<=tick&&!f.offside?.has(p)),ignoreIds:tick-f.start<2?new Set([f.kicker.id]):null});
      ball=v14?{x:f.ball3d.x,y:f.ball3d.y,z:f.ball3d.z}:{x:clamp(f.ball3d.x,.1,99.9),y:clamp(f.ball3d.y,.1,69.9),z:f.ball3d.z};
      if(v14&&checkBall(f))return;
      if(stepRes.playerHit&&ratio>=.25){
        const hitP=stepRes.playerHit.player;
        if(v13&&advantage?.kicked&&judgeAdvantage(ball,hitP.side===f.side,hitP.side!==f.side))return;
        emit('HIGH_BALL',hitP.side,{kickingTeamId:teams[f.side],winnerId:hitP.id,contenderId:null,
          outcome:hitP.side===f.side?'REGAINED':'RECEIVED',cleared:f.releasedAt.get(hitP.id)??null,contenderClearance:null},
          [hitP],ball,hitP.side);
        completeKick(hitP,f);return;
      }
    }else{
      ball={x:mix(from.x,to.x,travel),y:mix(from.y,to.y,travel),
        z:Math.max(0,4*peak*travel*(1-travel)+(f.kind==='PASS'?.9:0))};
    }
    if(v12&&f.kind==='KICK'&&!f.ball3d){
      // Endpoint includes accumulated drift. Apply a quadratic displacement
      // instead of adding the whole crosswind at the instant of release.
      const bend=.066*seconds**2*travel*(travel-1);
      ball.x=clamp(ball.x+f.wind.x*bend,v14?-30:0,v14?130:100);
      ball.y=clamp(ball.y+f.wind.y*bend,v14?-24:0,v14?94:70);
    }
    if(v14&&f.kind==='KICK'&&!f.ball3d){
      if(checkBall(f))return;
      if(f.bounce&&ratio>=arc){
        ball={...f.land,z:0};
        const t=Math.max(.2,(f.end-f.start)*dt*arc);
        f.ball3d=createBall3D({...ball,vx:(ball.x-f.from.x)/t,vy:(ball.y-f.from.y)/t,vz:-4.905*t,spin:t*14,spinType:f.spinType});
        mode='LOOSE';flight={...f,from:spot(ball),loose:true,start:tick,expires:tick+22};return;
      }
    }
    if(f.restartKind&&!f.ball3d){
      const depth=progress(ball.x,dir(f.side));
      const reason=restartFault(f.restartKind,depth,{touch:f.touch&&ratio===1,reached:f.reached});
      if(!reason)f.reached=true;
      if(reason==='RESTART_TOUCH'){
        ball={...f.exit,z:0};failedRestart(f,reason);return;
      }
      if(reason==='RESTART_SHORT'&&!f.touch&&ratio===1){
        const rival=closest(own(1-f.side).filter(p=>p.down<=tick&&p.checked<=tick),ball);
        if(f.leaveShort||!rival||distance(rival,ball)>1.25){failedRestart(f,reason);return;}
        emit('HIGH_BALL',rival.side,{winnerId:rival.id,kickingTeamId:teams[f.side],outcome:'RECEIVED',
          cleared:null,contenderClearance:null},[rival],ball,rival.side);
        completeKick(rival,f);return;
      }
    }
    if(v13&&f.kind==='KICK'&&!f.ball3d&&tick===f.start+1&&['TERRITORY','BOX'].includes(f.style)){
      const hit=chargeDown(f.from,ball,own(1-f.side),dir(f.side),tick);
      if(hit){
        const {x,y,z,d}=hit;
        const vx=-(ball.x-f.from.x)*2.2+d.vx*.24,vy=-(ball.y-f.from.y)*1.15+d.vy*.28;
        ball={x,y,z};
        emit('CHARGE_DOWN',d.side,{actorId:d.id,kickerId:f.kicker.id,height:axis(z)},[d],ball);
        for(const p of f.offside)if(!p.retreat){p.offside=false;f.offside.delete(p);}
        f.tenMetres.clear();
        f.ball3d=createBall3D({x,y,z,vx,vy,vz:1.6-z,spinType:'WOBBLE',state:'LOOSE',seed:tick});
        f.loose=true;f.deflect='CHARGE_DOWN';f.hand=d;f.handTick=tick;f.handHeight=axis(z);
        f.start=tick;f.expires=tick+22;mode='LOOSE';return;
      }
    }
    if(v12&&f.kind==='PASS'&&!f.setPiece&&f.end-f.start>=4){
      const drift=.046*(ratio*seconds)**2,w=f.wind;
      ball.x=clamp(ball.x+w.x*drift,v14?-10:0,v14?110:100);ball.y=clamp(ball.y+w.y*drift,0,70);
    }
    if(v14&&f.kind==='PASS'&&!f.setPiece)noteEntry(ball,{side:f.side,action:'PASS',player:f.kicker.id,from:spot(f.from)});
    if(f.quick)ball.z=mix(1.8,1.1,travel)+4*f.peak*travel*(1-travel);
    if(f.call)ball.z=(v14?2.12+travel*.82:2+travel*.94)+4*f.peak*travel*(1-travel);
    if(unit&&f.source==='SCRUM'&&f.setPiece){
      const out=clamp((ratio-.24)/.76,0,1);
      ball={x:mix(mark.x,f.land.x,out),y:mix(f.from.y,f.land.y,Math.min(1,ratio/.24)),z:.11};
    }
    if(f.kind==='POSTS'){
      if(laws){
        ball=flightPoint(f.shot,f.from,(tick-f.start)*dt);
        if(v13&&f.attempt.kind==='DROP'&&tick===f.start+1){
          const hit=chargeDown(f.from,ball,own(1-f.side),dir(f.side),tick);
          if(hit){
            const {d,x,y,z}=hit;
            const v=f.shot.velocity;
            ball={x,y,z};
            emit('DROP_ATTEMPT',f.side,{...f.attempt,success:false,impact:'BLOCK',chargeId:d.id,
              airMs:TICK_MS,to:spot(ball),height:axis(z)},[f.kicker,d],ball,f.side);
            // Keep the actual charge point and deflected impulse. Ball still live.
            flight={kind:'REBOUND',from:spot(ball),land:spot(ball),side:f.side,start:tick,expires:tick+22,
              loose:true,orig:f.side,ball3d:createBall3D({x,y,z,vx:-v.x*.44+d.vx*.24,
                vy:-v.y*.23+d.vy*.28,vz:1.6-z,spinType:'WOBBLE',state:'LOOSE',seed:tick})};
            mode='LOOSE';return;
          }
        }
        if(ratio===1)resolvePosts(f);
        return;
      }
      ball.z=4*f.peak*ratio*(1-ratio)+mix(f.from.z??0,f.land.z??0,ratio);
      if(ratio===1)resolvePosts(f);
      return;
    }
    if(f.kind==='PASS'){
      const rivals=nearest(defenders.filter(p=>p.side!==f.side&&p.down<=tick&&p.checked<=tick&&!p.offside),ball);
      const rival=rivals[0];
      const interceptReach=v11&&f.errant?1.2:1.05;
      if(f.forward){
        if(rival&&distance(rival,ball)<1.05&&ball.z<2&&ratio>.3){
          if(judgeAdvantage(ball,false,true))return;
          recover(rival,'INTERCEPTION');
          playOn(f.kicker,rival.side,'FORWARD_PASS',f.from);return;
        }
        if(ratio>=1&&!judgeAdvantage(ball,false,true))forwardScrum(f.kicker,f.from);
        return;
      }
      if(!f.setPiece&&ratio>=.32&&rival&&distance(rival,ball)<=interceptReach&&
        (ratio<.94||distance(rival,ball)<distance(f.receiver,ball))&&rand()<.23+rival.skill.defense*.012+(v11&&f.errant?.08:0)){
        if(laws){
          const reach=distance(rival,ball);
          const balance=rival.profile.balance-rival.load*6;
          const grasp=clamp(.68+(rival.skill.passing+balance-20)*.026-reach*.2,.25,.94);
          if(rand()>grasp){
            const slap=reach>.89&&rival.profile.decisions<10&&rival.profile.flair>12&&Math.abs(rival.vy)>2;
            rival.checked=tick+5;rival.reaction=slap?'WRONG':'MISS';
            if(slap){
              mark=spot(ball);flight=null;
              awardPenalty(rival,f.side,'DELIBERATE_KNOCK');return;
            }
            if(reach<.72){knockOn(rival);return;}
            // The defender committed but missed the line of the pass.
          }else{recover(rival,'INTERCEPTION');return;}
        }else{recover(rival,'INTERCEPTION');return;}
      }
      if(ratio<1)return;
      if(v14&&f.call)landing={start:tick,call:f.call};
      if(v14&&f.call?.crooked){
        const edge=point(restart.where.x,restart.where.y<35?15:55);
        emit('STOPPAGE',null,{reason:'NOT_STRAIGHT',offenderId:f.kicker.id},[f.kicker],ball,null);
        beginSetup('SCRUM',1-f.side,edge,135);return;
      }
      const receiver=f.receiver,gap=distance(receiver,ball),pressure=rival?distance(rival,receiver):10;
      const errantRisk=v11&&f.errant?.09:0;
      if(gap>1.75||(!f.setPiece&&rand()<clamp(.024+errantRisk+(12-receiver.skill.passing)*.006+(pressure<2?.065:0),.005,v11?.22:.12))){
        if(!v12&&v7&&!f.setPiece&&(v11?(!passReleaseLegal(f.from,ball,dir(f.side),f.kicker.skill.passing,f.carrierVx??0,(f.end-f.start)*dt,true)||
          (gap>1.85&&pressure<2.1&&dir(f.side)*(ball.x-f.from.x)>.15&&rand()<.28)):
          (gap>1.75&&pressure<2.2&&rand()<.32))){
          if(judgeAdvantage(ball,false,true))return;
          emit('STOPPAGE',null,{reason:'FORWARD_PASS',offenderId:f.kicker.id},[f.kicker],ball,null);
          beginSetup('SCRUM',1-f.side,pitch(clamp(ball.x,5,95),clamp(ball.y,5,65)),135);return;
        }
        // A forward spill goes to a scrum. A lateral spill stays playable.
        emit('HANDLING_ERROR',receiver.side,{receiverId:receiver.id,underPressure:pressure<3},[receiver],ball);
        if(v12&&!f.setPiece){
          const sign=dir(receiver.side);
          const vx=receiver.vx*.34+(rand()-.52)*5.5;
          const origin=spot(ball);
          const body=createBall3D({...ball,vx,vy:receiver.vy*.3+(rand()-.5)*5,vz:.45,spinType:'WOBBLE'});
          receiver.checked=tick+3;receiver.reaction='WRONG';
          mode='LOOSE';flight={...f,start:tick,expires:tick+16,from:origin,land:origin,ball3d:body,
            spill:sign*vx>0?receiver:null};
          return;
        }
        if(f.setPiece||gap<2.6&&rand()<.66){knockOn(receiver);return;}
        ball.z=0;
        mode='LOOSE';flight={...f,from:spot(ball),land:pitch(ball.x+(rand()-.5)*3,ball.y+(rand()-.5)*4),start:tick,expires:tick+20};
        return;
      }
      // Set piece winner can be an opponent of the thrower. Feed and recovery
      // preserve the active players and the actual ball position.
      if(v9&&f.source==='SCRUM'){
        const side=receiver.side,nine=bySlot(side,9),sign=dir(side),way=receiver.y<35?1:-1;
        const cover=own(1-side).filter(a=>a.slot>8&&distance(a,receiver)<8).length;
        const close=progress(receiver.x,sign)>85;
        const pick=nine===receiver||distance(nine,receiver)>1.45||
          !f.stage?.m&&rand()<clamp((orders[side]?.scrum===3?.4:orders[side]?.scrum===4?-.3:0)+.06+tacticsOf(side).carryBias*.36+(close?.32:0)-cover*.065,.04,.66);
        emit('RECEPTION',side,{receiverId:receiver.id,from:f.kicker.id,exit:pick?'EIGHT_PICK':'HALF_BASE'},[receiver],ball,side);
        if(!pick)emit('PICKUP',side,{actorId:nine.id,outcome:'BASE'},[nine],nine);
        open(pick?receiver:nine,{newPossession:true,source:'SCRUM',stage:f.stage});
        plan.base=pick?receiver:nine;
        plan.eight=pick;
        plan.insideRoom=!own(1-side).some(d=>d.slot>=9&&way*(d.y-receiver.y)<-1&&distance(d,receiver)<8);
        plan.releaseSide=way;
        ready=tick+(orders[side]?.scrum===2?1:pick?4:2);
        return;
      }
      if(v11&&f.source==='LINEOUT'&&f.call&&rand()<f.call.scrappy){
        if(f.call.contest&&rand()<.42){
          emit('HANDLING_ERROR',receiver.side,{receiverId:receiver.id,underPressure:true},[receiver],ball);
          if(rand()<.55){knockOn(receiver);return;}
          ball.z=.35;
          mode='LOOSE';flight={...f,from:spot(ball),land:pitch(ball.x-dir(receiver.side)*2.2,ball.y+(rand()-.5)*4),start:tick,expires:tick+16};
          return;
        }
        f.call.scrappyBall=true;
      }
      emit('RECEPTION',receiver.side,{receiverId:receiver.id,from:f.kicker.id,...(v11&&f.call?.scrappyBall?{scrappy:true}:{})},[receiver],ball,receiver.side);
      if(plan?.drill?.pending){
        if(plan.drill.pending===receiver){
          plan.drill.step.received=events.length-1;
          plan.record.delivered=true;
          stepDone();
        }else endMove('Recepción distinta');
      }
      if(plan?.record?.sent!=null&&events[plan.record.sent]?.payload.targetId===receiver.id&&
        events.at(-2)===events[plan.record.sent])plan.record.delivered=true;
      open(receiver,{newPossession:f.orig!==receiver.side,source:f.source,stage:f.stage});
      if(f.quick){
        canClear=progress(restart.lineX,dir(receiver.side))<=22;
        allowed5022=progress(restart.lineX,dir(receiver.side))<50;
      }
      if(unit&&f.source==='LINEOUT'){
        // On clean ball the jumper can tap straight down to the scrum half.
        if(!plan?.drill?.stage)lineDecision(receiver,f.call);
        else if(plan.drill.awaitNine&&!f.call?.scrappyBall)feedNine(receiver,plan.drill);
      }

      return;
    }
    if(waves&&f.touch&&f.bounce&&ratio>=.75&&ratio<1&&ball.z<1.95){
      const cover=closest(own(1-f.side).filter(d=>d.down<=tick&&d.checked<=tick),ball);
      if(cover&&distance(cover,ball)<1.5){
        if(v7&&advantage?.kicked&&advantage.side===f.side){
          const gained=dir(f.side)*(ball.x-advantage.origin.x)>=24;
          if(judgeAdvantage(ball,gained,!gained))return;
        }
        emit('HIGH_BALL',cover.side,{winnerId:cover.id,kickingTeamId:teams[f.side],outcome:'RECEIVED',cleared:null,contenderClearance:null},[cover],ball,cover.side);
        completeKick(cover,f);return;
      }
    }
    if(!v14&&f.touch&&ratio>=1){
      ball={...f.exit,z:0};
      const fifty=fiftyTwentyTwo(f.from,f.exit,dir(f.side),{bounced:!!f.bounce,eligible:f.eligible});
      if(v7&&advantage?.kicked&&advantage.side===f.side){
        const gained=fifty||dir(f.side)*(f.exit.x-advantage.origin.x)>=18;
        if(judgeAdvantage(f.exit,gained,!gained))return;
      }
      const side=f.penalty||fifty?f.side:1-f.side;
      const touch=unit?touchMark(f.from,f.exit,dir(f.side),!!f.bounce,canClear,f.penalty):null;
      emit('KICK_TOUCH',f.side,{...(unit?{lineX:touch.x,noGain:touch.noGain,clear:canClear}:{}),fifty,feedTeamId:teams[side],kickerId:f.kicker.id},[f.kicker],ball,null);
      if(v13&&!f.penalty&&!fifty&&tryQuick(side,touch.x,quickPair(touch.x,ball,dir(side),own(side),own(1-side),tick)))return;
      beginSetup('LINEOUT',side,point(touch?.x??clamp(ball.x,5,95),ball.y===0?1:69),115);
      restart.protected=!!f.penalty&&!f.bounce;return;
    }
    if(v12&&!f.ball3d){
      if(ratio<.72)return;
      if(f.window&&tick===f.end-1&&f.window.u>=ratio-.055){
        ball={x:f.window.x,y:f.window.y,z:2.15};
      }
      if(ball.z>3)return;
      const eligible=players.filter(p=>!f.offside.has(p)&&(!v13||!p.absent&&!p.offside&&p.down<=tick&&p.checked<=tick));
      const options=(ratio===1?[]:eligible).filter(p=>!f.restartKind||f.reached||!f.leaveShort&&p.side!==f.side).map(p=>aerialRead(p,ball,tick)).filter(Boolean)
        .sort((a,b)=>b.quality-a.quality);
      const best=options[0],other=options.find(o=>o.p.side!==best.p.side);
      if(best){
        const winner=other&&other.quality+rand()*.48>best.quality+.23?other:best;
        const loser=winner===best?other:best;
        const clean=winner.quality-(other?.18:0)-Math.abs(f.wind.y)*.012;
        const mate=closest(own(winner.p.side).filter(q=>q!==winner.p&&!q.offside&&q.down<=tick&&
          dir(q.side)*(q.x-ball.x)<0&&distance(q,ball)<5),ball);
        const passBack=mate&&Math.abs(mate.y-ball.y)<3.5&&
          !eligible.some(d=>d.side!==winner.p.side&&distance(d,mate)<2.25);
        const tap=passBack&&other&&ball.z>1.15&&clean<.72&&winner.p.profile.decisions>10;
        if(!tap&&clean>rand()*.49){
          const won=winner.p,rival=loser?.p;
          if(advantage?.kicked&&advantage.side===f.side){
            const gained=won.side===f.side||dir(f.side)*(ball.x-advantage.origin.x)>=24;
            if(judgeAdvantage(ball,gained,!gained))return;
          }
          emit('HIGH_BALL',won.side,{kickingTeamId:teams[f.side],winnerId:won.id,contenderId:rival?.id??null,
            outcome:won.side===f.side?'REGAINED':'RECEIVED',cleared:f.releasedAt.get(won.id)??null,
            contenderClearance:f.releasedAt.get(rival?.id)??null,aerial:ball.z>1.85?'JUMP':'TAKE',height:axis(ball.z)},[won],ball,won.side);
          completeKick(won,f);return;
        }
        f.deflect=tap?'TAP_BACK':'SPILL';f.hand=winner.p;f.handTick=tick;f.handHeight=axis(ball.z);
        const speed=tap?1.6:.58;
        f.ball3d=createBall3D({...ball,vx:tap?(mate.x-ball.x)*speed:-dir(winner.p.side)*1.7,
          vy:tap?(mate.y-ball.y)*speed:winner.p.vy*.6,vz:tap?1.75:.4,spinType:'WOBBLE'});
        winner.p.checked=tick+3;
      }else if(ratio<1)return;
      if(!f.ball3d){
        const duration=(f.end-f.start)*dt;
        f.ball3d=createBall3D({...ball,vx:(ball.x-f.from.x)/duration,vy:(ball.y-f.from.y)/duration,
          vz:-4.905*duration,spin:duration*(f.spinType==='SPIRAL'?26:13),spinType:f.spinType});
      }
      mode='LOOSE';flight={...f,loose:true,from:spot(ball),start:tick,expires:tick+18};
      return;
    }
    if(ratio<.82||ball.z>2.6)return;
    const all=nearest(players.filter(p=>!p.absent&&p.down<=tick&&!f.offside.has(p)),ball);
    const first=all[0],rival=all.find(p=>p.side!==first.side);
    const threshold=ratio>=1?1.85:1.35;
    if(distance(first,ball)>threshold&&ratio<1)return;
    if(distance(first,ball)>threshold){
      const toward=dir(f.side);
      mode='LOOSE';
      flight={...f,from:spot(ball),land:pitch(ball.x+toward*(4+rand()*4),ball.y+(rand()-.5)*6),
        start:tick,expires:tick+18,loose:true};
      return;
    }
    const contestable=rival&&distance(rival,ball)<2.5;
    const won=contestable&&rand()<clamp(.26+(rival.skill.passing-first.skill.passing)*.023-distance(rival,ball)*.055,.055,.43)?rival:first;
    const opponent=won===first?rival:first;
    if(v7&&advantage?.kicked&&advantage.side===f.side){
      const gained=won.side===f.side||dir(f.side)*(ball.x-advantage.origin.x)>=24;
      if(judgeAdvantage(ball,gained,!gained))return;
    }
    const release=f.releasedAt.get(won.id)??null;
    emit('HIGH_BALL',won.side,{kickingTeamId:teams[f.side],winnerId:won.id,contenderId:contestable?opponent.id:null,
      outcome:won.side===f.side?'REGAINED':'RECEIVED',cleared:release,contenderClearance:contestable?f.releasedAt.get(opponent.id)??null:null},[won],ball,won.side);
    completeKick(won,f);
  }
  function lineDecision(p,call){
    const sign=dir(p.side),field=progress(p.x,sign),t=tacticsOf(p.side);
    if(v11&&call?.scrappyBall){ready=tick+1;return;}
    const near=side=>nearest(own(side).filter(a=>a!==p&&a.slot<=8&&distance(a,p)<3.45),p);
    const bind=near(p.side).slice(0,2),resist=near(1-p.side).slice(0,call&&!call.contest?3:2);
    const moveBias=v11&&call?(call.move==='DRIVE'?.22:call.move==='PEEL'?-.18:0):0;
    const preference=call?.exit??t.maul;
    const drive=(preference===1?-.8:preference>=2?.55:0)+t.carryBias+(field>78?.38:0)+moveBias+(bind.length-resist.length)*.18;
    if(!bind.length||!resist.length||drive<t.width*.55+.3){
      ready=tick+1;return;
    }
    const members=[p,...bind,...resist];
    contest={p,bind,resist,members,lifted:call?.contest,started:tick,stopped:0,mark:spot(p)};
    mode='MAUL';
    if(v14)Object.assign(contest,{left:new Set(),joins:0,drive:{gain:0,stops:0,joins:0,exit:'LIVE'}});
    emit('MAUL',p.side,{carrierId:p.id,...(v14?{drive:contest.drive}:{})},members,p);
  }
  function maul(){
    const {p,bind,resist,started,mark:origin}=contest;
    const side=p.side,sign=dir(side),nine=bySlot(side,9);
    let release=false;
    if(v14){
      const call=readMaul(contest,sign,tick,players);
      const d=contest.drive;
      Object.assign(d,{gain:axis(contest.gain),stops:contest.stops??0,joins:contest.joins,left:contest.left.size,
        lines:contest.lines.map(axis),stable:axis(contest.stability),visible:contest.visible,endTick:tick});
      if(progress(p.x,sign)>=100){d.exit='IN_GOAL';goalRace(p,0,true);return}
      if(call?.offender&&!d.foul){
        const {offender,reason}=call;
        d.foul={reason,id:offender.id,at:spot(p),tick};
        mark=spot(p);
        if(offender.side===side||!contest.visible){
          d.exit='PENALTY';carry();
          if(advantage&&offender.side===side&&judgeAdvantage(p,false,true))return;
          awardPenalty(offender,1-offender.side,reason,{danger:0,maul:d.foul});return;
        }
        if(!advantage)playOn(offender,side,reason,p);
      }
      if(call?.scrum){
        d.exit='SCRUM';carry();
        if(judgeAdvantage(p,false,true))return;
        emit('STOPPAGE',null,{reason:'MAUL_STOP',feedTeamId:teams[1-side]},[],p,null);
        beginSetup('SCRUM',1-side,spot(p),135);return;
      }
      release=call?.release||!bind.length||!resist.length;
      if(advantage&&judgeAdvantage(p,contest.visible&&contest.gain>8,false))return;
    }
    const force=group=>group.reduce((sum,a)=>sum+(a.skill.ruck+a.skill.carry)*(1-a.load*.6)*
      clamp(2.7-distance(a,p),0,1),0);
    const strength=force(bind)+p.skill.carry-force(resist)*(contest.lifted&&tick-started<6?.7:1);
    const pace=clamp(strength*.047,-.4,1.45);
    attackTargets(side,p);defensiveTargets(1-side,p,true);
    send(p,(v14?physical:pitch)(p.x+sign*pace,p.y),Math.abs(pace)/p.speed);
    for(const group of [bind,resist])group.forEach((a,i)=>{
      const x=p.x-dir(a.side)*1.06;
      send(a,pitch(x,p.y+(v14&&i===2?0:i?-.68:.68)),.47);
    });
    const outletPlayer=orders[side]?.maulExit===2?bySlot(side,10):nine;
    const width=orders[side]?.maulExit===2?8:3;
    send(outletPlayer,pitch(p.x-sign*(orders[side]?.maulExit===1?2.5:width),p.y+(p.y<35?width:-width)),.9);
    ball={...spot(p),z:1};
    if(v14&&progress(p.x,sign)>=100){goalRace(p,0,true);return}
    if(!v14&&p.x===into(side,100)){scoreTry(p);return;}
    contest.stopped=pace<.12?contest.stopped+1:0;
    const distanceWon=sign*(p.x-origin.x);
    if(!release&&(v14||contest.stopped<16)&&tick-started<(orders[side]?.maul===3?42:26)+Math.min(18,distanceWon*3))return;
    // Release a visible ball to the half while there is still space. When
    // he is late, the carrier peels off and remains live.
    carry();
    if(waves)form[side].drive=.55*form[side].drive+.45*distanceWon;
    const outlet=outletPlayer!==p&&leadPass(p,outletPlayer,sign,plan.roles.get(outletPlayer));
    if(v14)contest.drive.exit=outlet?'PASS':'PEEL';
    for(const a of [...bind,...resist])a.checked=tick+4;
    contest=null;
    organise(side,p,false,'MAUL');plan.released=tick;
    if(outlet)launchPass(p,outletPlayer,'MAUL_EXIT',false,false,outlet.to);
    else open(p);
  }

  function completeKick(won,f){
    const newPossession=won.side!==f.side;
    // Only an uninterrupted, clean catch of an opponent's kick can be claimed.
    const depth=progress(won.x,dir(won.side));
    if(v13&&newPossession&&f.style!=='RESTART'&&!f.loose&&!f.deflect&&!f.ball3d&&!f.bounce&&
      depth<=22&&progress(ball.x,dir(won.side))<=22&&events.at(-1).payload.aerial&&
      own(f.side).some(d=>!d.offside&&d.down<=tick&&distance(d,won)<5.5+won.load*4)){
      emit('MARK',won.side,{kind:'FREE_KICK',claimant:won.id,depth:axis(depth)},[won],ball,null);
      beginSetup('DEAD_BALL_RESTART',won.side,point(into(won.side,Math.max(5,depth)),won.y),8);
      restart.tap=true;restart.claimant=won.id;restricted=won.side;return;
    }
    const retreating=[...f.offside];
    open(won,{newPossession,source:'HIGH_BALL'});
    for(const p of retreating){
      p.offside=true;
      p.retreat={x:f.land.x,side:f.side};
    }
    if(newPossession&&f.style==='RESTART')allowed5022=false;
  }
  function looseBall(){
    const f=flight,alpha=clamp((tick-f.start)/(f.expires-f.start),0,1);
    if(v11){
      if(!f.ball3d){
        const dur=Math.max(.6,(f.expires-f.start)*dt);
        f.ball3d=createBall3D({
          x:f.from.x,y:f.from.y,z:Math.max(.2,ball.z??.65),
          vx:(f.land.x-f.from.x)/dur,vy:(f.land.y-f.from.y)/dur,vz:2.4,
          spinType:'WOBBLE',state:'LOOSE',seed:f.start*29+Math.round(f.from.x*7+f.from.y*13)
        });
      }
      stepBall3D(f.ball3d,dt,{world:v14,weather:f.wind??weather(),substeps:v12?5:2});
      ball=v14?{x:f.ball3d.x,y:f.ball3d.y,z:f.ball3d.z}:{x:clamp(f.ball3d.x,.1,99.9),y:clamp(f.ball3d.y,.1,69.9),z:f.ball3d.z};
      if(v14&&checkBall(f))return;
    }else{
      ball={x:mix(f.from.x,f.land.x,alpha),y:mix(f.from.y,f.land.y,alpha),z:Math.sin(alpha*Math.PI)*.8};
    }
    if(f.offside){
      if(v12)f.cover=null;
      chase(f);
    }else{
      attackTargets(f.side,ball);defensiveTargets(1-f.side,ball);
      for(const p of nearest(players.filter(p=>!p.absent&&p.down<=tick),ball).slice(0,3))send(p,(v14?physical:pitch)(ball.x,ball.y));
    }
    const candidate=closest(players.filter(p=>!p.absent&&p.down<=tick&&(!v12||p.checked<=tick)&&!f.offside?.has(p)),ball);
    if(v14&&candidate&&endAt(ball.x)!==null&&distance(candidate,ball)<1.18&&ball.z<.5)candidate.looseAt=tick;
    if(v14&&candidate&&!f.spill&&candidate.looseAt===tick&&ball.z===0&&distance(candidate,ball)<.62){
      const rival=closest(own(1-candidate.side).filter(p=>p.down<=tick&&!p.offside&&!f.offside?.has(p)),ball);
      const arrive=p=>distance(p,ball)/Math.max(2,Math.hypot(p.vx,p.vy));
      if(rival&&distance(rival,ball)<.62&&Math.abs(arrive(candidate)-arrive(rival))<.015){
        stopGoal('DOUBT',ball,candidate,rival);return;
      }
    }
    if(v14&&!f.offside){
      const next=closest(players.filter(p=>!p.absent&&p.down<=tick&&!p.offside),ball);
      if(next)send(next,physical(ball.x,ball.y),1);
    }
    if(v12&&f.spill){
      if(!f.ball3d.bounces)return;
      if(candidate&&candidate.side!==f.spill.side&&distance(candidate,ball)<1.2){
        if(judgeAdvantage(ball,false,true))return;
        recover(candidate,'LOOSE_BALL');playOn(f.spill,candidate.side,'KNOCK_ON',f.from);return;
      }
      if(tick-f.start>=7||candidate&&distance(candidate,ball)<1.2){
        if(!judgeAdvantage(ball,false,true))knockOn(f.spill,f.from,true);
      }
      return;
    }
    if(v12&&(!candidate||ball.z>1.95||distance(candidate,ball)>1.18||candidate.checked>tick))return;
    if(distance(candidate,ball)>1.6)return;
    if(f.offside){
      if(v7&&advantage?.kicked&&advantage.side===f.side){
        const gained=candidate.side===f.side||dir(f.side)*(ball.x-advantage.origin.x)>=24;
        if(judgeAdvantage(ball,gained,!gained))return;
      }
      emit('HIGH_BALL',candidate.side,{...(v12?{aerial:f.deflect??'BOUNCE',handId:f.hand?.id??null,handTick:f.handTick??null,handHeight:f.handHeight??null,bounces:f.ball3d.bounces}:{}),kickingTeamId:teams[f.side],winnerId:candidate.id,contenderId:null,
        outcome:candidate.side===f.side?'REGAINED':'RECEIVED',cleared:f.releasedAt.get(candidate.id)??null,contenderClearance:null},
        [candidate],ball,candidate.side);
      completeKick(candidate,f);
    }else if(possession!==null&&candidate.side!==possession)recover(candidate,'LOOSE_BALL');
    else{
      emit('PICKUP',candidate.side,{actorId:candidate.id},[candidate],ball,candidate.side);
      open(candidate,{newPossession:possession!==f.orig});
    }
  }

  function specialist(side){
    return [...own(side)].sort((a,b)=>b.skill.goalKicking-a.skill.goalKicking||a.slot-b.slot)[0];
  }
  function awardPenalty(offender,side,reason,evidence={danger:0}){
    if(v13&&advantage){
      // Preserve the second offence (especially foul play) independently
      // of the captain's choice of restart location.
      const selected=secondPenalty(advantage,mark,dir(side),scores[side]-scores[1-side],
        (2-period)*2400+(HALF_MS-clock)/1000,evidence.prevented,closeAdvantage);
      if(selected!==mark)evidence={...evidence,incident:spot(mark)};
      mark=selected;
    }else advantage=null;
    const team=teams[offender.side],id=offender.id;
    const ruling=laws?rulingFor({team,id,time:time(),reason,redZone:progress(metres(coordinates(evidence.incident??mark)).x,dir(side))>=78,danger:evidence.danger}):null;
    if(ruling?.card){
      const key=offender.side*16+offender.slot;
      if(ruling.banned)banned.add(offender.id);
      if(ruling.redKind==='RED_20_MIN'){
        excluded.set(key,Infinity);
        redPending.set(key,{outId:offender.id,side:offender.side,slot:offender.slot,readyAt:ruling.until});
      }else excluded.set(key,ruling.until??Infinity);
      offender.absent=true;
    }
    emit('INFRINGEMENT',offender.side,{offendingTeamId:team,reason,...(laws?{ruling,evidence,number:offender.number}:{})},[offender],mark,null);
    if(v13&&evidence.prevented){
      const goal=point(into(side,100),35);
      emit('SCORE',side,{kind:'PENALTY_TRY',points:7,scorerId:null,tryEventId:null},[],goal,null);
      scores[side]+=7;if(v16)form[side].tries++;
      beginSetup('SCORE_RESTART',1-side,point(50,35),80);
      return;
    }
    const distanceFromGoal=100-progress(mark.x,dir(side));
    const manual=input.penaltyPlan.teamId===teams[side]?input.penaltyPlan.choice:'AUTO';
    const pref=manual==='AUTO'?['AUTO','GOAL','TOUCH','TAP','SCRUM','FIELD'][tacticsOf(side).set?.penalty]??manual:manual;
    const fixed=metres(coordinates(mark));
    const outOfRange=v9?!withinPosts(fixed.x,fixed.y,dir(side)):distanceFromGoal>45;
    const repeat=reason==='LINEOUT_CONTACT';
    const choice=v16&&manual==='AUTO'?matchCaptain({lineout:repeat,wind:weather(),point:fixed,sign:dir(side),kicker:specialist(side),
      score:scores[side]-scores[1-side],left:(2-period)*2400+(HALF_MS-clock)/1000,tactic:tacticsOf(side),
      attack:own(side),defence:own(1-side),history:{...form[side],tick},tries:form[side].tries-form[1-side].tries,random:rand,preference:pref}):pref==='LINEOUT'&&!repeat?'TOUCH':waves&&pref==='AUTO'?(v10?captain:penaltyRead)({lineout:repeat,wind:weather(),point:mark,sign:dir(side),kicker:specialist(side),
      score:scores[side]-scores[1-side],left:(2-period)*2400+(HALF_MS-clock)/1000,tactic:tacticsOf(side),
      attack:own(side),defence:own(1-side),history:{...form[side],tick},v7,v9}):pref==='AUTO'?distanceFromGoal<=41&&rand()<.71?'GOAL':distanceFromGoal>12?'TOUCH':'TAP':pref==='GOAL'&&outOfRange?'TOUCH':pref;
    emit('PENALTY_DECISION',side,{awardedTeamId:teams[side],choice},[],mark,null);
    if(choice==='GOAL')startPosts('PENALTY',specialist(side),mark,null);
    else if(choice==='LINEOUT'){beginSetup('LINEOUT',side,point(mark.x,mark.y<35?1:69));restart.protected=true;}
    else if(choice==='TOUCH'||choice==='FIELD'){
      restart={kind:'PENALTY_KICK',choice,side,where:mark,at:tick+8};
      carrier=null;contest=null;mode='PENALTY_KICK';
    }else if(choice==='SCRUM'){beginSetup('SCRUM',side,mark,150);restart.protected=true;}
    else if(waves){
      const spot=point(clamp(mark.x,5,95),mark.y);
      beginSetup('DEAD_BALL_RESTART',side,spot,1);
      restart.tap=true;restart.at=tick+4;
      const line=clamp(spot.x+dir(side)*10,0,100);
      const returning=own(1-side).filter(d=>dir(side)*(line-d.x)>0);
      for(const d of returning){d.retreat={x:spot.x,tap:true};d.offside=true;}
    }else beginSetup('DEAD_BALL_RESTART',side,mark,18);
  }
  function penaltyKick(){
    substitutions();
    const {side,where,at}=restart,kicker=specialist(side),sign=dir(side);
    setupTargets(side,where,'DEAD_BALL_RESTART');
    send(kicker,where,.9);
    if(tick<at||distance(kicker,where)>1||unit&&tick<at+45)return;
    if(restart.choice==='FIELD'){
      launchKick(kicker,'PENALTY',fieldTarget(where,sign,kicker,own(1-side)).to,'FIELD');return;
    }
    const to=point(into(side,clamp(progress(where.x,sign)+23+kicker.skill.kicking*.5,6,95)),where.y<35?-4:74);
    launchKick(kicker,'PENALTY',to);
  }
  function finishRun(p){
    // The log uses the goal line as its longitudinal bound. Continue the
    // lateral race on that plane until grounding or a defensive intervention.
    const sign=dir(p.side),offset=35-p.y,step=Math.sign(offset);
    const active=defenders.filter(q=>q.down<=tick&&q.checked<=tick&&!q.offside);
    const pursuit=nearest(active,p);
    const q=pursuit[0],gap=q?distance(q,p):100;
    const cut=point(p.x,p.y+step*Math.min(4,Math.abs(offset)));
    for(const [i,d] of pursuit.entries())send(d,i?cut:p,1);
    for(const a of attackers)if(a!==p)send(a,pitch(p.x-sign*3,a.y),.62);
    const arrival=Math.min(12,...active.map(d=>distance(d,cut)/(d.speed*(1-d.load*.29))));
    const closing=Math.abs(offset)>2&&gap>3&&arrival>.55+distance(p,cut)/(p.speed*.91)+.33*p.load;
    if(closing){
      send(p,point(p.x,35),.9);ball={...spot(p),z:.8};return;
    }
    if(q&&gap<(v13?1.5:1.18)&&grounding(p,q,pursuit[1]&&distance(p,pursuit[1])<1.8,sign,{metres:0})==='HELD_UP'){
      if(judgeAdvantage(p,false,true))return;
      carry();ball={...spot(p),z:.8};
      emit('STOPPAGE',null,{reason:'HELD_UP',carrierId:p.id,defenderId:q.id,feedTeamId:teams[q.side]},[p,q],p,null);
      beginSetup('GOAL_DROP',q.side,point(p.x,35),110);return;
    }
    const speed=Math.max(p.finishSpeed,Math.hypot(p.vx,p.vy));
    const style=v13&&gap>2.8&&gap<4.9&&speed>5.5&&p.profile.flair>10?'DIVE':
      v13&&gap<2.2&&p.load>.31&&Math.abs(offset)<29?'FALL':gap<2.8?Math.abs(offset)>30?'CORNER':'REACH':speed>5.3?'RUN_IN':'PLACE';
    scoreTry(p,p,style);
  }
  function scoreTry(p,grounded=p,style=null){
    if(!v13)advantage=null;
    carry();
    if(advantage)closeAdvantage(grounded,'OVER',{resolution:'TRY'});
    const touchdown=spot(grounded),side=p.side;
    const ref=emit('SCORE',side,{kind:'TRY',...(v14?{ground:true,entry:{...entry},begin:finish.start,marker:finish.marker??null,speed:finish.speed}:{}),...(v13?{celebration:period===2&&clock>2100000&&Math.abs(scores[side]-scores[1-side])<=7?3:p.profile.flair>12?2:1}:{}),...(v12?{finish:style??(mode==='DRIVE'?'CONTACT':'POWER'),
      entryY:axis(style?p.finishY:p.y)}:{}),points:5,scorerId:p.id,tryEventId:null},[p],touchdown,null);
    scores[side]+=5;if(v16)form[side].tries++;
    if(collective){ball={...touchdown,z:0};p.down=tick+(style==='PLACE'||style==='RUN_IN'?v14?0:2:5);}
    const deep=laws?13.8+Math.abs(touchdown.y-goalY)*.52:17+Math.abs(touchdown.y-goalY)*.36;
    startPosts('CONVERSION',specialist(side),point(into(side,100-deep),touchdown.y),ref);
  }
  function startPosts(kind,kicker,where,tryEventId){
    attempt={kind,kicker,where,tryEventId,at:tick+(kind==='DROP'?4:unit?Math.ceil((33+distance(where,kicker)/3)/dt):intelligent?113:68),started:tick,initial:spot(ball)};
    if(v13&&kind==='DROP')attempt.speed=Math.hypot(kicker.vx,kicker.vy);
    if(laws&&kind!=='DROP'){
      if(v11){
        attempt.foot=preferredFoot(snapshots.get(kicker.id),kicker.id);
        attempt.route=kickApproach(where,dir(kicker.side),attempt.foot,kicker.id);
      }
      attempt.at=Math.min(tick+279,attempt.at);
      attempt.startRun=attempt.at-(9+(kicker.number%4));
      const side=kicker.side;
      attempt.chasers=kind==='CONVERSION'?own(1-side).sort((a,b)=>b.acceleration-a.acceleration).slice(0,2):[];
      attempt.line=own(1-side).sort((a,b)=>a.y-b.y);
      if((coverXV||input.phaseModel===HUDDLE_XV)&&kind==='CONVERSION'){
        const captain=leaders[1-side];
        // Reserve the two fastest available defenders before forming the ring.
        attempt.chasers=attempt.line.filter(p=>p!==captain)
          .sort((a,b)=>b.acceleration-a.acceleration).slice(0,2).sort((a,b)=>a.y-b.y);
        const mates=attempt.line.filter(p=>p!==captain&&!attempt.chasers.includes(p));
        const ring=attempt.line.includes(captain)?[captain]:[];
        // The captain faces the field from the back of the ring. Match
        // the others by lateral position to avoid crossing on the way in.
        const slots=mates.map((_,i)=>i+ring.length);
        const count=slots.length+ring.length,lane=i=>Math.sin(2*Math.PI*i/count);
        slots.sort((a,b)=>lane(a)-lane(b)).forEach((slot,i)=>ring[slot]=mates[i]);
        const x=into(side,104.15),radius=Math.max(1.05,ring.length*.145);
        attempt.spots=new Map();
        for(const [i,p] of ring.entries()){
          const theta=2*Math.PI*i/ring.length;
          attempt.spots.set(p,point(x+dir(side)*radius*Math.cos(theta),35+radius*Math.sin(theta)));
        }
        const y=clamp(where.y,2.6,67.4);
        for(const [i,p] of attempt.chasers.entries()){
          let lane=y+(i?1.2:-1.2);
          for(const post of [32.2,37.8])if(Math.abs(lane-post)<.78)lane=post+(lane<post?-.78:.78);
          attempt.spots.set(p,point(into(side,100.26),lane));
        }
        attempt.huddle={side:1-side,x,ring:ring.map(p=>p.number),chasers:attempt.chasers.map(p=>p.number),
          started:tick,run:attempt.startRun};
      }
    }
    mark=where;carrier=kind==='DROP'?kicker:null;
    contest=null;mode='POSTS';
  }
  function posts(){
    const {kind,kicker,where,at,started,initial,tryEventId}=attempt,side=kicker.side,sign=dir(side);
    if(kind==='DROP'){
      attackTargets(side,where);defensiveTargets(1-side,where);
      if(v13){
        const line=own(1-side).filter(d=>!d.offside&&d.down<=tick&&d.checked<=tick&&sign*(d.x-where.x)>0);
        const closing=closest(line,where);
        const gap=closing?distance(closing,where):Infinity;
        attempt.pressure=clamp(1-gap/5,0,1);
        if(gap<8)send(closing,pitch(where.x+sign*1.2,where.y),1);
      }
    }else{
      for(const p of own(side)){
        if(v16&&kind==='CONVERSION'&&p!==kicker){
          const deep=[11,14,15].includes(p.slot)?24:13;
          send(p,pitch(50-sign*deep,lanes[p.slot]),.71);continue;
        }
        const behind=collective?6+(p.slot*7%11)*.86:4;
        const width=laws?4+(p.slot-1)*4.4:collective?lanes[p.slot]*.68+((p.slot*13)%63+3)*.32:lanes[p.slot];
        send(p,pitch(where.x-sign*behind,width),.68);
      }
      if(laws&&kind==='CONVERSION'){
        for(const [i,p] of attempt.line.entries()){
          const rank=attempt.chasers.indexOf(p);
          const y=rank<0?35+(i-7)*1.85:clamp(where.y+(rank?1.3:-1.3),2,68);
          if(rank>=0&&tick>=attempt.startRun&&attempt.ready?.has(p))send(p,where,1);
          else if(attempt.spots)send(p,attempt.spots.get(p),.82);
          else if(v16){
            const theta=2*Math.PI*i/attempt.line.length;
            const radius=3+(p.number%4)*.12;
            send(p,point(into(side,100+3.65+radius*Math.cos(theta)),35+radius*Math.sin(theta)),.76);
          }else send(p,point(into(side,100),y),.7);
        }
        if(tick===attempt.startRun-1)attempt.ready=new Set(attempt.chasers.filter(p=>progress(p.x,sign)>=99.9));
      }else for(const p of own(1-side)){
        const line=kind==='CONVERSION'?into(side,100):where.x+sign*10;
        const retreat=collective?Math.min(100,Math.max(0,line+sign*(p.slot%4)*1.7)):line;
        send(p,pitch(retreat,collective?4+(p.slot-1)*4.4:lanes[p.slot]),.72);
      }
    }
    if(laws&&kind!=='DROP'){
      const sideStep=where.y<35?1:-1;
      const placed=started+Math.max(25,Math.ceil(distance(initial,where)/1.35)+8);
      const behind=tick>placed&&tick<attempt.startRun;
      if(v10&&tick>=attempt.startRun){
        // Accelerate through the tee. Never steer back to it after striking.
        const run=(tick-attempt.startRun)/(at-attempt.startRun);
        send(kicker,attempt.route?.through??pitch(where.x+sign*1.9,where.y-sideStep*.92),coverXV?Math.min(.96,.22+.88*run):.38+.48*run,1.24);
      }else if(coverXV&&behind){
        const {back}=attempt.route;
        const angle=Math.atan2(35-where.y,(sign>0?100:0)-where.x);
        const along=(back.x-where.x)*Math.cos(angle)+(back.y-where.y)*Math.sin(angle);
        const straight=physical(where.x+along*Math.cos(angle),where.y+along*Math.sin(angle));
        // Back up along the posts axis, step out on the non-kicking side and settle.
        const remaining=attempt.startRun-tick;
        send(kicker,remaining>36?straight:back,remaining>36?.35:.27);
      }else send(kicker,behind?attempt.route?.back??pitch(where.x-sign*4.65,where.y+sideStep*2.25):where,behind?.43:.85);
    }else if(collective&&kind!=='DROP'&&tick<at-7){
      send(kicker,pitch(where.x-sign*3.6,where.y+(where.y<35?1:-1)*1.6),.78);
    }else send(kicker,where,.78);
    if(kind==='CONVERSION'){
      const ratio=clamp((tick-started-(collective?5:0))/Math.max(1,Math.ceil(distance(where,initial)/1.35)),0,1);
      ball=v13&&!v16?{...spot(ratio<1?initial:where),z:0}:{x:mix(initial.x,where.x,ratio),y:where.y,z:Math.sin(ratio*Math.PI)*1.5};
    }else if(kind==='DROP')ball=v13?dropBall(kicker,at-tick):{...spot(kicker),z:Math.max(0,.7-(tick-started)*.245)};
    if(v10&&kind!=='DROP'){
      const route=attempt.route;
      const before=route?(where.x-kicker.x)*(route.through.x-route.back.x)+(where.y-kicker.y)*(route.through.y-route.back.y):sign*(where.x-kicker.x);
      if(tick<attempt.startRun||distance(kicker,where)>.65&&before>0)return;
    }else if(tick<at||distance(kicker,where)>.58)return;
    const from=spot(where),depth=100-progress(from.x,sign),angle=Math.atan2(Math.abs(from.y-goalY),depth);
    const metresToPosts=Math.hypot(depth,from.y-goalY);
    if(laws){
      const charger=attempt.chasers?.find(p=>attempt.ready?.has(p)&&distance(p,where)<1.6);
      const shot=strike(from,sign,kicker,kind,rand,!!charger,weather(),v13&&kind==='DROP'?attempt:null,coverXV);
      const land=shot.land,end=tick+shot.ticks;
      const info={kind,kickerId:kicker.id,tryEventId,from,to:spot(land),height:land.z,impact:shot.impact,
        ...(attempt.foot?{foot:attempt.foot}:{}),chargeId:charger?.id??null,airMs:shot.ticks*TICK_MS};
      emit('POSTS_KICK',side,info,[kicker],from);
      flight={kind:'POSTS',from,land,start:tick,end,peak:0,side,kicker,shot,
        attempt:{...info,distance:axis(metresToPosts),angle:axis(angle*180/Math.PI)}};
      ball={...from,z:shot.z0};carrier=null;mode='FLIGHT';return;
    }
    const difficulty=metresToPosts*.012+angle*.26+(kind==='DROP'?.27:0);
    const chance=clamp(.66+kicker.skill.goalKicking*.032-difficulty,.10,.91);
    const good=rand()<chance;
    const wide=good?(rand()-.5)*4.3:(rand()<.5?-1:1)*(3.1+rand()*6.4);
    const low=!good&&rand()<.27;
    const land={x:sign===1?100:0,y:axis(goalY+(low?wide*.24:wide)),z:low?1.7:axis(3.4+rand()*2.6)};
    emit('POSTS_KICK',side,{kind,kickerId:kicker.id,tryEventId,from,to:spot(land),height:axis(land.z)},[kicker],from);
    const seconds=1.4+metresToPosts*.05;
    const end=tick+Math.ceil(seconds/dt),start={...from,z:kind==='DROP'?.2:0};
    flight={kind:'POSTS',from:start,land,start:tick,end,peak:7.5,side,kicker,
      attempt:{kind,tryEventId,distance:axis(metresToPosts),angle:axis(angle*180/Math.PI),airMs:(end-tick)*TICK_MS}};
    carrier=null;mode='FLIGHT';
  }
  function resolvePosts(f){
    const {kicker,side,land}=f;
    const {kind,tryEventId}=f.attempt;
    const success=!f.shot?.impact&&Math.abs(land.y-goalY)<2.8&&land.z>=3;
    const type=kind==='CONVERSION'?'CONVERSION_ATTEMPT':kind==='DROP'?'DROP_ATTEMPT':'GOAL_ATTEMPT';
    emit(type,side,{...f.attempt,success,kickerId:kicker.id,from:spot(f.from),to:spot(land),height:axis(land.z)},
      [kicker],land,null);
    if(success){
      const score=kind==='CONVERSION'?2:3;
      const what=kind==='CONVERSION'?'CONVERSION':kind==='DROP'?'DROP_GOAL':'PENALTY_GOAL';
      emit('SCORE',side,{kind:what,points:score,scorerId:kicker.id,tryEventId},[kicker],land,null);
      scores[side]+=score;
    }
    if(v7&&!success&&kind!=='CONVERSION'&&['SHORT','POST','BAR'].includes(f.shot?.impact)){
      const sign=dir(side);
      const reboundX=clamp(land.x-sign*(f.shot.impact==='SHORT'?3.5:5.5),2,98);
      const reboundY=clamp(land.y+(f.shot.impact==='POST'?Math.sign(land.y-goalY)*4:0),2,68);
      const short=v10&&f.shot.impact==='SHORT';
      ball=short?{...spot(ball),z:0}:{...spot(land),z:1.4};
      mode='LOOSE';
      flight={kind:'REBOUND',from:spot(ball),land:short?pitch(clamp(ball.x+sign*2,1,99),ball.y):pitch(reboundX,reboundY),side,kicker,start:tick,expires:tick+16,loose:true,orig:null};
      return;
    }
    if(v14&&!success&&kind!=='CONVERSION'&&!f.shot.impact){
      const origin={action:kind==='DROP'?'DROP_GOAL':'PENALTY_GOAL',from:spot(f.from),player:kicker.id,side};
      const v=f.shot.velocity;
      flight={kind:'REBOUND',origin,side,kicker,start:tick,expires:tick+32,loose:true,orig:null,from:spot(land),land:spot(land),
        ball3d:createBall3D({...land,vx:v.x,vy:v.y,vz:v.z-9.81*f.shot.seconds})};
      mode='LOOSE';return;
    }
    if(v10&&!success&&kind!=='CONVERSION'&&!f.shot.impact&&land.z<2.45){
      const cover=closest(own(1-side).filter(p=>p.down<=tick&&p.checked<=tick),land);
      const chase=own(side).some(a=>distance(a,land)<11);
      const needBall=period===2&&clock>2100000&&scores[side]>scores[1-side];
      if(cover&&distance(cover,land)<1.45&&!chase&&
         (needBall||cover.speed>7&&tacticsOf(1-side).width>.55)){
        emit('PICKUP',1-side,{actorId:cover.id,outcome:'GOAL_RETURN'},[cover],land,1-side);
        lastTouch=side;open(cover,{newPossession:true,source:'HIGH_BALL'});return;
      }
    }
    const restartAt=success||kind==='CONVERSION'?point(50,35):point(into(side,78),35);
    beginSetup(success||kind==='CONVERSION'?'SCORE_RESTART':v10?'DROP_22':'DEAD_BALL_RESTART',1-side,restartAt,80);
    // At a dead-ball cut the replay may leave the flight visible before the
    // next restart. The new ball is placed only after this hold.
    if(laws){
      if(v14){
        const v=f.shot.velocity;
        restart.coast=createBall3D({...land,vx:v.x,vy:v.y,vz:v.z-9.81*f.shot.seconds});
        restart.placeAt=tick+4;return;
      }
      restart.tail=f;restart.placeAt=tick+13;
      restart.from=flightPoint(f.shot,f.from,f.shot.seconds+2.6);
      return;
    }
    restart.from={...land};
    restart.placeAt=tick+7;
    ball={...land};
  }

  function updateRetirement(){
    for(const p of players){
      if(!p.retreat)continue;
      const sign=dir(p.side);
      const line=waves?clamp(p.retreat.x-sign*10,0,100):p.retreat.x-sign*10;
      const covered=p.retreat.tap&&own(p.side).some(q=>!q.retreat&&sign*(q.x-p.x)>0);
      if(covered||sign*(p.x-line)<=(waves?.13:0)){p.retreat=null;p.offside=false;continue;}
      send(p,waves?point(line,p.y):pitch(line,p.y),.9);
    }
  }
  // Freeze membership only between all decisions (including cards/subs)
  // and the first movement. Use the original player order for accumulation.
  const activeSides=[[],[]],steps=[];
  function withSpacing(p,target){
    if(v10&&plan?.pod?.includes(p)&&plan?.pod?.includes(carrier)&&!plan.bound.has(p))return target;
    if(v9&&mode==='CONTACT'&&(contest.distributor===p||
      contest.bound?.attack.includes(p)||contest.bound?.defence.includes(p)))return target;
    if(v11&&mode==='DRIVE'&&p===contest.help)return target;
    if(unit&&(mode==='MAUL'&&contest.members.includes(p)||mode==='DRIVE'&&p===contest.q||flight?.setPiece))return target;
    if(!target||p===carrier||mode==='POSTS'||mode==='PENALTY_KICK'||p===flight?.receiver||
      mode==='CONTACT'&&distance(p,mark)<(v7?1.8:4)||mode==='PICKUP'&&contest.p===p||mode==='SETUP'||
      mode==='LOOSE'||mode==='QUICK'||mode==='FLIGHT'&&flight.kind==='KICK')return target;
    let y=target.target.y;
    // At tackle range the cover must not get pushed out of the lane by
    // the same three metre spacing used to fan out after a breakdown.
    const closing=coverXV&&mode==='OPEN'&&carrier&&p.side!==carrier.side&&
      !p.offside&&p.checked<=tick&&distance(p,carrier)<5;
    const mateGap=closing?1.04:v11?3.0:2.7;
    for(const q of activeSides[p.side]){
      if(q===p||q.down>tick||Math.abs(q.x-p.x)>mateGap)continue;
      const gap=p.y-q.y;
      if(Math.abs(gap)<mateGap)y+=(gap===0?Math.sign(p.slot-q.slot):Math.sign(gap))*(mateGap-Math.abs(gap))*(v11?.42:.37);
    }
    if(v7){
      const rivalGap=v11?1.55:1.2;
      for(const q of activeSides[1-p.side]){
        // A legal tackler can close the last metre. Other runners still avoid each other.
        if(v13&&mode==='OPEN'&&q===carrier&&!p.offside&&p.checked<=tick)continue;
        if(q.down>tick||Math.abs(q.x-p.x)>rivalGap)continue;
        const gap=p.y-q.y;
        if(Math.abs(gap)<rivalGap)y+=(gap===0?Math.sign(p.slot-q.slot)||1:Math.sign(gap))*(rivalGap-Math.abs(gap))*(v11?.42:.35);
      }
    }
    // A target may reference another moving athlete. Snapshot both axes before movement.
    return {...target,target:point(target.target.x,clamp(y,.35,69.65))};
  }
  function record(){
    if(!capture)return;
    const frame=[events.length-1,axis(ball.x),axis(ball.y),axis(ball.z),contest?.mark?.x??null,contest?.mark?.y??null,clock];
    if(v14){
      const detail={};
      if(mode==='POSTS'&&attempt.huddle)detail.huddle=attempt.huddle;
      if(landing&&tick>=landing.start&&tick<landing.start+3)detail.descent=landing.start;
      if(mode==='FINISH'&&finish&&carrier)detail.finish={id:carrier.id,style:finish.style,start:finish.start,due:finish.due,marker:finish.marker};
      if(mode==='SETUP'&&restart.kind==='LINEOUT'&&restart.holder){
        detail.thrower=restart.holder.id;
        detail.raise=clamp((tick-restart.at+5)/4,0,1);
      }
      if(flight?.call&&flight.setPiece){
        detail.line={start:flight.start,end:flight.end,thrower:flight.kicker.id,
          delay:Math.abs(flight.call.error)*.17};
      }
      const r=(mode==='SETUP'?tick<=restart.placeAt&&restart.coast:flight?.ball3d)?.rotation;
      if(r)detail.rotation=[axis(r.pitch),axis(r.roll),axis(r.yaw)];
      if(Object.keys(detail).length)frame.motion=detail;
    }
    for(const p of players){
      let flags=(p.absent?8192:0)|(p.down>tick?1:0)|(p.offside?2:0)|(p===carrier?4:0);
      if(v13&&leaders[p.side]===p)flags|=1<<31;
      if(v13&&(mode==='SETUP'&&restart.holder===p||mode==='QUICK'&&restart.thrower===p)&&ball.z>.9)flags|=4;
      if(waves&&p.reaction&&(p.checked>tick||p.falseRead?.until>tick)){
        flags|=({FALL:512,WRONG:1024,CLIP:2048,MISS:4096})[p.reaction];
      }
      if(collective){
        if((mode==='SETUP'||unit&&flight?.setPiece)&&(p.slot<=8||restart?.bindings?.has(p))&&distance(p,mark)<17&&
          (!unit||tick>=restart.at-34)){
          if(restart.kind==='LINEOUT')flags|=8;
          if(restart.kind==='SCRUM'&&(!v10||tick>=restart.at-19))flags|=16;
        }
        const descending=frame.motion?.descent!=null;
        if(unit&&flight?.source==='LINEOUT'&&flight.setPiece||descending){
          const call=descending?landing.call:flight.call;
          if(!call){if([3,5].includes(p.slot))flags|=256;}
          else {
            const team=Number(p.side!==call.hook.side);
            if(!team||call.contest){
              if(call.lifters[team].includes(p))flags|=256;
              if(call.jumpers[team]===p)flags|=524288;
            }
          }
        }
        if(mode==='MAUL'&&contest.members.includes(p))flags|=64;
        if(mode==='DRIVE'&&(p===carrier||p===contest.q||v11&&p===contest.help))flags|=128;
        if(v11&&p===carrier&&p.fending?.until>tick)flags|=p.fending.side>0?65536:131072;
        if(v11&&p===carrier&&p.impact>tick)flags|=262144;
        if(v9&&p===carrier&&(p.power||p.impact>tick)&&mode==='OPEN')flags|=32768;
        if(v9&&p.boundUntil>tick)flags|=32;
        if(contest?.cleaners?.includes(p)||contest?.guards?.includes(p)){
          flags|=32;
          if(v9&&contest.counter)flags|=16384;
        }
      }
      // Upper bits are a compact snapshot of the actual athlete. Replays
      // need neither the current squad nor the manager's training state.
      if(v12){
        const band=n=>clamp(Math.floor((n-4)/4),0,3);
        flags|=(1+Math.round(p.load*20))<<20|band(p.profile.acceleration)<<24|
          band(p.profile.speed)<<26|band(p.profile.agility)<<28|(p.recoil>tick?1<<30:0);
      }
      frame.push(axis(p.x),axis(p.y),flags);
    }
    if(!track[period-1].length||frame[0]!==track[period-1].at(-1)[0]){
      // Shirt numbers change only at substitutions. Keep them beside the row
      // at the change instead of duplicating the roster at every tick.
      for(const p of players)frame.push(p.number);
    }
    track[period-1].push(frame);
  }
  for(period=1;period<=2;period++){
    restricted=null;
    const startSide=period===1?first:1-first;
    advantage=null;tick=0;clock=0;phase=0;field=coordinates(point(50,35));possession=null;lastTouch=null;
    ball={x:50,y:35,z:0};
    players=teams.flatMap((team,side)=>[...rosters.get(team).active].sort((a,b)=>a[1]-b[1]).map(([id,slot])=>{
      const number=input.teams.find(t=>t.teamId===team).bench.findIndex(x=>x.playerId===id);
      return player(id,side,slot,number<0?slot:16+number,point(50-dir(side)*(side===startSide?5:18),lanes[slot]));
    }));
    beginSetup('KICKOFF',startSide,point(50,35),0);
    if(period===1&&[...rosters.values()].some(r=>r.plan[r.index]?.period===1&&r.plan[r.index].notBeforeClockMs===0)){
      return {events,track,reason:'PRESTART_CHANGE_UNSUPPORTED'};
    }
    const starter=bySlot(startSide,10);
    starter.x=50;starter.y=35;
    for(;tick<HALF_MS/TICK_MS+(v13?4500:unit?420:175);tick++){
      clock=Math.min(tick*TICK_MS,HALF_MS);
      if(tick>0&&tick<=HALF_MS/TICK_MS){
        for(const p of players){
          if(p.absent){
            if((!v13||mode==='SETUP'||mode==='POSTS'&&attempt.kind!=='DROP')&&!banned.has(p.id)&&time()>=excluded.get(p.side*16+p.slot)){
              Object.assign(p,{absent:false,x:50,y:.15,vx:0,vy:0,checked:0,down:0,offside:false,retreat:null});
              elect();
              if(plan?.side===p.side&&!plan.roles.has(p))
                plan.roles.set(p,{job:'edge',depth:6,delay:0,y:4,angle:0});
            }
            continue;
          }
          p.meter.ms+=TICK_MS;
          if(p.meter.ms>p.meter.limit){abort=p.id;break;}
        }
        if(abort)break;
      }
      const final=clock===HALF_MS;
      const finishing=mode==='POSTS'||mode==='FLIGHT'&&flight.kind==='POSTS'||
        v10&&(mode==='PENALTY_KICK'||mode==='FLIGHT'&&flight.penalty);
      const playOn=v13&&(live()||mode==='LOOSE'||mode==='FLIGHT'||mode==='SETUP'&&
        (restart.tap||restart.protected||restart.awarded<HALF_MS/TICK_MS&&restart.kind!=='SCORE_RESTART'));
      if(final&&!finishing&&!playOn){
        if(v7&&advantage&&possession===advantage.side){
          const outcome=(advantage.maxGain??0)>=(advantage.kind==='SCRUM'?5:14)?'OVER':'RETURN';
          emit('ADVANTAGE',advantage.side,{kind:advantage.kind,reason:advantage.reason,origin:advantage.origin,outcome},[advantage.offender],ball);
          advantage=null;
        }
        if(live()){carry();emit('STOPPAGE',null,{reason:'DEAD_BALL'},[],ball,null);}
        substitutions();
        emit('PERIOD_END',null,{period},[],ball,null);
        if(period===2)emit('MATCH_END',null,{status:'COMPLETED'},[],ball,null);
        record();break;
      }
      resetTargets();
      if(live())elapsedLive+=dt;
      attackers=possession===null?[]:own(possession);
      defenders=possession===null?[]:own(1-possession);
      if(v14&&carrier&&['OPEN','MAUL','FINISH','DRIVE'].includes(mode)&&heldBoundary(carrier)){
        // A release scheduled later in this tick cannot undo a foot in touch.
      }else if(mode==='SETUP'){
        const total=Math.max(1,Math.ceil(distance(restart.from,restart.where)/.95));
        const ratio=clamp((tick-restart.placeAt)/total,0,1);
        const feed=unit&&restart.kind==='SCRUM'?3.2:0;
        ball={x:mix(restart.from.x,restart.where.x,ratio),y:mix(restart.from.y,restart.where.y+feed,ratio),
          z:mix(restart.from.z,0,clamp((tick-restart.placeAt+4)/4,0,1))};
        if(v14&&restart.coast&&tick<=restart.placeAt){
          stepBall3D(restart.coast,dt,{world:true,weather:weather(),substeps:4});
          ball={...spot(restart.coast),z:restart.coast.z};restart.from={...ball};
        }else if(restart.tail&&tick<restart.placeAt){
          const f=restart.tail;
          ball=flightPoint(f.shot,f.from,(tick-f.start)*dt);
        }else if(tick>=restart.placeAt)setup();
      }else if(mode==='QUICK')quickThrow();
      else if(mode==='FIRST_DROP'){
        setupTargets(carrier.side,restart.where,'KICKOFF');
        send(carrier,restart.where);
        ball=dropBall(carrier,restart.dropAt-tick);
        if(tick>=restart.dropAt)launchKick(carrier,'RESTART',restart.kick.target,restart.kick.intent);
      }else if(mode==='PENALTY_KICK')penaltyKick();
      else if(mode==='OPEN')running();
      else if(mode==='FINISH')v14?resolveFinish(carrier):finishRun(carrier);
      else if(mode==='DRIVE')driveTackle();
      else if(mode==='MAUL')maul();
      else if(mode==='CONTACT')contact();
      else if(mode==='PICKUP')pickup();
      else if(mode==='FLIGHT')advanceFlight();
      else if(mode==='POSTS')posts();
      else if(mode==='LOOSE')looseBall();
      updateRetirement();
      if(mode==='OPEN'&&carrier)ball={...spot(carrier),z:.65};
      if(v14&&residual&&residual.until>=tick&&residual.player.down<=tick){
        const p=residual.player;
        send(p,physical(p.x+p.vx,p.y+p.vy),Math.hypot(p.vx,p.vy)/p.speed*.55);
      }
      record();
      activeSides[0].length=activeSides[1].length=0;
      for(const p of players)if(!p.absent)activeSides[p.side].push(p);
      for(let i=0;i<players.length;i++)steps[i]=withSpacing(players[i],targets.get(players[i]));
      for(let i=0;i<players.length;i++){
        const p=players[i];
        if(p.absent)continue;
        if(v14){p.prevX=p.x;p.prevY=p.y;p.hasBall=p===carrier}
        const target=steps[i],grounded=p.down>tick;
        if(mode==='QUICK'&&p===restart.thrower&&target){
          moveAthlete(p,target.target,.95,1,true);
          continue;
        }
        if(v14&&residual?.player===p&&residual.until>=tick&&grounded){
          p.x+=p.vx*dt;p.y+=p.vy*dt;
          p.vx*=.56;p.vy*=.56;continue;
        }
        if(v12&&p.recoil>tick){
          // Absorb the impulse before trying to regain balance, even on a fall.
          p.x=clamp(p.x+p.vx*dt,v14?-30:0,v14?130:100);p.y=clamp(p.y+p.vy*dt,v14?-24:.35,v14?94:69.65);
          p.vx*=.59;p.vy*=.59;continue;
        }
        if(waves&&p.checked>tick&&p.reaction==='WRONG'&&!grounded){
          moveAthlete(p,pitch(p.x+p.vx*.35,p.y+p.vy*.42),.47);continue;
        }
        // A drop-out requires the kicker inside 8 cm. Do not park at 11 cm.
        if(v12)p.arrival=mode==='SETUP'&&(v13&&restart.kind==='SCORE_RESTART'||['DROP_22','GOAL_DROP'].includes(restart.kind))?.04:.11;
        if(v9)p.parking=v10&&p!==carrier&&p!==flight?.receiver&&
          (mode==='PENALTY_KICK'||mode==='PICKUP'||mode==='OPEN'&&target?.pace<.66)||mode==='SETUP'||mode==='POSTS'||!!flight?.setPiece||mode==='CONTACT';
        const pace=grounded?0:target?.pace??.48;
        if(waves){
          p.settle=!p.parking&&p!==carrier&&p!==flight?.receiver&&mode!=='SETUP'&&mode!=='POSTS'&&
            mode!=='PENALTY_KICK'&&mode!=='DRIVE'&&mode!=='PICKUP'&&!grounded;
          if(p.checked<=tick&&!(p.falseRead?.until>tick))p.reaction=null;
        }
        if(v9){
          if(v16)p.freeRun=mode==='OPEN'||mode==='FLIGHT'&&!flight?.setPiece;
          const running=mode==='OPEN'&&p===carrier;
          if(v12&&running)p.approachSpeed=Math.hypot(p.vx,p.vy);
          const burst=running&&breakUntil>tick&&breakUntil-tick>7;
          const burden=running?(p.power?.885:.93):1;
          const drive=mode==='DRIVE'&&(p===carrier||p===contest.q||v11&&p===contest.help);
          const max=drive?pace:pace*burden*(1-p.load*.29)*(burst?1.1:1);
          moveAthlete(p,grounded?p:target?.target??p,max,burst?1.53:target?.boost??1);
          const relative=Math.hypot(p.vx,p.vy)/p.speed;
          p.sprint=clamp(p.sprint+dt*(relative>.72?1:relative>.56?.35:-.68),0,8);
          const cost=(relative**3*.00023+(drive?.00051:0))*(22-p.profile.stamina)/10;
          p.load=clamp(p.load+cost-(p.parking?.000018:.000005),0,.68);
          p.meter.load=p.load;
          continue;
        }
        moveAthlete(p,grounded?p:target?.target??p,intelligent?pace*(1-p.load*.23):pace,v8?(target?.boost??1):1);
        if(intelligent){
          const effort=Math.hypot(p.vx,p.vy)/p.speed;
          p.load=clamp(p.load+(effort>.7?.00051*effort*(22-p.profile.stamina)/10:-.00017),0,.64);
        }
      }
      if(v14)separate(players,tick,mode,carrier??(mode==='SETUP'?restart.holder:mode==='POSTS'?attempt?.kicker:null),contest?.members,!!flight?.setPiece||mode==='SETUP'&&tick>restart.at-18);
    }
    if(v13&&!abort&&events.at(-1)?.type!==(period===1?'PERIOD_END':'MATCH_END'))return {events,track,reason:'EXTRA_TIME_GUARD'};
    if(abort)return {events,track,reason:'ACTUAL_MINUTES_LIMIT:'+abort};
  }
  endMove('Final');
  return {events,track,phases,reason:null};
}

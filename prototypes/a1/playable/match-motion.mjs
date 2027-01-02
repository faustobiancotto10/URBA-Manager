// Presentation clock and field geometry in seconds and metres. The match log supplies
// possession, actors, longitudinal movement and outcome. Lateral routes are staged here.
export const motionStep=1/30;
const width=70;
const lanes=[0,24,29,34,39,44,13,57,49,32,39,5,44,52,65,35];
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const point=(x,y)=>({x:clamp(x,-6,106),y:clamp(y,2,width-2)});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const dirFor=(side,period)=>(side===0)===(period===1)?1:-1;
const kickTypes=new Set(['KICK','BOX_KICK','PENALTY_TOUCH','GOAL_ATTEMPT','CONVERSION_ATTEMPT']);
const goalKicks=new Set(['GOAL_ATTEMPT','CONVERSION_ATTEMPT']);
const pods=[[1,2,4],[3,5,8]];
const ballAt=(player,dir)=>({x:player.x+.82*dir,y:player.y+.55,height:0});

function formation(player,anchor,attacking,period){
  const {slot,side}=player,dir=dirFor(side,period);
  let y=dir>0?lanes[slot]:width-lanes[slot];
  let depth;
  if(attacking){
    const trio=pods.find(group=>group.includes(slot));
    if(trio){
      const channel=trio===pods[0]?-1:1;
      y=anchor.y*.38+35*.62+channel*12+(trio.indexOf(slot)-1)*4;
      depth=3+Math.abs(trio.indexOf(slot)-1)*1.4;
    }else if(slot===9){y=anchor.y-3*dir;depth=3}
    else if(slot===10){y=anchor.y+9*dir;depth=7}
    else if(slot===15){y=anchor.y*.38+35*.62;depth=16}
    else depth=slot<=8?6:slot===11||slot===14?7:9+(slot-12)*2;
  }else{
    // Drift across the channel while keeping the far wing and a deeper sweeper.
    y=mix(y,anchor.y,slot===11||slot===14?.13:.29);
    depth=slot===15?17:slot===11||slot===14?7:4+(slot%3)*1.4;
  }
  return point(anchor.x-dir*depth,y);
}

function firstOwner(frame){
  const event=frame.events[0];
  if(event.type==='TACKLE')return event.carrierId;
  return event.actorIds?.[0]??null;
}

function avatars(report,start){
  const players=report.teams.flatMap(({starters},side)=>starters.map(({playerId:id,position:slot})=>
    ({id,slot,side,number:slot,key:side+'-'+slot,x:0,y:0,vx:0,vy:0,hold:null})));
  for(let i=0;i<start;i++){
    const event=report.frames[i].events[0];
    if(event.type!=='SUBSTITUTION')continue;
    const side=report.teams.findIndex(team=>team.teamId===event.teamId);
    const player=players.find(p=>p.slot===event.position&&p.side===side);
    if(player){
      player.id=event.actorIds[1];
      const bench=report.teams[side].bench.findIndex(p=>p.playerId===player.id);
      player.number=bench>=0?16+bench:player.slot;
    }
  }
  return players;
}

function steer(player,target,pace){
  const dx=target.x-player.x,dy=target.y-player.y;
  const distance=Math.hypot(dx,dy)||1;
  const speed=Math.min(pace,distance*4.8);
  const vx=dx/distance*speed,vy=dy/distance*speed;
  const accel=11*motionStep,change=Math.hypot(vx-player.vx,vy-player.vy)||1;
  player.vx+=(vx-player.vx)*Math.min(1,accel/change);
  player.vy+=(vy-player.vy)*Math.min(1,accel/change);
  player.x=clamp(player.x+player.vx*motionStep,-7,107);
  player.y=clamp(player.y+player.vy*motionStep,1.8,68.2);
}

function moveTo(p,target,pace){
  return p?gap(p,target)/pace:0;
}

export function prepareMotion(report,clip,previous){
  const {frames,teams}=report,first=frames[clip.start],period=first.period;
  const sideOf=id=>teams.findIndex(team=>team.teamId===id);
  const players=previous?.players??avatars(report,clip.start);
  const byId=new Map(players.map(p=>[p.id,p]));
  const get=id=>byId.get(id);
  let owner=previous?previous.owner:get(firstOwner(first));
  let attacking=previous?.attacking??owner?.side??Math.max(0,sideOf(first.priorTeamId??first.teamId));
  let direction=dirFor(attacking,period);
  let ball=previous?.ball??{...point(first.fromX/100,first.events[0].type==='LINEOUT'?4:35),height:0};
  let contact=previous?.contact??null,pattern=previous?.pattern??null;
  const samples=[];
  if(!previous){
    if(owner&&owner.slot!==9)ball.y=clamp(direction>0?lanes[owner.slot]:width-lanes[owner.slot],8,62);
    for(const player of players)Object.assign(player,formation(player,ball,player.side===attacking,period));
    if(owner){Object.assign(owner,ball);ball=ballAt(owner,direction)}
  }
  function record(index,highlights,beaten,contest,clockMs=frames[index].clockMs){
    samples.push({
      index,clockMs,ball:{...ball},contest,
      dots:players.map(({key,id,number,x,y,hold})=>({key,id,number,x,y,hold,active:highlights.has(id),beaten:id===beaten}))
    });
  }
  const beforeSegment=clip.continuous&&frames[clip.start-1]?.period===period?clip.start-1:clip.start;
  record(beforeSegment,new Set(owner?[owner.id]:[]),null,null);

  for(let index=clip.start;index<=clip.end;index++){
    const frame=frames[index],event=frame.events[0],type=event.type;
    const priorIndex=frames[index-1]?.period===period?index-1:index;
    const next=frames[index+1]?.period===period?frames[index+1].events[0]:null;
    const after=frames[index+2]?.period===period?frames[index+2].events[0]:null;
    const sameSide=sideOf(event.teamId);
    const actor=get(event.actorIds?.[0]),receiver=get(event.actorIds?.[1]);
    const beat=get(type==='EVASION'?event.defenderId:next?.type==='EVASION'?next.defenderId:null);
    const tackler=get(type==='TACKLE'?actor?.id:next?.type==='TACKLE'?next.actorIds[0]:next?.type==='EVASION'&&after?.type==='TACKLE'?after.actorIds[0]:null);
    const start={...ball};
    const endX=frame.x/100;
    const carrier=type==='TACKLE'?get(event.carrierId)??owner:actor??owner;
    const rally=type==='CARRY'||type==='TACKLE'||type==='EVASION';
    const passing=(type==='PASS'||type==='OFFLOAD')&&actor&&receiver;
    const kicking=kickTypes.has(type)&&actor;
    const flightReceiver=get(next?.actorIds?.[0]);
    const highlights=new Set(event.actorIds??[]);
    const plans=new Map();
    let seconds=.7,release=0,land=null,contested=null,passTarget=null,runner=null;
    let stageStart=0,impact=0;
    let supportPod=null;
    const direct=(p,target,pace=6.2)=>{if(p)plans.set(p,{target,pace})};
    if(type==='PASS'&&event.pattern)pattern=event.pattern;
    if(passing){
      const selection=receiver.slot;
      const sign=(receiver.y>=actor.y?1:-1);
      const y=selection===9?actor.y+sign*4
        :pattern==='POD'&&selection<=8?actor.y+sign*9
        :pattern==='WIDE'?mix(actor.y,direction>0?lanes[selection]:width-lanes[selection],.72)
        :actor.y+sign*7;
      const depth=type==='OFFLOAD'?1.2:pattern==='WIDE'&&(selection===13||selection===15)?6.3:2.3;
      passTarget=point(actor.x-direction*depth,y);
      seconds=clamp(.55+moveTo(receiver,passTarget,6.7)+gap(actor,passTarget)/28,1.05,4.1);
      release=clamp(1-gap(actor,passTarget)/(23*seconds)-.12,.28,.78);
      direct(receiver,passTarget,6.8);
      if(pattern==='POD')supportPod=pods.find(group=>group.includes(selection));
      actor.hold=null;
      direct(actor,point(actor.x+direction*.55,actor.y),3.2);
      if(pattern==='WIDE'){
        const decoy=players.find(p=>p.side===actor.side&&p.slot===12&&p!==actor&&p!==receiver);
        direct(decoy,point(actor.x+direction*1.8,actor.y+sign*5),6.2);
        const sweep=players.find(p=>p.side===actor.side&&p.slot===15&&p!==actor&&p!==receiver);
        direct(sweep,point(passTarget.x-direction*4,passTarget.y+sign*7.5),6.7);
      }
    }else if(type==='CARRY'&&carrier){
      const openSide=carrier.y>45?-1:carrier.y<25?1:carrier.slot%2?1:-1;
      let lane=carrier.y+openSide*(beat?5.8:pattern==='WIDE'?(carrier.slot===12?-3.5:5):.9);
      if(pattern==='POD')lane=mix(lane,35,.15);
      const target=point(endX,lane);
      const startRun={x:carrier.x,y:carrier.y};
      const dominant=next?.type==='TACKLE'&&next.outcome==='DOMINANT';
      const contactX=dominant?endX+direction*1.9:endX;
      const bend=point(mix(startRun.x,contactX,.48),startRun.y+openSide*(beat?-.8:pattern==='WIDE'?2.8:0));
      runner={player:carrier,target:point(contactX,target.y),start:startRun,bend};
      seconds=clamp(.46+(gap(startRun,bend)+gap(bend,runner.target))/(carrier.slot>=11?6.8:5.8),1.15,9.2);
      direct(carrier,runner.target,carrier.slot>=11?8.4:7.1);
      if(beat)direct(beat,point(bend.x+direction*1.3,bend.y-openSide*1.3),6.4);
      if(tackler)direct(tackler,point(contactX+direction*1.25,target.y-openSide*1.4),7.4);
      owner=carrier;
      if(pattern==='POD')supportPod=pods.find(group=>group.includes(carrier.slot));
      contact=null;
    }else if(type==='TACKLE'&&carrier&&tackler){
      const held=event.outcome==='HELD';
      const lane=carrier.y;
      const meeting=point(carrier.x+direction*.5,lane);
      const tacklePoint=point(endX-direction*.1,lane);
      seconds=clamp(.62+moveTo(tackler,meeting,7.4),.85,3.3);
      direct(tackler,point(tacklePoint.x+direction*1.1,lane-1.2),7.4);
      direct(carrier,tacklePoint,4.5);
      impact=clamp(moveTo(tackler,meeting,7.4)/seconds,.32,.77);
      contact=held?null:{x:endX,y:lane,carrier,tackler};
      if(pattern==='POD')supportPod=pods.find(group=>group.includes(carrier.slot));
      highlights.add(carrier.id);
    }else if(type==='RUCK'){
      if(!contact)contact={...point(endX,ball.y),carrier:owner,tackler:null};
      const carryPod=pattern==='POD'?pods.find(group=>group.includes(contact.carrier?.slot)):null;
      const distanceToClean=p=>gap(p,contact)+(p.slot>8?4:0)-(carryPod?.includes(p.slot)?5:0);
      const clean=players.filter(p=>p.side===attacking&&p!==contact.carrier&&p.slot!==9)
        .sort((a,b)=>distanceToClean(a)-distanceToClean(b)).slice(0,2);
      const guard=players.find(p=>p.side===attacking&&p.slot===9&&p!==contact.carrier);
      const turnover=next?.type==='TURNOVER'&&next.reason==='CONTACT_LOSS'?get(next.actorIds[0]):null;
      const entry=point(contact.x-direction*2.9,contact.y);
      seconds=clamp(.85+Math.max(...clean.map(p=>moveTo(p,entry,6)),0),1.6,3.8);
      clean.forEach((p,i)=>direct(p,point(entry.x,entry.y+(i?1.65:-1.65)),6.2));
      direct(guard,point(entry.x-direction*2.2,entry.y+1.8),5.7);
      direct(contact.tackler,point(entry.x+direction*4.8,entry.y-4),3.7);
      if(turnover){
        direct(turnover,point(contact.x+direction*1.05,contact.y),6.9);
        highlights.add(turnover.id);
      }
      contested={x:contact.x,y:contact.y,lost:!!turnover};
      owner=null;
    }else if(type==='TURNOVER'&&actor){
      direct(actor,point(endX,ball.y),7.5);
      stageStart=moveTo(actor,ball,7.5);
      seconds=clamp(stageStart+.98,1.0,7);
    }else if(kicking){
      const dir=dirFor(actor.side,period);
      const touch=event.outcome==='TOUCH'||type==='PENALTY_TOUCH';
      land=goalKicks.has(type)?point(dir>0?104:-4,event.success?35:43):
        point(endX,touch?(ball.y>35?69:1):mix(ball.y,35,.55));
      if(touch)land.y=ball.y>35?69:1;
      const launch=point(frame.fromX/100-dir*.6,goalKicks.has(type)?clamp(ball.y,9,61):ball.y);
      const prep=.35+moveTo(actor,launch,6.2);
      direct(actor,launch,6.8);
      const landing=type==='BOX_KICK'||next?.type==='TURNOVER'?flightReceiver:null;
      const flight=clamp(.38+gap(ball,land)/18,1.1,3.4);
      const pursuit=landing?moveTo(landing,land,7.6)+.48:0;
      seconds=clamp(Math.max(prep+flight,pursuit),1.6,7.7);
      release=Math.max(.16,1-flight/seconds);
      if(landing){
        direct(landing,point(land.x,land.y),7.6);
        direct(get(next?.contenderId),point(land.x+dir*1.6,land.y+1.3),7.6);
      }
    }else if(type==='HIGH_BALL'&&actor){
      direct(actor,point(endX,ball.y),7.8);
      direct(get(event.contenderId),point(endX+direction*1.15,ball.y+1.25),7.4);
      stageStart=moveTo(actor,ball,7.4)+.18;
      seconds=clamp(stageStart+.62,1,4.4);
    }else if(type==='SCORE'&&event.kind==='TRY'&&actor){
      direct(actor,point(endX+direction*1.5,actor.y),4.6);
      seconds=1.3;
    }else if(type==='LINEOUT'&&actor){
      direct(actor,point(endX,ball.y<35?8:62),6.6);seconds=1.25;
    }else if(type==='EVASION'&&actor){
      direct(actor,point(endX,actor.y+actor.vy*.14),5.5);seconds=.47;
    }

    if(rally&&carrier)highlights.add(carrier.id);
    const count=Math.ceil(seconds/motionStep);
    let throwFrom=start;
    for(let step=1;step<=count;step++){
      const t=step/count,time=step*motionStep;
      const fieldAnchor=owner&&!land&&!contact?owner:ball;
      for(const player of players){
        const plan=plans.get(player);
        const podLead=passing?receiver:carrier;
        const supporting=!plan&&supportPod?.includes(player.slot)&&player.side===podLead?.side&&player!==podLead;
        let target=plan?.target??formation(player,fieldAnchor,player.side===attacking,period);
        let pace=plan?.pace??(player.side===attacking?4.2:4.7);
        if(supporting){
          const leader=passing?passTarget:podLead;
          target=point(leader.x-direction*2.5,leader.y+(player.slot<podLead.slot?-4.2:4.2));
          pace=6.5;
        }
        if(player===runner?.player){
          // Ease into the change of angle without holding or resetting the runner's velocity.
          const a=runner.start,b=runner.bend,c=runner.target;
          const progress=clamp(t*1.25,0,1);
          target=point(mix(mix(a.x,b.x,progress),mix(b.x,c.x,progress),progress),
            mix(mix(a.y,b.y,progress),mix(b.y,c.y,progress),progress));
        }
        if(player===beat&&step>count*.52)target=point(player.x+direction*.22,player.y);
        if(player===contact?.carrier&&type==='RUCK')target=point(contact.x,contact.y);
        if(!plan&&!supporting){
          // Give off-ball runners room without shifting the contact or the ball carrier.
          for(const other of players)if(other!==player&&gap(player,other)<2.6){
            target=point(target.x,target.y+(player.y>=other.y?1:-1)*1.5);
          }
        }
        steer(player,target,pace);
      }
      if(type==='TACKLE'&&t>=impact&&event.outcome!=='HELD'&&carrier&&tackler){
        carrier.hold='down';tackler.hold='tackle';
      }
      if(passing){
        const progress=ease(clamp((t-release)/(1-release),0,1));
        if(!progress){
          const grip=ballAt(actor,direction),gather=ease(clamp(t/release,0,1));
          throwFrom={x:mix(start.x,grip.x,gather),y:mix(start.y,grip.y,gather)};
        }
        const catchAt=ballAt(receiver,direction);
        ball={x:mix(throwFrom.x,catchAt.x,progress),y:mix(throwFrom.y,catchAt.y,progress),height:Math.sin(Math.PI*progress)*.95};
      }else if(land){
        const progress=clamp((t-release)/(1-release),0,1);
        if(!progress){
          const foot=ballAt(actor,dirFor(actor.side,period)),gather=ease(clamp((t/release-.55)/.45,0,1));
          throwFrom={x:mix(start.x,foot.x,gather),y:mix(start.y,foot.y,gather)};
        }
        ball={x:mix(throwFrom.x,land.x,progress),y:mix(throwFrom.y,land.y,progress),
          height:Math.sin(Math.PI*progress)*(type==='BOX_KICK'?6.5:5.5)};
      }else if(type==='RUCK'&&contact){
        const p=contact.carrier??contact;
        ball={x:mix(start.x,p.x-direction*.85,ease(t)),y:mix(start.y,p.y+.58,ease(t)),height:0};
      }else if((type==='TURNOVER'||type==='HIGH_BALL'||type==='LINEOUT')&&actor){
        const progress=ease(clamp((time-stageStart)/.55,0,1));
        const target=ballAt(actor,dirFor(actor.side,period));
        ball={x:mix(start.x,target.x,progress),y:mix(start.y,target.y,progress),height:0};
      }else if(owner){
        const held=ballAt(owner,direction);
        const blend=ease(clamp(time/.2,0,1));
        ball={x:mix(start.x,held.x,blend),y:mix(start.y,held.y,blend),height:0};
      }
      if(type==='RUCK'&&t>.65&&contact?.tackler)contact.tackler.hold=null;
      if(type==='RUCK'&&t>.86&&contact?.carrier)contact.carrier.hold=null;
      const clock=clip.continuous?mix(frames[priorIndex].clockMs,frame.clockMs,t):frame.clockMs;
      const visible=clip.continuous&&type==='SCORE'&&t<1?priorIndex:index;
      record(visible,highlights,beat&&t>.5?beat.id:null,contested,clock);
    }
    if(passing)owner=receiver;
    if(kicking)owner=null;
    if(type==='TURNOVER'||type==='HIGH_BALL'||type==='LINEOUT'){
      if(contact?.carrier)contact.carrier.hold=null;
      if(contact?.tackler)contact.tackler.hold=null;
      owner=actor;
      attacking=actor?.side??(sameSide<0?attacking:sameSide);
      direction=dirFor(attacking,period);
      contact=null;
      pattern=null;
    }
    if(type==='SCORE'&&event.kind==='TRY'){
      owner=null;
      if(actor)actor.hold='down';
    }
  }
  const last=samples.at(-1);
  if(!clip.continuous)for(let i=0;i<15;i++)samples.push(last);
  return {samples,duration:(samples.length-1)*motionStep,
    state:{players,owner,attacking,ball,contact,pattern}};
}

// A single path per half, sampled on the same clock as the teams. Reading it
// does not consume the match RNG. Rewinding or skipping a clip preserves it.
export function officiate(segments,frames,teams){
  let half,prev,ref,flank,advantage,benefit,foulReason,signal,penaltySign,expires,seen,assist,prevA,card;
  for(const clip of segments){
    if(!clip.samples)continue;
    if(clip.period!==half){
      half=clip.period;prev=null;prevA=null;ref={x:49,y:29,vx:0,vy:0};
      assist=[{x:50,y:-1.2,signal:null},{x:50,y:71.2,signal:null}];
      flank=-1;signal=null;advantage=null;seen=-1;card=null;
    }
    clip.assistants=[];
    clip.officials=clip.samples.map((row,index)=>{
      const [i,x,y,,rx,ry,nominal]=row;
      // Added time freezes the scoreboard, never the referee's movement.
      const ms=clip.sampleMs?(clip.startMs??clip.samples[0][6])+index*clip.sampleMs:nominal;
      if(prev&&ms===prev.ms){clip.assistants.push(prevA);return prev;}
      const frame=frames[i],e=frame.events[0];
      const sign=(teams[0].teamId===(frame.teamId??e.teamId))===(half===1)?1:-1;
      if(i!==seen){
        seen=i;
        const penaltyTry=e.kind==='PENALTY_TRY';
        const call=e.type==='PENALTY_DECISION'||penaltyTry?frames[i-1]?.events[0]:e;
        const colour=call?.card??call?.ruling?.card;
        // A pass can follow an advantage call on the same simulation tick.
        for(let j=i-1;j>=0&&frames[j].period===frame.period&&frames[j].tick===frame.tick&&frame.tick!=null;j--){
          const call=frames[j].events[0];
          if(call.type==='ADVANTAGE'){
            advantage=call.outcome==='PLAY'?call.kind:null;
            benefit=call.teamId;foulReason=call.reason;
            signal=advantage?'ADVANTAGE':null;expires=Infinity;break;
          }
        }
        if(e.type==='RESTART_FAULT'){
          card=null;advantage=null;expires=ms+1700;
          signal=e.choice==='SCRUM'?'SCRUM':e.choice==='RETAKE'?null:'TOUCH';
        }else if(e.type==='MARK'){
          card=null;
          signal='FREE_KICK';expires=ms+1700;advantage=null;
        }else if(e.type==='ADVANTAGE'){
          benefit=e.teamId;foulReason=e.reason;advantage=e.outcome==='PLAY'?e.kind:null;
          signal=e.outcome==='PLAY'?'ADVANTAGE':null;expires=Infinity;
        }else if(e.type==='STOPPAGE'&&e.restart){
          advantage=null;signal=e.restart==='SCRUM'?'SCRUM':'TOUCH';expires=ms+1200;
        }else if(call?.type==='INFRINGEMENT'||e.kind==='TRY'||e.type==='KICK_TOUCH'||['KNOCK_ON','FORWARD_PASS'].includes(e.reason)||e.type==='SCORE'){
          advantage=null;
          if(call?.type==='INFRINGEMENT')penaltySign=e.type==='PENALTY_DECISION'?-sign:sign;
          // The sanction and the decision can occur on the same simulation tick.
          // Signal the award first, then show the actual disciplinary decision.
          card=colour?{colour,at:ms+1000}:null;
          signal=penaltyTry||e.kind==='TRY'?'TRY':call?.type==='INFRINGEMENT'?'PENALTY':
            e.type==='KICK_TOUCH'?'TOUCH':e.type==='SCORE'?'GOAL':'SCRUM';
          expires=ms+(colour?3500:2100);
        }
      }
      if(ms>=expires){signal=null;card=null;}
      else if(card&&ms>=card.at)signal=card.colour;
      const hasRuck=rx!=null&&!Number.isNaN(rx);
      const set=hasRuck||['SCRUM','MAUL','LINEOUT','RUCK','TACKLE'].includes(e.type);
      const bx=hasRuck?rx:x,by=hasRuck?ry:y;
      if(by<19)flank=1;
      if(by>51)flank=-1;
      const lead=set?1.7:5;
      const tx=clamp(bx-sign*lead,1,99),ty=clamp(by+(set?4:5.7)*flank,1,69);
      let dx=tx-ref.x,dy=ty-ref.y;
      // Work around the receiving channel and the last feet of the pack.
      for(let k=7;k<97;k+=3){
        if(row[k+2]&8192)continue;
        const a=ref.x-row[k],b=ref.y-row[k+1],sq=a*a+b*b;
        if(sq>6)continue;
        const repel=(6-sq)/Math.max(.3,sq);
        dx+=a*repel;dy+=b*repel;
      }
      const factor=Math.min(2,7.3/(Math.hypot(dx,dy)||1));
      const ax=dx*factor-ref.vx,ay=dy*factor-ref.vy;
      const step=Math.min(1,1.42/(Math.hypot(ax,ay)||1));
      ref.vx+=ax*step;ref.vy+=ay*step;
      ref.x=clamp(ref.x+ref.vx*.2,0,100);ref.y=clamp(ref.y+ref.vy*.2,0,70);
      const goalFlag=signal==='GOAL';
      const touchFlag=signal==='TOUCH'||e.reason==='CARRIER_TOUCH';
      assist=assist.map((a,idx)=>{
        const targetX=clamp(x+(idx?2:-2),0,100);
        const nx=a.x+clamp(targetX-a.x,-1.5,1.5);
        const flag=goalFlag||(touchFlag&&(idx===0?y<35:y>=35));
        return {x:nx,y:idx?71.2:-1.2,signal:flag?'FLAG_UP':null};
      });
      prevA=assist.map(a=>({...a}));
      clip.assistants.push(prevA);
      return prev={ms,x:ref.x,y:ref.y,signal,advantage,benefit,foulReason,sign:signal==='PENALTY'?penaltySign:sign};
    });
  }
}

export function motionAt(motion,seconds){
  const last=motion.samples.length-1;
  if(seconds>=motion.duration)return motion.samples[last];
  const step=motion.step??motionStep;
  const i=Math.min(last-1,Math.floor(Math.max(0,seconds)/step+1e-9));
  const nextTime=i+1===last?motion.duration:(i+1)*step;
  const t=clamp((seconds-i*step)/(nextTime-i*step),0,1);
  const a=motion.samples[i],b=motion.samples[i+1];
  const between=(left,right)=>({...left,x:mix(left.x,right.x,t),y:mix(left.y,right.y,t)});
  const previous=motion.samples[i-1]??a,next=motion.samples[i+2]??b;
  const smooth=(p0,p1,p2,p3)=>{
    const v1=(p2-p0)/2,v2=(p3-p1)/2,curve=t*t*(3-2*t);
    const position=mix(p1,p2,curve)+v1*t*(t-1)*(t-1)+v2*t*t*(t-1);
    return clamp(position,Math.min(p1,p2),Math.max(p1,p2));
  };
  return {...a,motion:a.motion?.rotation&&b.motion?.rotation?
      {...a.motion,rotation:a.motion.rotation.map((v,i)=>mix(v,b.motion.rotation[i],t))}:a.motion,
    official:a.official?between(a.official,b.official):null,
    assistants:a.assistants&&b.assistants?a.assistants.map((item,idx)=>between(item,b.assistants[idx])):null,
    playMs:motion.step?mix(a.playMs,b.playMs,t):undefined,clockMs:mix(a.clockMs,b.clockMs,t),ball:b.exchange&&t<1?a.ball:{...between(a.ball,b.ball),height:mix(a.ball.height,b.ball.height,t)},
    dots:a.dots.map((dot,index)=>{
      if(!motion.step)return between(dot,b.dots[index]);
      const prior=previous.dots[index],end=b.dots[index],after=next.dots[index];
      if(dot.absent!==end.absent)return dot;
      if(dot.number!==end.number)return between(dot,end);
      // A director cut may skip whole strides. Expose the local velocity
      // independently of how many frames have actually been painted.
      return {...dot,vx:(end.x-dot.x)/step,vy:(end.y-dot.y)/step,
        x:smooth(prior.x,dot.x,end.x,after.x),y:smooth(prior.y,dot.y,end.y,after.y)};
    })};
}


// The motor emits physical samples in field metres. The renderer interpolates
// neighbouring samples only, with no tactical decisions or selected actors.
export function trackedMotion(clip){
  let shirts=clip.shirtNumbers;
  const samples=clip.samples.map((row,i)=>{
    if(row.length>97)shirts=Array.from(row.slice(97));
    const [index,x,y,height,ruckX,ruckY,clockMs]=row;
    const prev=clip.samples[i-1];
    // Dead-ball replacement is a camera cut, never a 50 m interpolation.
    const exchange=!!prev&&Math.hypot(x-prev[1],y-prev[2])>10&&row.some((v,j)=>j>=9&&j<97&&j%3===0&&v<0);
    return {index,exchange,motion:clip.motion?.[i],official:clip.officials?.[i],assistants:clip.assistants?.[i]??null,clockMs,playMs:(clip.startMs??clip.samples[0][6])+i*clip.sampleMs,ball:{x,y,height},contest:ruckX===null||Number.isNaN(ruckX)?null:{x:ruckX,y:ruckY},dots:shirts.map((number,i)=>{
      const base=7+3*i,x=row[base],y=row[base+1],flags=row[base+2];
      return {key:Math.floor(i/15)+'-'+(i%15+1),number,x,y,captain:flags<0,active:!!(flags&4),
        fatigue:(flags>>20&15)?(flags>>20&15)/15-1/15:undefined,
        motionCode:flags>>24&63,recoil:!!(flags&1073741824),
        fend:flags&65536?1:flags&131072?-1:0,bump:!!(flags&262144),power:!!(flags&32768),counter:!!(flags&16384),absent:!!(flags&8192),reaction:flags&512?'FALL':flags&1024?'WRONG':flags&2048?'CLIP':flags&4096?'MISS':null,
        offside:!!(flags&2),hold:flags&1?'down':flags&524288?'jump':flags&256?'lift':flags&128?'drive':flags&64?'maul':flags&32?'ruck':flags&16?'scrum':flags&8?'lineout':null};
    })};
  });
  return {samples,duration:(clip.durationMs??(samples.length-1)*clip.sampleMs)/1000,step:clip.sampleMs/1000};
}

// A broadcast cutaway uses its own seconds. Never insert samples in the
// match track, where the indices also drive substitutions and rewind.
export function refereeMeeting(frames,teams,after,through){
  for(let i=Math.max(0,after+1);i<=through;i++){
    const {events:[e],tick}=frames[i];
    if(!e.leaders||!e.toss&&!e.ruling?.warning&&!e.ruling?.card)continue;
    const members=[];
    const add=(side,id,captain)=>{
      if(!id||members.some(a=>a.id===id))return;
      const team=teams[side];
      const starter=team.starters.find(a=>a.playerId===id);
      const sub=team.bench.findIndex(a=>a.playerId===id);
      if(!starter&&sub<0)return;
      members.push({id,side,number:starter?.position??16+sub,captain});
    };
    if(e.toss){
      e.leaders.forEach((id,side)=>add(side,id,true));
    }else{
      const side=teams.findIndex(t=>t.teamId===e.teamId);
      if(side<0)continue;
      add(side,e.leaders[side],true);
      if(e.ruling.card)add(side,e.actorIds[0],false);
    }
    if(!members.length)continue;
    const card=e.ruling?.card??null;
    return {index:i,tick,members,card,elapsed:0,duration:card?3.6:2.8,
      choice:e.toss?.choice,winner:e.toss?teams.findIndex(t=>t.teamId===e.toss.winner):null};
  }
  return null;
}

export function meetingPose(scene){
  const {elapsed:t,card,choice,winner,members}=scene;
  const wave=(start,length)=>Math.sin(Math.PI*clamp((t-start)/length,0,1));
  const shown=card&&t>=1.85;
  const actors=members.map((member,i)=>{
    const sign=i===0?-1:1;
    const arrival=clamp((t-i*.12)/.95,0,1);
    const leaving=!member.captain&&shown?clamp((t-2.8)/.8,0,1):0;
    const walk=wave(i*.12,.95)+wave(2.8,.8)*Number(!member.captain);
    const answer=member.side===winner||!choice&&member.captain;
    const turn=member.side===winner&&choice==='END'?ease(clamp((t-1.65)/.65,0,1)):ease(leaving);
    return {...member,x:sign*(1.85+1.85*(1-ease(arrival))+2*ease(leaving)),y:.95+.66*(1-arrival),
      heading:mix(sign<0?-.42:Math.PI+.42,sign<0?-Math.PI:2*Math.PI,turn),
      speed:walk*3.3,stride:arrival*8+leaving*8,
      gesture:{kind:answer?'CALL':member.captain?'HIPS':'HEAD',amount:wave(answer?1.45:1.1,1.32)}};
  });
  const target=choice?winner:card?1:0;
  actors.unshift({id:'official',side:2,number:'R',x:0,y:0,heading:target===1?.58:Math.PI-.58,
    speed:0,stride:0,signal:shown?card:null,gesture:{kind:'CALL',amount:wave(.38,1.34)}});
  const label=choice?(t<1.55?'Sorteo · Capitanes':(winner===0?'Local':'Visitante')+(choice==='KICK'?' elige patear':' elige campo')):
    shown?(card==='RED'?'Roja':'Amarilla')+' · '+members.at(-1).number:
    card?'El árbitro llama al capitán y al jugador':'Advertencia al capitán';
  return {actors,label,shown};
}

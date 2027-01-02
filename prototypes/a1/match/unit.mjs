import {clamp,distance,pitch,progress} from './spatial-laws.mjs';

const ready=(p,tick)=>!p.offside&&p.down<=tick&&p.checked<=tick;
const wideOf=(p,y,way)=>way*(p.y-y);

// A phase remembers the quality of the preceding ball. A second slow recycle
// presents different options from a first-phase ball at the same coordinates.
export function readPhase(plan,previous,source,tactic,attack,defence,tick){
  const {mark,sign,roles}=plan;
  const gain=previous?sign*(mark.x-previous.mark.x):0;
  const stalled=previous&&gain<1.5?(previous.stalled||0)+1:0;
  const broken=['HIGH_BALL','TURNOVER','LOOSE'].includes(source);
  const units=way=>{
    const inLane=p=>wideOf(p,mark.y,way)>1&&wideOf(p,mark.y,way)<20&&ready(p,tick);
    const runners=attack.filter(p=>inLane(p)&&sign*(p.x-mark.x)<2&&distance(mark,p)<18);
    const markers=defence.filter(p=>inLane(p)&&sign*(p.x-mark.x)>-1&&sign*(p.x-mark.x)<10);
    return runners.length-markers.length;
  };
  Object.assign(plan,{source,stalled,broken,gain,passers:new Set(),supply:units(plan.way),
    routes:new Map(),bound:new Set(),nextLane:tick});
  // In transition, use the runners already on either shoulder. Avoid making
  // a returning wing run across the field to find a nominal channel.
  for(const [p,r] of roles){
    if(broken&&p.slot!==9){
      const gap=p.y-mark.y;
      r.y=clamp(mark.y+(Math.sign(gap)||plan.way)*Math.max(3.5,Math.abs(gap)),2,68);
      r.depth=Math.min(r.depth,2.5+Math.abs(gap)*.23);
      r.delay=Math.min(r.delay,Math.round(Math.abs(gap)*.22));
    }
    if(!broken&&['pivot','sweep','strike'].includes(r.job)){
      r.depth+=source==='SCRUM'?1.8:source==='LINEOUT'?1:0;
      r.delay+=stalled>=2?1:0;
    }
    if(r.job==='tip'||r.job==='unders')r.angle-=plan.way*1.2;
    if(r.job==='outside')r.angle+=plan.way*2.7;
  }
}

// Workers at the breakdown can't also be the playmaker or pod tip.
// Trade the most urgent vacant roles first, once the cleaners have committed.
export function bindWorkers(plan,workers,tick){
  plan.bound=new Set(workers);
  const {roles,mark,sign}=plan;
  const urgent=r=>['tip','pivot','blind'].includes(r.job)&&r.delay<5;
  for(const p of workers){
    const r=roles.get(p);
    if(!r||!urgent(r))continue;
    const cost=q=>distance(q,{x:mark.x-sign*r.depth,y:r.y})+((q.slot<=8)!==(p.slot<=8)?4:0);
    const spare=[...roles.keys()].filter(q=>!plan.bound.has(q)&&ready(q,tick)&&q.slot!==9&&!urgent(roles.get(q)))
      .sort((a,b)=>cost(a)-cost(b))[0];
    if(spare&&cost(spare)<21){roles.set(p,roles.get(spare));roles.set(spare,r);}
  }
}

export function runRoute(plan,p,ref,tick,base,pace,send){
  const {sign,mark,roles}=plan,r=roles.get(p),old=plan.routes.get(p);
  const age=plan.released===null?-1:tick-plan.released;
  const ahead=sign*(p.x-ref.x);
  const side=Math.sign(p.y-ref.y)||plan.way;
  let task='SET',target=base;
  if(plan.bound.has(p)&&age>=0){
    task='FOLD';
    target=pitch(ref.x-sign*3.5,mark.y+side*(4+p.slot%3*2));
    pace=.78;
  }else if(r.job==='sweep'&&Math.abs(ref.y-p.y)>15&&age>=0){
    task='COVER';
    target=pitch(plan.front-sign*13,ref.y*.65+r.y*.35);
  }else if(age>=0&&plan.passers.has(p)){
    task='TRAIL';
    target=pitch(ref.x-sign*2.8,ref.y+side*4.3);
  }else if(age>=0&&ahead>1.6){
    task='RELOAD';
    target=pitch(ref.x-sign*2.8,p.y+side*1.2);
  }else if(age>=0&&distance(p,ref)<13&&sign*(ref.x-mark.x)>4&&r.job!=='width'){
    task='SUPPORT';
    const outside=['sweep','pivot','outside','strike'].includes(r.job);
    target=pitch(ref.x-sign*(outside?3.5:1.9),ref.y+side*(outside?6.8:3.1));pace=1;
  }else if(age>=r.delay&&Math.abs(ref.y-r.y)<18){
    task='HIT';
    if(old?.task==='HIT'&&old.until>tick){send(p,old.target,old.pace);return;}
    // Run through the pass instead of braking on the projected reception.
    if(r.job!=='half'&&ahead<-.8)target=pitch(mark.x+sign*Math.max(3,sign*(ref.x-mark.x)+3),r.y+r.angle);
  }else if(r.job==='width'||r.job==='edge')task='WIDTH';
  else if(age>=0&&r.job==='sweep')task='SWEEP';
  plan.routes.set(p,{task,target,pace,until:tick+3});
  send(p,target,pace);
}

// Predict whether a receiver can get beyond the first defender before the
// cover arrives. The same pass may be useful against a blitz and poor vs drift.
export function passingWindow(plan,p,q,to,time,defence,tick){
  const {sign,mark}=plan;
  const velocity=clamp(sign*q.vx+q.acceleration*time*.65,0,q.speed);
  const arrival=to.x+sign*velocity*.55;
  let pressure=10,cover=0;
  for(const d of defence){
    if(!ready(d,tick))continue;
    const dx=sign*(d.x+d.vx*time-arrival);
    const dy=d.y+d.vy*time-to.y;
    if(dx< -2||Math.abs(dy)>9)continue;
    pressure=Math.min(pressure,Math.hypot(dx,dy));
    if(Math.abs(dy)<4&&dx<6)cover++;
  }
  const role=plan.roles.get(q)?.job;
  const width=wideOf(to,p.y,plan.way);
  const recycle=plan.passers.has(q)||plan.bound.has(q);
  const gain=sign*(arrival-mark.x);
  const link=['pivot','sweep'].includes(role)&&width>0&&plan.supply>=0;
  return clamp(pressure-3,-2,3)*.55+clamp(gain,-4,3)*.32-cover*.55+
    (link?.85:0)-(recycle?3:0)-(plan.passers.size&&width<0&&cover?1.4:0);
}

export function chooseLane(plan,p,defenders,tick){
  if(plan.runner===p&&tick<plan.nextLane)return plan.lane;
  const {sign}=plan;
  const vision=clamp((p.profile.decisions+p.profile.vision)/34,.35,1);
  const reach=clamp(sign*p.vx*.8+3,4,9);
  let best=-Infinity,lane=p.y;
  for(const delta of [0,2.8,-2.8,5.6,-5.6]){
    const y=clamp(p.y+delta,1.7,68.3);
    let gap=10;
    for(const d of defenders){
      if(!ready(d,tick)||sign*(d.x-p.x)<-.5)continue;
      const t=clamp(sign*(d.x-p.x)/(p.speed+2),0,.9);
      const dx=sign*(d.x+d.vx*t*vision-p.x);
      const dy=d.y+d.vy*t*vision-y;
      gap=Math.min(gap,Math.hypot((dx-reach)*.6,dy));
    }
    const value=gap*vision-.38*Math.abs(delta-p.vy*.42)-Math.max(0,4-Math.min(y,70-y))*.8;
    if(value>best){best=value;lane=y;}
  }
  plan.runner=p;plan.nextLane=tick+3;plan.lane=lane;
  return lane;
}

// Actual approach speeds and the tackler's shoulder decide how long the
// pair remain upright, and in which direction they finish the tackle.
export function contactDrive(p,q,sign,dominant){
  const momentum=sign*(p.vx+q.vx*.65)+(p.skill.carry-q.skill.defense)*.25;
  const square=clamp(1-Math.abs(q.y-p.y)/1.8,0,1);
  const metres=dominant?-clamp(.4+square-momentum*.1,.2,1.8):
    clamp(.18+momentum*.15+(1-square)*.45,.25,2.6);
  return {metres,ticks:Math.ceil(3+Math.abs(metres)*1.6)};
}

export function formationTarget(kind,p,mark,taking,tempo=false){
  const {x,y}=mark,side=y<35?1:-1,n=p.slot;
  if(kind==='SCRUM'){
    if(n===9)return pitch(x-taking*.45,y+side*3.4);
    const row=n<=3?0:n<=7?1:2;
    const channel=[0,-1,0,1,-.52,.52,-1.55,1.55,0][n];
    if(n<=8)return pitch(x-taking*(.66+1.24*row),y+channel*1.29);
    if(tempo){
      const room=side>0?70-y:y;
      const wide=side>0?14:11;
      const [offset,depth]=n===10?[9.2,9.8]:n===12?[15.5,11.7]:
        n===13?[Math.min(room-10,23),13.6]:n===15?[17.8,17.5]:
        n===wide?[room-3,14]:[-Math.min(11,67-room),9.4];
      return pitch(x-taking*depth,y+side*offset);
    }
  }else{
    if(n===2)return pitch(x-taking*.75,y+side*1.5);
    if(n===9)return pitch(x-taking*4,y+side*8);
    if(n<=8){
      const index=[1,3,4,5,6,7,8].indexOf(n);
      return pitch(x-taking*.83,y+side*(4.3+index*1.48));
    }
  }
  const rank=[11,10,12,13,15,14].indexOf(n);
  return pitch(x-taking*((kind==='SCRUM'?9:11)+(n===15?8:rank*.7)),
    kind==='SCRUM'?4+rank*12:side>0?12+rank*10.6:58-rank*10.6);
}

export function touchMark(from,exit,sign,bounced,clear,penalty){
  const noGain=!penalty&&!bounced&&!(clear&&progress(from.x,sign)<=22);
  return {noGain,x:clamp(noGain&&sign*(exit.x-from.x)>0?from.x:exit.x,5,95)};
}

// Keep a sweeping defender between a break and the posts. When the line
// is beaten, choosing the nearest jersey often assigns a trailing forward.
// Find a reachable meeting point with a running start instead.
// Project in the carrier's frame. Use a finite lateral horizon, since a
// runner moving across the field can straighten before the cover arrives.
export function pursuit(plan,group,p,tick,send){
  const {sign}=plan,room=Math.max(0,100-progress(p.x,sign));
  const forward=Math.max(0,sign*p.vx),paths=[];
  for(const d of group){
    if(!ready(d,tick)||plan.bound.has(d)||d.falseRead?.until>tick)continue;
    const depth=(d.x-p.x)*sign;
    if(depth< -5||Math.abs(p.y-d.y)>32)continue;
    const read=clamp((d.profile.decisions+d.skill.defense)/36-.3*d.load,.25,1);
    const lag=.36-.23*read,speed=d.speed*(1-.29*d.load);
    const stop=Math.max(1,d.brake*(1-.3*d.load)),accel=Math.max(1,d.acceleration*(1-.3*d.load));
    const horizon=Math.min(4,room/Math.max(2,forward));
    let best;
    for(let i=1;i<=Math.max(1,Math.ceil(horizon*5));i++){
      const t=Math.min(horizon,i*.2),coast=Math.min(lag,t);
      const x=p.x+sign*Math.min(room,forward*t);
      const y=clamp(p.y+p.vy*t/(1+.54*t*t),.5,69.5);
      const dx=x-d.x-d.vx*coast,dy=y-d.y-d.vy*coast,dist=Math.hypot(dx,dy)||.001;
      const along=(dx*d.vx+dy*d.vy)/dist,cross=(dx*d.vy-dy*d.vx)/dist;
      const moving=Math.max(0,t-coast),drive=Math.min(moving,Math.max(0,(speed-along)/accel));
      const reach=along*drive+.5*accel*drive*drive+speed*(moving-drive);
      const miss=dist-1.35-reach+Math.abs(cross)*Math.min(.5,Math.abs(cross)/stop)*.34;
      // Do not let a trailing pursuer displace a defender in front.
      const cost=t+Math.max(0,miss)*.65+(depth<-.6&&forward>2?1.3:0);
      if(!best||cost<best.cost)best={d,x,y,cost,stop,read};
      if(miss<=0)break;
    }
    paths.push(best);
  }
  paths.sort((a,b)=>a.cost-b.cost);
  for(const [i,{d,x,y,stop,read}] of paths.slice(0,2).entries()){
    // Match lateral speed before planting. Keep the second tackler inside.
    const delta=y-d.y,closing=(d.vy-p.vy)*Math.sign(delta);
    const braking=closing>0&&closing*closing/(2*stop)>.65*Math.abs(delta);
    const inside=i?(y<35?1.55:-1.55):0;
    const aim=braking?delta*.38+p.vy*.18:delta;
    // Stay square just outside contact range when a runner can step
    // either way. Accelerate again once the target has committed.
    const depth=sign*(d.x-p.x);
    const set=depth>2&&depth<7&&Math.abs(delta)<2.8&&forward<4;
    const pace=set?.55:braking?.78:1;
    const cushion=clamp((sign*(d.x-p.x)-1)/5,0,1)*(.45+read*.5);
    send(d,pitch(x+sign*(cushion+i*.9),d.y+aim+inside),pace,1+.25*read);
  }
}
export function coverBreak(plan,group,runner,tick,send,track=false){
  if(!runner||plan.released===null)return;
  if(track)return pursuit(plan,group,runner,tick,send);
  if(plan.launcher){
    const sign=plan.sign,pace=sign*runner.vx;
    if(pace<2.6)return;
    const remaining=100-progress(runner.x,sign);
    const horizon=Math.min(4.5,remaining/pace);
    const paths=[];
    for(const d of group){
      if(!ready(d,tick)||plan.bound.has(d))continue;
      const speed=d.speed*(1-.29*d.load);
      const react=clamp(.66-(d.profile.decisions+d.skill.defense)*.013+d.load*.22,.14,.65);
      let best=null;
      for(let t=.2;t<=horizon+.19;t+=.2){
        const x=runner.x+sign*Math.min(remaining,pace*t);
        const y=clamp(runner.y+runner.vy*Math.min(t,.92),.5,69.5);
        const coast=Math.min(react,t);
        const need=Math.hypot(x-d.x-d.vx*coast,y-d.y-d.vy*coast);
        const short=need-speed*(t-coast)-1.25;
        if(!best||short<best.short)best={d,x,y,t,short};
        if(short<=0)break;
      }
      if(best)paths.push(best);
    }
    const cost=a=>a.t+Math.max(0,a.short)*.45;
    paths.sort((a,b)=>cost(a)-cost(b));
    for(const [i,{d,x,y}] of paths.slice(0,3).entries()){
      // The second closes the inside shoulder. The third tracks the offload.
      const offset=i===0?0:i===1?(y<35?1.3:-1.3):clamp((d.y-y)*.55,-5,5);
      send(d,pitch(x+sign*(i?1:0),y+offset),1);
    }
    return;
  }
  const {sign}=plan,depth=d=>sign*(d.x-runner.x);
  const speed=clamp(sign*runner.vx,2,8);
  const candidates=group.filter(d=>ready(d,tick)&&depth(d)>-.4&&!plan.bound.has(d));
  const approach=candidates.filter(d=>depth(d)<7&&Math.abs(d.y-runner.y)<4);
  const urgent=sign*(runner.x-plan.mark.x)>1||approach.length<2;
  if(!urgent||speed<3)return;
  const interceptors=[];
  for(const d of candidates){
    const anticipation=clamp((d.profile.decisions+d.skill.defense)/34-d.load*.4,.35,1);
    const pace=d.speed*(1-.23*d.load);
    const until=Math.min(4,(depth(d)+1.4)/speed);
    for(let t=.2;t<=until+.01;t+=.2){
      const x=runner.x+sign*speed*t;
      const y=runner.y+runner.vy*Math.min(t,.9)*anticipation;
      const path=Math.hypot(d.x+d.vx*.26-x,d.y+d.vy*.26-y);
      if(path>pace*Math.max(0,t-.35)+1.8)continue;
      interceptors.push({d,x,y,t});break;
    }
  }
  interceptors.sort((a,b)=>a.t-b.t);
  for(const {d,x,y} of interceptors.slice(0,2)){
    // Close from in front. Stay on the inside shoulder rather than retreating
    // downfield at a fixed distance from the ball.
    send(d,pitch(x-sign*.85,y+(y-d.y)*.32),1);
  }
}

// Closest relative position over the last 200 ms. Sampling only the end
// points can miss two opponents crossing at full running speed.
export function wrapDistance(p,d){
  const x=p.x-d.x,y=p.y-d.y,vx=p.vx-d.vx,vy=p.vy-d.vy;
  const ago=clamp((x*vx+y*vy)/(vx*vx+vy*vy||1),0,.2);
  return Math.hypot(x-vx*ago,y-vy*ago);
}

// Keep a kick chase connected to the take-off point. Leave a rear triangle
// for a return or an immediate turnover. Offside restrictions are applied by
// the flight controller after these assignments.
export function kickShape(kick,kicking,receiving,sign,tick,send){
  const {from,land}=kick;
  const legal=kicking.filter(p=>ready(p,tick)&&!kick.offside.has(p));
  const rank=players=>players.slice().sort((a,b)=>distance(a,land)/a.speed-distance(b,land)/b.speed);
  const race=kick.organised?rank(legal.filter(p=>p!==kick.kicker&&p.slot!==15)).slice(0,1+(kick.chase??1)):
    rank(legal).slice(0,kick.chase==null?(kick.style==='BOX'?2:1):1+kick.chase);
  const line=legal.filter(p=>!race.includes(p)&&p.slot!==15&&p!==kick.kicker).sort((a,b)=>a.y-b.y);
  const length=sign*(land.x-from.x);
  for(const p of legal)send(p,pitch(from.x+sign*Math.max(0,length-21),p.slot===15?35:land.y),.9);
  for(const p of race)send(p,pitch(land.x,land.y),1);
  if(kick.organised)send(kick.kicker,pitch(from.x+sign*Math.max(1,length-14),35),.74);
  line.forEach((p,i)=>{
    const across=((i+.5)/line.length-.5)*56;
    const y=clamp(land.y*.54+35*.46+across,2,68);
    const depth=clamp(length*.15+Math.abs(y-land.y)*.32,3,15);
    send(p,pitch(land.x-sign*depth,y),.94);
  });
  const cover=rank(receiving.filter(p=>ready(p,tick)));
  cover.forEach((p,i)=>{
    const channel=clamp(p.y*.72+land.y*.28,2,68);
    if(i===0)send(p,pitch(land.x,land.y),1);
    else if(i<=2)send(p,pitch(land.x+sign*3,land.y+(i===1?-3:3)),.95);
    else send(p,pitch(land.x+sign*(p.slot===15?13:5),channel),.82);
  });
}

// At the end of one continuous tackle, the carrier can reach for the line
// once. A second set of arms above the ball makes grounding much harder.
export function grounding(p,q,helpers,sign,drive){
  const gap=100-progress(p.x,sign);
  const reach=clamp(.56+p.profile.balance*.022-p.load*.24+(drive.metres<0?-.23:0),.3,1);
  if(gap>reach)return 'SHORT';
  const wrap=distance(p,q)<1.5&&sign*(q.x-p.x)>=-.35;
  const control=p.profile.balance+p.skill.carry-p.load*6;
  const block=q.skill.defense+q.skill.ruck*.75+(helpers?6:0)+(drive.metres<0?3:0);
  return wrap&&block>control?'HELD_UP':'GROUND';
}

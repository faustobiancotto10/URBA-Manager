import {podRoute} from './pods.mjs';
import {clamp,distance,pitch,progress} from './spatial-laws.mjs';

const mobile=(p,t)=>!p.offside&&p.down<=t&&p.checked<=t;
const podJobs=new Set(['tip','inside','outside']);

// Keep assignments by channel even when a cleaner trades shirts with a runner.
// The receiver in flight is the centre of the next wave, not a new phase.
export function prepareWaves(plan,defenders,tactic,slow){
  plan.wave={defenders,tactic,slow,returns:new Map()};
  for(const role of plan.roles.values()){
    if(podJobs.has(role.job))role.group=role.delay;
    if(role.job==='pivot')role.y=clamp(role.y+plan.way*1.4,2,68);
  }
}
export function noteRelease(plan,p,q,tick,offload){
  const {way,sign,wave}=plan;
  const flank=Math.sign(q.y-p.y)||way;
  wave.delivery=q;
  wave.returns.clear();
  if(!offload&&p.slot>9&&Math.abs(q.y-p.y)<(plan.phasePlay?10:8.5)&&sign*(p.x-q.x)<4.5&&
      !plan.passers.has(q)&&!plan.broken&&p.profile.agility+p.profile.vision>18){
    const y=q.y+flank*3.6;
    if(y>2&&y<68)wave.returns.set(p,{q,flank,until:tick+13,inside:q.y-flank*3.6});
  }
}

export function waveRoute(plan,p,carrier,ref,tick,send){
  const {wave,roles,sign,way,mark}=plan,r=roles.get(p);
  const lead=carrier??wave.delivery,head=roles.get(lead);
  const depth=sign*(ref.x-p.x),gap=Math.abs(p.y-ref.y);
  const flank=Math.sign(r.y-ref.y)||way;
  const {tactic,slow}=wave;
  const speed=clamp(sign*(lead?.vx??0),0,8);
  const gain=sign*(ref.x-mark.x);
  const run=(task,x,y,pace)=>{
    const old=plan.routes.get(p);
    let target=pitch(x,y);
    if(old?.task===task&&distance(target,old.target)<.65)target=old.target;
    if(plan.phasePlay&&old&&['HOLD','SET','RUN','FIX'].includes(task)&&
       ['HOLD','SET','RUN','FIX'].includes(old.task)&&old.until>tick&&depth>1.4){
      send(p,old.target,old.pace);return;
    }
    plan.routes.set(p,{task,target,pace,until:tick+3});
    send(p,target,pace);
  };
  if(plan.bound.has(p)||!mobile(p,tick)){
    return run('FOLD',mark.x-sign*3.6,mark.y+flank*(4+p.slot%3*2),.66);
  }
  const wrap=wave.returns.get(p);
  if(wrap&&wrap.q===lead&&tick<wrap.until){
    const around=wrap.flank*(p.y-ref.y)>.3&&depth>0;
    return run(around?'RETURN':'LOOP',ref.x-sign*(around?1.2:depth<0?6.5:3),ref.y+wrap.flank*4.8,1);
  }
  if(plan.layers&&r.job==='width'&&gap>13){
    // Keep the far wing outside the support funnel until the ball reaches him.
    return run('WIDTH',ref.x-sign*clamp(7.4+gap*.065-speed*.34,5,11),r.y,.78);
  }
  if(plan.phasePlay&&podRoute(plan,p,lead,ref,tick,run))return;
  if(plan.passers.has(p))return run('TRAIL',ref.x-sign*2.6,ref.y+flank*3.6,.87);
  if(r.job==='half')return run('TRAIL',ref.x-sign*3.1,ref.y-way*2.3,.93);
  // A back coming from depth can straighten on the inside shoulder of the
  // pivot. Offer a flat target before the passer commits to the loop.
  if(plan.tempo&&lead?.slot>=10&&lead!==p&&gap<16&&depth>-.65&&gain<12){
    const outside=way*(p.y-ref.y);
    const layer=lead.slot===10||lead.slot===12||head?.job==='pivot';
    const tracking=wave.defenders.filter(d=>mobile(d,tick)&&sign*(d.x-ref.x)>0&&
      sign*(d.x-ref.x)<10&&Math.abs(d.y-ref.y)<10);
    const drift=tracking.reduce((v,d)=>v+way*d.vy,0);
    if(layer&&r.job==='unders'&&outside>1.3)
      return run('CUT',ref.x+sign*3.5,ref.y+way*(drift>1?-1.3:2.8),.98);
    const runner=[11,14,15].includes(p.slot);
    const screen=[...roles].some(([a,role])=>role.job==='unders'&&a!==lead&&
      !plan.bound.has(a)&&way*(a.y-ref.y)>1&&way*(a.y-ref.y)<9&&sign*(a.x-p.x)>1.2);
    if(layer&&screen&&outside>3&&['strike','sweep'].includes(r.job)&&drift<4)
      return run('BACK_DOOR',ref.x-sign*(depth>5?1.9:3.4),ref.y+way*9.6,.86);
    if(runner&&gap>3&&depth>1.2&&gap<12.5&&(drift>1||!screen||outside<0)){
      const shoulder=ref.y+Math.sign(p.y-ref.y)*2.5;
      return run('TRAIL_IN',ref.x+sign*3.2,shoulder,.99);
    }
  }
  if((head?.job==='pivot'||head?.job==='sweep')&&r.job==='unders'&&gap<11){
    const depthAtCatch=clamp(sign*p.vx*.45+.85,1.4,3.5);
    return run('CUT',ref.x+sign*(depth>depthAtCatch?2:-depthAtCatch),ref.y+way*3.7,.89);
  }
  const mate=r.group!==undefined&&r.group===head?.group;
  const behind=head?.group!==undefined&&['pivot','sweep','strike'].includes(r.job)&&gap<11&&
    (!plan.layers||!plan.outlet||plan.outlet===p);
  const lineSide=Math.sign(r.y-(head?.y??ref.y))||flank;
  if((mate&&gap<12)||behind){
    const width=behind?4.7:2.75;
    const cushion=behind?4.3:1.65;
    // Brake early enough to stay behind the ball if the tip gets stopped.
    const closing=Math.max(0,sign*p.vx-speed);
    const check=depth<cushion+closing*closing/(2*p.acceleration);
    return run(behind?'ESCAPE':'SHOULDER',ref.x-sign*(cushion-(check?0:Math.min(speed*.46,2))),
      ref.y+lineSide*width,check?.53:1);
  }
  if(plan.layers&&plan.broken){
    // Staged collective reaction to a line break: close trailers surge on
    // staggered hips, second wave tracks at depth, far forwards fold cleanly.
    if(r.job==='width'&&gap>15){
      return run('WIDTH',ref.x-sign*clamp(5.2+gap*.05,4.2,9),r.y,.92);
    }
    if(gap<10.5&&r.job!=='width'){
      const laneOffset=clamp(gap*.58,3.2,6.2);
      const trailDepth=gap<5.5?1.8:3.1;
      return run('SUPPORT',ref.x-sign*trailDepth,ref.y+flank*laneOffset,1.02);
    }
    if(gap<18&&p.slot>=9){
      return run('SUPPORT',ref.x-sign*5.2,ref.y+flank*clamp(gap*.72,6.8,12),.94);
    }
    if(p.slot<=8&&gap>=12){
      return run('FOLD',ref.x-sign*7.5,r.y*.65+ref.y*.35,.78);
    }
  }
  const supportLane=!plan.layers||!['edge','sweep','strike','width'].includes(r.job)||gain>12&&gap<6.5;
  const closeEnough=!plan.layers||gap<6.8&&depth>.35;
  if(gain>4&&gap<11&&r.job!=='width'&&supportLane&&closeEnough){
    if(plan.layers)return run('SUPPORT',ref.x-sign*(gap<5?2.0:3.0),ref.y+flank*(gap<5?3.6:6.4),.96);
    return run('SUPPORT',ref.x-sign*(gap<5?1.7:2.7),ref.y+flank*(gap<5?3.1:6),.98);
  }
  // Advance the next layer only when there is time and depth for a catch.
  // The inside centre cuts across, the sweep stays behind that runner.
  const first=r.job==='tip'&&r.group===0;
  const second=['strike','width','edge','sweep'].includes(r.job)||r.group>0;
  const outside=Math.abs(r.y-ref.y);
  const delay=(first?0:r.job==='pivot'?2:second?5:1)+(slow?1:0);
  const launch=plan.released!==null&&tick-plan.released>=delay;
  const layer=plan.layers&&second?clamp(outside*.14+(slow?1.2:0)+
    (r.job==='sweep'?2:0)-speed*.15,0,4.8):0;
  const plane=first?1.1:r.job==='pivot'?3.9:r.job==='unders'?2.1:second?4.4+layer:2.45;
  const eta=clamp(outside/(16+(lead?.skill.passing??10)*.37),.4,1)+.2;
  const closing=Math.max(0,sign*p.vx-speed);
  const reserve=plane+closing*eta*.68;
  const connected=outside<(second?13:16)&&gap<18;
  const cut=r.job==='unders'&&head?.job==='pivot';
  const hit=launch&&connected&&depth>reserve&&(!second||plan.passers.size>0||gain>3);
  if(hit){
    const defender=wave.defenders.find(d=>mobile(d,tick)&&Math.abs(d.y-r.y)<3&&sign*(d.x-ref.x)>=0);
    const angle=cut?-way*4.4:r.angle+(defender?clamp(r.y-defender.y,-1.2,1.2):0);
    return run(cut?'CUT':first||r.job==='unders'?'FIX':'RUN',ref.x+sign*(1.6+speed*eta),r.y+angle,.84+.16*tactic.pace);
  }
  const lag=connected?plane:Math.max(r.depth,plane+2);
  const hold=depth<=reserve?Math.max(depth,lag):lag;
  const anchor=(!plan.layers||launch||depth>hold-1)&&depth>0&&depth<hold&&closing<1?p.x:ref.x-sign*hold;
  run(second?'HOLD':'SET',anchor,r.y,depth<0?.82:.49);
}

export function connection(plan,p,q,to,defence){
  const {wave,roles,sign,way}=plan,a=roles.get(p),b=roles.get(q);
  const dx=sign*(p.x-to.x),dy=to.y-p.y;
  const screen=a?.group!==undefined&&p.slot<=8;
  const pressure=defence.filter(d=>sign*(d.x-p.x)>-.6&&sign*(d.x-p.x)<6&&Math.abs(d.y-p.y)<4);
  const value=clamp((p.profile.decisions+p.profile.vision-p.load*7)/28,.45,1.2);
  const link=(name,bonus)=>({name,bonus:bonus*value});
  if(wave.returns.get(q)?.q===p&&plan.routes.get(q)?.task==='RETURN'&&dx<5)
    return link('LOOP',plan.phasePlay&&!defence.some(d=>distance(d,to)<3)?10.5:6.3);
  if(screen&&q.slot<=8&&b.group!==undefined){
    if(a.group===b.group&&Math.abs(dy)<6)return link(way*dy<0?'POP':'TIP',pressure.length?3.3:1.3);
    if(a.group!==b.group&&Math.abs(dy)>5)return link('TRANSFER',1+wave.tactic.width);
  }
  if(screen&&q.slot>8&&plan.routes.get(q)?.task==='ESCAPE'&&dx>1.35&&Math.abs(dy)<10){
    const width=wave.tactic.width;
    const outlet=defence.some(d=>sign*(d.x-p.x)>0&&sign*(d.x-p.x)<7&&Math.abs(d.y-to.y)<2.7);
    return link('BEHIND',-1.6+width*2+Math.min(2,pressure.length)*1.2-(outlet?1.65:0)-(progress(p.x,sign)<22?2:0));
  }
  if(plan.tempo){
    const task=plan.routes.get(q)?.task;
    if(task==='TRAIL_IN')return link('ANGLE',dx<4.4&&Math.abs(dy)<9?4.8:1.2);
    if(task==='BACK_DOOR'){
      const bite=defence.some(d=>sign*(d.x-p.x)>0&&sign*(d.x-p.x)<7&&way*(d.y-p.y)>1&&way*(d.y-p.y)<6);
      return link('BEHIND',bite?7.4:2.8);
    }
  }
  if(plan.routes.get(q)?.task==='CUT')return link('ANGLE',dx<2.8&&Math.abs(dy)<7?5.6:1.35);
  if(p.slot===9&&b.job==='pivot'&&wave.tactic.width>.5&&dx<7){
    const screen=[...plan.roles].some(([a,r])=>r.job==='tip'&&!r.group&&!plan.bound.has(a)&&
      sign*(a.x-q.x)>1&&Math.abs(a.y-q.y)<7);
    if(screen)return link('SECOND',2.8+wave.tactic.width*2.4);
  }
  if(p.slot===9&&b.job==='tip'&&!b.group)return link('FRONT',1.7);
  if(way*dy<0&&dx<3&&Math.abs(dy)<7&&!plan.passers.has(q))return link('SWITCH',pressure.length?1.8:.1);
  return link(null,0);
}

// Look one pass ahead while retaining the order of the line. Each runner
// can fix a single marker. His neighbours protect distinct shoulders.
export function markChannels(plan,line,centres,threats,ref){
  const used=new Set();
  const targets=centres.map((y,i)=>{
    const defender=line[i],vision=clamp(defender.profile.decisions/18-defender.load*.35,.35,.95);
    const low=i?(centres[i-1]+y)*.5:0,high=i===line.length-1?70:(centres[i+1]+y)*.5;
    let best=0,runner,aim=y;
    for(const a of threats){
      if(used.has(a)||plan.bound.has(a))continue;
      const crossing=a.y+a.vy*.44;
      if(crossing<low||crossing>=high)continue;
      const urgency=plan.sign*(a.x-ref.x+a.vx*.56)-Math.abs(crossing-y)*.45+6;
      if(urgency>best){runner=a;best=urgency;aim=crossing;}
    }
    if(runner)used.add(runner);
    return y+clamp((aim-y)*vision,-2,2);
  });
  const centre=targets.reduce((k,y,i)=>Math.abs(y-ref.y)<Math.abs(targets[k]-ref.y)?i:k,0);
  for(const step of [-1,1])for(let i=centre+step;i>=0&&i<line.length;i+=step){
    const adj=targets[i-step],span=Math.abs(adj-ref.y)<11?5.1:7;
    targets[i]=adj+step*clamp(step*(targets[i]-adj),2.5,span);
  }
  return targets;
}

// The first player on feet may lift before the ruck forms. A subsequent
// cleaner can dislodge him. No second lottery once the ball is secured.
export function readContest(c,cleaners,guards,tick,sign,v7=false){
  const [g]=guards;
  const {mark,p}=c;
  if(cleaners.length)c.firstClean??=tick;
  if(!g||c.settled)return;
  const close=distance(g,mark)<1.38;
  if(!c.hands&&close){
    const square=sign*(g.x-mark.x)>.28&&Math.abs(g.y-mark.y)<1.02;
    const speed=Math.hypot(g.vx,g.vy);
    const decision=g.profile.decisions-g.load*6;
    if(c.formed||c.firstClean<=tick){
      c.settled=true;
      if(v7&&c.formed&&Math.abs(g.y-mark.y)>1.08&&sign*(g.x-mark.x)<.4&&speed>2.6&&decision<11)return 'SIDE_ENTRY';
      if(c.formed&&tick-c.firstClean>=2&&speed>3.4&&decision<10&&g.profile.flair>14)return 'LATE_HANDS';
      return;
    }
    if(!square)return;
    if(speed>4.1&&speed*2.6>g.profile.balance+1&&decision<11&&Math.abs(g.vy)>2.3)return 'OFF_FEET';
    // No lift with the shoulders still travelling through the tackle.
    if(speed>3.5||cleaners.length)return;
    c.hands=tick;c.fisher=g;
  }
  if(!c.hands)return;
  if(!guards.includes(c.fisher)){c.settled=true;return;}
  const lift=tick-c.hands;
  const control=c.fisher.skill.ruck+c.fisher.profile.balance*.45-c.fisher.load*6;
  const protect=p.skill.ruck+p.profile.balance*.35-p.load*5;
  if(cleaners.length&&control+lift*2<cleaners.reduce((n,a)=>n+a.skill.ruck*(1-a.load*.5),0)+6){
    c.settled=true;return;
  }
  if(lift>=2&&control>protect+1&&c.hands-c.started<=3&&p.profile.decisions-p.load*5<11)return 'HOLDING_ON';
  if(lift>=clamp(Math.ceil(5+(protect-control)*.28),3,7)){
    c.settled=true;
    if(!cleaners.length||control>protect+cleaners.length*4)return 'JACKAL';
  }
}

export function penaltyRead({point,sign,kicker,score,left,tactic,attack,defence,history,v7=false,v9=false}){
  const depth=100-progress(point.x,sign),offset=Math.abs(35-point.y);
  const range=Math.hypot(depth,offset),angle=Math.atan2(offset,depth);
  const probability=clamp(.66+kicker.skill.goalKicking*.032-range*.012-angle*.26,.1,.91);
  const closing=left<480,needTry=closing&&score<=-4&&score>=-7;
  const pack=team=>team.filter(p=>p.slot<=8).reduce((n,p)=>n+p.skill.ruck*(1-p.load*.4),0)/8;
  const advantage=pack(attack)-pack(defence);
  const posts=depth>45||range>31+kicker.skill.goalKicking*1.18?-Infinity:
    v7?probability*3.55+(Math.abs(score)<=7?.42:0)+(closing&&score>=-3&&score<=0?1.4:0)-(needTry?3.2:0):
    probability*3+(closing&&score>=-3&&score<=0?1.4:0)- (needTry?3:0);
  const corner=Math.max(0,depth-30);
  const touch=(v7?.62:.87)+tactic.kickBias*.52+clamp((22-corner)*.026,-.1,.56)+
    (history.lines+2)/(history.throws+3)*.48+clamp(history.drive*.12,-.35,.5)-(depth<12?.5:0);
  const scrum=depth<=(v7?12:14)?(v7?1.42:1.25)+advantage*(v7?.34:.30)+tactic.carryBias*(v7?.9:1)+.48*(depth<8)+(needTry?.44:0):-Infinity;
  const defenders=defence.filter(p=>distance(p,point)<10&&sign*(p.x-point.x)>1);
  const support=attack.filter(p=>distance(p,point)<8&&p.down<=history.tick);
  const tap=depth<32?.88+tactic.pace+.24*(support.length-defenders.length)+(depth<8?.55:0):-Infinity;
  // An acute angle is expensive even if the infringement was close to goal.
  // Protect the option of a late winning kick. Prefer a five-metre throw otherwise.
  const mustScore=closing&&score>=-3&&score<=0;
  const wide=v9?clamp((offset-14)/16,0,1)*(.62+angle*.78)*(mustScore?.24:1):0;
  const lineValue=v9&&depth<=33&&!mustScore?
    (.24+(offset>18?.42:0)+tactic.carryBias*.35)*(history.lines+2)/(history.throws+3):0;
  return Object.entries({GOAL:posts-wide,TOUCH:touch+lineValue,SCRUM:scrum,TAP:tap}).sort((a,b)=>b[1]-a[1])[0][0];
}

// Read the bounce corridor, not just the paint at the end of the kick.
export function cornerRead(p,sign,defence,gap,tactic,tick){
  const field=progress(p.x,sign),edge=p.y<35?0:70;
  const length=Math.hypot(82-field,edge-p.y);
  const reach=22+p.skill.kicking*1.65-p.load*6;
  if(field>50||length>reach+2||gap<3.4)return false;
  const landing=pitch(p.x+sign*(82-field)*.9,p.y*.1+edge*.9);
  const cover=Math.min(...defence.filter(d=>mobile(d,tick)).map(d=>(distance(d,landing)+Math.max(0,sign*(landing.x-d.x))*.21)/(d.speed*(1-d.load*.23))+.65));
  return cover>2.45&&cover+(reach-length)*.13+tactic.kickBias+p.profile.vision*.08>5.35;
}

// The same two cleaners cannot win the whole contest on arrival. Track
// progress through the gate until the ball is exposed at the back foot.
// One settled cleaner can present quickly. A late second bind changes the
// remaining work instead of restarting a fixed timer.
export function clearGate(c,cleaners,guards,sign,pace){
  const leverage=(team,axis)=>team.reduce((sum,a)=>{
    const square=clamp(1-Math.abs(a.y-c.mark.y)*.19,.5,1);
    const drive=clamp(axis*a.vx,-2,3)*.065;
    return sum+(a.skill.ruck*.58+a.profile.balance*.42)*square*(1-a.load*.39+drive);
  },0);
  const attack=leverage(cleaners,sign);
  const defence=leverage(guards,-sign);
  if(!c.secured&&!cleaners.length)return 0;
  const resistance=defence/(attack+3);
  const handling=clamp((c.p.profile.balance+c.p.skill.ruck-22)/70-c.p.load*.22,-.28,.22);
  const rate=(.116+pace*.038+handling*.06)/(1+1.45*resistance+.42*Number(!!c.counter));
  c.cleared=clamp((c.cleared??0)+rate,0,1);
  return c.cleared;
}

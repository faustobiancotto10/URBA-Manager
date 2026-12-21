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
export function noteRelease(plan,p,q,tick){
  const {way,sign,wave}=plan;
  const flank=Math.sign(q.y-p.y)||way;
  wave.delivery=q;
  wave.returns.delete(q);
  if(p.slot>8&&p.slot!==9&&Math.abs(q.y-p.y)<10&&sign*(p.x-q.x)<6){
    const y=q.y+flank*3.6;
    if(y>2&&y<68)wave.returns.set(p,{q,flank,until:tick+14});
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
    plan.routes.set(p,{task,target,pace});
    send(p,target,pace);
  };
  if(plan.bound.has(p)||!mobile(p,tick)){
    return run('FOLD',mark.x-sign*3.6,mark.y+flank*(4+p.slot%3*2),.66);
  }
  const wrap=wave.returns.get(p);
  if(wrap&&wrap.q===lead&&tick<wrap.until){
    const around=wrap.flank*(p.y-ref.y)>.3;
    return run(around?'RETURN':'LOOP',ref.x-sign*(around?1.8:4.6),ref.y+wrap.flank*4.2,1);
  }
  if(plan.passers.has(p))return run('TRAIL',ref.x-sign*2.6,ref.y+flank*3.6,.87);
  if(r.job==='half')return run('TRAIL',ref.x-sign*3.1,ref.y-way*2.3,.93);
  const mate=r.group!==undefined&&r.group===head?.group;
  const behind=head?.group!==undefined&&['pivot','sweep','strike'].includes(r.job)&&gap<11;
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
  if(gain>4&&gap<11&&r.job!=='width'){
    return run('SUPPORT',ref.x-sign*(gap<5?1.7:2.7),ref.y+flank*(gap<5?3.1:6),.98);
  }
  // Advance the next layer only when there is time and depth for a catch.
  // The inside centre cuts across, the sweep stays behind that runner.
  const first=r.job==='tip'&&r.group===0;
  const second=['strike','width','edge','sweep'].includes(r.job)||r.group>0;
  const outside=Math.abs(r.y-ref.y);
  const delay=(first?0:r.job==='pivot'?2:second?5:1)+(slow?1:0);
  const launch=plan.released!==null&&tick-plan.released>=delay;
  const plane=first?1.1:r.job==='pivot'?3.9:r.job==='unders'?2.1:second?4.4:2.45;
  const eta=clamp(outside/(16+lead.skill.passing*.37),.4,1)+.2;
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
  const anchor=depth>0&&depth<hold&&closing<1?p.x:ref.x-sign*hold;
  run(second?'HOLD':'SET',anchor,r.y,depth<0?.82:.49);
}

export function connection(plan,p,q,to,defence){
  const {wave,roles,sign,way}=plan,a=roles.get(p),b=roles.get(q);
  const dx=sign*(p.x-to.x),dy=to.y-p.y;
  const screen=a?.group!==undefined&&p.slot<=8;
  const pressure=defence.filter(d=>sign*(d.x-p.x)>-.6&&sign*(d.x-p.x)<6&&Math.abs(d.y-p.y)<4);
  const value=clamp((p.profile.decisions+p.profile.vision-p.load*7)/28,.45,1.2);
  const link=(name,bonus)=>({name,bonus:bonus*value});
  if(wave.returns.get(q)?.q===p&&plan.routes.get(q)?.task==='RETURN')return link('LOOP',5.3);
  if(screen&&q.slot<=8&&b.group!==undefined){
    if(a.group===b.group&&Math.abs(dy)<6)return link(way*dy<0?'POP':'TIP',pressure.length?3.3:1.3);
    if(a.group!==b.group&&Math.abs(dy)>5)return link('TRANSFER',1+wave.tactic.width);
  }
  if(screen&&q.slot>8&&plan.routes.get(q)?.task==='ESCAPE'&&dx>1.35&&Math.abs(dy)<10){
    const width=wave.tactic.width;
    const outlet=defence.some(d=>sign*(d.x-p.x)>0&&sign*(d.x-p.x)<7&&Math.abs(d.y-to.y)<2.7);
    return link('BEHIND',-1.6+width*2+Math.min(2,pressure.length)*1.2-(outlet?1.65:0)-(progress(p.x,sign)<22?2:0));
  }
  if(plan.routes.get(q)?.task==='CUT')return link('ANGLE',1.35);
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

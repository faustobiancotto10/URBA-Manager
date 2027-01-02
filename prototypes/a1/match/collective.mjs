import {closeSeam} from "./contact.mjs";
import {waveRoute,markChannels} from './continuity.mjs';
import {runRoute,coverBreak} from './unit.mjs';
import {clamp,distance,pitch,progress,passIsLegal} from './spatial-laws.mjs';

// One plan per breakdown or transition. Channels belong to the unit for the
// whole phase. Players trade duties at the next one, not on every pass.
const available=(p,tick)=>p.down<=tick&&!p.offside&&p.checked<=tick;
const byChannel=(a,b)=>a.y-b.y||a.slot-b.slot;
const metres=(x,y)=>({x,y:clamp(y,2,68)});
const sideWidth=(y,way)=>way>0?70-y:y;
export function planPhase(attack,defence,mark,sign,tactic,tick,previous,tempo=false,phasePlay=false,launcher=null){
  const open=mark.y<35?1:-1;
  function assess(way){
    const width=sideWidth(mark.y,way);
    if(width<9)return -100;
    const lane=p=>way*(p.y-mark.y)>1&&way*(p.y-mark.y)<Math.min(width,19);
    const support=attack.filter(p=>available(p,tick)&&lane(p)&&Math.abs(p.x-mark.x)<14).length;
    const markers=defence.filter(p=>available(p,tick)&&lane(p)&&sign*(p.x-mark.x)>-1&&sign*(p.x-mark.x)<13).length;
    return Math.min(40,width)*(.035+tactic.width*.05)+support*.56-markers*.79+
      (previous?.way===way?.35:0);
  }
  const short=sideWidth(mark.y,-open);
  const premium=tempo?clamp((26-short)*.15,0,2.6):0;
  let way=assess(-open)>assess(open)+premium?-open:open;
  if(phasePlay&&previous){
    const same=previous.way,room=sideWidth(mark.y,same);
    const swing=assess(-same)-assess(same);
    const numbers=attack.filter(p=>available(p,tick)&&same*(p.y-mark.y)<-1&&distance(p,mark)<15).length;
    if(room>=14&&(swing<1.55||numbers<2))way=same;
    else if(room<11)way=-same;
  }
  if(tactic.jobs){
    const choice=[way,open,-open,previous?-previous.way:open,open][tactic.direction];
    if(sideWidth(mark.y,choice)>=12&&assess(choice)>-3)way=choice;
  }
  const room=sideWidth(mark.y,way),wide=tactic.jobs?tactic.shape===1:tactic.width>.65&&room>25;
  const roles=new Map();
  const assign=(p,job,y,depth,delay=0,angle=0)=>p&&roles.set(p,{job,y:clamp(y,2.5,67.5),depth,delay,angle});
  const lane=n=>mark.y+way*n;
  const first=Math.min(room*.45,8.6+tactic.width*2);
  const second=first+Math.min(16,(room-first)*.59);
  const pack=attack.filter(p=>p.slot<=8).sort(byChannel);
  const channels=[];
  function pod(mid,count,delay){
    for(let i=0;i<count;i++){
      const offset=i-Math.floor(count/2);
      channels.push({job:offset===0?'tip':offset<0?'inside':'outside',
        y:lane(mid+offset*3.45),depth:(delay?6.5:4.6)+Math.abs(offset)*1.25,delay,angle:-offset*way*1.15});
    }
  }
  if(tactic.shape>=2){
    const extra=tactic.shape===2;
    pod(first,extra?3:2,0);pod(second,extra?2:3,5);
    for(const y of extra?[5,60,66]:[4,10,65])channels.push({job:'edge',y,depth:7,delay:7,angle:0});
  }else if(wide)pod(first+1,4,0);
  else {pod(first,3,0);pod(second,3,5);}
  if(!(tactic.shape>=2))for(const y of wide?[4,10,60,66]:[5,65])channels.push({job:'edge',y,depth:7,delay:7,angle:0});
  channels.sort((a,b)=>a.y-b.y);
  pack.forEach((p,i)=>roles.set(p,channels[Math.round(i*7/Math.max(1,pack.length-1))]));
  const backs=attack.filter(p=>p.slot>8);
  let link=backs.filter(p=>[10,12,13].includes(p.slot)).sort((a,b)=>{
    const cost=p=>distance(p,metres(mark.x-sign*7,lane(first+3)))+(p.slot===10?0:5)+(available(p,tick)?0:20);
    return cost(a)-cost(b);
  })[0];
  if(launcher){
    // Resolve once per phase. A preferred shirt can be late, caught in a
    // breakdown or too far away to get behind the first pod.
    const candidates=backs.filter(p=>[10,12,13,15].includes(p.slot)&&available(p,tick));
    const target=metres(mark.x-sign*8,lane(first+3));
    const cost=p=>distance(p,target)/Math.max(3,p.speed*(1-p.load*.29))+
      (p.slot===launcher?0:p.slot===10?1.4:p.slot===12?1.8:p.slot===15?2.1:2.45)-
      (p.profile.vision+p.profile.decisions+p.skill.passing)*.043;
    link=candidates.sort((a,b)=>cost(a)-cost(b))[0]??link;
  }
  // Wider pods still need an option on the short side. If the touchline
  // blocks the nominal second pod, fold it across the breakdown instead.
  if(!wide&&room<second+5){
    const opposite=sideWidth(mark.y,-way);
    const fold=channels.filter(r=>r.job!=='edge'&&r.delay===5);
    for(const role of fold)role.y=lane(-Math.min(10,opposite*.52))+(role.y-lane(second));
    channels.sort((a,b)=>a.y-b.y);
    pack.forEach((p,i)=>roles.set(p,channels[Math.round(i*7/Math.max(1,pack.length-1))]));
  }
  const farWing=way===1?14:11;
  const sweep=launcher?[15,10,12,13].map(n=>backs.find(p=>p!==link&&p.slot===n)).find(Boolean):null;
  const runners=backs.filter(p=>p!==link&&p!==sweep&&[10,12,13].includes(p.slot)).sort(byChannel);
  if(way<0)runners.reverse();
  assign(link,'pivot',lane(first+2.5),8.3,2,way*1.6);
  assign(runners[0],'unders',lane(first+7.5),6,3,-way*3);
  assign(runners[1],'strike',lane(second+3.5),9,6,way*2);
  for(const p of backs){
    if(p.slot===9)assign(p,'half',lane(1.3),2.1);
    if(launcher?p===sweep:p.slot===15)assign(p,'sweep',lane(Math.min(room-6,second-1)),13,7,way*4);
    if(p.slot===farWing)assign(p,'width',way>0?67:3,7,8);
    if(p.slot===(farWing===14?11:14)){
      const wrap=room>29&&tactic.width>.45&&distance(p,mark)<26;
      assign(p,wrap?'wrap':'blind',lane(wrap?3:-8),wrap?9:5.6,wrap?4:1,way*(wrap?4:-1));
    }
  }
  if(tempo){
    // Reserve a post and width on the blind side. Reload the surplus through
    // the inside shoulder instead of parking two pods against the sideline.
    const blind=[...roles].filter(([p,r])=>available(p,tick)&&open*(r.y-mark.y)<-1)
      .sort(([a],[b])=>Math.abs(a.y-mark.y)-Math.abs(b.y-mark.y));
    const budget=Math.max(1,Math.floor(short/6))+(way===open?0:1);
    blind.slice(budget).filter(([,r])=>!phasePlay||r.job==='edge').forEach(([,r],i)=>{
      r.y=lane((way===open?1:-1)*(5+i*5));r.depth=5.5+i*.9;r.angle=open*2;
    });
  }
  return {launcher,phasePlay,tempo,way,roles,mark:{x:mark.x,y:mark.y},shape:tactic.jobs?['1-3-3-1','2-4-2','1-3-2-2','2-2-3-1'][tactic.shape]:wide?'2-4-2':'1-3-3-1',sign,
    front:mark.x,released:null,readAt:tick,press:null,cover:null,defence:new Map()};
}

export function shapeAttack(plan,carrier,ref,tick,tactic,send){
  const {sign,roles,mark}=plan;
  const live=plan.released!==null;
  if(live&&sign*(ref.x-plan.front)>0)plan.front=ref.x;
  const age=live?tick-plan.released:-1;
  for(const [p,role] of roles){
    if(p===carrier)continue;
    if(plan.wave&&live&&!plan.broken){
      waveRoute(plan,p,carrier,ref,tick,send);
      continue;
    }
    const {job,delay,angle}=role;
    const separation=distance(p,ref);
    const ahead=sign*(p.x-ref.x);
    const inside=role.y<ref.y?-1:1;
    const launch=live&&age>=delay&&Math.abs(role.y-ref.y)<18&&ahead<-.8;
    const support=live&&sign*(plan.front-mark.x)>6&&separation<12&&job!=='width';
    let x=plan.front-sign*role.depth,y=role.y,pace=.76;
    if(job==='half'){
      x=ref.x-sign*3.2;y=ref.y-plan.way*2;
    }else if(support){
      x=ref.x-sign*(1.5+Math.min(3,separation*.18));y=ref.y+inside*(job==='pivot'?6.6:3.6);pace=.97;
    }else if(launch){
      // Aim through the future catch. Stagger the first wave and the playmaker.
      const run=Math.min(role.depth+1.5,(age-delay+2)*(.78+tactic.pace*.26));
      x+=sign*run;y+=angle*clamp(run/5,0,1);pace=.95;
    }
    if(live&&job!=='half'&&sign*(x-p.x)<0&&ahead<=1.4)x=p.x;
    if(plan.routes)runRoute(plan,p,ref,tick,pitch(x,y),pace,send);
    else send(p,pitch(x,y),pace);
  }
}

function organiseLine(plan,group,attack,ref,tick,guard){
  const {sign}=plan;
  const ready=group.filter(p=>available(p,tick)&&!plan.bound?.has(p));
  const remaining=100-progress(ref.x,sign);
  // Avoid swapping the two backfield wings on every crossing of midfield.
  if(!plan.deepWing||ref.y<26||ref.y>44)plan.deepWing=ref.y<35?14:11;
  const overload=flank=>{
    const ahead=p=>flank*(p.y+p.vy*.55-ref.y)>4&&Math.abs(p.x-ref.x)<17;
    const runners=attack.filter(a=>available(a,tick)&&!plan.bound.has(a)&&ahead(a)&&sign*(a.x-ref.x)<2).length;
    return runners-ready.filter(a=>a.slot!==15&&a.slot!==plan.deepWing&&a.slot!==9&&ahead(a)).length;
  };
  const left=plan.tempo?overload(-1):0,right=plan.tempo?overload(1):0;
  const fold=right>left&&right>0?1:left>0?-1:0;
  const safety=plan.launcher?[15,14,11,13,9].map(n=>ready.find(p=>p.slot===n)).find(Boolean):null;
  const deep=plan.backCount?ready.filter(p=>[15,plan.deepWing,plan.deepWing===11?14:11].slice(0,plan.backCount).includes(p.slot)):ready.filter(p=>p===safety||p.slot===15||p.slot===plan.deepWing||!fold&&plan.routes&&p.slot===9&&remaining>9);
  const line=ready.filter(p=>!deep.includes(p)).sort(byChannel);
  const threats=attack.filter(p=>available(p,tick)&&sign*(p.x-ref.x)<2&&Math.abs(p.x-ref.x)<15).sort(byChannel);
  const roles=new Map();
  const add=(p,job,y)=>p&&roles.set(p,{job,y:clamp(y,1.5,68.5)});
  const centres=[];
  const low=Math.max(1.8,ref.y-(remaining<18?25:33)),high=Math.min(68.2,ref.y+(remaining<18?25:33));
  for(let i=0;i<line.length;i++){
    const rank=(i+.5)/line.length;
    const receiver=threats[Math.floor(rank*threats.length)];
    const y=low+(high-low)*rank;
    const shift=fold*clamp(Math.max(left,right)*2,0,6);
    const aim=receiver?receiver.y+(plan.tempo?receiver.vy*.55:0):y;
    const match=plan.tempo?clamp((aim-y)*.56,-5,5):clamp((aim-y)*.45,-2,2);
    centres.push(clamp(y+match+shift,1.5,68.5));
  }
  if(plan.routes){
    // Hold the same shoulder through successive reads. Only hand over a
    // runner once he has actually crossed the channel.
    line.forEach((p,i)=>{
      const old=plan.defence.get(p);
      if(old?.job==='line')centres[i]=old.y+clamp(centres[i]-old.y,-3,3);
    });
    for(let i=1;i<centres.length;i++)centres[i]=Math.max(centres[i],centres[i-1]+2.35);
    for(let i=centres.length-1;i>=0;i--)centres[i]=Math.min(centres[i],i===centres.length-1?68.5:centres[i+1]-2.35);
  }
  if(plan.wave)centres.splice(0,centres.length,...markChannels(plan,line,centres,threats,ref));
  // Keep a post on each shoulder of the breakdown even if a cleaner drops out.
  if(guard&&centres.length>=2){
    const right=centres.findIndex(y=>y>=ref.y);
    const index=clamp(right===-1?centres.length-1:right,1,centres.length-1);
    centres[index-1]=ref.y-2.35;centres[index]=ref.y+2.35;
    centres.sort((a,b)=>a-b);
  }
  line.forEach((p,i)=>add(p,guard&&Math.abs(centres[i]-ref.y)<3?'post':'line',centres[i]));
  for(const p of deep)add(p,plan.routes&&p.slot===9?'sweeper':p===safety||p.slot===15?'safety':'pendulum',p.slot===15?ref.y*.6+14:plan.deepWing===14?57:13);
  plan.defence=roles;
  plan.readAt=tick+(plan.wave?3:5);
  plan.guard=guard;
}

export function shapeDefence(plan,group,attack,ref,runner,tick,tactic,guard,send,connected=false,physical=false,track=false){
  if(tick>=plan.readAt||plan.guard!==guard)organiseLine(plan,group,attack,ref,tick,guard);
  const {sign,mark}=plan,pressure=tactic.defensivePressure;
  const gain=sign*(ref.x-mark.x);
  const live=plan.released===null?0:tick-plan.released;
  const broken=gain>6||!guard&&group.filter(p=>available(p,tick)&&sign*(p.x-ref.x)>0).length<6;
  const lead=runner?clamp(sign*runner.vx,0,8):3;
  const lane=clamp(ref.y+(runner?.vy??0)*.48,1,69);
  const threat=group.filter(p=>available(p,tick)&&!plan.bound?.has(p));
  if(plan.routes&&!guard&&plan.bound.size&&live>=7)plan.bound.clear();
  if(guard){plan.press=null;plan.cover=null;}
  else if(!threat.includes(plan.press)||physical&&(sign*(plan.press.x-ref.x)<-.6||!threat.includes(plan.cover)&&plan.cover)||tick>=plan.nextRead||distance(plan.press,ref)>11){
    // Estimate a meeting point rather than following the carrier from behind.
    const cost=p=>{
      const depth=sign*(p.x-ref.x);
      const behind=depth<-.7;
      const far=plan.defence.get(p)?.job==='safety'&&depth>8;
      const role=plan.defence.get(p);
      const reserve=plan.routes&&!broken&&role&&['safety','pendulum','sweeper'].includes(role.job)?10:0;
      const reaction=physical?clamp(.5-p.profile.decisions*.02+p.load*.24,.12,.55):0;
      const miss=physical?Math.hypot(depth+(sign*p.vx-lead)*reaction,p.y+p.vy*reaction-lane):0;
      return reserve+(physical?miss*7/p.speed:Math.hypot(depth-lead*.45,p.y-lane))+(behind?6:0)+(far?3:0)-
        (p===plan.press?1.8:0)-(p.skill.defense-10)*.07;
    };
    const ranked=threat.sort((a,b)=>cost(a)-cost(b));
    plan.press=ranked[0];plan.cover=ranked[1];plan.nextRead=tick+3;
    if(plan.routes&&plan.press){
      const read=plan.press.profile.decisions-8*plan.press.load;
      plan.nextRead=tick+(read>14?2:read>9?3:4);
      // Drift outside when the second defender has an overlapping runner.
      if(!broken&&plan.cover){
        const flank=Math.sign(plan.cover.y-lane);
        const overlap=attack.some(a=>a!==runner&&available(a,tick)&&flank*(a.y-lane)>3&&
          Math.abs(a.y-plan.cover.y)<4&&sign*(a.x-ref.x)>-6&&sign*(a.x-ref.x)<1);
        if(overlap)plan.cover=null;
      }
    }
  }
  const front=guard?4.3:Math.max(-1.6,4.3-live*(.27+pressure*.29));
  for(const p of group){
    if(!available(p,tick))continue;
    const role=plan.defence.get(p);
    const depth=sign*(p.x-ref.x);
    const read=clamp((p.profile.decisions+p.skill.defense)/40-p.load*.3,.22,1);
    let y=role?.y??p.y,x=mark.x+sign*Math.max(front,gain+1.2),pace=.72+pressure*.16;
    if(guard&&role?.job==='post'){
      x=mark.x+sign*1.8;
    }else if(role?.job==='sweeper'&&!broken&&p!==plan.press){
      x=mark.x+sign*7;
      y=guard?ref.y:lane+clamp((lane-mark.y)*.3,-4,4);
      pace=.97;
    }else if(p===plan.press){
      const time=clamp(distance(p,ref)/(p.speed+lead),.06,1.25);
      x=ref.x+sign*lead*time*read;y=ref.y+(runner?.vy??0)*time*read;pace=1;
    }else if(depth<-.8&&!guard&&broken){
      // On a turnover the former support line has to turn and recover inside.
      x=ref.x+sign*clamp(lead*1.35+4,5,15);y=lane+clamp((p.y-lane)*.57,-13,13);pace=1;
    }else if(p===plan.cover){
      x=ref.x+sign*(2.6+lead*.25);y=lane+(p.y<lane?-2.1:2.1);pace=.97;
    }else if(role?.job==='safety'||role?.job==='pendulum'){
      const safety=role.job==='safety';
      const beaten=gain>5||lead>4.5&&depth<10;
      const cushion=beaten?(safety?5:7):(safety?16:11);
      x=ref.x+sign*cushion;
      if(beaten)y=safety?lane:lane+clamp(y-lane,-10,10);
      if(plan.routes){
        const behind=sign*(p.x-mark.x);
        const depth=safety?17:13;
        const follow=guard?ref.y:lane;
        const edge=plan.deepWing===14?59:11;
        y=safety?clamp(follow,8,62):follow*.32+edge*.68;
        if(!guard&&gain>1)y=safety?lane:edge*.36+lane*.64;
        x=mark.x+sign*(guard?depth:Math.max(depth-1,gain+3));
        if(!guard&&behind>6&&Math.abs(y-p.y)>5)pace=1;
      }
      if(plan.launcher){
        // Slide across with the near threat. The far wing guards the chip
        // lane until the safety commits. Do not keep retreating with a break.
        const reserve=(safety?18:13)-pressure*4;
        const goal=100-progress(ref.x,sign);
        const advance=guard?reserve:Math.max(1.1,reserve-gain);
        x=ref.x+sign*Math.min(goal*.78,advance);
        const edge=plan.deepWing===14?61:9;
        y=safety?clamp(lane+(lane-mark.y)*.22,4,66):broken?lane*.8+edge*.2:lane*.38+edge*.62;
      }
      pace=.96;
    }else if(!guard){
      // Track the line alongside the next receiver. Outside defenders cannot
      // drift into the same hole while their own channel is threatened.
      const offset=clamp((lane-y)*.15,-2.2,2.2);
      y+=offset;
      if(Math.abs(y-lane)<8)x=ref.x+sign*(1.4+Math.abs(y-lane)*.17);
      if(depth<-.8)x=ref.x+sign*5;
    }
    if(plan.routes&&!guard&&!broken&&role?.job==='line'&&p!==plan.press&&p!==plan.cover){
      const readyToRush=pressure*read;
      const offset=clamp((y-lane)/12,-1,1);
      // The outside shoulder trails the shooter. A drift concedes depth
      // but seals the touchline. A fast press leaves less recovery time.
      // The carrier cannot push the entire line back simply by running.
      const lineDepth=Math.max(front,1.1-readyToRush*1.9);
      x=mark.x+sign*(lineDepth+Math.abs(offset)*(2.2-readyToRush*2));
      if(depth<0)x=ref.x+sign*4;
      y+=offset*(1-pressure)*1.4;
    }
    if(tactic.jobs&&!guard){
      const j=tactic.duties[p.slot-1];
      if(role?.job==='line'&&p!==plan.press&&p!==plan.cover){
        y+=(y-35)*(tactic.span-1)*.11;
        if(tactic.system===2){
          // Drift together toward the wide threat. Moving both shoulders
          // away from the carrier opened a four-metre hole at every phase.
          const drift=clamp((lane-mark.y)*.16+(runner?.vy??0)*.28,-2,2);
          y+=connected?drift*clamp((Math.abs(y-lane)-1)/6,0,1):Math.sign(y-lane)*2;
        }
        if(tactic.system===3)x+=sign*1.8;
        if(tactic.ten&&runner?.slot===10&&Math.abs(y-lane)<8)x-=sign*1.4;
      }
      if(broken&&p===plan.cover)y+=Math.sign(y-35)*(tactic.cover-1)*2;
      pace=clamp(pace+j.press*.035,.48,1.05);
    }
    send(p,pitch(x,y),pace*(.84+.16*read));
    if(physical&&!guard&&!broken&&!plan.bound?.has(p)&&Math.abs(p.y-lane)<6&&
       !attack.some(a=>a!==runner&&available(a,tick)&&Math.abs(a.y-p.y)<2.7&&sign*(a.x-ref.x)>-5))
      closeSeam(plan,p,runner,ref,depth,read,send);
  }
  if(plan.routes&&!guard&&(!plan.wave||broken||!plan.press||sign*(plan.press.x-ref.x)<-.5))coverBreak(plan,group,runner,tick,send,track);
}

// Flight duration is quantised like the match. Lead a moving receiver by
// the distance they can actually run during those ticks.
export function leadPass(p,q,sign,role){
  const speed=16+p.skill.passing*.37;
  const ticks=d=>clamp(Math.ceil(d/speed/.2),2,5);
  let time=ticks(distance(p,q))*.2;
  let to;
  for(let i=0;i<3;i++){
    const advance=clamp(sign*q.vx*time+q.acceleration*time*time*.45,-1,q.speed*time);
    to=pitch(q.x+sign*advance,q.y+q.vy*time);
    time=ticks(distance(p,to))*.2;
  }
  const depth=sign*(p.x-to.x);
  if(depth<.1||depth>10||!passIsLegal(p,to,sign,p.skill.passing-.05))return null;
  return {to,depth,time,job:role?.job};
}

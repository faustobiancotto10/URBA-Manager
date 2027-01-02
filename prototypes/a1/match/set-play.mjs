import {joint} from './playbook.mjs';
import {clamp,progress,pitch} from './spatial-laws.mjs';
import {playerVariation} from '../players/rugby-profile.mjs';

// No verified foot in the historical player files. Keep estimates outside
// the persisted profile so that old career signatures remain unchanged.
export function preferredFoot(snapshot,id){
  const foot=snapshot.dominantFoot??snapshot.rugby?.dominantFoot;
  if(foot==='LEFT'||foot===-1)return -1;
  if(foot==='RIGHT'||foot===1)return 1;
  return playerVariation(id)%5===0?-1:1;
}
export function approach(where,sign,foot,id=null){
  const dx=(sign>0?100:0)-where.x,dy=35-where.y;
  const d=Math.hypot(dx,dy)||1;
  const v=id?((playerVariation(id+'#kick')&31)/31-.5):0;
  const backLen=-4.65-v*.85,backWide=-2.25-v*.48;
  const offset=(length,width)=>pitch(where.x+(length*dx-width*dy*foot)/d,where.y+(length*dy+width*dx*foot)/d);
  // A right-footed kicker approaches from the left of the target axis.
  return {back:offset(backLen,backWide),through:offset(1.9,.92)};
}

export function lineCall(attack,defence,mark,sign,tactic,rand,opponent){
  const deep=progress(mark.x,sign)>81;
  const hook=attack.find(p=>p.slot===[2,2,1,8][tactic.thrower])??attack.find(p=>p.slot===2)??attack.find(p=>p.slot<=8);
  const pack=side=>side.filter(p=>p.slot<=8&&(p.slot!==2||side===attack&&hook.slot!==2)&&p!==hook).sort((a,b)=>a.slot-b.slot);
  const a=pack(attack),d=pack(defence);
  if(!hook||Math.min(a.length,d.length)<3)return null;
  const count=Math.min(a.length,d.length,tactic.line?3+2*tactic.line:!deep&&rand()<tactic.width*.48?5:7);
  if(tactic.jobs){
    // Keep the called jumper between two lifters, including a short lineout.
    const requested=a.find(p=>p.slot===tactic.jumper+3&&tactic.jumper);
    if(requested){
      a.splice(a.indexOf(requested),1);
      a.splice(tactic.target===1?1:tactic.target===3?count-2:Math.floor(count/2),0,requested);
    }
  }
  const groups=[a.slice(0,count),d.slice(0,count)];
  const options=groups[0].slice(1,-1).map((p,i)=>{
    const length=(i+1)/(count-1);
    const quality=(p.build.height-1)*2.5+(p.profile.balance-10)*.032-p.load*.22;
    const preferred=tactic.target&&i+1===[0,1,Math.floor((count-1)/2),count-2][tactic.target];
    const called=tactic.jumper&&p.slot===tactic.jumper+3;
    return {index:i+1,value:quality+(called?1.1:0)+(preferred?.88:0)+length*((deep?-.42:tactic.width-.32)+(hook.skill.passing-12)*.05)+rand()*.85};
  });
  const index=options.sort((a,b)=>b.value-a.value)[0].index;
  const contest=rand()<clamp((opponent?.contest===1?.84:opponent?.contest===2?.16:deep?.29:.75)+(groups[1][index].profile.decisions-11)*.025,.15,.9);
  if(tactic.lift){
    const available=a.filter(p=>p!==groups[0][index]).sort((u,v)=>{
      const score=p=>Number(tactic.lift===1?p.slot<4:p.slot>=6)*4+p.skill.carry*.12-p.load;
      return score(v)-score(u);
    });
    const selected=groups[0][index];
    groups[0]=available.slice(2,count-1);
    groups[0].splice(index-1,0,available[0],selected,available[1]);
  }
  const jumpers=groups.map(g=>g[index]),lifters=groups.map(g=>[g[index-1],g[index+1]]);
  const quality=i=>(jumpers[i].build.height-1)*2+jumpers[i].profile.balance*.035+
    lifters[i].reduce((sum,p)=>sum+p.skill.carry*.016-p.load*.12,0);
  const error=(index/(count-1))*(20-hook.skill.passing)*.009+hook.load*.07;
  const familiarity=tactic.pack?[hook,...lifters[0]].reduce((sum,p)=>sum+joint(tactic.pack,p.id,jumpers[0].id),0)/3:null;
  const target=index===1?'FRONT':index===count-2?'BACK':'MIDDLE';
  const move=[null,'SHIFT_FRONT','PEEL','SHIFT_BACK','DRIVE'][tactic.move]??(deep?'DRIVE':target==='FRONT'?'SHIFT_FRONT':target==='BACK'?'SHIFT_BACK':'PEEL');
  return {hook,groups,jumpers,lifters,contest,count,index,target,move,
    notStraight:clamp(error*.58+(tactic.jobs?(50-(familiarity==null?tactic.f[4]:(tactic.f[4]+familiarity)/2))*.0005:0)+(target==='BACK'?.018:0),.012,.11),
    scrappy:contest?clamp(.12+error*.85,.045,.25):.03,
    steal:contest?clamp(.09+error+(quality(1)-quality(0))*.19,.025,.38):0};
}
export function linePlace(call,p,mark,sign,until=0){
  const way=mark.y<35?1:-1;
  const index=call.groups[Number(p.side!==call.hook.side)].indexOf(p);
  if(index>=0){
    const dummy=until>=5&&until<=15&&Math.abs(index-call.index)<=1?
      (call.move==='SHIFT_FRONT'?1.1:call.move==='SHIFT_BACK'?-1.1:.65)*Math.sin((until-5)/10*Math.PI):0;
    return pitch(mark.x-sign*.74,mark.y+way*(4.4+index*8.7/(call.count-1)+dummy));
  }
  if(p.slot===2||p===call.hook)return pitch(mark.x-sign*1.5,mark.y+way*1.7);
  return pitch(mark.x-sign*10.8,mark.y+way*(18+4*(p.slot-6)));
}

// Distance for a restart from halfway belongs to the line, not the kicker.
// An opponent playing a short ball or a ball blown back keeps play alive.
export function restartFault(kind,depth,{touch=false,reached=false,played=false}={}){
  if(played)return null;
  if(touch)return 'RESTART_TOUCH';
  const line=kind==='DROP_22'?22:kind==='GOAL_DROP'?5:60;
  return !reached&&(line===60?depth<line:depth<=line)?'RESTART_SHORT':null;
}

export function restartOption(fault,packEdge,pace,wide,quick){
  if(fault==='RESTART_TOUCH'){
    if(quick&&pace>.5)return 'QUICK_THROW';
    if(wide>.55||packEdge<0)return 'LINEOUT';
  }
  return packEdge< -1&&pace>.45?'RETAKE':'SCRUM';
}

export function legalThrow(mark,from,to,sign,{formed=false,otherTouch=false,sameBall=true}={}){
  const inward=from.y===0?to.y:from.y===70?70-to.y:-1;
  return sameBall&&!formed&&!otherTouch&&inward>=5&&inward<=70&&
    progress(from.x,sign)>0&&sign*(from.x-mark)<=0&&sign*(to.x-from.x)<=0;
}

// The arriving player must be able to use the original ball before a
// lineout forms. Ignore the option if the passing lane is already covered.
export function quickPair(mark,exit,sign,team,rivals,tick){
  if(!legalThrow(mark,exit,{x:exit.x,y:35},sign))return null;
  const ready=p=>!p.absent&&p.checked<=tick&&p.down<=tick;
  const dist=p=>Math.hypot(p.x-exit.x,p.y-exit.y);
  const nearby=team.filter(ready).sort((a,b)=>dist(a)-dist(b));
  const thrower=nearby[0];
  if(!thrower||dist(thrower)>6.5)return null;
  const receiver=nearby.find(p=>p!==thrower&&dist(p)<=18&&legalThrow(mark,exit,p,sign)&&
    !rivals.some(d=>ready(d)&&(Math.hypot(d.x-p.x,d.y-p.y)<5||
      Math.hypot(d.x-(p.x+exit.x)/2,d.y-(p.y+exit.y)/2)<3)));
  return receiver?{thrower,receiver}:null;
}

// A bench place alone is not a front-row qualification.
export function specialistFor(slot,bench,snapshots){
  for(const [id,positions] of bench){
    if(positions.has(slot)&&snapshots.get(id)?.frontRowEligibility.includes(slot))return id;
  }
  return null;
}

export function scrumPack(group,cover,fill=false){
  const bySlot=new Map();
  for(const p of group){
    const n=cover.get(p.id)?.front??p.slot;
    if(n<=8)bySlot.set(n,p);
  }
  const uncontested=[1,2,3].some(n=>!bySlot.has(n)||bySlot.get(n).qualified===false);
  if(uncontested||fill){
    const spare=group.filter(p=>p.slot>9).sort((a,b)=>b.skill.ruck-a.skill.ruck);
    for(let n=1;n<=8&&spare.length;n++)if(!bySlot.has(n))bySlot.set(n,spare.shift());
  }
  return {bySlot,uncontested};
}

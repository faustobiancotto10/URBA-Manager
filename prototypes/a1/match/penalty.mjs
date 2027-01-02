import {clamp,distance,progress,withinPosts,phasePlayModel} from './spatial-laws.mjs';

export const penaltyPlanAllowed=(model,choice)=>['AUTO','GOAL','TOUCH','TAP'].includes(choice)||
  phasePlayModel(model)&&['FIELD','SCRUM','LINEOUT'].includes(choice);

// Compare possession values in the same units as a goal. These are coaching
// estimates, never a roll for the actual kick (see strike).
export function captain({point,sign,kicker,score,left,tactic,attack,defence,history,lineout,wind}){
  const depth=100-progress(point.x,sign),wide=Math.abs(point.y-35);
  const distanceToGoal=Math.hypot(depth,wide);
  const angle=Math.atan2(wide,depth);
  const range=clamp(18+kicker.skill.kicking*2.25-8*kicker.load+(wind?sign*wind.x*.65:0),27,54);
  const margin=range-distanceToGoal;
  const accuracy=clamp(.78-(wind?Math.abs(wind.y)*.009:0)+kicker.skill.goalKicking*.018-.009*distanceToGoal-.29*angle**2-
    Math.max(0,9-margin)*.042-kicker.load*.21,.025,.96);
  const urgent=left<600&&score < -3 || score<=-10&&left<1800;
  const decisive=left<430&&score>=-3&&score<=0;
  const live=p=>p.down<=history.tick&&p.checked<=history.tick;
  const pack=team=>team.filter(p=>p.slot<=8).reduce((sum,p)=>sum+
    (p.skill.ruck*.55+p.skill.carry*.45)*(1-p.load*.42)*(p.slot<4?1.45:.73),0)/8;
  const edge=pack(attack)-pack(defence);
  const support=attack.filter(p=>live(p)&&distance(p,point)<8);
  const guards=defence.filter(p=>live(p)&&distance(p,point)<11&&sign*(p.x-point.x)>0);
  const finish=clamp((43-depth)/33,0,1);
  const retain=(history.lines+3)/(history.throws+4);
  const drive=clamp(history.drive*.13,-.32,.35);
  const corner=.54+retain*(.58+finish*.79+drive)+tactic.kickBias*.43+tactic.carryBias*.32;
  const target=fieldTarget(point,sign,kicker,defence);
  const values={
    GOAL:depth<=45&&margin>=-1&&(withinPosts(point.x,point.y,sign)||decisive)?
      accuracy*3+(decisive?1.7:0)-(urgent?2.8:0): -Infinity,
    TOUCH:corner,
    LINEOUT:lineout&&depth<14?corner+.21:-Infinity,
    SCRUM:depth<=16&&edge>.35?1.05+edge*.46+tactic.carryBias+finish*.25+(depth<9?.43:0):-Infinity,
    TAP:support.length&&support.length>guards.length?.39+tactic.pace+finish*.66+
      .31*(support.length-guards.length)+(depth<8?.48:0):-Infinity,
    FIELD:(urgent||history.throws>=3&&retain<.64||tactic.kickBias>.64&&depth>78)&&depth>42&&target.room>14&&target.chase+3<target.room&&support.some(p=>sign*(p.x-point.x)<=0&&p.speed>6.4)?
      .31+Math.min(21,target.room)*.045+tactic.kickBias*.87+(urgent?.4:0):-Infinity
  };
  return Object.keys(values).sort((a,b)=>values[b]-values[a])[0];
}
export function fieldTarget(point,sign,kicker,defence){
  const x=clamp(point.x+sign*(20+kicker.skill.kicking*.9),4,96);
  return [9,35,61].map(y=>{
    const to={x,y};
    return {to,room:Math.min(...defence.map(d=>distance(d,to))),
      chase:distance(point,to)-kicker.speed*3};
  }).sort((a,b)=>b.room-a.room)[0];
}

// Law 7.2d. Estimate the captain's preference between marks, without
// consulting the eventual kick, and never downgrade a penalty to a scrum.
export function preferEarlierMark(first,second,sign,margin,left){
  const goalMatters=left<430&&margin>=-3&&margin<=0;
  const value=p=>progress(p.x,sign)+(withinPosts(p.x,p.y,sign)?
    (goalMatters?24:5)-Math.abs(p.y-35)*(goalMatters?.52:.16):0);
  return value(first)>value(second);
}

// Close the first advantage even when the team takes the second mark.
// The second incident is still judged at its own location.
export function secondPenalty(advantage,mark,sign,margin,left,prevented,close){
  const earlier=advantage.kind==='PENALTY'&&!prevented&&
    preferEarlierMark(advantage.origin,mark,sign,margin,left);
  close(mark,earlier?'RETURN':'OVER',{resolution:'SECOND_PENALTY',selected:earlier?'FIRST':'SECOND'});
  return earlier?advantage.origin:mark;
}

// Estimated utility before the decision. Strike uses its own subsequent draws.
export function matchCaptain({point,sign,kicker,score,left,tactic,attack,defence,history,lineout,wind,tries,random,preference}){
  const depth=100-progress(point.x,sign),wide=Math.abs(point.y-35);
  const dist=Math.hypot(depth,wide),cos=depth/Math.max(1,dist);
  const range=clamp(17+2.18*kicker.skill.kicking+sign*wind.x*.64-8*kicker.load,24,55);
  const quality=clamp(.97+.018*(kicker.skill.goalKicking-12)-.007*dist-.46*(1-cos)-
    .012*Math.abs(wind.y)-.19*kicker.load-(wind.wet?.04:0)-.054*Math.max(0,dist+8-range),.03,.96);
  const late=clamp((720-left)/600,0,1),finish=clamp((48-depth)/40,0,1);
  const available=p=>p.down<=history.tick&&p.checked<=history.tick;
  const help=attack.filter(p=>available(p)&&distance(p,point)<9).length;
  const guards=defence.filter(p=>available(p)&&!p.offside&&sign*(p.x-point.x)>0&&distance(p,point)<12).length;
  const pack=team=>team.reduce((v,p)=>v+(p.slot<=8?(p.skill.ruck+p.skill.carry)*(1-p.load*.4):0),0)/16;
  const edge=clamp((pack(attack)-pack(defence))*.14,-.65,.65);
  const gain=attack.length-defence.length;
  const needTry=score < -3&&score>=-7;
  const bonus=tries===2&&score>7?.42:0;
  const swing=score>=-3&&score<=0?1.95:score>0&&score<=7?.85:score>=-10&&score<-7?.55:0;
  const territory=.46+.55*tactic.kickBias+(.64+1.23*finish+clamp(history.drive*.13,-.32,.42))*
    ((history.lines+3)/(history.throws+4))+.09*gain+bonus;
  const values={
    GOAL:withinPosts(point.x,point.y,sign)&&dist<=range&&cos>.37&&!(needTry&&left<180)?
      quality*(3+late*swing)-late*(needTry?3:score< -10?1.8:0):-Infinity,
    TOUCH:territory,LINEOUT:lineout?territory+.14:-Infinity,
    SCRUM:depth<=26?.75+finish*.85+edge+history.scrum*.46+tactic.carryBias*.47+.08*gain+bonus:-Infinity,
    TAP:help>0?.48+tactic.pace*.69+finish*.65+clamp((help-guards)*.35,-1,1.1)+late*(needTry?.39:0)+bonus:-Infinity,
    FIELD:depth>52&&fieldTarget(point,sign,kicker,defence).room>16?.38+tactic.kickBias*.85:-Infinity
  };
  const error=clamp(.42-.015*kicker.profile.decisions+.08*kicker.load,.08,.36);
  for(const key of Object.keys(values))values[key]+=(random()-.5)*error+(key===preference?.55:0);
  return Object.keys(values).sort((a,b)=>values[b]-values[a])[0];
}

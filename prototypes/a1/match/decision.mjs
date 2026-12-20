// Utilities are relative to one another. Reward field position and usable space,
// then price in the risk of losing the ball in the current zone.
export function openPlayOptions(context){
  const {field,support,space,gap,score,remaining,load,pressure,pass,canKick,box,grass,kicking,tactic,vision,decision}=context;
  const own22=field<=22,ownHalf=field<50,redZone=field>=78;
  const late=remaining<600,protect=late&&score>0,chase=late&&score<0;
  const underPressure=Math.max(0,5-gap);
  const exposed=own22?1.8:ownHalf?.65:0;
  const quick=context.collective&&context.ruckSpeed>0&&context.ruckSpeed<5;
  const {stalled=0,openField=false,unit=false}=context;
  const reset=unit&&ownHalf?Math.min(stalled,4)*(.45+tactic.kickBias):0;
  const gain=space*.37+support*.32+tactic.carryBias*1.55-underPressure*.33-load;
  const reads=[{kind:'CARRY',value:gain+(redZone?1.15:0)+(protect&&field>=50?.9:0)}];
  if(pass){
    const {value,depth,kickingOutlet,backtracking=0}=pass;
    reads.push({kind:'PASS',value:gain+value*.55-(unit&&!context.distributing?(openField?3.1:1.25)+Math.max(0,space-4)*.4:0)+(tactic.width-.5)*2.4-depth*(own22?.39:.19)
      -backtracking*.27+(own22&&kickingOutlet?1.75:0)+(own22&&!kickingOutlet?-1.1:0)+underPressure*.18
      +(chase?.65:0)+(quick?.55:0)});
  }
  if(canKick){
    const territorial=exposed*2.6+(tactic.kickBias-.4)*4.8+grass*.32+(kicking-10)*.11
      +pressure*.8+load*.6-(chase&&!own22?2.1:0)+(protect&&ownHalf?1.7:0)-(own22?Math.max(0,space-6)*.32+Math.max(0,support-2)*.26:0);
    const territoryRead=context.collective&&!own22&&ownHalf?
      (tactic.kickBias-.25)*3.1+Math.max(0,3-support)*.3-(quick?.6:0):0;
    const exitPlatform=context.collective&&box&&ownHalf?
      (50-field)*.043+Math.max(0,context.ruckSpeed-4)*.32:0;
    reads.push({kind:'KICK',value:territorial+reset+territoryRead+exitPlatform+(own22?1.5:-2.55)});
    if(box)reads.push({kind:'BOX',value:territorial+reset*.55+exitPlatform+support*.23+(own22?-.2:ownHalf?-1.3:-2.4)-grass*.1});
  }
  const certainty=.9+vision*.029+decision*.039;
  const best=Math.max(...reads.map(item=>item.value));
  return reads.map(item=>({...item,weight:Math.exp((item.value-best)*certainty)}));
}

export function chooseOpenPlay(context,random){
  const options=openPlayOptions(context);
  let draw=random*options.reduce((sum,item)=>sum+item.weight,0);
  return options.find(item=>(draw-=item.weight)<=0)?.kind??options.at(-1).kind;
}

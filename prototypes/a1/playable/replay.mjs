const majorEvents=new Set(['SCORE','GOAL_ATTEMPT','CONVERSION_ATTEMPT','PENALTY_TOUCH','PENALTY_DECISION',
  'BOX_KICK','HIGH_BALL','PERIOD_END','MATCH_END','SUBSTITUTION','EVASION']);
const minuteOf=frame=>Math.max(frame.period===1?1:41,
  Math.min(frame.period*40,Math.ceil(frame.clockMs/60000)+(frame.period-1)*40));

export function notableEvent(frame){
  const event=frame.events[0],minute=minuteOf(frame);
  return majorEvents.has(event.type)||
    event.type==='RESTART'&&event.kind==='KICKOFF'||
    event.type==='TURNOVER'&&minute%3===0||
    event.type==='TACKLE'&&event.outcome==='DOMINANT'&&minute%4===0||
    event.type==='OFFLOAD'&&minute%4===1;
}

export function matchTimeline(frames){
  const buckets=Array.from({length:80},()=>[]);
  frames.forEach((frame,index)=>buckets[minuteOf(frame)-1].push(index));
  const timeline=[];
  const {marks,context}=highlightFrames(frames);
  let last=0,half=-1;
  buckets.forEach((indices,index)=>{
    const minute=index+1;
    const highlights=indices.filter(frameIndex=>notableEvent(frames[frameIndex])||context.has(frameIndex));
    const steps=highlights.length?highlights:[indices.at(-1)??last];
    for(const frameIndex of steps){
      const frame=frames[frameIndex];
      if(frame.period===1&&frame.events[0].type==='PERIOD_END')half=timeline.length;
      timeline.push({minute,index:frameIndex});
    }
    if(indices.length)last=indices.at(-1);
  });
  const steps=new Map(timeline.map(({index},step)=>[index,step]));
  const highlights=marks.map(mark=>({...mark,step:steps.get(mark.start),minute:minuteOf(frames[mark.end])}));
  return {timeline,half,highlights};
}

function highlightFrames(frames){
  const candidates=[];
  for(let index=0;index<frames.length;index++){
    const frame=frames[index],event=frame.events[0];
    const prior=frames[index-1],previous=prior?.events[0];
    let start=index,title=null,group='SCORE',importance=0;
    if(event.type==='SCORE'&&event.kind==='TRY'){
      const carry=previous?.type==='CARRY'&&previous.actorIds[0]===event.actorIds[0];
      const gain=carry?Math.abs(prior.x-prior.fromX)/100:0;
      start=carry?index-1:index;
      title=gain>20?'Escapada de '+Math.round(gain)+' m y try':gain>=10?'Corrida de '+Math.round(gain)+' m y try':'Try';
      const setup=frames[start-1]?.events[0];
      if(['PASS','OFFLOAD'].includes(setup?.type)&&setup.actorIds[1]===event.actorIds[0])start--;
    }else if(event.type==='EVASION'){
      const gain=previous?.type==='CARRY'?Math.abs(prior.x-prior.fromX)/100:0;
      if(gain>=10){title='Quiebre de '+Math.round(gain)+' m';start=index-1;group='BREAK';importance=gain}
    }else if(event.type==='GOAL_ATTEMPT'){
      title=event.success?'Penal convertido':'Penal desviado';
      if(previous?.type==='PENALTY_DECISION')start=index-1;
    }else if(event.type==='PENALTY_TOUCH'){
      const meters=Math.abs(frame.x-frame.fromX)/100;
      title='Penal al touch';group='TOUCH';importance=meters;
      if(previous?.type==='PENALTY_DECISION')start=index-1;
    }else if(event.type==='TURNOVER'&&event.reason==='CONTACT_LOSS'&&Math.min(frame.x,10000-frame.x)<=2200){
      title='Recuperación cerca del ingoal';group='TURNOVER';importance=5000-Math.min(frame.x,10000-frame.x);
      if(previous?.type==='RUCK')start=index-1;
    }
    if(title)candidates.push({start:Math.max(0,start-1),end:index,title,teamId:event.teamId,actorId:event.actorIds[0]??null,group,importance});
  }
  const best=(group,limit)=>candidates.filter(candidate=>candidate.group===group)
    .sort((a,b)=>b.importance-a.importance||a.end-b.end).slice(0,limit);
  const marks=[...candidates.filter(candidate=>candidate.group==='SCORE'),...best('BREAK',4),...best('TOUCH',2),...best('TURNOVER',2)]
    .sort((a,b)=>a.end-b.end);
  const context=new Set();
  for(const mark of marks)for(let step=mark.start;step<=mark.end;step++)context.add(step);
  return {marks,context};
}

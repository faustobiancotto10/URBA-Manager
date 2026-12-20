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
  const marks=[],context=new Set();
  for(let index=0;index<frames.length;index++){
    const frame=frames[index],event=frame.events[0];
    const prior=frames[index-1],previous=prior?.events[0];
    let start=index,title=null;
    if(event.type==='SCORE'&&event.kind==='TRY'){
      const carry=previous?.type==='CARRY'&&previous.actorIds[0]===event.actorIds[0];
      const gain=carry?Math.abs(prior.x-prior.fromX)/100:0;
      start=carry?index-1:index;
      title=gain>20?'Escapada de '+Math.round(gain)+' m y try':gain>=10?'Corrida de '+Math.round(gain)+' m y try':'Try';
      const setup=frames[start-1]?.events[0];
      if(['PASS','OFFLOAD'].includes(setup?.type)&&setup.actorIds[1]===event.actorIds[0])start--;
    }else if(event.type==='EVASION'){
      const gain=previous?.type==='CARRY'?Math.abs(prior.x-prior.fromX)/100:0;
      if(gain>=6){title='Quiebre de '+Math.round(gain)+' m';start=index-1}
    }else if(event.type==='GOAL_ATTEMPT'){
      title=event.success?'Penal convertido':'Penal desviado';
      if(previous?.type==='PENALTY_DECISION')start=index-1;
    }else if(event.type==='PENALTY_TOUCH'){
      title='Penal al touch';
      if(previous?.type==='PENALTY_DECISION')start=index-1;
    }else if(event.type==='TURNOVER'&&event.reason==='CONTACT_LOSS'){
      title='Recuperación en el contacto';
      if(previous?.type==='RUCK')start=index-1;
    }
    if(!title)continue;
    marks.push({start,end:index,title,teamId:event.teamId,actorId:event.actorIds[0]??null});
    // Include the start of the run so a selected highlight can be replayed in context.
    for(let step=Math.max(0,start-1);step<=index;step++)context.add(step);
    marks.at(-1).start=Math.max(0,start-1);
  }
  return {marks,context};
}

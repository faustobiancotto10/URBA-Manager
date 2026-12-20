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
  let last=0,half=-1;
  buckets.forEach((indices,index)=>{
    const minute=index+1;
    const highlights=indices.filter(frameIndex=>notableEvent(frames[frameIndex]));
    const steps=highlights.length?highlights:[indices.at(-1)??last];
    for(const frameIndex of steps){
      const frame=frames[frameIndex];
      if(frame.period===1&&frame.events[0].type==='PERIOD_END')half=timeline.length;
      timeline.push({minute,index:frameIndex});
    }
    if(indices.length)last=indices.at(-1);
  });
  return {timeline,half};
}

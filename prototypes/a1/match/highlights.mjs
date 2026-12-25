import {TICK_MS,direction,progress,metres} from './spatial-laws.mjs';

const resolution=new Set(['TRY','DROP_GOAL','PENALTY_GOAL','TURNOVER','STOPPAGE','KICK_TOUCH','INFRINGEMENT','HIGH_BALL','RESTART','PERIOD_END']);
const scoreName={TRY:'Try',CONVERSION:'Conversión',DROP_GOAL:'Drop goal',PENALTY_GOAL:'Penal convertido'};

export function significantSequences(events,home){
  const ranges=[];
  let since=0,phases=[],opportunity=null;
  const territory=(e,team=e.teamId)=>progress(metres(e.fieldAfter).x,direction(team,home,e.period));
  const add=(i,title,priority)=>{
    const event=events[i],end=event.payload.tick;
    const phase=phases.at(-3)??phases[0]??since;
    const once=events[phase]?.payload.tick??end;
    // Include the origin of a scoring turnover and kicks that open up the
    // field. Keep the restart and distribution together on first phase.
    let start=Math.max(events[since].payload.tick-20,once-18);
    if(phases.length<=2&&['TURNOVER','RECEPTION','HIGH_BALL'].includes(events[since].type)){
      let back=since;
      while(back>0&&events[back-1].period===event.period&&events[since].payload.tick-events[back-1].payload.tick<=50){
        const prior=events[--back];
        start=Math.min(start,prior.payload.tick);
        if(['KICK','BOX_KICK','SCRUM','LINEOUT','RESTART','STOPPAGE','RUCK'].includes(prior.type))break;
      }
    }
    const minute=Math.max(1,Math.ceil(event.clockMs/60000))+(event.period-1)*40;
    ranges.push({period:event.period,tickStart:Math.max(0,start),tickEnd:end+9,start:phase,end:i,index:i,
      minute,title,group:priority>=10?'score':'chance',priority,teamId:event.teamId,actorId:event.actorIds[0]??null});
  };
  for(let i=0;i<events.length;i++){
    const event=events[i],p=event.payload;
    if(event.type==='RESTART'||event.type==='SCRUM'||event.type==='LINEOUT'){
      since=i;phases=[];opportunity=null;
    }
    if(event.type==='RUCK'&&p.outcome==='RETAINED')phases.push(i);
    if(event.type==='LINE_BREAK'&&p.gap>=3.5){
      opportunity={event,near:territory(event)>=78};
    }
    if(event.type==='CARRY'&&territory(event)>=91){
      opportunity??={event,near:true};
      opportunity.near=true;
    }
    if(event.type==='SCORE'&&p.kind==='TRY'){
      let j=i+1;
      while(j<events.length&&events[j].period===event.period&&!['CONVERSION_ATTEMPT','PERIOD_END'].includes(events[j].type))j++;
      if(events[j]?.type==='CONVERSION_ATTEMPT'&&events[j].period===event.period){
        if(events[j+1]?.payload.kind==='CONVERSION')j++;
        add(i,opportunity&&event.payload.tick-opportunity.event.payload.tick>=12?'Quiebre y try':scoreName[p.kind],14);
        const clip=ranges.at(-1);
        clip.end=j;
        clip.tickEnd=events[j].payload.tick+5;
      }
      opportunity=null;
    }else if(event.type==='SCORE'&&p.kind==='PENALTY_TRY'){
      add(i,'Try penal',14);opportunity=null;
    }else if(event.type==='GOAL_ATTEMPT'||event.type==='DROP_ATTEMPT'){
      const title=event.type==='DROP_ATTEMPT'?'Drop a los palos':'Penal a los palos';
      add(i,title+(p.success?' · adentro':' · afuera'),12);
      const clip=ranges.at(-1);
      if(p.success){clip.end=i+1;clip.tickEnd=events[i+1].payload.tick+6;}
      opportunity=null;
    }else if(event.type==='HIGH_BALL'&&p.contenderId&&p.outcome==='REGAINED'&&territory(event)>60){
      add(i,'Disputa aérea ganada en ataque',6);
      const clip=ranges.at(-1);
      for(let j=i+1;j<events.length&&events[j].period===event.period;j++){
        const next=events[j];
        clip.end=j;
        clip.tickEnd=next.payload.tick+5;
        if(resolution.has(next.type)||next.type==='SCORE'||next.type==='RUCK'&&next.payload.outcome==='RETAINED')break;
      }
    }else if(event.type==='STOPPAGE'&&p.reason==='HELD_UP'){
      add(i,'Pelota arriba en el ingoal',9);
      opportunity=null;
    }else if(event.type==='STOPPAGE'&&p.reason==='KNOCK_ON'&&event.possessionBefore&&territory(event,event.possessionBefore)>79){
      add(i,'Knock-on en zona de definición',7);
    }else if(event.type==='KICK_TOUCH'&&p.fifty){
      add(i,'50:22',9);
      opportunity=null;
    }else if(event.type==='TURNOVER'&&p.reason==='INTERCEPTION'){
      add(i,'Intercepción y contraataque',9);
      const clip=ranges.at(-1);
      for(let j=i+1;j<events.length&&events[j].period===event.period;j++){
        const next=events[j];
        clip.end=j;clip.tickEnd=next.payload.tick+6;
        if(resolution.has(next.type)||next.type==='SCORE'||next.type==='RUCK')break;
      }
      opportunity=null;
    }else if(event.type==='INFRINGEMENT'&&p.ruling?.card){
      add(i,p.ruling.card==='RED'?'Expulsión':'Exclusión temporal',13);
      ranges.at(-1).tickEnd=event.payload.tick+20;
      opportunity=null;
    }else if(event.type==='INFRINGEMENT'&&event.possessionBefore&&territory(event,event.possessionBefore)>=73&&
      events[i+1]?.payload.choice!=='GOAL'){
      add(i,'Penal clave en campo rival',7);
      opportunity=null;
    }else if(resolution.has(event.type)){
      if(opportunity){
        const attacking=opportunity.event.teamId;
        if(event.type==='TURNOVER'&&territory(event,attacking)>=78){
          add(i,p.reason==='JACKAL'?'Pesca decisiva en las 22':'Recuperación cerca del ingoal',8);
        }else if(opportunity.near&&['TURNOVER','STOPPAGE','KICK_TOUCH','HIGH_BALL'].includes(event.type)){
          add(i,'La defensa salva una ocasión de try',6);
        }else if(event.payload.tick-opportunity.event.payload.tick>=14){
          add(i,'Quiebre y cobertura defensiva',5);
        }
      }
      opportunity=null;
    }
    if(event.possessionBefore!==event.possessionAfter||event.type==='PERIOD_END'){
      since=i;phases=[];opportunity=null;
    }
  }
  // Protect every attempt at goal. Limit weaker opportunities in each half
  // according to the number of actual scoring chances.
  const selected=ranges.filter(r=>r.priority>=10);
  for(const period of [1,2]){
    const options=ranges.filter(r=>r.period===period&&r.priority<10).sort((a,b)=>b.priority-a.priority);
    const limit=Math.max(3,7-selected.filter(r=>r.period===period).length);
    let shown=0;
    for(const option of options){
      if(selected.some(r=>r.period===period&&option.tickStart<=r.tickEnd&&option.tickEnd>=r.tickStart))continue;
      selected.push(option);
      if(++shown===limit)break;
    }
  }
  const clips=[];
  for(const item of selected.sort((a,b)=>a.period-b.period||a.tickStart-b.tickStart)){
    const prior=clips.at(-1);
    if(prior?.period===item.period&&item.tickStart<=prior.tickEnd){
      prior.tickEnd=Math.max(prior.tickEnd,item.tickEnd);
      prior.end=Math.max(prior.end,item.end);
      if(item.priority>prior.priority)Object.assign(prior,{priority:item.priority,index:item.index,title:item.title,minute:item.minute,teamId:item.teamId,actorId:item.actorId});
    }else clips.push(item);
  }
  return clips.map(clip=>({...clip,sampleMs:TICK_MS}));
}

// Partition an inclusive range into ordinary play and highlights. Intervals
// may touch or overlap. The caller decides whether to share motion endpoints.
export function playbackRanges(first,last,highlights,fastLimit=Infinity){
  const ranges=[];
  let cursor=first;
  const fastThrough=end=>{
    while(cursor<=end){
      const boundary=Math.min(end,cursor+fastLimit-1);
      ranges.push({start:cursor,end:boundary,fast:true});
      cursor=boundary+1;
    }
  };
  for(const {start,end} of [...highlights].sort((a,b)=>a.start-b.start)){
    const from=Math.max(first,start),to=Math.min(last,end);
    if(from>to)continue;
    if(from<cursor){
      const previous=ranges.at(-1);
      previous.end=Math.max(previous.end,to);
      cursor=previous.end+1;
      continue;
    }
    fastThrough(from-1);
    ranges.push({start:from,end:to,fast:false});
    cursor=to+1;
  }
  fastThrough(last);
  return ranges;
}

export function continuousTrack(track,clips){
  return track.flatMap((rows,half)=>{
    const ranges=playbackRanges(0,rows.length-1,clips.filter(clip=>clip.period===half+1)
      .map(({tickStart,tickEnd})=>({start:tickStart,end:tickEnd})),1000);
    return ranges.map(({start,end,fast},index)=>{
      // Share a sample at transitions to keep the positions and clock continuous.
      const first=index>0?start-1:start;
      const step=1;
      const samples=[];
      const motion={};
      let shirts,previousShirts;
      for(let row=first;row>=0;row--){
        if(rows[row].length>97){shirts=rows[row].slice(97);break;}
      }
      for(let row=first;row<=end;row++){
        const sample=rows[row];
        if(sample.length>97)shirts=sample.slice(97);
        if((row-first)%step===0||row===end){
          const core=sample.slice(0,97);
          if(!previousShirts||shirts.some((number,i)=>number!==previousShirts[i])){
            core.push(...shirts);
            previousShirts=shirts;
          }
          if(sample.motion)motion[samples.length]=sample.motion;
          samples.push(core);
        }
      }
      return {period:half+1,fast,samples,...(Object.keys(motion).length?{motion}:{}),...(first*TICK_MS>rows[first][6]?{startMs:first*TICK_MS}:{}),shirtNumbers:samples[0].slice(97),
        sampleMs:step*TICK_MS,durationMs:(end-first)*TICK_MS};
    });
  });
}

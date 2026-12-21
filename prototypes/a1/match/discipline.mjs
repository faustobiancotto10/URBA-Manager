// Local simulation policy. The window and thresholds are referee judgement,
// not mandatory counts in Law 9. No elite replacement trial assumed.
export const amateur=Object.freeze({yellowMs:600000,windowMs:480000,teamWarning:3,individualLimit:3});

export function referee(policy=amateur){
  const history=new Map(),cautioned=new Set();
  return ({team,id,reason,time,danger=0})=>{
    const group=(history.get(team)??[]).filter(f=>time-f.time<=policy.windowMs);
    const same=group.filter(f=>f.reason===reason);
    const repeated=same.filter(f=>f.id===id).length+1>=policy.individualLimit;
    const warning=same.length+1===policy.teamWarning;
    const escalation=same.length>=policy.teamWarning||repeated;
    const yellow=escalation||danger===1;
    const second=yellow&&cautioned.has(id);
    const card=danger===2||second?'RED':yellow?'YELLOW':null;
    if(card==='YELLOW')cautioned.add(id);
    history.set(team,card?group.filter(f=>f.reason!==reason):[...group,{reason,id,time}]);
    return {card,warning:!card&&warning,second,until:card==='YELLOW'?time+policy.yellowMs:null};
  };
}

// A late upright reach across a changing running line can go above the shoulder.
// Use the relative closing velocity, not an independent foul roll per minute.
export function tackleRisk(p,q,sign,cut,rand){
  const closing=sign*(p.vx-q.vx);
  const crossing=Math.abs(p.vy-q.vy);
  if(closing<4.4||crossing<1.4||Math.abs(p.y-q.y)<.44)return null;
  const control=(q.profile.decisions+q.skill.defense)*.5-6*q.load;
  const late=crossing*.9+closing*.55+5-control;
  if(late<=0||rand()>Math.min(.12,late*.013))return null;
  // Direct head contact at force, with mitigation for a sudden drop or cut.
  const highForce=closing>9.4&&crossing>3&&late>4;
  const danger=highForce&&!cut?2:highForce||closing>7.7&&!cut?1:0;
  return {danger,closing:Math.round(closing*10),mitigation:!!cut};
}

// Judgement thresholds in metres, deliberately not in seconds.
export function advantageDecision(kind,gain,free,passing,stopped){
  if(kind==='SCRUM'?(gain>=5||free&&(passing&&gain>=-2||gain>=1)):gain>=17||free&&gain>=10)return 'OVER';
  return stopped?'RETURN':'PLAY';
}

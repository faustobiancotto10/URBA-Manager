import {consolidated} from './spatial-laws.mjs';
// Local simulation policy. The window and thresholds are referee judgement,
// not mandatory counts in Law 9.
// World Rugby adopted the 20-minute red card as an optional competition law
// from July 2026; URBA's 2026 Reglamento de Competencias keeps permanent
// expulsion without confirming a 20-minute trial for Top 14 2027. Therefore
// redMode defaults to 'PERMANENT' and can be configured to 'RED_20_MIN'.
export const amateur=Object.freeze({yellowMs:600000,windowMs:480000,teamWarning:3,individualLimit:3,redMode:'PERMANENT',red20Ms:1200000});
export const red20=Object.freeze({...amateur,redMode:'RED_20_MIN'});
export const policyFor=mode=>mode==='RED_20_MIN'?red20:amateur;

export function referee(policy=amateur){
  if(policy.competition)return panel(policy);
  const history=new Map(),cautioned=new Set();
  return ({team,id,reason,time,danger=0})=>{
    const group=(history.get(team)??[]).filter(f=>time-f.time<=policy.windowMs);
    const same=group.filter(f=>f.reason===reason);
    const repeated=same.filter(f=>f.id===id).length+1>=policy.individualLimit;
    const warning=same.length+1===policy.teamWarning;
    const escalation=same.length>=policy.teamWarning||repeated;
    const yellow=escalation||danger===1;
    const second=yellow&&cautioned.has(id);
    const card=danger>=2||second?'RED':yellow?'YELLOW':null;
    if(card==='YELLOW')cautioned.add(id);
    history.set(team,card?group.filter(f=>f.reason!==reason):[...group,{reason,id,time}]);
    if(card==='RED'&&policy.redMode==='RED_20_MIN'){
      const permanent=danger>=3;
      return {card:'RED',redKind:permanent?'PERMANENT':'RED_20_MIN',banned:true,
        warning:false,second,until:permanent?null:time+policy.red20Ms};
    }
    return {card,warning:!card&&warning,second,until:card==='YELLOW'?time+policy.yellowMs:null};
  };
}

// A late upright reach across a changing running line can go above the shoulder.
// Use the relative closing velocity, not an independent foul roll per minute.
export function tackleRisk(p,q,sign,cut,rand,v7=false,contact=null){
  const closing=sign*(p.vx-q.vx);
  const crossing=Math.abs(p.vy-q.vy);
  if(closing<4.4||crossing<1.4||Math.abs(p.y-q.y)<.44)return null;
  const control=(q.profile.decisions+q.skill.defense)*.5-6*q.load;
  const late=crossing*.9+closing*.55+5-control;
  if(late<=0||rand()>Math.min(v7?.10:.12,late*(v7?.011:.013)))return null;
  // Direct head contact at force, with mitigation for a sudden drop or cut.
  if(v7){
    const highForce=closing>10.6&&crossing>3.1&&late>4.6;
    const mediumForce=closing>9.2&&crossing>2.3&&late>3.2;
    if(contact){
      const direct=contact.square&&!contact.behind&&Math.abs(q.vy)<2.4;
      const danger=highForce&&direct&&!cut?2:highForce&&(!cut||direct)||mediumForce&&direct&&!cut?1:0;
      return {danger,closing:Math.round(closing*10),direct,mitigation:!!cut,force:highForce?'HIGH':mediumForce?'MEDIUM':'LOW'};
    }
    const danger=highForce&&!cut?2:(highForce||mediumForce&&!cut)?1:0;
    return {danger,closing:Math.round(closing*10),mitigation:!!cut};
  }
  const highForce=closing>9.4&&crossing>3&&late>4;
  const danger=highForce&&!cut?2:highForce||closing>7.7&&!cut?1:0;
  return {danger,closing:Math.round(closing*10),mitigation:!!cut};
}

// Judgement thresholds in metres, deliberately not in seconds.
export function advantageDecision(kind,gain,free,passing,stopped,v7=false){
  if(v7){
    if(kind==='SCRUM'?(gain>=5||free&&(passing&&gain>=0||gain>=2)):gain>=14||free&&gain>=9)return 'OVER';
    return stopped?'RETURN':'PLAY';
  }
  if(kind==='SCRUM'?(gain>=5||free&&(passing&&gain>=-2||gain>=1)):gain>=17||free&&gain>=10)return 'OVER';
  return stopped?'RETURN':'PLAY';
}

// The thresholds below model judgement. They are not counts prescribed by law.
export const seniorXV=Object.freeze({...amateur,competition:'URBA Superior',season:2027,
  category:'senior',basis:'2026 provisional',halfMs:2400000,bench:8,minFrontRow:3});
export function matchPolicy(input){
  return consolidated(input.phaseModel)?
    {...seniorXV,redMode:policyFor(input.redCardMode).redMode}:policyFor(input.redCardMode);
}
function panel(policy){
  const files=new Map(),yellows=new Set();
  return ({team,id,reason,time,danger=0,redZone=false})=>{
    const key=team+'/'+reason;
    const last=files.get(key)??{fouls:[],warned:-Infinity};
    const recent=last.fouls.filter(f=>time-f.time<=policy.windowMs);
    const individual=recent.filter(f=>f.id===id);
    const persistent=individual.length>=2&&(time-individual[0].time<300000||redZone||individual.length>2);
    const collective=time-last.warned<=policy.windowMs;
    const pressure=recent.reduce((s,f)=>s+(f.redZone?1.35:1)*(1-.48*(time-f.time)/policy.windowMs),redZone?1.35:1);
    const warning=pressure>=2.7&&recent.some(f=>f.id!==id);
    const cause=danger>=2?'DIRECT_FORCE':danger===1?'DANGEROUS':collective?'AFTER_WARNING':persistent?'REPEATED':null;
    const second=!!cause&&danger<2&&yellows.has(id);
    const card=danger>=2||second?'RED':cause?'YELLOW':null;
    if(card==='YELLOW')yellows.add(id);
    if(card)files.delete(key);
    else files.set(key,{fouls:[...recent,{time,id,redZone}],warned:warning?time:last.warned});
    const ruling={card,cause,warning:!card&&warning,second,until:card==='YELLOW'?time+policy.yellowMs:null};
    if(card==='RED'&&policy.redMode==='RED_20_MIN')
      Object.assign(ruling,{redKind:'RED_20_MIN',banned:true,until:time+policy.red20Ms});
    return ruling;
  };
}

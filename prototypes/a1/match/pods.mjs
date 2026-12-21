import {clamp,distance,pitch} from './spatial-laws.mjs';

const free=(p,t)=>!p.offside&&p.down<=t&&p.checked<=t;

// Reassign once, after the cleanout is committed. Sorting all shirts by Y
// alone loses both shoulders when the tip and his support went into the ruck.
export function rebuildPod(plan,tick){
  const {roles,mark,sign,way,bound}=plan;
  const jobs=[...roles.values()].filter(r=>r.group===0);
  const runners=[...roles.keys()].filter(p=>p.slot<=8&&!bound.has(p)&&free(p,tick));
  if(runners.length<3||jobs.length<3||plan.broken)return;
  const tip=jobs.find(r=>r.job==='tip');
  if(!tip)return;
  const centre=clamp(tip.y,6,64);
  // Choose the nearest three as a unit, then keep their lateral order.
  const arrival=p=>distance({x:p.x+p.vx*.45,y:p.y+p.vy*.45},
    {x:mark.x-sign*4.2,y:centre})/p.speed;
  const three=runners.sort((a,b)=>arrival(a)-arrival(b)).slice(0,3)
    .sort((a,b)=>way*(a.y-b.y));
  const selected=[jobs.filter(j=>j.job==='inside')
    .sort((a,b)=>Math.abs(a.y-centre)-Math.abs(b.y-centre))[0],tip,jobs.find(r=>r.job==='outside')];
  if(selected.some(r=>!r))return;
  for(const [i,p] of three.entries()){
    const r=selected[i],old=[...roles.keys()].find(q=>roles.get(q)===r);
    roles.set(old,roles.get(p));roles.set(p,r);
    r.y=centre+(i-1)*way*2.85;
    r.depth=i===1?5.5:6.65;
  }
  plan.pod=three;
  const pivot=[...roles.keys()].find(p=>roles.get(p).job==='pivot'&&!bound.has(p));
  if(pivot){
    plan.outlet=pivot;
    Object.assign(roles.get(pivot),{y:clamp(centre+way*3.75,2,68),depth:8.25});
  }
}

export function podRoute(plan,p,lead,ref,tick,run){
  if(!plan.pod||plan.broken||!lead)return false;
  const {pod,sign,way,roles,outlet}=plan;
  const index=pod.indexOf(p),behind=p===outlet;
  if(index===-1&&!behind)return false;
  const receiver=pod.indexOf(lead);
  if(receiver===-1&&lead.slot!==9)return false;
  const prep=receiver===-1;
  const flank=behind?way:Math.sign(index-(prep?1:receiver))*way;
  const leadSpeed=clamp(sign*lead.vx,0,8);
  const delay=behind?2:index===1?0:1;
  const reserve=behind?4.15:1.45;
  const closing=Math.max(0,sign*p.vx-leadSpeed);
  const depth=sign*(ref.x-p.x);
  const eta=clamp(Math.abs(p.y-ref.y)/19,.3,.75);
  const recover=depth<reserve+closing*closing/(2*p.brake);
  const launch=tick-plan.released>=delay;
  const check=prep?!launch||depth<(behind?3.9:index===1?1.1:2.3):recover;
  const targetY=prep?roles.get(p).y:ref.y+flank*(behind?4.25:2.75+Math.max(0,Math.abs(index-receiver)-1)*2);
  // The 9 is already behind the last feet. Don't subtract the depth of
  // the pod a second time when he picks up the ball.
  const aim=prep?(check?-Math.max(0,depth):2.5):
    -reserve+leadSpeed*(check?.14:eta+.24);
  const speed=check?clamp((leadSpeed-.55)/p.speed,.26,.84):.99;
  run(prep?'PRESENT':behind?'ESCAPE':'SHOULDER',ref.x+sign*aim,targetY,speed);
  return true;
}

export function distribution(plan,p,q,to,tick){
  if(!plan.phasePlay||p.slot!==9||plan.broken||plan.passers.size)return 0;
  const {pod,way,sign,wave}=plan;
  const side=way*(to.y-p.y);
  const behind=side<0;
  const channel=pitch(to.x+sign*4,to.y);
  const marked=wave.defenders.filter(d=>free(d,tick)&&distance(channel,d)<5).length;
  const help=[...plan.roles.keys()].filter(a=>a!==q&&!plan.bound.has(a)&&free(a,tick)&&
    a.slot<=8&&distance(a,q)<5.7&&sign*(a.x-q.x)<1.3);
  const supported=pod?.includes(q)&&help.some(a=>a.y<q.y)&&help.some(a=>a.y>q.y);
  const isolated=q.slot<=8&&!help.length;
  const flip=behind?(marked||side< -9?-3.3:-.6):.44;
  const loading=pod&&wave.defenders.filter(d=>free(d,tick)&&distance(d,pod[1])<8).length>=3;
  const second=q===plan.outlet&&side>0&&(loading||plan.shortRuns>=2||plan.stalled>1);
  const value=supported?(marked?-.45:.85):isolated?-3.4:0;
  return flip+value+(second?2.15+wave.tactic.width:0);
}

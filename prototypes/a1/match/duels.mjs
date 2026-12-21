import {clamp} from './spatial-laws.mjs';
import {repertoire} from '../players/rugby-profile.mjs';

// Check intercept points along the run, including the last stride. Defenders
// already moving towards that point incur less cost reorienting.
export function cleanRun(p,defenders,sign,tick,range){
  if(range>36||p.vx*sign<3)return false;
  const pace=.45*p.vx*sign+.55*p.speed*.93*(1-p.load*.29);
  return !defenders.some(d=>{
    if(d.offside||d.down>tick||d.checked>tick)return false;
    for(let i=0;i<=8;i++){
      const dx=range*i/8,t=dx/pace,coast=Math.min(t,.44);
      if(Math.hypot(p.x+sign*dx-d.x-d.vx*coast,p.y-d.y-d.vy*coast)
          <=1.85+d.speed*(t-coast))return true;
    }
    return false;
  });
}

export function chooseDuel(profile,{ttc,space,speed,load,support,edge,outside,cover,drift,random}){
  const {stars,flair,agility,decisions,balance}=profile;
  const chance=.19+flair*.015+(agility-10)*.023+(decisions-10)*.009+
    (edge?.14:0)+Math.min(space,6)*.028-load*.3-(cover?.28:0);
  if(ttc<.18||space<.7||random[0]>=clamp(chance,.03,.84))return null;
  const room=space>3.4&&!cover,fast=speed>4.1;
  const weights={
    PACE:drift>1.2?1.15:.52,
    SIDE_STEP:ttc>.29&&space>1.7?1.75:0,
    SWERVE:fast&&room&&ttc>.42?1.35:0,
    BODY_FEINT:ttc<.47?1.2:.6,
    DUMMY_PASS:support&&ttc>.3?1.25:0,
    GOOSE_STEP:fast&&room&&ttc>.48?1.32:0,
    DOUBLE_STEP:room&&ttc>.72&&balance>10?1.42:0,
    IN_OUT:outside&&room&&ttc>.55?1.58:0,
    OUT_IN:!outside&&room&&ttc>.55?1.58:0,
    STOP_GO:room&&ttc>.52&&fast&&drift>.7?1.2:0
  };
  const choices=Object.entries(weights).filter(([m,w])=>w>0&&stars>=repertoire[m].stars);
  let pick=random[1]*choices.reduce((n,[,w])=>n+w,0);
  for(const [m,w] of choices)if((pick-=w)<0)return m;
  return null;
}

// A fend needs a free arm on the near shoulder. Contact is below the neck.
// It buys time against a reaching arm, less so against a square double hit.
export function fend(p,q,sign,second,random){
  const offset=Math.abs(p.y-q.y),speed=sign*p.vx;
  if(p.power||speed<1.7||offset<.38||sign*(q.x-p.x)<-.8)return null;
  const a=p.profile,b=q.profile;
  const attempt=.12+(a.flair-9)*.012+(a.decisions-9)*.009+offset*.086-
    (second?.18:0)-p.load*.23;
  if(random()>=clamp(attempt,.02,.54))return null;
  const leverage=(p.build.width-q.build.width)*7+(p.build.height-q.build.height)*3;
  const force=p.skill.carry*.72+a.balance*.41+a.agility*.22+a.acceleration*.15+
    a.decisions*.18+leverage+speed*.36-p.load*7;
  const grip=q.skill.defense*.89+b.balance*.37+b.decisions*.36-q.load*6+
    (second?4:0)+Math.max(0,-q.vx*sign)*.37;
  const result=force-grip+(random()-.5)*14;
  return {side:Math.sign(q.y-p.y),result:result>5?'CLEAR':result>1?'PARTIAL':result>-2?'DELAY':'FAILED'};
}

export function approach(p,q,sign){
  const dx=q.x-p.x,dy=q.y-p.y,dist=Math.hypot(dx,dy)||1;
  const forward=sign*dx/dist,side=dy/dist;
  const angle=forward<-.48?'CHASE':forward>.8?'FRONT':forward>.3?'DIAGONAL':'SIDE';
  return {angle,x:dx/dist*.97,y:side*.97,flank:Math.sign(dy)||1,
    drift:clamp((p.vy+q.vy)*.24-side*.52,-1.65,1.65)};
}

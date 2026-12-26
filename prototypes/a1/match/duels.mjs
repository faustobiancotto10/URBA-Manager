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

// Contextual read once the carrier breaks past the first defensive line.
export function breakRead(p,defenders,attackers,sign,tick,range){
  if(cleanRun(p,defenders,sign,tick,range))return {kind:'SCORE_RUN',support:null,defender:null};
  const live=defenders.filter(d=>!d.offside&&d.down<=tick&&d.checked<=tick);
  const ahead=live.filter(d=>sign*(d.x-p.x)>-.4&&sign*(d.x-p.x)<16&&Math.abs(d.y-p.y)<12)
    .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
  const last=ahead[0]??null;
  const mates=attackers.filter(a=>a!==p&&!a.offside&&a.down<=tick&&a.checked<=tick&&
    sign*(p.x-a.x)>.25&&sign*(p.x-a.x)<5.5&&Math.abs(a.y-p.y)>1.8&&Math.abs(a.y-p.y)<10)
    .map(a=>({a,gap:Math.hypot(a.x-p.x,a.y-p.y),
      clear:live.reduce((r,d)=>Math.min(r,Math.hypot(d.x-a.x-sign*2,d.y-a.y)),20)}))
    .sort((x,y)=>y.clear-x.clear||x.gap-y.gap);
  const support=mates[0];
  if(last&&ahead.length<=2&&support&&support.clear>3.2){
    const dGap=Math.hypot(last.x-p.x,last.y-p.y);
    if(dGap>2.4&&dGap<8.5)return {kind:'DRAW_AND_PASS',support:support.a,defender:last};
  }
  if(last&&ahead.length===1&&Math.hypot(last.x-p.x,last.y-p.y)>2.5&&Math.hypot(last.x-p.x,last.y-p.y)<9.5){
    return {kind:'DUEL_LAST',support:support?.a??null,defender:last};
  }
  if(!support&&ahead.length>=2&&Math.hypot(last.x-p.x,last.y-p.y)<3.8){
    return {kind:'PROTECT',support:null,defender:last};
  }
  return {kind:'OPEN',support:support?.a??null,defender:last};
}

export function chooseDuel(profile,{ttc,space,speed,load,support,edge,outside,cover,drift,slot=10,boldness=.5,random}){
  const {stars,flair,agility,decisions,balance}=profile;
  const tightFive=slot<=5,forward=slot<=8,outsideBack=slot>=11;
  const tight=forward&&agility<12.8;
  const chance=.19+flair*.015+(agility-10)*.022+(decisions-10)*.009+
    (edge?.16:0)+(outsideBack&&space>3?.09:0)+Math.min(space,6)*.028+(boldness-.5)*.14-
    load*.3-(cover?.26:0)-(tightFive?.14:0)-(tight&&cover?.12:0);
  if(ttc<.18||space<.7||random[0]>=clamp(chance,.03,.88))return null;
  const open=space>2.45&&!cover,wideRoom=space>2.85&&!cover,fast=speed>3.55;
  const flairLift=1+Math.max(0,flair-10)*.065+(boldness-.5)*.38+(outsideBack?.25:0);
  const complexMod=tightFive?(space>5.2&&!cover&&agility>=11.5?.35:.08):
    forward?(open&&agility>=11.5?.55:.22):outsideBack?1.28:1.05;
  const dummyMod=tightFive?.18:forward?.45:1.15;
  const weights={
    PACE:drift>1.1?.95:(tightFive?1.1:.36),
    SIDE_STEP:ttc>.26&&space>1.5?(tightFive?.55:1.55):0,
    SWERVE:fast&&open&&ttc>.35?(edge?1.75:1.25)*complexMod:0,
    BODY_FEINT:ttc<.48?(tightFive?1.35:1.05):.45,
    DUMMY_PASS:support&&ttc>.27?1.25*dummyMod:0,
    GOOSE_STEP:fast&&open&&ttc>.36?1.85*flairLift*complexMod:0,
    DOUBLE_STEP:wideRoom&&ttc>.45&&agility>=12.2&&balance>=10&&flair>=10.5?2.05*flairLift*complexMod:0,
    IN_OUT:outside&&open&&ttc>.38?1.7*complexMod:0,
    OUT_IN:!outside&&open&&ttc>.38?1.7*complexMod:0,
    STOP_GO:open&&ttc>.38&&fast&&drift>.32?1.35*(tightFive?.3:1):0
  };
  const choices=Object.entries(weights).filter(([m,w])=>w>0&&stars>=repertoire[m].stars);
  if(!choices.length)return null;
  let pick=random[1]*choices.reduce((n,[,w])=>n+w,0);
  for(const [m,w] of choices)if((pick-=w)<0)return m;
  return choices.at(-1)[0];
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

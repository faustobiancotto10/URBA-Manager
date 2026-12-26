import {clamp,distance,progress} from './spatial-laws.mjs';

export function zone(field){
  return field<=22?'EXIT':field<45?'BUILD':field<=55?'HALFWAY':field<78?'PRESS':field<95?'FINISH':'LINE';
}

// Project a chase twice, from the runner and from the prospective catch.
// A defender in motion first coasts, then turns and accelerates. A pass
// gives that defender extra time before the next runner can advance.
export function corridor(p,defence,sign,tick,start=p,flight=0){
  const room=100-progress(start.x,sign);
  const limit=Math.min(room,18);
  const v=clamp(sign*p.vx,0,p.speed),peak=p.speed*(1-p.load*.29)*.93;
  const acc=Math.max(1,p.acceleration*(1-p.load*.34));
  const build=Math.max(0,(peak-v)/acc),run=v*build+.5*acc*build*build;
  let free=limit,marker=null;
  for(const d of defence){
    if(d.absent||d.offside||d.down>tick+9||d.checked>tick+9)continue;
    const delay=Math.max(0,(Math.max(d.down,d.checked)-tick)*.2);
    if(Math.abs(start.y-d.y)>36)continue;
    const strides=Math.ceil(free/1.5);
    for(let i=0;i<=strides;i++){
      const dx=Math.min(free,i*1.5);
      const x=start.x+sign*dx;
      const time=(dx<run?(Math.sqrt(v*v+2*acc*dx)-v)/acc:build+(dx-run)/peak)+flight-delay;
      if(time<0)continue;
      const coast=Math.min(time,.32);
      const reach=1.32+d.speed*(1-.3*d.load)*(time-coast);
      if(Math.hypot(x-d.x-d.vx*coast,start.y-d.y-d.vy*coast)<=reach){
        free=dx;marker=d;break;
      }
    }
  }
  return {free,marker,goal:!marker&&room<=limit,pace:v};
}
export function compareOutlet(p,q,to,defence,sign,tick,run,flight,released){
  const lane=corridor(q,defence,sign,tick,to,flight);
  const x=to.x-p.x,y=to.y-p.y;
  const blocked=defence.some(d=>{
    if(d.absent||d.offside||d.down>tick||d.checked>tick)return false;
    const vx=x-d.vx*flight,vy=y-d.vy*flight;
    const u=clamp(((d.x-p.x)*vx+(d.y-p.y)*vy)/(vx*vx+vy*vy||1),0,1);
    return u>.1&&Math.hypot(p.x+u*vx-d.x,p.y+u*vy-d.y)<1.28;
  });
  const net=lane.free-run.free+sign*x;
  const marked=lane.free<1.5&&distance(p,to)>3;
  const viable=!blocked&&!run.goal&&(!marked||!released&&run.free<=1.5)&&
    (!released||lane.goal||net>1||run.free<3&&lane.free>=4.5);
  return {viable,blocked,marked,net,free:lane.free};
}
export function considerDrop(p,{range,gap,left,margin,crosswind,blocked,phase,advantage,restricted}){
  if(restricted||advantage||blocked||phase<1||gap<4||range<6||range>44)return false;
  const angle=Math.abs(p.y-35),need=margin>=-3&&margin<=0;
  if(angle>range*.85||left<240&&margin< -3)return false;
  const skill=p.skill.kicking*.36+p.skill.goalKicking*.45+p.profile.decisions*.19;
  const reserve=skill*2.55+5-Math.hypot(range,angle)-angle*.36-Math.abs(crosswind)*.8-p.load*9;
  const close=need&&left<150;
  return reserve>0&&skill>=(close?10:13)&&
    (close||left<450&&need&&reserve>7||reserve>13&&gap>6&&p.profile.flair>15&&phase>5&&margin>=-3&&margin<4);
}

// A deliberate attempt to close down the kick is limited to its first flight
// segment. Search in the moving defender's frame, not at the end of the tick.
export function chargeDown(from,to,group,sign,tick){
  let hit=null;
  for(const d of group){
    if(d.offside||d.absent||d.checked>tick||d.down>tick||sign*d.vx>-.35)continue;
    const x=d.x-d.vx*.2,y=d.y-d.vy*.2;
    const dx=to.x-from.x-.2*d.vx,dy=to.y-from.y-.2*d.vy;
    const u=clamp(((x-from.x)*dx+(y-from.y)*dy)/(dx*dx+dy*dy||1),0,1);
    const z=.13+(to.z-.13)*u;
    if(u<.08||hit&&u>=hit.u||z<.58||z>1.76+d.skill.defense*.032-d.load*.3)continue;
    if(Math.hypot(x-from.x-u*dx,y-from.y-u*dy)>.5+d.profile.decisions*.012)continue;
    hit={d,u,x:from.x+u*(to.x-from.x),y:from.y+u*(to.y-from.y),z};
  }
  return hit;
}
export function probableTry(p,offender,defenders,sign,tick){
  if(100-progress(p.x,sign)>5||sign*p.vx<3||p.load>.61||Math.min(p.y,70-p.y)<.9)return false;
  return corridor(p,defenders.filter(d=>d!==offender),sign,tick).goal;
}

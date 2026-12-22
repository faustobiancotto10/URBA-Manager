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

import {clamp,progress} from './spatial-laws.mjs';
const g=9.81;
const round=n=>Math.round(n*100)/100;

// Choose the strike, not the score. Quantise time to a simulation tick, then
// solve for the horizontal component that crosses the line on that tick.
export function strike(from,sign,kicker,kind,random,blocked=false,wind=null,approach=null,senior=false){
  const dx=100-progress(from.x,sign),dy=35-from.y;
  const distance=Math.hypot(dx,dy);
  const noise=()=>random()+random()+random()-1.5;
  const drop=kind==='DROP';
  // Dispersion is angular. The three centred samples have SD 0.5.
  // At 32 m, a strong kicker has about 1.9 m lateral SD front on.
  // An oblique approach narrows the available angle between the uprights.
  // A moving drop is struck off a short rebound. The release and the
  // support foot can be out of line, especially while braking under pressure.
  const timing=drop&&approach?clamp(.12+approach.speed*.05+approach.pressure*.35+
    (15-kicker.skill.kicking)*.025+kicker.load*.28,.08,.95):0;
  const offset=timing?noise()*timing:0;
  const scatter=.168-.0032*kicker.skill.goalKicking+kicker.load*.045+(drop?.032:0);
  const heading=clamp(Math.atan2(dy,dx)+noise()*scatter+offset*.19,-1.548,1.548);
  const drift=wind?wind.y*(distance/19)**2*.091:0;
  const targetY=round(clamp(from.y+dx*Math.tan(heading)+drift,1,69));
  const range=Math.hypot(dx,targetY-from.y);
  // Place kicks off the tee use the trained strike. Preserve the draw
  // order, crosswind, fatigue and the old drop kick and archive models.
  const tee=senior&&!drop;
  const power=(tee?19.5:16.2)+(wind?sign*wind.x*.17:0)+kicker.skill.kicking*.5+noise()*(tee?1.55:2.1)-kicker.load*(tee?2.35:3)+(drop?-1.4:0)-Math.abs(offset)*3.2;
  const elevation=tee?clamp(.66+.002*(distance-25)+noise()*.065,.56,.81):clamp(.52+.004*(distance-25)+noise()*.10+offset*.21,.34,.85);
  const ticks=Math.max(2,Math.round(range/(power*Math.cos(elevation))/.2));
  const seconds=ticks*.2,vz=power*Math.sin(elevation);
  const z0=drop?.18:.12;
  const height=round(z0+vz*seconds-g*seconds*seconds/2);
  const edge=Math.abs(targetY-35);
  const impact=blocked?'BLOCK':height<=0?'SHORT':
    Math.abs(edge-2.8)<.15&&height<9?'POST':edge<2.8&&Math.abs(height-3)<.15?'BAR':null;
  const land={x:sign>0?100:0,y:targetY,z:blocked?0:Math.max(0,height)};
  const velocity={x:sign*dx/seconds,y:(targetY-from.y)/seconds,z:vz};
  return {ticks,seconds,velocity,impact,land,z0};
}
export function flightPoint(shot,from,t){
  const {seconds,velocity:v,impact,z0,land}=shot;
  const blocked=impact==='BLOCK';
  const collision=blocked?.08:seconds;
  const h=time=>z0+v.z*time-g*time*time/2;
  if(t<=collision||!['BAR','POST','BLOCK'].includes(impact)){
    const contact=(v.z+Math.sqrt(v.z*v.z+2*g*z0))/g;
    const after=Math.max(0,t-contact),travel=Math.min(t,contact)+Math.min(.95,after)*.45;
    const bounce=Math.max(0,after*(.27*(g*contact-v.z)-g*after/2));
    return {x:from.x+v.x*travel,y:from.y+v.y*travel,z:Math.max(0,h(t),bounce)};
  }
  const dt=t-collision;
  const deflection=impact==='POST'?Math.sign(land.y-35)*5:0;
  return {x:from.x+v.x*(collision-.28*dt),y:from.y+v.y*collision+deflection*dt,
    z:Math.max(0,h(collision)+(blocked?1.6:2.7)*dt-g*dt*dt/2)};
}

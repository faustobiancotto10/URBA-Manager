import {clamp, pitch} from './spatial-laws.mjs';

// Relative effective mass, not a measured weight. Preserve the player's build
// on a shirt swap. Effort affects the ability to redirect, not mass.
export const mass=p=>clamp(p.build.width*p.build.height**.65,.78,1.48);

export function steer(p,vx,vy,dt,boost){
  const speed=Math.hypot(p.vx,p.vy),m=mass(p);
  const fresh=1-.30*p.load;
  const grip=(.54+.026*p.profile.agility+.012*p.profile.balance)*fresh/m;
  const drive=p.acceleration*fresh/Math.sqrt(m);
  const brake=p.brake*grip;
  const fx=speed>.05?p.vx/speed:1,fy=speed>.05?p.vy/speed:0;
  let longitudinal=vx*fx+vy*fy-speed,lateral=vy*fx-vx*fy;
  // Share one traction budget between braking and turning. At speed the
  // lateral acceleration limit implies a minimum radius of v² / a.
  const plant=1+clamp(boost-1,0,.7)*clamp(grip,.55,1.05);
  const forward=(longitudinal<0?brake:drive)*dt*plant;
  const side=(speed<1?drive:brake*(1.12-.32*Math.min(1,speed/p.speed)))*dt*plant;
  const scale=Math.max(1,Math.hypot(longitudinal/forward,lateral/side));
  longitudinal/=scale;lateral/=scale;
  p.vx+=fx*longitudinal-fy*lateral;
  p.vy+=fy*longitudinal+fx*lateral;
}

// Resolve in the frame of the carrier. Use the incoming line of contact,
// even if the two centres have already crossed during the 200 ms tick.
export function exchange(p,q,sign){
  const a=mass(p),b=mass(q),dx=(q.prevX??q.x)-(p.prevX??p.x),dy=(q.prevY??q.y)-(p.prevY??p.y);
  const dist=Math.hypot(dx,dy)||1,nx=dx/dist,ny=dy/dist;
  const closing=Math.max(0,(p.vx-q.vx)*nx+(p.vy-q.vy)*ny);
  const slip=Math.abs((p.vy-q.vy)*nx-(p.vx-q.vx)*ny);
  const grip=clamp(.65+(q.skill.defense+q.profile.balance-22)*.023-q.load*.34+
    Math.abs(nx)*.21-slip*.043,.19,.99);
  const impulse=closing*a*b/(a+b);
  const vx=(a*p.vx+b*q.vx)/(a+b),vy=(a*p.vy+b*q.vy)/(a+b);
  const effort=(r,skill)=>mass(r)*(skill*.48+r.profile.balance*.34+r.acceleration*.40)*(1-.42*r.load);
  const force=effort(p,p.skill.carry)*(p.power?1.12:1)-effort(q,q.skill.defense)*(.53+.52*grip);
  const edge=sign*vx+.23*force;
  return {vx,vy,nx,ny,grip,impulse,edge,slip,shock:Math.min(1,impulse/5.5)};
}

export function recoverAfterMiss(p,q,hit,tick,sign){
  const falling=hit.slip>4.5&&q.profile.balance*(1-q.load)<10.5;
  const partial=hit.grip>.42||hit.impulse>1.3;
  const loss=partial?.16+.29*hit.grip:.06;
  p.vx+=(hit.vx-p.vx)*loss;p.vy+=(hit.vy-p.vy)*loss;
  p.vx*=1-loss*.43;p.impact=tick+(partial?3:1);
  q.vx+=hit.nx*hit.impulse/mass(q)*.6;
  q.vy+=hit.ny*hit.impulse/mass(q)*.6;
  q.reaction=falling?'FALL':partial?'CLIP':'MISS';
  q.checked=tick+(falling?9:Math.round(2+q.load*3+hit.slip*.25));
  if(falling){q.down=tick+7;q.recoil=tick+3}
  return falling?'FALL':partial?'PARTIAL':'BROKEN';
}

// Hold the inside shoulder while the marker tracks the carrier. If a
// receiver is still unmarked, leave his channel to the original assignment.
export function closeSeam(plan,p,runner,ref,depth,read,send){
  const primary=plan.press;
  if(!primary||!runner||p===primary||p===plan.cover||depth<-.4||depth>9)return;
  const job=plan.defence.get(p)?.job;
  if(job!=='line'&&job!=='post')return;
  const sign=plan.sign, gap=p.y-ref.y;
  if(Math.abs(gap)>5.8||gap*(primary.y-ref.y)>0&&Math.abs(primary.y-ref.y)>1.2)return;
  const lead=clamp(depth/(p.speed+Math.max(0,runner.vx*sign)),.12,.52);
  const seam=ref.y+runner.vy*lead*read+Math.sign(gap)*2.25;
  const x=ref.x+sign*(1.25+lead*Math.max(0,sign*runner.vx));
  send(p,pitch(x,p.y+(seam-p.y)*read),.86+.14*read);
}

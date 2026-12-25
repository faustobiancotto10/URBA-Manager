import {clamp,distance,passRange,passIsLegal} from './spatial-laws.mjs';

export const GRAVITY=9.81;
export const BALL_STATES=Object.freeze(['HELD','PASS','KICK','LOOSE','CONTEST','SET_PIECE','TOUCH']);

// World Rugby Law 11/12 forward-pass interpretation:
// Evaluate the release direction relative to the moving carrier's hands, not
// solely ground coordinates. A ball thrown backwards/flat out of the hands by
// a sprinting carrier may drift slightly forward over the turf via momentum.
export function passReleaseLegal(from,to,dir,skill,carrierVx=0,airSec=.5,v11=true){
  if(!v11)return passIsLegal(from,to,dir,skill);
  const dist=distance(from,to);
  if(dist>passRange(skill)+.03)return false;
  const forwardSpeed=Math.max(0,dir*carrierVx);
  const momentumDrift=clamp(forwardSpeed*airSec*.58,0,1.35);
  const releaseDx=dir*(to.x-from.x)-momentumDrift;
  return releaseDx<=.06;
}

export function classifyPass({from,to,shape,offload,release,errant=false}){
  const span=distance(from,to);
  if(errant)return {delivery:'ERRANT',spinType:'WOBBLE',spinRate:11,peak:clamp(.9+span*.04,.95,1.85)};
  if(offload){
    if(release==='GROUND')return {delivery:'GROUND',spinType:'FLAT',spinRate:4.5,peak:.62};
    return {delivery:'OFFLOAD',spinType:'TUMBLE',spinRate:12.5,peak:clamp(.78+span*.035,.8,1.35)};
  }
  if(span>=12.2)return {delivery:'LONG',spinType:'SPIRAL',spinRate:28,peak:clamp(1.25+span*.055,1.55,2.75)};
  if(span>=6.6||shape==='WIDE'||shape==='BACK_DOOR'||shape==='SWITCH'||shape==='SECOND')
    return {delivery:'SPIN',spinType:'SPIRAL',spinRate:24,peak:clamp(1.05+span*.035,1.15,1.95)};
  if(shape==='TIP'||shape==='POP'||shape==='TRANSFER'||span<3.8)
    return {delivery:'HANDS',spinType:'FLAT',spinRate:3.5,peak:.96};
  return {delivery:'SHORT',spinType:'FLAT',spinRate:6.5,peak:clamp(.95+span*.024,.98,1.35)};
}

export function classifyKick({kind,intent,from,land}){
  const span=distance(from,land);
  if(kind==='POSTS')return {kickStyle:'POSTS',spinType:'TUMBLE',spinRate:13.5,peak:14};
  if(intent==='GRUBBER')return {kickStyle:'GRUBBER',spinType:'TUMBLE',spinRate:22,peak:1.15};
  if(intent==='CHIP')return {kickStyle:'CHIP',spinType:'TUMBLE',spinRate:14.5,peak:5.6};
  if(kind==='BOX'||kind==='RESTART')return {kickStyle:'HIGH',spinType:'TUMBLE',spinRate:11,peak:kind==='BOX'?13.2:11};
  if(span>=26)return {kickStyle:'SPIRAL',spinType:'SPIRAL',spinRate:26,peak:clamp(9+span*.14,10,15.5)};
  return {kickStyle:'TERRITORY',spinType:'SPIRAL',spinRate:19,peak:clamp(8+span*.12,8.5,13.5)};
}

// Deterministic oval-ball bounce impulse derived from spin, velocity and seed.
function ovalKick(seed,bounces,vx,vy,vz){
  const hash=Math.sin((seed*12.9898+(bounces+1)*78.233))*43758.5453;
  const u=hash-Math.floor(hash); // [0,1)
  const hash2=Math.sin((seed*39.3468+(bounces+1)*11.135))*24634.6345;
  const v=hash2-Math.floor(hash2);
  const restitution=.48+u*.22;
  const lateralKick=(v-.5)*Math.min(2.6,Math.abs(vz)*.32+Math.hypot(vx,vy)*.14);
  const forwardKick=(u-.42)*Math.min(1.6,Math.abs(vz)*.22);
  return {restitution,lateralKick,forwardKick};
}

// Sweep segment collision against goal uprights (x=0 or x=100, y=32.2/37.8, z<=7)
// and crossbar (z=3, y in [32.2, 37.8]) to prevent high-speed tunneling.
export function checkPostCollision(prev,next){
  for(const goalX of [0,100]){
    const dx=next.x-prev.x;
    if(Math.abs(dx)<1e-6)continue;
    const t=(goalX-prev.x)/dx;
    if(t<0||t>1)continue;
    const y=prev.y+(next.y-prev.y)*t;
    const z=prev.z+(next.z-prev.z)*t;
    for(const postY of [32.2,37.8]){
      if(Math.abs(y-postY)<=.34&&z<=7.2)return {hit:'POST',t,x:goalX,y:postY,z};
    }
    if(y>=32.2&&y<=37.8&&Math.abs(z-3)<=.28)return {hit:'BAR',t,x:goalX,y,z:3};
  }
  return null;
}

// Sweep segment collision against live players (body/limbs height & radius)
// differentiating controlled touches from free-ball collisions without tunneling.
export function checkPlayerCollision(prev,next,players,ignoreIds=null){
  const segX=next.x-prev.x,segY=next.y-prev.y,lenSq=segX*segX+segY*segY;
  let best=null;
  for(const p of players){
    if(p.absent||p.down>0&&(next.z>.55&&prev.z>.55))continue;
    if(ignoreIds&&ignoreIds.has(p.id))continue;
    const t=lenSq>1e-6?clamp(((p.x-prev.x)*segX+(p.y-prev.y)*segY)/lenSq,0,1):0;
    const cx=prev.x+segX*t,cy=prev.y+segY*t,cz=prev.z+(next.z-prev.z)*t;
    const dist=Math.hypot(p.x-cx,p.y-cy);
    const maxHeight=p.jumping?2.9:p.down>0?.55:1.92;
    const radius=.52;
    if(dist<=radius&&cz<=maxHeight&&(!best||t<best.t)){
      const zone=cz<.55?'FOOT':cz<1.25?'TORSO':'HAND';
      best={player:p,t,x:cx,y:cy,z:cz,zone};
    }
  }
  return best;
}

export function createBall3D({x,y,z=0,vx=0,vy=0,vz=0,spin=0,spinType='TUMBLE',state='LOOSE',seed=1}){
  return {x,y,z,vx,vy,vz,spin,spinType,state,bounces:0,seed};
}

// Deterministic 3D step with sub-stepping to prevent tunneling on fast kicks.
export function stepBall3D(b,dt,{players=null,ignoreIds=null,substeps=2,weather=null,world=false}={}){
  const h=dt/substeps;
  let postHit=null,playerHit=null,bounced=false,outOfBounds=false;
  for(let s=0;s<substeps;s++){
    const prev={x:b.x,y:b.y,z:b.z};
    const drag=b.z>.02?.985:.88;
    b.vx*=Math.pow(drag,h*5);
    b.vy*=Math.pow(drag,h*5);
    if(b.z>0||b.vz>0)b.vz-=GRAVITY*h;
    b.x+=b.vx*h;
    b.y+=b.vy*h;
    b.z+=b.vz*h;
    if(weather&&b.z>0){b.vx+=weather.x*h*.105;b.vy+=weather.y*h*.105;}
    if(world)travelOval(b,h);
    else if(b.z>0||Math.hypot(b.vx,b.vy)>.1)b.spin+=h*(b.spinType==='SPIRAL'?24:b.spinType==='TUMBLE'?Math.max(4,Math.hypot(b.vx,b.vy)*2.4):8);

    if(b.z<=0){
      b.z=0;
      if(b.vz<-.65){
        if(world)strikeGrass(b,weather);else if(weather)ovalImpact(b,weather);else{
        const {restitution,lateralKick,forwardKick}=ovalKick(b.seed,b.bounces,b.vx,b.vy,b.vz);
        b.vz=-b.vz*restitution;
        b.vx=b.vx*.78+forwardKick;
        b.vy=b.vy*.78+lateralKick;
        }
        b.bounces++;
        b.spinType=b.bounces>=2?'WOBBLE':'TUMBLE';
        bounced=true;
      }else{
        b.vz=0;
        // Rolling friction on grass: oval ball loses energy quickly when slow.
        if(world){
          const r=b.rotation;
          r.trans=Math.hypot(b.vx,b.vy)/.115;r.side*=.85;r.long*=.8;
          const turn=.1*Math.sin(r.pitch*2)*h;
          b.vx-=b.vy*turn;b.vy+=b.vx*turn;
          b.phase=r.trans<1.05?'REST':'ROLL';
          if(b.phase==='REST')r.trans=r.side=r.long=0;
        }
        const rollFriction=Math.pow(.42,h);
        b.vx*=rollFriction;
        b.vy*=rollFriction;
        if(Math.hypot(b.vx,b.vy)<.12){b.vx=0;b.vy=0;}
      }
    }

    const post=checkPostCollision(prev,b);
    if(post){
      postHit=post;
      b.x=post.x-(b.vx>0?.15:-.15);
      b.y=post.y;b.z=post.z;
      b.vx=-b.vx*.46;
      b.vy=b.vy*.55+(post.hit==='POST'?(b.y>35?1.2:-1.2):0);
      b.vz=post.hit==='BAR'?Math.max(2.2,Math.abs(b.vz)*.55):b.vz*.45;
      b.spinType='WOBBLE';
    }

    if(players&&!playerHit){
      const hit=checkPlayerCollision(prev,b,players,ignoreIds);
      if(hit){
        playerHit=hit;
        break;
      }
    }

    if(b.y<=0||b.y>=70||b.x<-7||b.x>107){
      if(world){
        b.x=clamp(b.x,-30,130);b.y=clamp(b.y,-24,94);
        if(b.z<=0&&(b.y<=0||b.y>=70||b.x<=-10||b.x>=110)){
          outOfBounds=true;b.dead=true;
          b.out??={x:b.x,y:b.y,z:0};
        }
        continue;
      }
      b.y=clamp(b.y,0,70);
      b.x=clamp(b.x,-7,107);
      b.state='TOUCH';
      outOfBounds=true;
      break;
    }
  }
  return {ball:b,postHit,playerHit,bounced,outOfBounds};
}

// Stadium axes, metres per second. The teams change ends, the weather doesn't.
// These are generated conditions, not observed data for a club or venue.
export function conditions(seed,seconds){
  const phase=(seed%360)*Math.PI/180;
  const speed=(1+(seed>>>10)%65/10)*(1+.13*Math.sin(seconds/97+phase));
  const angle=phase+.24*Math.sin(seconds/182);
  return {x:Math.round(speed*Math.cos(angle)*10)/10,y:Math.round(speed*Math.sin(angle)*10)/10,
    wet:(seed>>>17)%4===0,firm:.55+((seed>>>20)%41)/100};
}

export function ovalImpact(b,weather){
  const speed=Math.hypot(b.vx,b.vy),vertical=Math.abs(b.vz);
  const nose=Math.abs(Math.sin(b.spin)),tilt=Math.sin(2*b.spin);
  const grip=weather.wet?.9:.73;
  const bounce=(.27+.21*weather.firm+.16*nose)*(weather.wet?.84:1);
  const skew=tilt*Math.min(3.1,vertical*.21+speed*.09);
  const u=b.vx/(speed||1),v=b.vy/(speed||1);
  const slide=speed*grip*(1-.21*nose);
  b.vx=u*slide-v*skew;b.vy=v*slide+u*skew;b.vz=vertical*bounce;
}

export function aerialRead(p,ball,tick){
  if(p.absent||p.down>tick||p.checked>tick||p.offside)return null;
  const space=distance(p,ball);
  const timing=clamp((p.profile.decisions+p.profile.agility)/36-p.load*.32,.23,1);
  const reach=1.87*p.build.height+.78*timing;
  const arm=1.03+.32*timing-.28*Math.max(0,ball.z-1.7);
  if(space>arm||ball.z>reach)return null;
  const commitment=clamp((ball.z-1.26)/1.18,0,1);
  const skill=p.skill.passing*.034+p.profile.balance*.012+timing*.41;
  const quality=skill-space*.29-Math.max(0,ball.z-1.65)*.19;
  return {p,quality,commitment,reach};
}

// Axisymmetric oval. Normal impulse acts off centre when the nose strikes grass.
export function orient(b){
 if(b.rotation)return b.rotation;
 const speed=Math.hypot(b.vx,b.vy);
 const spiral=b.spinType==='SPIRAL',wobble=b.spinType==='WOBBLE';
 return b.rotation={yaw:Math.atan2(b.vy,b.vx),pitch:(b.spin||Math.atan2(b.vz,speed))%Math.PI,
   roll:0,long:spiral?24:wobble?3:1,trans:spiral?1.1:4+speed*.69,side:wobble?4.1:spiral?.12:.6};
}
function travelOval(b,h){
 const r=orient(b);
 r.roll+=r.long*h;r.pitch+=r.trans*h;r.yaw+=r.side*h;
 b.spin=r.pitch;b.phase=b.bounces?'BOUNCE':'AIR';
}
export function strikeGrass(b,w){
 const r=orient(b),normal=-b.vz,firm=w?.firm??.75;
 const nose=Math.sin(r.pitch),offset=Math.sin(2*r.pitch);
 const restitution=(.24+firm*.22+.19*Math.abs(nose))*(w?.wet?.86:1);
 const friction=(w?.wet?.86:.69)-.13*Math.abs(nose);
 const energy=b.vx*b.vx+b.vy*b.vy+normal*normal;
 const impulse=offset*normal*.36+.026*r.trans;
 const lateral=(r.side+.45*r.long*nose)*.086;
 b.vx=b.vx*friction+Math.cos(r.yaw)*impulse-Math.sin(r.yaw)*lateral;
 b.vy=b.vy*friction+Math.sin(r.yaw)*impulse+Math.cos(r.yaw)*lateral;
 b.vz=normal*restitution;
 const cap=Math.min(1,Math.sqrt(.81*energy/(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz||1)));
 b.vx*=cap;b.vy*=cap;b.vz*=cap;
 r.trans=r.trans*.59-offset*normal*1.3;r.side=.6*r.side+offset*r.long*.21;r.long*=.66;
 b.phase='IMPACT';
}

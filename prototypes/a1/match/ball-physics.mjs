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
export function stepBall3D(b,dt,{players=null,ignoreIds=null,substeps=2}={}){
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
    b.spin+=h*(b.spinType==='SPIRAL'?24:b.spinType==='TUMBLE'?Math.max(4,Math.hypot(b.vx,b.vy)*2.4):8);

    if(b.z<=0){
      b.z=0;
      if(b.vz<-.65){
        const {restitution,lateralKick,forwardKick}=ovalKick(b.seed,b.bounces,b.vx,b.vy,b.vz);
        b.vz=-b.vz*restitution;
        b.vx=b.vx*.78+forwardKick;
        b.vy=b.vy*.78+lateralKick;
        b.bounces++;
        b.spinType=b.bounces>=2?'WOBBLE':'TUMBLE';
        bounced=true;
      }else{
        b.vz=0;
        // Rolling friction on grass: oval ball loses energy quickly when slow.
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
      b.y=clamp(b.y,0,70);
      b.x=clamp(b.x,-7,107);
      b.state='TOUCH';
      outOfBounds=true;
      break;
    }
  }
  return {ball:b,postHit,playerHit,bounced,outOfBounds};
}

import {clamp,progress,point} from './spatial-laws.mjs';

// Metres. Law lines are sensors. Only the outer safety apron bounds motion.
export const depth=10;
export const physical=(x,y)=>point(clamp(x,-30,130),clamp(y,-24,94));
export const endAt=x=>x<=0?0:x>=100?100:null;
export function fraction(a,b,line){return b===a?0:clamp((line-a)/(b-a),0,1)}
const lerp=(a,b,t)=>a+(b-a)*t;
export function crossing(a,b,airborne=false){
 const y=b.y<=0?0:b.y>=70?70:null,x=b.x<=-depth?-depth:b.x>=100+depth?100+depth:null;
 if(y===null&&x===null)return null;
 const ty=y===null?Infinity:fraction(a.y,b.y,y);
 const tx=x===null?Infinity:fraction(a.x,b.x,x);
 const ground=b.z<=0&&a.z>0?fraction(a.z,b.z,0):0;
 const t=Math.max(ground,Math.min(ty,tx));
 if(airborne&&b.z>0)return null;
 const at=lerp(a.x,b.x,t);
 return {t,x:at,y:lerp(a.y,b.y,t),kind:tx<=ty?'DEAD_LINE':endAt(at)===null?'TOUCH':'TOUCH_IN_GOAL'};
}
// Law 18.2. A player may knock a ball back before landing. A caught
// ball taken beyond the plane has to land back inside with its catcher.
export function savesTouch({feetInside,jumpInside,landsInside,held,plane}){
 return feetInside||landsInside||!held&&(jumpInside||!plane);
}
export function ruling({reason,entry,defender,end,y,delayed=false}){
 const sign=end===0?1:-1;
 const at=(x,side,kind='SCRUM',lane=y)=>({kind,side,where:point(clamp(x,5,95),clamp(lane,15,55))});
 const five=()=>at(end+5*sign,1-defender);
 const drop=()=>({kind:'GOAL_DROP',side:defender,where:point(end,35)});
 const twenty=()=>({kind:'DROP_22',side:defender,where:point(end+22*sign,35)});
 if(reason==='DOUBT')return five();
 if(reason==='KNOCK_ON')return drop();
 if(entry.side===defender)return five();
 if(['PENALTY_GOAL','DROP_GOAL'].includes(entry.action))return twenty();
 if(entry.action==='RESTART'&&!delayed&&!entry.played&&['TOUCH_DOWN','DEAD_LINE','TOUCH_IN_GOAL'].includes(reason)){
   // The non-kicking side opts for the scrum at the original kick.
   return {...at(entry.from.x,defender,'SCRUM',entry.from.y),options:['SCRUM','RETAKE']};
 }
 if(entry.action==='KICK'&&endAt(entry.from.x)===null&&!entry.played&&['DEAD_LINE','TOUCH_IN_GOAL'].includes(reason)){
   const result=progress(entry.from.x,sign)>22?at(entry.from.x,defender,'SCRUM',entry.from.y):twenty();
   return {...result,options:['SCRUM','DROP_22']};
 }
 return drop();
}
export function defenceChoice({own,gap,closing,space,speed,decisions,load,late,behind,kicking}){
 const margin=gap/Math.max(2,closing)-.14*load+.012*(decisions-10);
 const escape=space/Math.max(3,speed);
 if(margin<.27||!own&&margin<.94+escape-(behind&&late?.38:0))return 'GROUND';
 return margin<.75+escape&&kicking>=9?'CLEAR':'RUN';
}
export const timing={PLACE:3,RUN_IN:1,DIVE:2,PRESSURE_DIVE:2,CORNER:2,REACH:1,CONTACT:1,SLIDE:2,LOOSE:1,CENTRE:1,TOUCH_DOWN:1};
export function finishChoice({projected,loose,edge,contact,range,speed,gap,centred,forward,balance}){
 if(loose)return 'LOOSE';
 if(edge<1.6)return 'CORNER';
 if(contact)return range>0?'REACH':'CONTACT';
 if(centred)return 'CENTRE';
 if(speed>4.6&&forward>2.6){
   if(projected!==undefined){
     if(gap<1.65||projected<1.6)return 'PRESSURE_DIVE';
     if(range>0&&gap<4.5&&projected<2.3&&projected<gap)return 'DIVE';
     if(balance<11&&speed>6.1&&gap<4.5)return 'SLIDE';
     return 'RUN_IN';
   }
   if(gap<2.7)return 'PRESSURE_DIVE';
   if(range>0||gap<5)return 'DIVE';
   if(balance<12||speed>7.7)return 'SLIDE';
 }
 return speed>2.9?'RUN_IN':gap<1.8?'REACH':'PLACE';
}

// Swept discs in 4 m cells. A support player steers around a crossing
// trajectory. A bound pair shares a much smaller contact envelope.
export function makeSeparation(){
 const head=new Int16Array(48*34),next=new Int16Array(40);
 return (players,tick,mode,carrier,group,hold)=>{
  head.fill(-1);
  const fixed=mode==='SETUP'||mode==='POSTS'||mode==='FIRST_DROP'||mode==='QUICK';
  for(let i=0;i<players.length;i++){
   const a=players[i];if(a.absent)continue;
   const cell=Math.floor((a.x+40)/4)+48*Math.floor((a.y+32)/4);
   for(let r=cell-48;r<=cell+48;r+=48)for(let k=r-1;k<=r+1;k++)
   for(let j=head[k];j>=0;j=next[j]){
    const b=players[j],dx=a.x-b.x,dy=a.y-b.y;
    if(Math.abs(dx)>3.9||Math.abs(dy)>3.9)continue;
    const set=group?.includes(a)&&group.includes(b)||hold&&a.slot<=8&&b.slot<=8;
    const prone=a.down>tick||b.down>tick;
    const radius=set?.43:prone?.52:mode==='CONTACT'?.55:fixed?.64:.36*(a.build.width+b.build.width);
    const ux=a.prevX-b.prevX,uy=a.prevY-b.prevY;
    const vx=dx-ux,vy=dy-uy,dv=vx*vx+vy*vy;
    const t=dv>.0001?clamp(-(ux*vx+uy*vy)/dv,0,1):1;
    let x=ux+t*vx,y=uy+t*vy;
    if(x*x+y*y>=radius*radius)continue;
    let d=Math.hypot(x,y);
    if(d<.02){x=-vy;y=vx;d=Math.hypot(x,y);if(d<.01){x=0;y=1;d=1}}
    x/=d;y/=d;
    const pa=a===carrier||a.down>tick||fixed&&a.parking&&Math.hypot(a.vx,a.vy)<.6;
    const pb=b===carrier||b.down>tick||fixed&&b.parking&&Math.hypot(b.vx,b.vy)<.6;
    if(pa&&pb)continue;
    const correction=clamp(radius-x*dx-y*dy,0,t<.95?.62:.19);
    const share=pa?0:pb?1:.5;
    a.x+=x*correction*share;a.y+=y*correction*share;
    b.x-=x*correction*(1-share);b.y-=y*correction*(1-share);
    const impulse=clamp(-(x*vx+y*vy)*4,0,2.6);
    a.vx+=x*impulse*share;a.vy+=y*impulse*share;
    b.vx-=x*impulse*(1-share);b.vy-=y*impulse*(1-share);
   }
   next[i]=head[cell];head[cell]=i;
  }
 };
}

// The two offside lines are the hindmost feet, expressed in attack coordinates.
export function readMaul(c,sign,tick,players){
 const {p,bind,resist}=c,offset=a=>sign*(a.x-p.x);
 const force=g=>g.reduce((s,a)=>s+a.skill.ruck*(1-a.load*.6),0);
 const pressure=force(resist)-force(bind);
 const rear=Math.min(0,...bind.map(offset)),front=Math.max(0,...resist.map(offset));
 const gain=sign*(p.x-c.mark.x);
 const speed=(gain-(c.gain??0))/.2;
 c.gain=gain;
 c.stability=clamp(1-Math.abs(pressure)*.023-Math.abs(speed)*.09-p.load*.3,0,1);
 c.lines=[rear,front];
 c.visible=bind.some(a=>distanceOf(p,a)<1.7&&offset(a)<-.25);
 c.halt=speed<.09?(c.halt??0)+1:0;
 if(c.halt===3)c.stops=(c.stops??0)+1;
 if(tick-c.started<4)return;
 for(const g of [bind,resist])for(let i=g.length-1;i>=0;i--){
   const a=g[i];
   if(distanceOf(a,p)>2.4){g.splice(i,1);c.members.splice(c.members.indexOf(a),1);c.left.add(a)}
 }
 if(!bind.length||!resist.length)return {release:true};
 // Check only actual contact. No random penalty draw.
 for(const a of players){
   if(a.absent||a.down>tick||c.members.includes(a)||a.slot>8)continue;
   const dx=offset(a),dy=Math.abs(a.y-p.y);
   if(dy>1.38||Math.abs(dx)>2.05)continue;
   const attacking=a.side===p.side;
   const line=attacking?rear:front;
   const inward=(attacking?1:-1)*sign*a.vx;
   const lateral=(a.y-p.y)*a.vy<-.7;
   const fromRear=attacking?dx<=line+.32:dx>=line-.32;
   const binding=distanceOf(a,p)<1.54;
   // Brushing past a group is not an attempt to join. Require momentum
   // towards the carrier and contact inside the binding envelope.
   const approach=-((a.y-p.y)*(a.vy-p.vy)+dx*sign*(a.vx-p.vx));
   if(!fromRear&&binding&&lateral&&approach>.75&&Math.abs(dx)<.72&&dy>.48&&dy<1.04){
     return {offender:a,reason:a.offside?'MAUL_OFFSIDE':'MAUL_SIDE'};
   }
   if(!attacking&&binding&&dx<-.48&&inward>1.8)return {offender:a,reason:'MAUL_OFFSIDE'};
   if(attacking&&binding&&dx>.65&&inward>1.3&&resist.some(r=>distanceOf(a,r)<.81))
     return {offender:a,reason:'MAUL_BLOCK'};
   const g=attacking?bind:resist;
   if(fromRear&&g.length<3&&inward>.4&&g.some(q=>distanceOf(a,q)<.8)){
     if(inward>3.2&&a.profile.decisions-a.load*6<10)return {offender:a,reason:'MAUL_NO_BIND'};
     g.push(a);c.members.push(a);c.joins++;
   }
 }
 for(const a of resist){
   if(distanceOf(a,p)<1.1&&c.stability<.5&&a.load*9+Math.abs(a.vy)>a.profile.balance*.6&&
     (a.y-p.y)*a.vy<-.6)return {offender:a,reason:'MAUL_PULL'};
 }
 if(c.halt>=25||c.stops>=2&&c.halt>=3)return c.visible?{release:true}:{scrum:true};
}
function distanceOf(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
export const maulFoul=r=>['MAUL_NO_BIND','MAUL_BLOCK','MAUL_SIDE','MAUL_OFFSIDE','MAUL_PULL'].includes(r);

import {touchline} from './touchline.mjs';
import {volume,silence,standStyle} from './ambience.mjs';
import {tryScene,reaction,matchBeats,temperament,huddleCue,pulse,phrase} from './body-language.mjs';
import {groundLayer,paintGround} from './ground.mjs';
import {consolidated,liveSpaceModel,variedModel} from '../match/spatial-laws.mjs';
import {cycle as skillDurations} from '../match/stride.mjs';
import {clubMedia} from './club-media.mjs';
import {salute,buildAthlete,uniform,linkShoulders,drawBody,followThrough,drawBall,plantFeet,poseAt} from './athlete.mjs';

const W=960,H=560;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const difference=(a,b)=>Math.hypot(...rgb(a).map((channel,i)=>channel-rgb(b)[i]));
const backup=[['#1092d5','#c4e7ff','hoops'],['#b2473b','#ffe1aa','vertical']];
const fill=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};

export function matchKits(teams){
  const indexed=teams.map((team,i)=>clubMedia[team.teamId]?.kits??[backup[i]]);
  const home=indexed[0][0]??backup[0],first=indexed[1][0]??backup[1],change=indexed[1][1];
  if(!change)return [home,first];
  const contrast=kit=>difference(home[0],kit[0])*.72+difference(home[1],kit[1])*.28;
  return [home,contrast(first)<118&&contrast(change)>contrast(first)+12?change:first];
}
export function pitchMarkup(){
  return `<canvas class="phase-field match-canvas" width="${W}" height="${H}" role="img"
    aria-label="Cancha de rugby con los dos equipos, la pelota y sus trayectorias"></canvas>`;
}
function line(c,project,a,b,color,width=1,dashed=false){
  c.beginPath();
  c.strokeStyle=color;c.lineWidth=width;
  c.setLineDash(dashed?[6,5]:[]);
  c.moveTo(...project(a));c.lineTo(...project(b));c.stroke();
  c.setLineDash([]);
}
function field(c,project,W,H,end,surface){
  fill(c,'#183e35',0,0,W,H);
  if(surface)paintGround(c,project,surface);
  else fill(c,'#29824c',0,0,W,H);
  for(let y=0;y<=70;y+=70)line(c,project,{x:-end,y},{x:100+end,y},'#e2efe7',1.5);
  for(const x of [-end,0,22,40,50,60,78,100,100+end]){
    line(c,project,{x,y:0},{x,y:70},'#d3ead9',x===0||x===100?1.5:1,
      [40,60].includes(x));
  }
  for(const y of [5,15,55,65])line(c,project,{x:0,y},{x:100,y},'#9fcdb6',1,true);
  c.fillStyle='#c6f1d8';c.textAlign='center';c.font='bold 11px monospace';
  for(const x of [5,95])line(c,project,{x,y:0},{x,y:70},'#afd7c2',1,true);
  for(const [x,label] of [[22,'22'],[50,'50'],[78,'22']]){
    const [sx,sy]=project({x,y:68});c.fillText(label,sx,sy);
  }
}
// Each upright has its own ground depth. The bar joins them at the
// midpoint. This also works from behind the kicker, where both depths tie.
function goalLayers(c,project,scale,kit,W,H){
  const layers=[];
  const pole=clamp(scale*.16,1.6,4.2),pad=clamp(scale*.5,3.4,12);
  for(const x of [0,100]){
    const ends=[32.2,37.8].map(y=>project({x,y}));
    const [[a,b],[d,e]]=ends;
    if(Math.max(a,d)<-20||Math.min(a,d)>W+20||Math.max(b,e)<-10||Math.min(b,e)>H+scale*7)continue;
    for(const [u,v] of ends){
      c.strokeStyle='#0a302e60';c.lineWidth=pole;
      c.beginPath();c.moveTo(u,v);c.lineTo(u-scale*4.06,v+scale*1.33);c.stroke();
      layers.push({depth:v,paint(){
        fill(c,'#263c44',u-pole*.72,v-scale*7,pole*1.44,scale*7);
        fill(c,'#fffef7',u-pole*.42,v-scale*7,pole,scale*7);
        const top=v-scale*1.62;
        fill(c,'#152835',u-pad/2-1,top-1,pad+2,v-top+1);
        fill(c,kit.base,u-pad/2,top,pad,v-top);
        fill(c,kit.accent,u-pad/2,top+scale*.34,pad,.36*scale);
        fill(c,'#06152966',u-pad/2,top,pad*.33,v-top);
        fill(c,'#ffffff77',u+pad*.28,top,pad*.16,v-top);
      }});
    }
    layers.push({depth:(b+e)/2,paint(){
      c.beginPath();c.moveTo(a,b-scale*3);c.lineTo(d,e-scale*3);
      c.strokeStyle='#415856';c.lineWidth=pole+1.4;c.stroke();
      c.strokeStyle='#fffef7';c.lineWidth=pole;c.stroke();
    }});
  }
  return layers.sort((a,b)=>a.depth-b.depth);
}

function flags(c,project,end,scale,kit,W,H){
  for(const x of [-end,0,22,50,78,100,100+end])for(const y of [0,70]){
    const [u,v]=project({x,y:y+(y?1:-1)*(x>0&&x<100?2:.18)});
    const h=scale*1.5;
    if(u< -h||u>W+h||v<0||v>H+h)continue;
    fill(c,'#e8ebe2',u-.85,v-h,1.7,h);
    fill(c,'#173344',u-1,v-h*.28,2,h*.28);
    c.beginPath();c.moveTo(u,v-h);c.lineTo(u+h*.44,v-h*.86);c.lineTo(u,v-h*.66);c.closePath();
    c.fillStyle=kit.base;c.fill();c.lineWidth=.9;c.strokeStyle='#fffbd7';c.stroke();
  }
}

const passes=new Set(['OFFLOAD','PASS','SET_PIECE_FEED','QUICK_THROW']);
const kicks=new Set(['KICK','BOX_KICK','POSTS_KICK']);

const skillBreaks=new Set(['TACKLE','PASS','OFFLOAD','SET_PIECE_FEED','QUICK_THROW','KICK','BOX_KICK','POSTS_KICK','RUCK','TURNOVER','STOPPAGE','RESTART','SCORE','INFRINGEMENT','SCRUM','LINEOUT']);
function activeSkillFor(frames,index,id,playing,runner,allowFailed=false){
  if(!allowFailed&&(!runner.active||['down','ruck','scrum','maul','drive','lift'].includes(runner.hold)))return null;
  const period=frames[index].period;
  for(let i=index;i>=Math.max(0,index-6);i--){
    const f=frames[i];
    if(f.period!==period)break;
    const e=f.events[0];
    if(e.type==='SKILL'&&e.actorIds[0]===id){
      const start=f.tick!=null?f.tick*200:f.clockMs;
      const dur=skillDurations[e.move]??1.15;
      const elapsed=(playing-start)/1000;
      if(elapsed>=0&&elapsed<(allowFailed?Math.min(dur,.58):dur))return {event:e,move:e.move,age:elapsed/dur,failed:allowFailed&&(!runner.active||runner.hold==='drive'||runner.hold==='down')};
      return null;
    }
    if(skillBreaks.has(e.type)&&i<index&&!(allowFailed&&e.type==='TACKLE'))break;
  }
  return null;
}
function recentBreak(frames,index,playing){
  const period=frames[index].period;
  for(let i=index;i>=Math.max(0,index-5);i--){
    const f=frames[i];
    if(f.period!==period)break;
    const e=f.events[0];
    const start=f.tick!=null?f.tick*200:f.clockMs;
    const ago=(playing-start)/1000;
    if(ago>2.6)break;
    if(['LINE_BREAK','EVASION'].includes(e.type)||(e.type==='SKILL'&&['CLEAN','PARTIAL'].includes(e.outcome)))return {event:e,ago};
    if(['STOPPAGE','SCORE','SCRUM','LINEOUT','RUCK','TURNOVER'].includes(e.type)&&i<index)break;
  }
  return null;
}
function actionFor(event,prior,id,age,runner,skill){
  const [actor,recipient]=event.actorIds;
  if(runner.hold==='jump')return 'LINEOUT';
  if(runner.hold==='lift')return 'LIFT';
  if(runner.hold==='maul')return 'MAUL';
  if(runner.hold==='drive')return runner.active?'WRAP':'TACKLE';
  if(runner.hold==='scrum')return 'SCRUM';
  if(age<1){
    if(event.kind==='TRY'&&actor===id)return 'TRY';
    if((event.type==='CHARGE_DOWN'&&actor===id||event.type==='DROP_ATTEMPT'&&event.impact==='BLOCK'&&recipient===id)&&age<.38)return 'CATCH';
    if(kicks.has(event.type)&&actor===id)return 'KICK';
    if(passes.has(event.type)){
      if(event.type==='QUICK_THROW'&&id===actor)return 'THROW';
      if(prior?.type==='LINEOUT'&&event.type==='SET_PIECE_FEED'){
        if(id===actor)return 'THROW';
        if(id===recipient)return 'LINEOUT';
      }
      if(id===actor)return event.type==='OFFLOAD'?'OFFLOAD':'PASS';
      if(id===recipient)return 'CATCH';
    }
    if(event.type==='TACKLE'&&actor===id&&age<.34)return 'TACKLE';
    if(['HIGH_BALL','RECEPTION'].includes(event.type)&&actor===id&&age<.24)return 'CATCH';
  }
  if(skill)return skill.move;
  if(runner.hold==='lineout')return 'LINE_READY';
  return runner.hold==='down'?'DOWN':runner.hold==='ruck'?'RUCK':runner.hold==='scrum'?'SCRUM':'RUN';
}

function cameraTarget(sample,view,direction,airborne,W,H){
  if(view==='full')return {x:50,y:35,unit:Math.min(W/133,H/62),tilt:.72};
  const {ball,dots}=sample;
  const setHolds=new Set(['scrum','lineout','lift']);
  const boundForwards=dots.filter(p=>setHolds.has(p.hold));
  if(boundForwards.length>=6){
    const scrum=boundForwards.some(p=>p.hold==='scrum');
    const extras=dots.filter(p=>{
      const slot=Number(p.key.split('-')[1]);
      return slot===9||slot===10||(!scrum&&(slot===2||slot===4))||(scrum&&slot===8);
    });
    const focus=[...new Set([...boundForwards,...extras])];
    const minX=Math.min(ball.x,...focus.map(p=>p.x)),maxX=Math.max(ball.x,...focus.map(p=>p.x));
    const minY=Math.min(ball.y,...focus.map(p=>p.y)),maxY=Math.max(ball.y,...focus.map(p=>p.y));
    const spanX=Math.max(14,maxX-minX+10),spanY=Math.max(12,maxY-minY+9);
    const tilt=.88;
    const unit=clamp(Math.min(W/spanX,H/(spanY*tilt)),15,28);
    const x=clamp((minX+maxX)*.5,W/(unit*2)-15,115-W/(unit*2));
    const y=clamp((minY+maxY)*.5,8,62);
    return {x,y,unit,tilt};
  }
  const near=dots.filter(p=>Math.hypot(p.x-ball.x,p.y-ball.y)<17);
  const centroid=near.reduce((sum,p)=>sum+p.y,0)/(near.length||1);
  const width=near.length?Math.max(...near.map(p=>p.y))-Math.min(...near.map(p=>p.y)):0;
  const close=view==='close'||W<800;
  const unit=Math.min(H/18,airborne?(close?16:13.5):close?clamp(33-width*.27,23,32):clamp(26-width*.24,18,25));
  // Smooth the lead as players come into range. Keep more
  // of the landing area in shot on long kicks, even after a turnover.
  const ahead=direction*(airborne?5:3+clamp((8-near.length)*.75,0,3));
  const x=clamp(ball.x+ahead,W/(unit*2)-15,115-W/(unit*2));
  const y=clamp(near.length?mix(ball.y,centroid,.32):ball.y,close?10:14,close?60:56);
  return {x,y,unit,tilt:.72};
}

function updateCamera(camera,sample,view,sign,airborne,dt,cut,W,H){
  const target=cameraTarget(sample,view,sign,airborne,W,H);
  const movement=cut?1:1-Math.exp(-dt*(airborne?5:3.8));
  camera.unit=mix(camera.unit,target.unit,cut?1:1-Math.exp(-dt*2));
  camera.tilt=mix(camera.tilt??.72,target.tilt,cut?1:1-Math.exp(-dt*3.2));
  camera.x=mix(camera.x,target.x,movement);
  camera.y=mix(camera.y,target.y,movement);
  const {unit,tilt}=camera;
  if(view!=='full'){
    const margin=W*.34/unit;
    camera.x=clamp(camera.x,sample.ball.x-margin,sample.ball.x+margin);
    const elevation=airborne?sample.ball.height:0;
    camera.y=clamp(camera.y,sample.ball.y-H*.36/unit,sample.ball.y+H*.44/unit-elevation);
  }
  const {x,y}=camera;
  const skew=.085*(.72/tilt);
  const project=p=>[W/2+(p.x-x+(p.y-y)*skew)*unit,H*.528+(p.y-y)*unit*tilt];
  return project;
}

function projectBall(sample,event,age,actors,project,scale,heightScale){
  const {ball}=sample;
  const [x,y]=project(ball);
  const owner=actors.find(p=>(p.runner.active||p.drop)&&!p.runner.id);
  const [from,to]=event.actorIds;
  const player=id=>actors.find(p=>p.id===id);
  const held=actor=>({x:actor.grip[0],y:actor.grip[1],angle:-.46*actor.pose.forward,spin:0,spinType:'FLAT',state:'held'});
  if(event.ground&&age<.92)return {x,y,angle:.25,spin:0,spinType:'FLAT',state:'grounding'};
  if(sample.motion?.finish&&owner){
    const grip=held(owner),f=sample.motion.finish;
    const u=clamp(((sample.playMs??sample.clockMs)/200-f.start)/(f.due-f.start),0,1);
    return {...grip,x:mix(grip.x,x,u*u),y:mix(grip.y,y,u*u),state:'grounding'};
  }
  if(sample.motion?.thrower&&owner)return held(owner);
  if(sample.motion?.rotation){
    const [pitch,roll,yaw]=sample.motion.rotation;
    return {x,y:y-ball.height*heightScale,angle:pitch+.35*Math.sin(yaw),spin:roll,spinType:'TUMBLE',state:ball.height>.03?'flight':'ground'};
  }
  if(event.kind==='TRY'&&age<1&&player(from)){
    const grip=held(player(from)),down=clamp((age-.45)/.55,0,1);
    return {...grip,x:mix(grip.x,x,down),y:mix(grip.y,y,down),state:'grounding'};
  }
  if(owner){
    const grip=held(owner);
    if(owner.drop){
      const low=clamp(1-ball.height/1.05,0,1);
      return {...grip,x:mix(grip.x,owner.boot[0],low),y:mix(grip.y,y-2*scale,low),angle:-1.35,state:'drop'};
    }
    if(owner.release>0){
      const drop=owner.release*owner.release;
      return {...grip,x:mix(grip.x,owner.boot[0],drop),y:mix(grip.y,owner.boot[1],drop),state:'drop'};
    }
    return grip;
  }
  if(event.type==='SET_PIECE_FEED'&&event.airMs>1000)return {x,y,angle:0,spin:age*4,spinType:'FLAT',state:'scrum'};
  if(event.type==='HANDLING_ERROR'){
    const a=player(from),u=clamp(age/.36,0,1);
    return {x:a?mix(a.grip[0],x,u):x,y:a?mix(a.grip[1],y-ball.height*heightScale,u):y,
      spinType:'WOBBLE',angle:age*8,spin:age*14,state:'spill'};
  }
  if(passes.has(event.type)&&event.airMs){
    const a=player(from),b=player(to);
    if(a&&b){
      const u=clamp(age*1000/event.airMs,0,1);
      if(sample.motion?.line){
        const lift=Math.max(0,ball.height-2.12-u*.82)*heightScale;
        return {x:mix(a.grip[0],b.grip[0],u),y:mix(a.grip[1],b.grip[1],u)-lift,angle:1.1+.13*Math.sin(11*u),spin:16*age,spinType:'SPIRAL',state:'pass'};
      }
      // Follow the sampled ball path and blend only hand offsets between
      // release and reception, so an interception still happens on its line.
      const offset=(actor,axis)=>actor.grip[axis]-actor.xy[axis];
      const reach=(axis)=>mix(offset(a,axis),offset(b,axis),u);
      // Lead passes can finish slightly away from a runner's centre.
      // Close the remaining reach over the last quarter of the flight.
      const catchUp=event.forward?0:clamp((u-.75)*4,0,1);
      const del=event.delivery??(event.type==='OFFLOAD'?'OFFLOAD':'HANDS');
      const spinType=event.spinType??(del==='ERRANT'?'WOBBLE':['SPIN','LONG'].includes(del)?'SPIRAL':del==='OFFLOAD'?'TUMBLE':'FLAT');
      const rate=del==='LONG'?28:del==='SPIN'?23:del==='ERRANT'?14:del==='OFFLOAD'?12:del==='GROUND'?4:2.5;
      return {x:mix(x+reach(0),b.grip[0],catchUp),y:mix(y+reach(1)-Math.max(0,ball.height-.9)*scale*5,b.grip[1],catchUp),
        angle:Math.atan2(b.xy[1]-a.xy[1],b.xy[0]-a.xy[0])+
          (del==='ERRANT'?.55*Math.sin(14*u):event.type==='OFFLOAD'?.62*(1-u)*Math.sin(7*u):spinType==='SPIRAL'?.06*Math.sin(12*u):.14*(1-u)),
        spin:age*rate,spinType,state:'pass'};
    }
  }
  const launch=kicks.has(event.type)&&age<.22?player(from):null;
  const height=ball.height*heightScale;
  const u=clamp(age/.22,0,1);
  const kStyle=event.kickStyle??(event.intent==='GRUBBER'?'GRUBBER':event.intent==='CHIP'?'CHIP':event.type==='POSTS_KICK'?'POSTS':event.kind==='BOX'?'HIGH':event.kind==='TERRITORY'?'TERRITORY':'LOOSE');
  const spinType=event.spinType??(['SPIRAL','TERRITORY'].includes(kStyle)?'SPIRAL':kStyle==='LOOSE'?'WOBBLE':'TUMBLE');
  const stopped=ball.height<.04&&!kicks.has(event.type);
  const spin=stopped?0:spinType==='SPIRAL'?age*(kStyle==='SPIRAL'?26:20):kStyle==='GRUBBER'?age*22:kStyle==='POSTS'?age*13:kStyle==='CHIP'?age*15:age*10;
  const angle=spinType==='SPIRAL'?.12*Math.sin(age*3.5):ball.height>.15?age*(kStyle==='GRUBBER'?18:kStyle==='POSTS'?12:kStyle==='CHIP'?14:9):.35;
  return {x:launch?mix(launch.boot[0],x,u):x,y:launch?mix(launch.boot[1],y-height,u):y-height,
    spin,spinType,angle,state:ball.height>.2?'flight':sample.contest?'ruck':'ground'};
}

// Adapt only the raster budget, never simulation ticks, clock or camera scale.
// Two sustained slow windows per adjustment. No oscillation within a match.
export function rasterProfile(mode){
  let cap=mode==='battery'?1:mode==='balanced'?1.5:2;
  let frames=0,slow=0,bad=0;
  return {
    density(w,h,dpr){return Math.min(dpr,cap,Math.sqrt(2350000/(w*h)))},
    observe(ms){
      if(mode!=='auto'||cap===1||ms<=0||ms>150)return false;
      if(ms>24)slow++;
      if(++frames<120)return false;
      bad=slow>30?bad+1:0;
      frames=slow=0;
      if(bad<2)return false;
      bad=0;cap-=.5;
      return true;
    }
  };
}
const budgets=new WeakMap();
export function bindPitch(root,report,playerName,quality='auto',onResize,options={}){
  const canvas=root.querySelector('.match-canvas');
  const c=canvas?.getContext('2d',{alpha:false});
  if(!c)return null;
  if(!budgets.has(report))budgets.set(report,rasterProfile(quality));
  const profile=budgets.get(report);
  let W,H,density,dirty=true,dpr;
  const invalidate=()=>{dirty=true};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
    invalidate();
    // Mobile WebKit can settle the viewport after window.resize, when a
    // paused match has no animation callback to pick up the new geometry.
    if(canvas.isConnected&&!report.running)onResize?.();
  }):null;
  observer?.observe(canvas);
  function fit(){
    const ratioNow=window.devicePixelRatio||1;
    if(observer&&!dirty&&dpr===ratioNow)return;
    dpr=ratioNow;dirty=false;
    const box={width:canvas.clientWidth,height:canvas.clientHeight};
    const w=Math.max(1,box.width),h=Math.max(1,box.height);
    const ratio=w/h;
    // One uniform projection, independent of physical resolution and orientation.
    W=ratio<1?Math.max(526,ratio*850):Math.min(1320,Math.max(820,ratio*505));
    H=W/ratio;
    const d=profile.density(w,h,dpr);
    const px=Math.round(w*d),py=Math.round(h*d);
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;}
    density=px/W;
    c.setTransform(density,0,0,density,0,0);
  }
  const kits=matchKits(report.teams).map(uniform);
  const end=liveSpaceModel(report.phaseModel)?10:7;
  const venue=()=>groundLayer(kits[0],kits[1],clubMedia[report.teams[0].teamId]?.short??'',report.crowd,end,quality==='battery');
  const styles=report.teams.map(team=>standStyle(team.teamId));
  const bench=touchline(report,kits,{...options,low:quality==='battery'});
  const beats=report.beats??matchBeats(report),manners=new Map();
  const camera={x:50,y:35,unit:10};
  kits.push({...uniform(['#ff6947','#2c153e','solid']),shorts:'#192339',socks:'#192339'});
  const models=new Map(),tracks=new Map();
  const lineups=report.teams.map(team=>new Map([
    ...team.starters.map(p=>[p.position,p.playerId]),
    ...team.bench.map((p,i)=>[i+16,p.playerId])
  ]));
  let lastTime=null,priorView=null;
  const portraits=new Map();
  function meetingShot(scene,sample){
    const scale=Math.min(W/178,H/72,6.2);
    const unit=scale*18;
    const centre=scene.choice?{x:50,y:35}:sample.ball;
    const project=p=>[W*.5+unit*(p.x-centre.x),H*.56+unit*.72*(p.y-centre.y)];
    field(c,project,W,H,end,venue());
    let hand;
    for(const a of scene.actors){
      if(!portraits.has(a.id))portraits.set(a.id,models.get(a.id)??buildAthlete(a.id,a.number==='R'?9:a.number,null,variedModel(report.phaseModel),null,options.life?.faces?.[a.id]));
      const model=portraits.get(a.id);
      const pose=poseAt({...a,model,carrier:false,action:'RUN',age:scene.elapsed});
      if(a.side===2)hand=pose.limbs.find(l=>l.side===1).hand;
      c.save();
      c.translate(W*.5+a.x*unit,H*.56+a.y*unit*.72);
      c.scale(scale,scale);
      c.fillStyle='#052d2677';
      c.beginPath();c.ellipse(0,0,9,3,0,0,Math.PI*2);c.fill();
      drawBody(c,pose,model,kits[a.side],a.number,a.captain);
      c.restore();
    }
    if(scene.choice&&scene.elapsed>.58&&scene.elapsed<1.52){
      const t=(scene.elapsed-.58)/.94;
      c.fillStyle='#ffe4a0';c.strokeStyle='#6b4922';c.lineWidth=1.5;
      c.beginPath();c.ellipse(W*.5+scale*hand[0],H*.56+scale*(hand[1]-23*4*t*(1-t)),scale*1.3,
        scale*(.24+Math.abs(Math.cos(t*16))),0,0,Math.PI*2);c.fill();c.stroke();
    }
  }
  const draw=(sample,view='auto',scene=null)=>{
    fit();
    if(scene){
      if(options.audio)silence();
      meetingShot(scene,sample);
      canvas.dataset.official=scene.actors[0].signal??'MEETING';
      canvas.dataset.action=scene.choice?'TOSS':'MEETING';
      lastTime=null;
      return;
    }
    if(sample.dots.some(p=>p.absent))sample={...sample,dots:sample.dots.filter(p=>!p.absent)};
    const frame=report.frames[sample.index],event=frame.events[0];
    const prior=report.frames[sample.index-1]?.events[0];
    const clock=(frame.period-1)*2400000+(sample.playMs??sample.clockMs);
    const elapsed=lastTime===null?0:(clock-lastTime)/1000;
    const cut=lastTime===null||elapsed<0||elapsed>1.7;
    if(cut||sample.exchange)tracks.clear();
    const dt=cut?0:elapsed;
    lastTime=clock;
    const side=report.teams.findIndex(team=>team.teamId===(frame.teamId??event.teamId));
    const next=report.frames[sample.index+1];
    const release=next?.events[0].type==='CARRY'?report.frames[sample.index+2]:next;
    const v13=consolidated(report.phaseModel);
    const until=release?.period!==frame.period?Infinity:v13&&release.tick!=null?
      (release.tick*200-(sample.playMs??sample.clockMs))/1000:(release.clockMs-sample.clockMs)/1000;
    const forward=team=>(team===0)===(frame.period===1)?1:-1;
    const playing=sample.playMs??sample.clockMs;
    const beat=beats[sample.index];
    const motion=sample.motion,delivery=motion?.line,finish=motion?.finish;
    const linePhase=delivery?clamp((playing/200-delivery.start)/(delivery.end-delivery.start),0,1):0;
    const before=next?.events[0];
    const huddle=motion?.huddle;
    const toRun=huddle?(huddle.run*200-playing)/1000:Infinity;
    const onTee=before?.type==='POSTS_KICK'&&before.kind!=='DROP'&&
      playing>(frame.tick!=null?frame.tick*200:frame.clockMs)+5400;
    const airborne=event.type==='POSTS_KICK';
    const after=(event.type.endsWith('_ATTEMPT')||event.type==='SCORE'&&event.kind!=='TRY')&&
      playing-(frame.tick!=null?frame.tick*200:frame.clockMs)<2350;
    const inGoal=view!=='full'&&(onTee||airborne||after);
    const kicking=onTee?next:airborne?frame:report.frames[sample.index-(event.type==='SCORE'?2:1)];
    const shotDir=forward(report.teams.findIndex(t=>t.teamId===kicking?.events[0]?.teamId));
    const goal=shotDir>0?100:0;
    const strike=kicking?.events[0],shot=strike?.shot;
    let project=updateCamera(camera,sample,view,side<0?0:forward(side),kicks.has(event.type),dt,cut||priorView!==view||sample.exchange,W,H);
    // Behind the kicker, the posts separate horizontally and the crossbar
    // and ball use exactly the same metres-to-height conversion.
    if(inGoal){
      const at=shot?.from??sample.ball;
      const depth=Math.abs(goal-at.x);
      const start=Math.min(30,W/(Math.abs(at.y-35)+20),H*.45/((depth+4.9)*.58));
      const t=onTee?0:after?1:clamp((playing-kicking.tick*200)/(strike.airMs||1800),0,1);
      const flightZoom=clamp((t-.24)/.76,0,1);
      const travel=flightZoom**2*(3-2*flightZoom);
      const zoom=Math.min(W/22,H/21,start*1.85);
      const middle=mix((35+at.y)*.5,35,travel);
      const unit=mix(start,Math.max(start,zoom),travel);
      camera.goal={middle,unit};
      project=p=>[W*.5+(p.y-middle)*unit*shotDir,H*(.35+travel*.15)+(goal-p.x)*shotDir*unit*.58];
    }else camera.goal=null;
    priorView=view;
    // A short cut to the actual defenders. Restore the kicker's angle
    // before the approach, with both chargers still behind the try line.
    const goalEvent=!report.review&&report.celebration;
    const scoringEnd=goalEvent?.side??-1;
    const cutToFans=goalEvent&&goalEvent.stand>0&&goalEvent.remaining<=goalEvent.stand&&view!=='full';
    const tryView=cutToFans?'stand':options.cinema!==false&&inGoal&&onTee&&huddle&&!report.review?
      tryScene(toRun,(huddle.run-huddle.started)*.2,beat,options.pace?.()??1,view):'field';
    const closeRing=tryView==='huddle';
    if(closeRing){
      const unit=camera.goal.unit=Math.min(H/7.8,W/11.2);
      project=p=>[W*.5+(p.y-35)*unit*shotDir,H*.596+(huddle.x-p.x)*shotDir*unit*.64];
    }
    const benchSide=report.teams.findIndex(t=>t.teamId===options.club);
    const showBench=tryView==='bench';
    if(options.audio&&(report.review||!report.running))silence();
    if(options.audio&&report.running&&!report.review){
      const reactions=[0,1].map(i=>goalEvent?(i===scoringEnd?.98:.07):onTee?.065:reaction(beat,playing,frame.period,i).level);
      const cue=goalEvent?beats[goalEvent.index].last:beat.last;
      // Use one stable object across grounding, cutaway and tee setup.
      const age=cue?.period===frame.period?playing-cue.time:Infinity;
      volume(report.crowd,reactions,options.gains,goalEvent||age>=0&&age<1600?cue:null,styles);
    }
    canvas.dataset.supporters=cutToFans?goalEvent.teamId:'';
    if(tryView==='stand'){
      canvas.dataset.scene='stand';
      canvas.dataset.ballState=sample.ball.state??'tee';
      const scored=beats[goalEvent.index];
      bench(c,project,0,W,H,scored,playing,frame.period,false,null,scoringEnd);
      lastTime=null;
      return;
    }
    canvas.dataset.scene=showBench?'bench':closeRing?'huddle':'field';
    if(showBench){
      const side=benchSide<0?0:(benchSide+Math.floor(beat.tries/2))%2,unit=Math.min(W/16,H/8.9);
      const viewPoint=p=>[W*.5+(p.x-(side?61:41))*unit,H*.81+(p.y+1.46)*unit*.76];
      field(c,viewPoint,W,H,end,venue());
      bench(c,viewPoint,unit,W,H,beat,playing,frame.period,false,side);
      canvas.dataset.ballState=sample.ball.state??'tee';
      lastTime=null;
      return;
    }
    const visualUnit=inGoal?camera.goal.unit:camera.unit;
    const scale=clamp(visualUnit*.078,.48,closeRing?7.5:2.32);
    const age=Math.max(0,((sample.playMs??sample.clockMs)-(frame.tick!=null?frame.tick*200:frame.clockMs))/1000);
    canvas.dataset.active=sample.dots.length;
    // Use the actual pickup (not necessarily shirt 9). Bend before the
    // ball is out, then sweep it upwards during the distributor's wind-up.
    const collect=f=>f&&(f.events[0].type==='RUCK'&&f.events[0].outcome==='RETAINED'||
      f.events[0].type==='PICKUP'&&f.events[0].outcome==='BASE');
    let scoopFrame=null;
    for(let i=sample.index;i<=sample.index+3;i++){
      const f=report.frames[i];
      if(!f||f.period!==frame.period||f.clockMs-playing>500)break;
      if(collect(f)){
        const later=report.frames[i+1];
        scoopFrame=later?.events[0].type==='PICKUP'&&later.period===f.period?later:f;
        break;
      }
      if(f.events[0].type==='PICKUP'&&report.frames[i-1]?.events[0].type==='RUCK'){scoopFrame=f;break;}
    }
    const collectTime=scoopFrame?(playing-scoopFrame.clockMs)/1000:1;
    const bend=clamp(1-Math.abs(collectTime)/(collectTime<0?.48:.4),0,1);
    const holder=sample.dots.find(dot=>dot.active);
    const breakInfo=recentBreak(report.frames,sample.index,playing);
    const matchFatigue=clamp(clock/4800000,0,1);
    const pressure=holder?sample.dots.filter(dot=>dot.key[0]!==holder.key[0]&&!dot.offside&&dot.hold!=='down')
      .sort((a,b)=>Math.hypot(a.x-holder.x,a.y-holder.y)-Math.hypot(b.x-holder.x,b.y-holder.y))[0]:null;
    const officials=[
      ...(sample.official?[{...sample.official,key:'2-9',id:'official',number:'R'}]:[]),
      ...(sample.assistants?sample.assistants.map((a,i)=>({...a,key:'2-'+(11+i),id:'assistant-'+i,number:'A'+(i+1)})):[])
    ];
    const actors=sample.dots.concat(officials).map(runner=>{
      const [team,slot]=runner.key.split('-').map(Number);
      const id=runner.id??lineups[team].get(runner.number)??runner.key;
      if(!models.has(id))models.set(id,buildAthlete(id,report.buildSlots?.[id]??slot,runner.fatigue==null?null:runner.motionCode,variedModel(report.phaseModel),null,options.life?.faces?.[id]));
      const model=models.get(id),last=tracks.get(id),prev=Math.abs(last?.time-(clock-dt*1000))<.01?last:null;
      const skipped=(!prev||dt>=.19)&&Number.isFinite(runner.vx)&&Number.isFinite(runner.vy);
      const step=skipped?.2:dt;
      const dx=skipped?runner.vx*step:runner.x-(prev?.x??runner.x);
      const dy=skipped?runner.vy*step:runner.y-(prev?.y??runner.y);
      const speed=step>0?Math.min(9.5,Math.hypot(dx,dy)/step):prev?.speed??0;
      const rawAccel=dt>0?clamp((speed-(prev?.speed??speed))/dt,-14,14):0;
      const accel=mix(prev?.accel??0,rawAccel,dt>0?Math.min(1,dt*12):1);
      const facing=prev?.heading??(forward(team)>0?0:Math.PI);
      const set=['maul','ruck','drive','scrum','lineout','lift'].includes(runner.hold);
      const slide=!runner.active&&side>=0&&team!==side&&!set&&speed<4.1&&Math.abs(dy)>Math.abs(dx)*1.4&&speed>.6;
      const retreat=!runner.active&&!set&&side>=0&&team!==side&&speed<3.6&&dx*forward(team)<-.015*dt;
      const scoop=scoopFrame?.events[0].actorIds[0]===id?bend*bend*(3-2*bend):0;
      const place=onTee&&strike?.actorIds[0]===id;
      const atBoot=place?(playing-kicking.tick*200)/1000:airborne&&event.kind!=='DROP'&&event.actorIds[0]===id?age:null;
      const align=atBoot!==null&&atBoot>=-12&&atBoot<.6;
      let desired=align?Math.atan2(35-shot.from.y,goal-shot.from.x):runner.signal==='PENALTY'?(runner.sign>0?0:Math.PI):scoop>.1?(forward(team)>0?0:Math.PI):team===2?Math.atan2(sample.ball.y-runner.y,sample.ball.x-runner.x):slide||retreat?Math.atan2(sample.ball.y-runner.y,sample.ball.x-runner.x):set?(forward(team)>0?0:Math.PI):event.kind==='TRY'&&event.actorIds[0]===id&&age<1?facing:
        speed>.65?Math.atan2(dy,dx):runner.active||runner.hold==='down'?facing:
          Math.atan2(sample.ball.y-runner.y,sample.ball.x-runner.x);
      const throwing=motion?.thrower===id||delivery?.thrower===id;
      if(throwing)desired=runner.y<35?Math.PI/2:-Math.PI/2;
      const skill=team===2?null:activeSkillFor(report.frames,sample.index,id,playing,runner,false);
      const skillFx=skill??(team===2?null:activeSkillFor(report.frames,sample.index,id,playing,runner,true));
      if(skill&&['SIDE_STEP','DOUBLE_STEP','IN_OUT','OUT_IN'].includes(skill.move)){
        const square=forward(team)>0?0:Math.PI;
        const allow=(runner.active&&speed>3?.62:.09)+(runner.active&&speed>3?.38:.91)*clamp((skill.age-.56)/.35,0,1);
        desired=square+allow*Math.atan2(Math.sin(desired-square),Math.cos(desired-square));
      }
      if(runner.hold==='drive'&&!runner.active&&holder)
        desired=Math.atan2(holder.y-runner.y,holder.x-runner.x);
      const member=huddle?.side===team&&huddle.ring.includes(runner.number);
      const joined=member?clamp((.85-speed)/.62,0,1)*clamp((2.55-Math.hypot(huddle.x-runner.x,35-runner.y))/.42,0,1):0;
      if(joined)desired=Math.atan2(35-runner.y,huddle.x-runner.x);
      const turn=Math.atan2(Math.sin(desired-facing),Math.cos(desired-facing));
      // Keep the chest over the plant while the hips lead the cut.
      const turnRate=skill&&['SIDE_STEP','DOUBLE_STEP','GOOSE_STEP','BODY_FEINT'].includes(skill.move)?
        (skill.age<.31?3.4:7.2):9;
      // During a fast carry keep shoulders within a plant of the velocity.
      if(runner.active&&speed>3&&!set&&!align&&!throwing&&scoop<.1){
        const path=Math.atan2(dy,dx);
        desired=path+clamp(Math.atan2(Math.sin(desired-path),Math.cos(desired-path)),-.38,.38);
      }
      const faceTurn=Math.atan2(Math.sin(desired-facing),Math.cos(desired-facing));
      const heading=skipped||runner.signal==='PENALTY'?desired:facing+faceTurn*Math.min(1,dt*(runner.active&&speed>3?14:turnRate));
      const seed=(slot*.618)%1;
      const priorSteps=skipped?{
        x:runner.x-dx,y:runner.y-dy,angle:heading,moving:true,feet:[],
        phase:(seed+playing*.001*speed/(model.stride*(1.15+.36*speed)))%1
      }:prev?.steps;
      const steps=plantFeet(priorSteps,runner.x,runner.y,heading,step,model,seed,runner.fatigue??0);
      const stride=steps.phase*Math.PI*2;
      let action=team===2?'RUN':actionFor(event,prior,id,age,runner,skill);
      const grounding=finish?.id===id,style=grounding?finish.style:event.finish;
      const stretch=grounding?clamp((playing/200-finish.start)/(finish.due-finish.start),0,1):null;
      if(grounding||event.ground&&id===event.actorIds[0]&&age<.6)action='TRY';
      if(finish?.marker===id)action='TACKLE';
      if(throwing)action='THROW';
      const reacting=runner.reaction&&runner.hold!=='drive';
      const reactionStart=reacting&&prev?.reaction===runner.reaction?prev.reactionStart:clock;
      if(reacting)action=runner.reaction;
      const gap=pressure&&runner.active?Math.hypot(pressure.x-runner.x,pressure.y-runner.y):30;
      const ready=until<.55&&passes.has(release?.events[0].type)&&release.events[0].actorIds[0]===id;
      const shield=clamp((4-gap)/2,0,1);
      const carry=!scoop&&skill?.move!=='DUMMY_PASS'&&runner.active&&!ready&&!set&&action!=='TRY'&&(speed>4.6||gap<3.6);
      const away=pressure?Math.sign((runner.y-pressure.y)*Math.cos(heading)-(runner.x-pressure.x)*Math.sin(heading)):0;
      const hand=skill&&skill.move!=='DUMMY_PASS'?(skill.event.lane*forward(team)||prev?.hand||1):gap<5&&away?away:prev?.hand||1;
      const fend=runner.fend*forward(team)||0;
      const tuck=fend?-fend:mix(prev?.tuck??0,carry?hand:0,clamp(dt*(ready?14:6),0,1));
      const grounded=['DOWN','TRY','FALL'].includes(action)||(action==='OFFLOAD'&&(runner.hold==='down'||['FALL','GROUND'].includes(event.release)));
      const previous=prev?.lower??(action==='DOWN'?1:0);
      const impact=runner.hold==='drive'?event.contact:null;
      const fold=impact?clamp((age/(impact.ticks*.2)-.54)/.46,0,1):0;
      const placeTry=action==='TRY'&&['PLACE','RUN_IN','CENTRE','TOUCH_DOWN'].includes(style);
      const lower=grounding?stretch*(placeTry?.38:style==='CONTACT'?.72:.98):
        event.ground&&action==='TRY'?(placeTry?.38*(1-clamp(age/.6,0,1)):1):placeTry?Math.sin(Math.PI*clamp(age/.82,0,1))*(event.finish==='PLACE'?.35:.52):
        Math.max(fold*.85,clamp(previous+(grounded?3.65:-2.65)*dt,0,1));
      const recover=team===2||grounded||set?0:clamp(prev?.lower>lower+.02?lower*1.35:0,0,1);
      const inBrace=['RUCK','SCRUM','TACKLE','WRAP','MAUL','MISS','CLIP'].includes(action);
      const braceRate=(inBrace?6.5:4.5)/(model.inertia||1);
      const braceMix=clamp((prev?.braceMix??Number(inBrace))+(inBrace?braceRate:-braceRate)*dt,0,1);
      const target=release?.events[0];
      const offering=target&&passes.has(target.type)&&target.actorIds[1]===id&&until<.65||passes.has(event.type)&&event.actorIds[1]===id;
      const offer=mix(prev?.offer??0,Number(offering),Math.min(1,dt*10));
      const offloadReady=runner.active&&target?.type==='OFFLOAD'&&until<.45?clamp(1-until/.45,0,1):0;
      const catchSide=action==='CATCH'?clamp((sample.ball.y-runner.y)*Math.cos(heading)-(sample.ball.x-runner.x)*Math.sin(heading),-1,1):0;
      const holderDist=holder?Math.hypot(holder.x-runner.x,holder.y-runner.y):40;
      const isDef=team!==2&&side>=0&&team!==side;
      const isOff=team!==2&&side>=0&&team===side;
      const inBreak=Boolean(breakInfo&&holder);
      const chase=isDef&&!set&&!grounded&&speed>4.5&&holder&&
        ((inBreak&&holderDist<26)||(holder.x-runner.x)*forward(side)>1.4&&holderDist<18)?
        clamp((speed-4.4)/3.1+(inBreak?.32:0),0,1):0;
      const support=isOff&&!runner.active&&!set&&!grounded&&holder&&holderDist<16&&speed>2.6?
        clamp((1-holderDist/16)+(inBreak?.28:0),0,1):0;
      const effort=team===2||set||grounded?0:clamp((speed-5.6)/2.6+(runner.active&&inBreak?.35:0)+(chase*.25),0,1);
      const fatigue=team===2?0:clamp(runner.fatigue??(matchFatigue*(slot<=8?.85:.62)+(runner.stamina!=null?1-runner.stamina/100:0)),0,1);
      let skillDir=1;
      const fxSource=skill??skillFx;
      if(fxSource){
        const lane=fxSource.event.lane;
        skillDir=lane!=null?lane*forward(team):(away||Math.sign(turn)||1);
      }else if(action==='WRONG'&&holder){
        skillDir=Math.sign((holder.y-runner.y)*Math.cos(heading)-(holder.x-runner.x)*Math.sin(heading))||1;
      }
      tracks.set(id,{time:clock,steps,lower,braceMix,offer,accel,x:runner.x,y:runner.y,speed,stride,heading,tuck,hand,reaction:runner.reaction,reactionStart});
      // Preserve stride, fatigue and contact history outside the frame. Skip
      // the expensive rig only for bystanders who cannot affect the ball.
      const xy=project(runner);
      if((xy[0]<-90||xy[0]>W+90||xy[1]<-70||xy[1]>H+140)&&
        !runner.active&&!event.actorIds?.includes(id)&&!ready&&!grounding&&
        !throwing&&!motion?.line&&id!==event.handId&&id!==before?.handId&&
        id!==target?.actorIds?.[0]&&action==='RUN')return null;
      const partner=(action==='PASS'||action==='OFFLOAD')?sample.dots.find(dot=>{
        const [s]=dot.key.split('-');
        return (dot.id??lineups[s].get(dot.number))===event.actorIds[1];
      }):null;
      const sidePass=skill?.move==='DUMMY_PASS'?-skillDir:partner?Math.sign((partner.y-runner.y)*Math.cos(heading)-(partner.x-runner.x)*Math.sin(heading)):0;
      const kick=until<=.34&&until>=0&&release?.events[0].actorIds[0]===id&&kicks.has(release.events[0].type);
      const high=before?.type==='HIGH_BALL'?before:event.type==='HIGH_BALL'?event:null;
      const aerial=high?.aerial==='JUMP'&&(high.actorIds[0]===id||high.contenderId===id);
      const deflect=high?.handId===id&&high.handTick!=null?(playing-high.handTick*200)/1000:null;
      const tap=deflect!=null&&high.aerial==='TAP_BACK'?clamp(1-Math.abs(deflect)/.34,0,1):0;
      const air=deflect!=null&&high.handHeight>1.85?Math.max(0,1-(deflect/.36)**2):aerial?Math.max(0,1-((high===before?-until:age)/.38)**2):0;
      if(air>.12||tap>0)action='CATCH';
      const drop=v13&&until<=.61&&until>0&&target.actorIds[0]===id&&
        (target.type==='RESTART'&&['SCORE_RESTART','DROP_22','GOAL_DROP'].includes(target.kind)||
          runner.active&&(target.kind==='RESTART'||target.kind==='DROP'));
      if(!manners.has(id))manners.set(id,temperament(id,options.life?.people?.[id]));
      const manner=manners.get(id);
      let gesture=null;
      if(v13&&team<2&&!set&&!runner.active&&!reacting&&!grounded&&action==='RUN'&&!skill){
        const wave=(start,length)=>Math.sin(Math.PI*clamp((age-start)/length,0,1));
        const distance=Math.hypot(runner.x-sample.ball.x,runner.y-sample.ball.y);
        const ownTry=event.celebration&&event.teamId===report.teams[team].teamId;
        const organiser=runner.captain||[2,8,9,10,12,15].includes(slot);
        const regroup=['RESTART','PENALTY_DECISION','STOPPAGE','SCORE'].includes(event.type);
        if(ownTry&&age>1&&(event.actorIds[0]===id||distance<8)){
          const scorer=event.actorIds[0]===id;
          const big=beat.late&&beat.tight||report.crowd?.classic||report.crowd?.final;
          const calm=!big&&Math.abs(beat.diff)>=25&&beat.tries>1;
          const kind=calm?(scorer?'NOD':'CLAP'):scorer?
            phrase(event.teamId,'finish',['WINGS','CREST','SKY','FISTS','BOTH','PUMP'],beat.tries):
            phrase(id,'try',['CLAP','RAISE','PUMP','BOTH','FISTS'],beat.tries);
          gesture=pulse(kind,age-1.02-(scorer?0:seed*.36),big?2.35:calm?1.5:2.1,manner,
            big?1:calm?.5:.58+.42*manner.expression);
        }else if(event.celebration&&!ownTry&&distance<12&&speed<1.3){
          gesture=pulse(manner.discipline>.5?'HIPS':'HEAD',age-1.2-manner.delay,1.7,manner);
        }else if(regroup&&organiser&&speed<2.2&&distance>4&&until>1&&age<4.5){
          const start=runner.captain?.28:({2:2.3,8:.87,9:.46,10:1.45,12:2.62,15:1.94})[slot];
          const kind=runner.captain?'DIRECT':({2:'COUNT',8:'NOD',9:'CALL',10:'DIRECT',12:'SETTLE',15:'RAISE'})[slot];
          gesture=pulse(kind,age-start,1.35,manner,.7+.3*manner.expression);
        }else if(offering&&target?.actorIds[1]===id&&until>.18){
          gesture={kind:'CALL',amount:Math.sin(Math.PI*clamp((.65-until)/.47,0,1))};
        }else if(event.reason==='KNOCK_ON'&&event.actorIds[0]===id){
          gesture={kind:'HEAD',amount:wave(.35,1.15)};
        }else if(regroup&&speed<.24&&distance>6&&!offering&&until>2&&age>2){
          // Short, infrequent gestures anchored to the same player's clock on rewind.
          const offset=model.idle;
          const local=(playing/1000+offset%23)%(13+offset%9);
          if(local<1.85){
            const pool=['HIPS','SHIRT','LOOK','MOUTH',model.headgear?'HEAD':'NOD'];
            const kind=fatigue>.62?'REST':phrase(id,'idle',pool,Math.floor((playing/1000+offset%23)/(13+offset%9)));
            gesture=pulse(kind,local,1.85,manner);
          }
        }
      }
      if(joined){
        gesture=huddleCue(id,manner,huddle.ring.indexOf(runner.number),(playing-huddle.started*200)/1000,
          (huddle.run-huddle.started)*.2,{...beat,deficit:(team?1:-1)*beat.diff,fatigue},joined);
      }
      const pod=(delivery||motion?.descent!=null)&&['lift','jump'].includes(runner.hold);
      const liftPhase=motion?.descent!=null?clamp(1-(playing/200-motion.descent)/3,0,1):pod?clamp((linePhase-.12-(team===side?0:delivery.delay))/.76,0,1):0;
      const pose=poseAt({gesture,air,tap,finish:style,stretch,liftPhase:pod?liftPhase:null,
        throwPhase:throwing?(delivery?1+linePhase:motion.raise):null,heading:heading-(inGoal?shotDir*Math.PI/2:0),speed,stride,action,age:reacting?(clock-reactionStart)/1000:age,carrier:runner.active||drop,
        atBoot:drop?-until:atBoot,foot:strike?.foot??1,model,steps,lower,impact,fend,bump:runner.bump,braceMix,offer,scoop,power:runner.power,counter:runner.counter,signal:runner.signal,slot,catchHeight:air>0?2.1:sample.ball.height,catchSide,offloadReady,offloadHands:event.hands??2,skillDir,skillAge:skill?.age??null,
        effort,chase,fatigue,recover,support,recoil:runner.recoil?1-clamp((clock-reactionStart)/850,0,1):0,
        bank:skipped?0:clamp(turn*speed,-1.75,1.75),sidePass,tuck,shield,slide:Number(slide),driveOff:clamp(accel/5.8,0,1.35),
        brake:clamp(-accel/6.8,0,1.15)});
      const track=tracks.get(id);
      if(action==='PASS'||action==='OFFLOAD'){
        track.releasePose=pose;track.releaseTime=clock;
      }else if(!skipped&&action==='RUN'&&!runner.active&&!offering&&!gesture&&!set&&
        !kick&&!air&&!tap&&prev?.releasePose&&clock-prev.releaseTime<180){
        track.releasePose=prev.releasePose;track.releaseTime=prev.releaseTime;
        followThrough(pose,track.releasePose,(clock-track.releaseTime)/1000);
      }
      const absolute=point=>point.map((value,index)=>xy[index]+value*scale);
      return {id,model,team,runner,xy,pose,joined,gesture,action,tap,drop,skill,skillFx,skillDir,release:kick?1-until/.34:0,grip:absolute(pose.grip),boot:absolute(pose.boot)};
    }).filter(Boolean).sort((a,b)=>a.xy[1]-b.xy[1]);
    if(huddle)linkShoulders(actors,huddle,scale);
    else if(event.celebration&&age>1.28&&age<2.45)salute(actors,event.actorIds[0],age,scale);
    field(c,project,W,H,end,venue());
    if(!inGoal)bench(c,project,visualUnit,W,H,beat,playing,frame.period,onTee);
    flags(c,project,end,visualUnit*.72,kits[0],W,H);
    const goals=goalLayers(c,project,visualUnit*.72,kits[0],W,H);
    const ball=projectBall(sample,event,age,actors,project,scale,visualUnit*.72);
    const tapping=actors.find(a=>a.tap>.56);
    if(tapping&&ball.state!=='held'){
      const amount=clamp((tapping.tap-.56)/.44,0,1);
      ball.x=mix(ball.x,tapping.grip[0],amount);ball.y=mix(ball.y,tapping.grip[1],amount);
    }
    if((onTee||airborne||after)&&shot?.from&&strike.kind!=='DROP'){
      const [tx,ty]=project(shot.from),[gx,gy]=project({x:goal,y:35});
      const aim=Math.atan2(gy-ty,gx-tx);
      c.save();c.translate(tx,ty);c.scale(scale,scale);
      if(after)c.globalAlpha=clamp((2.35-age)/.85,0,1);
      c.fillStyle='#10251e80';c.beginPath();c.ellipse(1,1,7,2.4,0,0,Math.PI*2);c.fill();
      fill(c,'#8d3219',-5,-2,10,2);fill(c,'#ff8a27',-4,-4,8,3);
      fill(c,'#ffce63',-4,-5,2,2);fill(c,'#ffd678',2,-5,2,2);
      fill(c,'#ce4311',-2,-3,4,1);c.restore();
      if(onTee&&sample.ball.height<.2){
        Object.assign(ball,{x:tx,y:ty-9*scale,angle:-Math.PI/2+.35*Math.cos(aim),state:'tee',spin:0,spinType:'FLAT'});
      }
    }
    const point=project(sample.ball);
    const altitude=clamp(sample.ball.height/12,0,1);
    c.fillStyle=altitude>.6?'#08212254':'#0929228a';
    c.beginPath();c.ellipse(...point,(5+altitude*2)*scale,(2+altitude)*scale,0,0,Math.PI*2);c.fill();
    const effectsOn=canvas.dataset.effects!=='off';
    for(const actor of actors){
      const {xy:[x,y],runner,pose,skillFx,skillDir}=actor;
      if(x< -60||x>W+60||y< -40||y>H+90)continue;
      const air=clamp(((pose.lift??0)-1.2)/9,0,.55);
      c.save();
      if(quality!=='battery'&&scale>.65){
        c.fillStyle='#072d2d42';
        c.beginPath();c.ellipse(x-scale*4,y+scale*1.4,scale*(10+pose.ground*3),scale*3.3,-.26,0,Math.PI*2);c.fill();
      }
      c.globalAlpha=1-air*.65;
      c.fillStyle='#052d2677';
      c.beginPath();c.ellipse(x-2,y,9*scale*(1-air*.45),3*scale*(1-air*.42),0,0,Math.PI*2);c.fill();
      c.restore();
      if(effectsOn&&skillFx){
        const st=skillFx.age,mv=skillFx.move,dim=skillFx.failed?.72:1;
        const fx=pose.forward,fy=pose.lateral;
        const plantPhase=mv==='SIDE_STEP'?(st>.10&&st<.54?(st-.10)/.44:0):
          mv==='DOUBLE_STEP'?(st>.05&&st<.32?(st-.05)/.27:st>.34&&st<.66?(st-.34)/.32:0):
          ['IN_OUT','OUT_IN'].includes(mv)?(st>.08&&st<.30?(st-.08)/.22:st>.32&&st<.60?(st-.32)/.28:0):
          mv==='GOOSE_STEP'?(st>.33&&st<.55?(st-.33)/.22:0):0;
        if(plantPhase>0){
          const firstStep=(mv==='DOUBLE_STEP'&&st<.33)||(['IN_OUT','OUT_IN'].includes(mv)&&st<.31);
          const cutSide=firstStep?-skillDir:skillDir;
          const pushX=(-fx*.55-(-cutSide)*fy*.9),pushY=((-fy*.55+(-cutSide)*fx*.9)*.6);
          const alpha=Math.sin(Math.PI*plantPhase)*.85*dim;
          c.save();
          c.strokeStyle=`rgba(14,52,32,${alpha*.88})`;c.lineWidth=Math.max(1.8,2.4*scale);
          c.beginPath();c.ellipse(x+pushX*4*scale,y+pushY*4*scale,7*scale,2.8*scale,Math.atan2(pushY,pushX),0,Math.PI);c.stroke();
          const particles=mv==='GOOSE_STEP'?7:5;
          for(let k=0;k<particles;k++){
            const spread=(k-(particles-1)*.5)*.44,dist=(3+plantPhase*14+(k%2)*3.2)*scale;
            const px=x+(pushX*.95-fx*.35)*dist+Math.cos(spread)*dist*.25;
            const py=y+(pushY*.95)*dist-Math.sin(Math.PI*plantPhase)*(4.2+(k%3)*2.6)*scale;
            c.fillStyle=k%2?`rgba(20,70,40,${alpha})`:`rgba(156,124,74,${alpha*.92})`;
            c.fillRect(px-1.3*scale,py-1.3*scale,2.6*scale,2.2*scale);
          }
          c.restore();
        }
        if(mv==='STOP_GO'&&st>.08&&st<.46){
          // Twin parallel turf braking skids under both boots before forward burst.
          const sk=Math.sin(Math.PI*clamp((st-.08)/.38,0,1))*.82*dim;
          c.save();
          c.strokeStyle=`rgba(16,56,34,${sk})`;c.lineWidth=Math.max(1.8,2.3*scale);c.lineCap='round';
          for(const sideOff of [-3.2,3.2]){
            const ox=-fy*sideOff*scale,oy=fx*sideOff*.55*scale;
            c.beginPath();
            c.moveTo(x+ox+fx*3*scale,y+oy+fy*1.8*scale);
            c.lineTo(x+ox-fx*10*scale,y+oy-fy*6*scale);
            c.stroke();
          }
          c.restore();
        }
        if(mv==='SWERVE'&&st>.14&&st<.72){
          // Smooth curved outside-arc trace differentiating swerve from sharp lateral step.
          const sw=Math.sin(Math.PI*clamp((st-.14)/.58,0,1))*.52*dim;
          c.save();
          c.strokeStyle=`rgba(232,255,240,${sw})`;c.lineWidth=Math.max(1.4,1.9*scale);c.lineCap='round';
          const bendX=-fy*skillDir*7*scale,bendY=fx*skillDir*4.2*scale;
          c.beginPath();
          c.moveTo(x-fx*2*scale,y-fy*1.2*scale);
          c.quadraticCurveTo(x-fx*11*scale+bendX*.45,y-fy*6.6*scale+bendY*.45,x-fx*21*scale+bendX,y-fy*12.6*scale+bendY);
          c.stroke();
          c.restore();
        }
        if(mv==='DUMMY_PASS'&&st>.12&&st<.50){
          // Subtle short hand-feint arc near the ball hands without releasing possession.
          const dm=Math.sin(Math.PI*clamp((st-.12)/.38,0,1))*.58*dim;
          const [gx,gy]=actor.grip;
          c.save();
          c.strokeStyle=`rgba(255,244,205,${dm})`;c.lineWidth=Math.max(1.4,1.8*scale);c.lineCap='round';
          c.beginPath();
          c.arc(gx,gy,6.5*scale,Math.atan2(fy,fx)+skillDir*.3,Math.atan2(fy,fx)+skillDir*1.45,skillDir<0);
          c.stroke();
          c.restore();
        }
        const burstVal=mv==='PACE'?(st>.14&&st<.78?Math.sin(Math.PI*clamp((st-.14)/.64,0,1))*.68:0):(pose.burst??0);
        if(burstVal*dim>.2&&mv!=='SWERVE'&&mv!=='DUMMY_PASS'){
          const b=burstVal*dim;
          c.save();
          c.strokeStyle=`rgba(235,255,240,${b*.56})`;c.lineWidth=Math.max(1.4,2.0*scale);
          c.lineCap='round';
          for(const off of [-4,0,4]){
            const ox=-fy*off*scale,oy=fx*off*.55*scale;
            const len=(8+b*13)*scale;
            c.beginPath();
            c.moveTo(x+ox-fx*4*scale,y+oy-fy*2.4*scale);
            c.lineTo(x+ox-fx*(4*scale+len),y+oy-fy*(2.4*scale+len*.6));
            c.stroke();
          }
          c.restore();
        }
      }
      if(runner.active){
        c.beginPath();c.ellipse(x,y,Math.max(8,11*scale),Math.max(4,4.6*scale),0,0,Math.PI*2);
        c.strokeStyle='#0c342eaa';c.lineWidth=4.5;c.stroke();
        c.strokeStyle='#f4ff88';c.lineWidth=2.3;c.stroke();
      }
      if(runner.offside)fill(c,'#f7b166',x-3,y+4,6,2);
    }
    // Ground depth is sorted with the athletes. A body in front of a
    // low ball occludes only the overlapping pixels. No hidden-ball timer.
    const owner=actors.find(a=>a.runner.active);
    const behindBodies=!inGoal&&ball.state!=='grounding'&&ball.state!=='tee'&&
      (owner||sample.ball.height<1.6);
    const depth=owner?owner.xy[1]+.15:point[1]+(ball.state==='scrum'?-scale*3:0);
    let painted=false;
    const paintBall=()=>{
      // Keep the real position even when the ball is buried between forwards.
      drawBall(c,ball.x,ball.y,ball.angle,Math.max(1,scale),ball.spin,ball.spinType);
      painted=true;
    };
    let layer=0;
    function paintThrough(y){
      while(layer<goals.length&&goals[layer].depth<=y)goals[layer++].paint();
    }
    for(const {xy:[x,y],pose,model,team,runner} of actors){
      if(behindBodies&&!painted&&y>depth){paintThrough(depth);paintBall()}
      paintThrough(y);
      if(x< -60||x>W+60||y< -40||y>H+90)continue;
      c.save();c.translate(x,y);c.scale(scale,scale);
      drawBody(c,pose,model,kits[team],runner.number,runner.captain,scale<.8);
      c.restore();
    }
    if(behindBodies&&!painted){paintThrough(depth);paintBall()}
    const past=inGoal&&shotDir*(sample.ball.x-goal)>.02;
    if(past&&!painted)paintBall();
    paintThrough(Infinity);
    // A ball kicked from touch can cross outside, then appear BETWEEN the
    // uprights on its way out. Briefly mark the actual plane crossing.
    if(inGoal&&after&&shot&&!['BLOCK','SHORT'].includes(strike.impact)&&age<1.1){
      const [x,y]=project(shot.to);
      const made=event.type==='SCORE'||event.success;
      c.save();c.globalAlpha=1-age/1.1;
      c.strokeStyle=made?'#caff85':'#ff915e';c.lineWidth=3;
      c.beginPath();c.arc(x,y-shot.height*visualUnit*.72,7+age*6,0,Math.PI*2);c.stroke();c.restore();
    }
    if(ball.state==='ruck'||ball.state==='grounding'){
      // Highlight the true ball position in traffic without moving the player.
      c.save();c.strokeStyle='#fff199cc';c.lineWidth=2;
      c.beginPath();c.ellipse(ball.x,ball.y,8.5*scale,4.2*scale,0,0,Math.PI*2);c.stroke();c.restore();
    }
    if(!painted)paintBall();
    // The responsive phase-title is the single carrier label.
    canvas.dataset.model=report.phaseModel??"legacy";
    canvas.dataset.players=String(sample.dots.length);
    canvas.dataset.official=sample.official?.signal??(sample.official?'RUN':'');
    canvas.dataset.action=event.type;
    canvas.dataset.ball=sample.ball.x.toFixed(2)+','+sample.ball.y.toFixed(2);
    canvas.dataset.ballState=ball.state;
  };
  draw.dispose=()=>{observer?.disconnect();if(options.audio)silence()};
  draw.invalidate=invalidate;
  draw.observeFrame=ms=>{if(profile.observe(ms))invalidate()};
  return draw;
}

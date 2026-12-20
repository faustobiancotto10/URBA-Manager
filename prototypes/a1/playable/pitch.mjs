import {clubMedia} from './club-media.mjs';
import {playerVariation} from '../players/rugby-profile.mjs';

const W=736,H=452;
const base=5.9;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const difference=(a,b)=>Math.hypot(...rgb(a).map((channel,i)=>channel-rgb(b)[i]));
const skin=['#edb583','#c7895a','#986444','#75472f','#f0c498'];
const hair=['#282015','#382820','#43261e','#1a1d24','#583e27'];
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
function stripes(c,kit,left,top,width,height){
  const [primary,accent,pattern,trim]=kit;
  fill(c,primary,left,top,width,height);
  if(pattern.includes('hoops')||pattern==='sic'){
    for(let y=top+1;y<top+height;y+=3)fill(c,accent,left,y,width,1);
  }else if(pattern==='vertical'){
    for(let x=left+1;x<left+width;x+=3)fill(c,accent,x,top,1,height);
  }else if(pattern.includes('halves')||pattern==='quarters'||pattern==='lion-colors'){
    fill(c,accent,left+Math.ceil(width/2),top,Math.floor(width/2),height);
    if(pattern==='quarters'){fill(c,accent,left,top,Math.floor(width/2),3);fill(c,primary,left+Math.ceil(width/2),top,Math.floor(width/2),3);}
  }else if(pattern==='cuba-chevron'||pattern==='biei-topography'){
    const middle=left+Math.floor(width/2);
    for(let i=0;i<Math.ceil(width/2);i++){fill(c,accent,left+i,top+1+i,1,1);fill(c,accent,left+width-1-i,top+1+i,1,1);}
    fill(c,trim??accent,middle,top,1,1);
  }else if(pattern!=='solid'){
    fill(c,accent,left,top,width,1);
    fill(c,trim??accent,left,top+height-1,width,1);
  }
}
function makeProjection(camera){
  const unit=base*camera.zoom;
  return ({x,y})=>[Math.round(W*.5+(x-camera.x+(y-35)*.19)*unit),
    Math.round(H*.495+(y-camera.y)*unit*.86)];
}
function line(c,project,a,b,color,width=1,dashed=false){
  c.beginPath();
  c.strokeStyle=color;c.lineWidth=width;
  c.setLineDash(dashed?[6,5]:[]);
  c.moveTo(...project(a));c.lineTo(...project(b));c.stroke();
  c.setLineDash([]);
}
function polygon(c,points,color){
  c.fillStyle=color;c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));
  c.closePath();c.fill();
}
function field(c,project){
  fill(c,'#101f25',0,0,W,H);
  const rectangle=(left,right,color,top=0,bottom=70)=>polygon(c,
    [[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>project({x,y})),color);
  rectangle(-9,109,'#244946',-3,73);
  rectangle(-7,107,'#245648');
  for(let x=0;x<100;x+=10)rectangle(x,x+10,x%20===0?'#277155':'#247053');
  rectangle(-7,0,'#245c4f');rectangle(100,107,'#245c4f');
  for(let y=0;y<=70;y+=70)line(c,project,{x:-7,y},{x:107,y},'#e2efe7',1.5);
  for(const x of [-7,0,22,40,50,60,78,100,107]){
    line(c,project,{x,y:0},{x,y:70},'#d3ead9',x===0||x===100?1.5:1,
      [22,40,60,78].includes(x));
  }
  for(const y of [5,65])line(c,project,{x:0,y},{x:100,y},'#9fcdb6',1,true);
  c.fillStyle='#c6f1d8';c.textAlign='center';c.font='bold 11px monospace';
  for(const [x,label] of [[22,'22'],[50,'50'],[78,'22']]){
    const [sx,sy]=project({x,y:68});c.fillText(label,sx,sy);
  }
}
function posts(c,project,side){
  const x=side===0?0:100;
  const [a,b]=[32.2,37.8].map(y=>project({x,y}));
  c.strokeStyle='#09191b';c.lineWidth=5;c.beginPath();
  c.moveTo(a[0],a[1]+1);c.lineTo(a[0],a[1]-24);c.moveTo(b[0],b[1]+1);c.lineTo(b[0],b[1]-24);c.stroke();
  c.strokeStyle='#ecf4e9';c.lineWidth=2;c.beginPath();
  c.moveTo(a[0],a[1]);c.lineTo(a[0],a[1]-24);c.moveTo(b[0],b[1]);c.lineTo(b[0],b[1]-24);
  c.moveTo(a[0],a[1]-10);c.lineTo(b[0],b[1]-10);c.stroke();
}
function drawAthlete(c,project,runner,kit,pose,timing,direction,zoom){
  const [x,y]=project(runner);
  const role=Number(runner.key.split('-')[1]);
  const pattern=playerVariation(runner.key+'-'+runner.number);
  const broad=role<=3?11:role<=8?10:8,height=role===4||role===5?9:7;
  const twitch=pose==='GOOSE_STEP'?Math.max(0,1-Math.abs(timing-.45)*2.5)*5:
    pose==='LINEOUT'?Math.max(0,Math.sin(timing*3.1))*5:0;
  const step=pose==='RUN'?Math.round(Math.sin(timing)*2.5):pose==='KICK'||pose==='GOOSE_STEP'?3:
    pose==='PACE'?Math.round(Math.sin(timing*14)*3):0;
  c.save();c.translate(x,y);c.scale(zoom,zoom);
  fill(c,runner.active?'#edd789':'#122c2990',-broad*.62,-1,broad*1.24,3);
  if(runner.offside)fill(c,'#f4a983',-3,3,6,1);
  c.translate(0,-Math.round(twitch));
  if(pose==='DOWN'||pose==='TRY'){
    c.rotate(direction*.83);
    c.translate(0,4);
  }
  if(pose==='RUCK'||pose==='SCRUM'||pose==='TACKLE')c.rotate(direction*.32);
  const lean=Math.sin(Math.min(1,timing*1.3)*Math.PI);
  if(pose==='SIDE_STEP'||pose==='SWERVE')c.rotate(direction*lean*(pose==='SIDE_STEP'?.36:.18));
  if(pose==='BODY_FEINT'||pose==='DOUBLE_STEP')c.rotate(direction*Math.sin(timing*(pose==='DOUBLE_STEP'?12:8))*.32);
  const pants='#172532',boot='#0c151e',face=skin[pattern%skin.length],head=hair[(pattern>>>4)%hair.length];
  const left=-Math.floor(broad/2),torso=-height-9,leg=-8;
  fill(c,'#101b20',left-1,torso-1,broad+2,height+2);
  const arm=pose==='PASS'||pose==='RECEPTION'||pose==='DUMMY_PASS'?direction*4:pose==='RUCK'||pose==='TACKLE'?direction*2:0;
  fill(c,face,left-2+arm,torso+4,2,5);fill(c,face,left+broad+arm,torso+3,2,5);
  stripes(c,kit,left,torso,broad,height);
  fill(c,pants,left,torso+height,broad,4);
  for(const legSign of [-1,1]){
    const lx=legSign===1?1:-4,ly=leg+legSign*step;
    fill(c,face,lx,ly,3,4);fill(c,kit[1],lx,ly+3,3,3);
    fill(c,boot,lx+(legSign===1?direction:0),ly+6,4,2);
  }
  fill(c,'#142027',-4,torso-8,8,8);
  fill(c,face,-3,torso-7,6,6);
  fill(c,head,-3,torso-7,6,2);
  fill(c,face,direction>=0?2:-4,torso-4,2,2);
  c.textAlign='center';c.font='bold 7px monospace';c.fillStyle='#fff6da';
  c.strokeStyle='#1a2434';c.lineWidth=1.6;
  c.strokeText(String(runner.number),0,torso+6);c.fillText(String(runner.number),0,torso+6);
  c.restore();
}
export function bindPitch(root,report){
  const canvas=root.querySelector('.match-canvas');
  const c=canvas?.getContext('2d',{alpha:false});
  if(!c)return null;
  const kits=matchKits(report.teams);
  const cameras={x:50,y:35,zoom:1};
  const players=new Map();
  const idsByNumber=report.teams.map(team=>new Map([
    ...team.starters.map(p=>[p.position,p.playerId]),
    ...team.bench.map((p,i)=>[i+16,p.playerId])
  ]));
  let lastClock=null,priorEvent=null,priorView=null;
  return (sample,view='auto')=>{
    const frame=report.frames[sample.index],event=frame.events[0];
    const cut=lastClock===null||Math.abs(sample.clockMs-lastClock)>1000;
    const dt=cut?0:Math.max(0,(sample.clockMs-lastClock)/1000);
    const near=sample.dots.filter(p=>Math.hypot(p.x-sample.ball.x,p.y-sample.ball.y)<24);
    const focus=near.length?near.reduce((sum,p)=>sum+p.x,0)/near.length:sample.ball.x;
    const zoom=view==='full'?.91:1.38;
    const desiredX=view==='full'?50:clamp(sample.ball.x*.73+focus*.27,33,67);
    const mix=priorView!==view?1:cut?.95:.067;
    priorView=view;
    cameras.x+=(desiredX-cameras.x)*mix;
    cameras.zoom+=(zoom-cameras.zoom)*mix;
    lastClock=sample.clockMs;
    const project=makeProjection(cameras);
    field(c,project);
    posts(c,project,0);posts(c,project,1);
    if(sample.contest){
      const [x,y]=project(sample.contest);
      fill(c,'#dceaba60',x-12,y-3,24,6);
    }
    const drawable=sample.dots.map(runner=>{
      const [side,slot]=runner.key.split('-').map(Number);
      const key=runner.key+'-'+runner.number,prev=players.get(key);
      const moved=!cut&&dt>0&&prev?Math.hypot(prev.x-runner.x,prev.y-runner.y):0;
      const movePhase=(prev?.phase??slot*.55)+moved*2.2;
      const direction=!cut&&prev&&Math.abs(prev.x-runner.x)>.04?Math.sign(runner.x-prev.x):
        prev?.direction??((side===0)===(frame.period===1)?1:-1);
      players.set(key,{x:runner.x,y:runner.y,phase:movePhase,direction});
      const id=idsByNumber[side].get(runner.number),who=event.actorIds?.includes(id);
      const age=Math.max(0,(sample.clockMs-frame.clockMs)/1000);
      let pose=runner.hold==='down'?'DOWN':moved>.035?'RUN':'STAND';
      if(who&&age<.85){
        if(event.type==='PASS'||event.type==='OFFLOAD'||event.type==='SET_PIECE_FEED')pose=event.actorIds[0]===id?'PASS':'RECEPTION';
        if(['BOX_KICK','KICK','POSTS_KICK'].includes(event.type))pose='KICK';
        if(event.type==='TACKLE'||event.type==='RUCK'||event.type==='SCRUM'||event.type==='LINEOUT')pose=event.type;
        if(event.type==='SCORE'&&event.kind==='TRY')pose='TRY';
        if(event.type==='SKILL')pose=event.move;
      }
      return {runner,side,direction,pose,timing:pose==='RUN'?movePhase:age};
    });
    drawable.sort((a,b)=>a.runner.y-b.runner.y);
    for(const {runner,side,direction,pose,timing} of drawable)drawAthlete(c,project,runner,kits[side],pose,timing,direction,cameras.zoom*.98);
    const [x,y]=project(sample.ball),height=sample.ball.height;
    fill(c,'#1325268f',x-3,y,6,2);
    const z=Math.round(y-height*2.8);
    fill(c,'#26312e',x-5,z-2,10,4);
    fill(c,'#26312e',x-3,z-3,6,6);
    fill(c,'#f4b976',x-4,z-1,8,2);
    fill(c,'#f4b976',x-2,z-2,4,4);
    fill(c,'#fff0cf',x-2,z-1,5,1);
    if(canvas.dataset.players!==String(drawable.length))canvas.dataset.players=String(drawable.length);
    if(priorEvent!==sample.index){canvas.dataset.action=event.type;priorEvent=sample.index;}
    canvas.dataset.ball=sample.ball.x.toFixed(2)+','+sample.ball.y.toFixed(2);
  };
}

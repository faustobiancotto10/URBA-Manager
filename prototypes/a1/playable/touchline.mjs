import {buildAthlete,drawBody,poseAt,uniform} from './athlete.mjs';
import {reaction,temperament,phrase,pulse} from './body-language.mjs';
import {defaultCoach,coachColors} from '../club/identity.mjs';
import {clubMedia,directorFor,directorKey} from './club-media.mjs';

// Historical names only where a reference identifies the supporters.
// Otherwise display the club initials, never a guessed supporter group.
export const banners={
  'san-cirano':['LA GLORIOSA 36',3],sic:['BUENMOZOS DE BOULOGNE',1],
  casi:['LA N° 1',2],cuba:['LA 4B',1],'hindu-club':['LA 26',2],
  alumni:['LOS BORRACHOS DEL INGOAL',3],newman:['LA BARRA DEL TIMBAL',1],
  'belgrano-athletic':['LA 16',3],'buenos-aires-crc':['LOS BORRACHOS DEL LEÓN',2],
  'regatas-bella-vista':['REGATAS',1],'los-tilos':['LOS TILOS',3],
  'la-plata':['LA PLATA',2],'san-luis-2':['SAN LUIS',1],'atletico-del-rosario':['PLAZA',3]
};
export function touchline(report,kits,options){
  const gate=report.crowd,low=options.low;
  const sides=report.teams.map(({teamId},side)=>{
    const own=teamId===options.club;
    const [text,pattern]=banners[teamId.slice(5,-6)]??[clubMedia[teamId]?.short??'',1];
    const roles=options.staff?.roles??{};
    const other=directorFor(teamId)?.[3];
    const assistants=own?[...new Set(['fw','bk','def','line','pf','med','physio','video']
      .map(role=>roles[role]).filter(id=>Number.isInteger(id)&&id>=0))].map(id=>'staff:'+id):
      ['fw','bk','pf','med','physio'].map(role=>'staff:'+role+':'+teamId);
    if(!own&&other)assistants.unshift('staff:dt:'+other);
    const staff=[own?'staff:manager':directorKey(teamId),...assistants].map((id,i)=>{
      const p=temperament(id);
      const d=own&&!i?options.life?.director??defaultCoach:null;
      const model=buildAthlete(id,10,null,false,d);
      model.headgear='';model.tape=false;model.thigh=false;
      model.outfit=d?.outfit??(i?3:1);
      const [base,trim]=coachColors(d??{scheme:i?1:0},kits[side].base,kits[side].accent);
      const kit=uniform([base,trim,model.outfit===3?'sleeves':'solid']);
      kit.shorts='#182437';kit.socks='#233543';
      return {model,kit,p,id};
    });
    return {staff,text,pattern,side,own};
  });
  const end=100+(report.phaseModel?10:7);
  const people=supporters(gate,kits,end,low);
  const ratio=gate?.total?(gate.visitors/gate.total):0;
  const split=end-(end*2-100)*ratio;
  return (c,project,unit,W,H,beat,playing,period,tee,cut=null)=>{
    const sec=playing/1000;
    const levels=sides.map(({side})=>tee?.08:reaction(beat,playing,period,side).level);
    people(c,project,unit,W,H,sec,levels);
    for(const {side,text,pattern,staff} of sides){
      const feel=reaction(beat,playing,period,side);
      const level=tee?.08:feel.level;
      const kit=kits[side];
      const left=side?split:100-end;
      const width=(side?end:split-(end*2-100)*(gate?.other??0)/(gate?.total||1))-left;
      if(gate?.total&&width>1){
        const distant=unit<11||low;
        const count=low?1:Math.max(1,Math.floor(width/19));
        for(let i=0;i<count;i++){
          const x=cut===side&&Math.abs(left+width*(i+.5)/count-(side?61:41))<width/count*.5?
            (side?61:41):left+width*(i+.5)/count;
          const [u,v]=project({x,y:cut===side?-5.7:-4.35});
          if(u< -12*unit||u>W+12*unit||v<0||v>H+6*unit)continue;
          c.save();c.translate(u,v);c.scale(unit,unit);
          if(distant){
            // At full-field zoom draw a few whole flags. Avoid subpixel folds
            // and rotated glyphs for cloth that is under 20 pixels across.
            const dx=Math.sin(sec*2+i)*(.18+level*.54);
            c.fillStyle=kit.base;c.fillRect(-3,-1.18,6,1.25);
            c.fillStyle=kit.accent;c.fillRect(-3,-.82,6,.42);
            for(let n=-1;n<=1;n++){
              c.fillStyle='#ede9e1';c.fillRect(n*2.6+dx,-3.4,.14,2.14);
              c.fillStyle=kit.base;c.fillRect(n*2.6+dx,-3.4,1.77,1.37);
              c.fillStyle=kit.accent;c.fillRect(n*2.6+dx,-3.1,1.77,.38);
            }
            c.restore();continue;
          }
          const named=i===Math.floor(count/2)||count>4&&i===0||cut===side;
          const w=Math.min(named?14:8,width/count*.93);
          c.fillStyle=kit.base;c.fillRect(-w/2,-1.5,w,1.6);
          c.fillStyle=kit.accent;c.fillRect(-w/2,-1.6,w,.22);
          for(let n=0;n<pattern;n++)c.fillRect(-w/2+n*.37,-1.48,.21,1.5);
          c.font='900 1.07px sans-serif';c.textAlign='center';
          if(named){
            c.fillStyle=kit.bright?'#101f31':'white';c.fillText(text,.28,-.2,Math.max(.5,w-1.7));
          }else{
            c.fillStyle=kit.accent;
            for(let stripe=1;stripe<7;stripe+=2)c.fillRect(-w/2+stripe*w/7,-1.48,w/7,1.5);
          }
          const size=(gate.classic||gate.final?1.24:1)*Math.min(1,w/4)*(.6+.41*Math.abs(Math.sin(i+pattern)));
          for(let j=0;j<(low?1:1+(i+pattern)%3);j++){
            const phase=sec*(2.1+.14*i+.19*j)+i*4+j*2.6;
            const wave=Math.sin(phase)*(.18+level*.49);
            c.save();c.translate((j-1)*w*.3,-1.6);c.scale(size,size);
            c.rotate(wave*.42);c.fillStyle='#ebe5ce';c.fillRect(0,-3,.09,3);
            for(let k=0;k<6;k++){
              const y=-3+.19*Math.sin(k*.88+phase);
              c.fillStyle=pattern===3&&k%2?kit.accent:kit.base;c.fillRect(.35*k,y,.37,1.42);
              c.fillStyle=kit.accent;
              if(pattern!==3)c.fillRect(.35*k,y+.42,.37,pattern===2?.66:.29);
            }
            c.restore();
          }
          if(!low&&feel.mood>.49&&(gate.classic||gate.final||beat.late&&beat.tight)){
            for(let n=0;n<20;n++){
              c.fillStyle=n%2?kit.accent:'#f9f5d1';
              c.fillRect(Math.sin(n*58)*w*.45+.4*Math.sin(sec*5+n),-6+((sec*2+n*7)%4),.14,.27);
            }
          }
          c.restore();
        }
      }
      if(cut!=null&&side!==cut)continue;
      for(const [i,{model,kit:outfit,p,id}] of staff.entries()){
        const sub=beat.last?.type==='SUBSTITUTION'&&beat.last.side===side&&feel.age<4;
        const t=sec*(i?.49:.71)+side*3.9;
        const stride=(i>1?0:i?.44:1.25)*Math.cos(t);
        const x=i>1?(side?56.45:34.45)+(i-2)*1.32:(side?60:40)+(i?3.45:0)+(i?.8:1.8)*Math.sin(t);
        const [u,v]=project({x,y:i>1?-3.34:i?-2.28:-1.45});
        if(u< -unit||u>W+unit||v<0||v>H+unit*4)continue;
        const excited=feel.mood>.26,down=feel.mood<-.26;
        const kind=sub?'CLAP':excited?'PUMP':down?'HEAD':phrase(id,'bench',['DIRECT','CLAP','CROSS','SETTLE','CALL'],Math.floor(sec/6));
        const gesture=pulse(kind,sub||excited||down?feel.age-i*.24:(sec+i*2)%6,sub?3:2.44,p);
        const listen=i<2&&sec%16>12&&!excited&&!down;
        const pose=poseAt({model,gesture,heading:listen?(i?2.8:-.27):Math.PI/2-stride*.4,speed:Math.abs(stride),
          stride:i>1?0:Math.sin(t)*1.65,carrier:false,action:'RUN',age:sec});
        const scale=unit*(i>1?.056:.078);
        c.save();c.translate(u,v);c.scale(scale,scale);
        c.fillStyle='#07152469';c.beginPath();c.ellipse(-3,0,10,3,0,0,Math.PI*2);c.fill();
        drawBody(c,pose,model,outfit,null,false,scale<.65);c.restore();
      }
    }
  };
}

// A few rows in metres. The distant cached crowd stays available in
// battery mode. Seat identities survive camera cuts, scoring and replay.
function supporters(gate,kits,end,low){
  if(!gate?.total)return ()=>{};
  let seed=gate.total+197;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const density=Math.min(1,Math.sqrt(gate.total/(gate.capacity??3600)));
  const blocks=[];
  for(const edge of [-1,1]){
    for(let row=0;row<5;row++){
      const y=edge<0?-9.5+row*.99:75.5+row*.99;
      for(let start=100-end;start<end;start+=9){
        const group=[];
        for(let i=0;i<11;i++){
          const x=start+.37+i*.81+(row%2)*.24;
          if(x>end||Math.abs(x%18)<.65)continue;
          const index=(x+end-100)/(2*end-100)*gate.total;
          const side=index<gate.local?0:index>=gate.total-gate.visitors?1:2;
          const band=row===2&&side!==2&&i%4===1&&density>.23;
          if(roll()>density&&!band)continue;
          const shirt=roll()<.76&&side<2?kits[side]:null;
          const base=shirt?.base??['#315377','#b0b1a0','#35445b','#ac5042'][i%4];
          group.push({x,side,base,trim:shirt?.accent??'#94a5ad',
            hair:['#291f1f','#805034','#35292c','#503320'][Math.floor(roll()*4)],
            skin:['#deb08c','#f9d1ac','#bf835c','#965d44'][Math.floor(roll()*4)],
            phase:roll()*6.28,style:Math.floor(roll()*5),
            prop:band?(i===1?'horn':i===5?'drum':'snare'):null});
        }
        if(group.length)blocks.push({start,group,y,edge});
      }
    }
  }
  return (c,project,unit,W,H,sec,levels)=>{
    if(low||unit<6)return;
    const detail=unit>14,t=Math.floor(sec*(detail?22:12))/(detail?22:12);
    for(const {start,group,y,edge} of blocks){
      const [sx,sy]=project({x:start+4.5,y});
      if(sx< -6*unit||sx>W+6*unit||sy< -2*unit||sy>H+3*unit)continue;
      // Cover the cached row only inside this visible block.
      const [left,top]=project({x:start,y:y-.67});
      const [right,bottom]=project({x:Math.min(end,start+9),y:y+.57});
      c.fillStyle='#274144';c.fillRect(left,top,right-left,bottom-top);
      c.fillStyle='#506564';c.fillRect(left,bottom-unit*.09,right-left,unit*.09);
      for(const f of group){
        const [x0,y0]=project({x:f.x,y});
        if(x0< -unit||x0>W+unit)continue;
        const a=levels[f.side]??.13;
        const pulse=t*(5.6+f.style*.18)+f.phase+f.x*.12;
        const lift=Math.max(0,Math.sin(pulse));
        const jump=lift*lift*a*(f.prop?.12:.41);
        const wave=Math.cos(pulse*.5)*.07;
        const x=x0+wave*unit,y1=y0-jump*unit;
        if(!detail){
          c.fillStyle=f.base;c.fillRect(x-unit*.31,y1-unit*.51,unit*.62,unit*.76);
          c.fillStyle=f.skin;c.fillRect(x-unit*.18,y1-unit*.83,unit*.36,unit*.34);
          c.fillStyle=f.hair;c.fillRect(x-unit*.2,y1-unit*.91,unit*.4,unit*.12);
          continue;
        }
        c.save();c.translate(x,y1);c.scale(unit,unit);
        const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
        const dot=(color,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,6.284);c.fillStyle=color;c.fill()};
        const line=(color,x,y,u,v,w)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()};
        c.lineCap='round';
        rect('#142436',-.24,.02,.47,.25);
        rect(f.base,-.26,-.54,.52,.66);
        rect(f.trim,-.26,-.44,.52,f.style===2?.28:.095);
        if(f.style===4)rect(f.trim,-.26,-.23,.52,.08);
        dot(f.skin,0,-.7,.207);
        dot(f.hair,-.015,-.814,.164);
        rect(f.skin,-.16,-.77,.32,.167);
        if(f.style===1){rect(f.trim,-.22,-.87,.43,.13);rect(f.base,-.26,-.78,.53,.05)}
        if(unit>25){
          for(const s of [-1,1])dot('#322426',s*.082,-.697,.025);
          rect('#722f26',-.05,-.594,.1,.027+a*.052);
        }
        for(const s of [-1,1]){
          const up=a>.45||f.style===3,clap=f.style%2===0&&!up;
          const dx=s*(f.prop?.2:up?.34:clap?.045+.16*lift:.29);
          const dy=f.prop==='horn'?-.54:f.prop?-.18-.16*Math.sin(pulse*2+s):
            up?-.81-a*.4*lift:clap?-.35:-.04-.32*a*lift;
          const elbow=s*.32,h=(dy-.36)*.5+.09;
          line(f.base,s*.19,-.46,elbow,h,.16);line(f.skin,elbow,h,dx,dy,.094);
          if(f.prop&&f.prop!=='horn')line('#ffedd0',dx,dy,dx*.4,dy+.12,.042);
        }
        if(f.prop==='horn'){
          line('#eba634',0,-.58,.45,-.5,.077);line('#f7c65c',.12,-.51,.36,-.43,.06);
          dot('#f7ca5e',.47,-.5,.14);dot('#884118',.5,-.5,.08);
        }else if(f.prop){
          const big=f.prop==='drum';
          dot('#172337',0,-.04,big?.32:.255);
          dot(big?'#f4ead6':'#bdc6ca',0,-.04,big?.27:.22);
          dot(f.trim,0,-.04,.115);
        }
        c.restore();
      }
    }
  };
}

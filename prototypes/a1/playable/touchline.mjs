import {terraceTime,sectorPulse} from './ambience.mjs';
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
  const terraces=[];
  const ratio=gate?.total?(gate.visitors/gate.total):0;
  const split=end-(end*2-100)*ratio;
  return (c,project,unit,W,H,beat,playing,period,tee,cut=null,stands=null)=>{
    const sec=terraceTime(playing/1000,options.audio&&report.running&&!report.review);
    if(stands!==null){
      const {text,pattern}=sides[stands];
      terraces[stands]??=standShot(gate,kits,stands,text,pattern);
      const age=report.celebration.stand-report.celebration.remaining;
      const scene=report.celebration;
      const mode=beat.last?.motion??'clap';
      return terraces[stands](c,W,H,age,beat.tries,mode,scene.tryScored||beat.last?.comeback);
    }
    const feelings=sides.map(({side})=>reaction(beat,playing,period,side));
    const levels=feelings.map(({level},side)=>report.celebration?(report.celebration.side===side?1:.04):tee?.08:level);
    people(c,project,unit,W,H,options.reduced?0:sec,levels,feelings,options.reduced);
    for(const {side,text,pattern,staff} of sides){
      const feel=feelings[side];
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
          if(w>6&&named&&gate.total>100)rail(c,kit,w,options.reduced?0:sec,feel.motion,-1.6);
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
function supporters(gate,kits,end,low,close=false){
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
          if(x>end||!close&&Math.abs(x%18)<.65)continue;
          const index=(x+end-100)/(2*end-100)*gate.total;
          const side=index<gate.local?0:index>=gate.total-gate.visitors?1:2;
          const band=row===(close?4:2)&&side!==2&&i%4===1&&density>.23;
          if(roll()>density&&!band)continue;
          const shirt=roll()<(close?.91:.76)&&side<2?kits[side]:null;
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
  return (c,project,unit,W,H,sec,levels,feelings,reduced=false,closeMode=null)=>{
    if(low||unit<6)return;
    const detail=unit>14,t=close?sec:Math.floor(sec*(detail?22:12))/(detail?22:12);
    const rhythm=[sectorPulse(t,0),sectorPulse(t,1)];
    for(const {start,group,y,edge} of blocks){
      if(close&&edge>0)continue;
      const [sx,sy]=project({x:start+4.5,y});
      if(sx< -6*unit||sx>W+6*unit||sy< -2*unit||sy>H+3*unit)continue;
      // Cover the cached row only inside this visible block.
      const [left,top]=project({x:start,y:y-.67});
      const [right,bottom]=project({x:Math.min(end,start+9),y:y+.57});
      if(!close){
        c.fillStyle='#274144';c.fillRect(left,top,right-left,bottom-top);
        c.fillStyle='#506564';c.fillRect(left,bottom-unit*.09,right-left,unit*.09);
      }
      for(const f of group){
        const [x0,y0]=project({x:f.x,y});
        if(x0< -unit||x0>W+unit)continue;
        const rhythmSide=rhythm[f.side];
        const a=(levels[f.side]??.13)*(!close&&rhythmSide?.rest?.58:1);
        const feel=feelings?.[f.side];
        const active=feel?.energy>.21&&feel.cue;
        const mode=closeMode||(active&&feel.motion);
        const erupt=!!mode;
        const arms=mode==='arms',leap=mode==='jump',surge=mode==='wave';
        const joined=!reduced&&rhythmSide&&(erupt||rhythmSide.call||a>.45)&&(erupt||f.style!==0);
        const chant=joined&&!f.prop&&a>.14;
        const overhead=chant&&(mode==='clap'||surge&&f.style===2||leap&&f.style===0);
        const sweep=chant&&!overhead&&(!erupt||arms||surge&&f.style===3);
        // Jump as one end with a slight stagger. The 50:22 travels through rows.
        const delay=(leap?.016:.035)*f.phase+(surge?.14:.01)*f.x+(surge?.21:.015)*y;
        const swing=.5+.5*Math.cos(2*Math.PI*((rhythmSide?.beat??t)-delay));
        const pulse=joined?(rhythmSide.beat*(erupt?1.82:1)-delay)*Math.PI:
          t*(5.6+f.style*.18)+f.phase+f.x*.12;
        const step=(pulse/Math.PI%2+2)%2;
        const lift=joined?Math.max(0,1-((step-.82)/.74)**2):Math.max(0,Math.sin(pulse))**2;
        const jump=reduced?0:lift*a*(f.prop?.075:arms?.04:leap?.58:surge?.4:overhead?.10:joined?.23:.11);
        const wave=reduced?0:Math.cos(pulse*.5)*(surge?.14:arms?.11:.055);
        const x=x0+wave*unit,y1=y0-jump*unit;
        if(!detail){
          if(chant){
            c.fillStyle=f.skin;
            for(const d of [-1,1]){
              const reach=overhead?.08+.22*swing:.33;
              const h=.24+.61*(erupt&&!sweep?.7+.3*lift:swing);
              c.fillRect(x+(d*reach-.055)*unit,y1-unit*(.42+h),.11*unit,h*unit);
            }
          }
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
        if(close)for(const d of [-1,1]){
          const knee=d*(.16+(leap||surge?.085:.02)*(1-lift));
          line('#253049',d*.13,0,knee,.34,.215);
          line('#152239',knee,.34,d*.16,.64-(leap||surge?.085*lift:0),.185);
        }
        rect('#142436',-.24,.02,.47,.25);
        rect(f.base,-.26,-.54,.52,.66);
        rect(f.trim,-.26,-.44,.52,f.style===2?.28:.095);
        if(f.style===4)rect(f.trim,-.26,-.23,.52,.08);
        dot(f.skin,0,-.7,.207);
        dot(f.hair,-.015,-.814,.164);
        rect(f.skin,-.16,-.77,.32,.167);
        if(close){
          if(f.style===2)for(const d of [-1,1])dot(f.hair,.12*d,-.812,.099);
          if(f.style===3)rect(f.hair,-.16,-.909,.32,.108);
          if(f.style===4)for(const d of [-1,1])rect(f.trim,.11*d-.037,-.645,.074,.028);
        }
        if(f.style===1){rect(f.trim,-.22,-.87,.43,.13);rect(f.base,-.26,-.78,.53,.05)}
        if(unit>25){
          for(const s of [-1,1])dot('#322426',s*.082,-.697,.025);
          rect('#722f26',-.05,-.594,.1,.027+a*.052);
        }
        for(const s of [-1,1]){
          const up=a>.45||f.style===3;
          const clap=overhead||!erupt&&!sweep&&f.style%2===0&&!f.prop;
          const strike=1-Math.cos((rhythmSide?.beat??t)*Math.PI*(f.prop==='snare'?2:1)+
            (s>0?Math.PI:0));
          const scarf=close&&!f.prop&&f.style===4;
          // A single pumping arm, alternating arms or both in unison.
          const reach=arms&&s<0&&f.style<2?(f.style===0?.04:1-swing):swing;
          const dx=s*(f.prop?.2:scarf?.399:clap?.046+.25*swing:sweep?.39-.19*reach:up?.36:.29);
          const dy=scarf?-1.07-.095*lift:f.prop==='horn'?-.54:f.prop?-.22-.115*strike:
            sweep?-.39-.91*reach:clap?overhead||up&&f.style===2?-1.13-.1*lift:-.33:up?-.81-a*.4*lift:-.04-.32*a*lift;
          const elbow=s*(sweep?.40-.09*reach:.32),h=sweep?-.26-.59*reach:dy< -1?-.8:(dy-.36)*.5+.09;
          line(f.base,s*.19,-.46,elbow,h,.16);line(f.skin,elbow,h,dx,dy,.094);
          if(close)dot(f.skin,dx,dy,.063);
          if(f.prop&&f.prop!=='horn')line('#ffedd0',dx,dy,dx*.4,dy+.16-.14*strike,.042);
        }
        if(close&&!f.prop&&f.style===4){
          const top=-1.11-.095*lift;
          rect(f.trim,-.44,top,.88,.135);
          for(let j=0;j<4;j++)rect(f.base,-.42+j*.22,top,.105,.135);
          rect(f.trim,-.44,top,.064,.26);rect(f.trim,.376,top,.064,.26);
        }
        if(f.prop==='horn'){
          line('#eba634',0,-.58,.45,-.5,.077);line('#f7c65c',.12,-.51,.36,-.43,.06);
          dot('#f7ca5e',.47,-.5,.14);dot('#884118',.5,-.5,.08);
        }else if(f.prop){
          const big=f.prop==='drum';
          dot('#172337',0,-.04,big?.32:.255);
          dot(big?'#f4ead6':'#bdc6ca',0,-.04,big?.27:.22);
          dot(f.trim,0,-.04,.115);
          if(close){
            c.strokeStyle=f.base;c.lineWidth=.025;c.beginPath();c.arc(0,-.04,big?.22:.17,0,6.284);c.stroke();
          }
        }
        c.restore();
      }
    }
  };
}

// Reverse angle after a score or 50:22. Frame the scoring section only, using the same
// clothes and animation as the touchline. No footage is embedded.
function standShot(gate,kits,side,text,pattern){
  if(!gate?.total)return;
  const number=side?gate.visitors:gate.local,kit=kits[side];
  const crowd=supporters({total:number,local:side?0:number,visitors:side?number:0,capacity:Math.min(430,gate.capacity??430)},kits,100,false,true);
  const ink=kit.bright?'#102032':'#fff';
  return (c,W,H,age,tries,mode,celebrate)=>{
    const t=age+tries*.83;
    const u=H/(6.55-.27*Math.min(1,age/2));
    const focus=48.5+Math.sin(t*.74)*.29;
    const camera=p=>[W*.5+(p.x-focus)*u,H*.767+(p.y+5.54)*u*.76];
    c.save();
    const shade=c.createLinearGradient(0,0,0,H);
    shade.addColorStop(0,'#111d2a');shade.addColorStop(1,'#445260');
    c.fillStyle=shade;c.fillRect(0,0,W,H);
    for(let y=0;y<6;y++){
      c.fillStyle='#182534';c.fillRect(0,H*.23+y*u*.75,W,u*.15);
    }
    const energy=mode==='jump'?1:mode==='wave'?.91:mode==='clap'?.72:.66;
    crowd(c,camera,u,W,H,t,[energy,energy],null,false,mode);
    // Streamers drift in front of the scoring end, in the same club colours.
    if(celebrate&&mode!=='arms')for(let i=0;i<64;i++){
      const x=W*((i*.618+tries*.27)%1)+Math.sin(t*4+i)*17;
      const y=H*((i*.387%1)*.63-.54+age*(.29+(i%5)*.065));
      c.fillStyle=[kit.base,kit.accent,'#fbf5e1'][i%3];
      c.fillRect(x,y,4+3*Math.cos(t*12+i),4);
    }
    c.translate(W*.5,H*.82);c.scale(u,u);
    const span=W/u;
    // Small alternating panels turn around the shaft, like a club umbrella.
    for(const d of [-1,1]){
      c.save();c.translate(d*span*.28,-3.85+.14*Math.sin(t*5+d));c.rotate(.15*Math.sin(t*3+d));
      c.fillStyle='#d8e0e4';c.fillRect(-.035,-.19,.07,1.12);
      for(let i=-4;i<4;i++){
        const edge=k=>1.31*Math.sin((k+.45*Math.sin(t*3+d))*Math.PI/8);
        const x=edge(i),z=edge(i+1);
        c.beginPath();c.moveTo(0,-.83);
        c.quadraticCurveTo(x*.78,-.67,x,0);
        c.quadraticCurveTo((x+z)*.5,.19,z,0);
        c.quadraticCurveTo(z*.78,-.67,0,-.83);
        c.fillStyle=i%2?kit.base:kit.accent;c.fill();
      }
      c.restore();
    }
    // Flexing flags at the edges keep the front row and drums unobstructed.
    for(const d of [-1,1]){
      c.save();c.translate(d*span*.45,.02);c.scale(-d,1);
      c.rotate(.24*Math.sin(t*2.8+d));
      c.fillStyle='#dfdfdd';c.fillRect(-.04,-4.36,.08,4.7);
      const edge=x=>-4.36+.24*Math.sin(t*5.2-x*2+d)*x/3;
      const stripe=(color,offset,height)=>{
        c.beginPath();c.moveTo(0,edge(0)+offset);
        for(let i=1;i<=32;i++)c.lineTo(i/10,edge(i/10)+offset);
        for(let i=32;i>=0;i--)c.lineTo(i/10,edge(i/10)+offset+height);
        c.closePath();c.fillStyle=color;c.fill();
      };
      stripe(kit.base,0,1.86);
      stripe(kit.accent,pattern===1?.49:.95,pattern===1?.72:.91);
      const folds=c.createLinearGradient(0,0,3.2,0);
      for(let i=0;i<=12;i++)folds.addColorStop(i/12,'rgba(2,8,25,'+(.13+.11*Math.cos(t*5.2-i*.54+d))+')');
      stripe(folds,0,1.86);
      c.restore();
    }
    if(number>=28)rail(c,kit,span,t,mode);
    c.fillStyle='#0c151f';c.fillRect(-span/2,0,span,1.4);
    c.fillStyle=kit.base;c.fillRect(-span/2,.04,span,1.12);
    c.fillStyle=kit.accent;c.fillRect(-span/2,.04,span,.09);c.fillRect(-span/2,1.02,span,.09);
    c.fillStyle=ink;c.font='900 .79px sans-serif';c.textAlign='center';c.fillText(text,0,.86,span*.8);
    c.restore();
  };
}

// The ribbon passes over the rows to a knot at the rail. The leading hand
// follows the fabric, while the other arm conducts the section behind it.
function rail(c,kit,span,t,mode,top=0){
  c.save();c.translate(0,top);c.lineCap='round';
  const stroke=(color,width,...p)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.stroke();
  };
  const oval=(color,x,y,w,h)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  };
  const trim=kit.base===kit.accent?'#fbf5e1':kit.accent;
  stroke('#182332',.12,-span*.5,-.04,span*.5,-.04);
  stroke('#bac4c0',.048,-span*.5,-.07,span*.5,-.07);
  for(const d of [-1,1]){
    c.save();c.translate(d*span*.235,0);c.scale(d,1);
    const phase=t*(mode==='jump'?11.4:mode==='arms'?9.2:8.6)+.58*d;
    const beat=.5+.5*Math.cos(phase);
    const pull=.055*Math.sin(phase);
    const band=x=>.19*x+.054*x*x+pull*Math.sin(x*.97);
    for(const [color,width] of [['#102339',.26],[kit.base,.22],[trim,.084]]){
      c.beginPath();c.moveTo(0,0);
      for(let i=1;i<=28;i++)c.lineTo(band(i*.168),-i*.168);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    // Two different shirts, backs to the field, feet braced on the rail.
    const shirt=d===1?kit.base:'#f5f2e7',stripe=d===1?trim:kit.base;
    const skin=d===1?'#d69a6c':'#b87b59';
    const hip=-.28+.46*pull,waist=-.63-.12*beat;
    const x=hip-.19+.155*beat,y=waist-.61;
    for(const s of [-1,1]){
      const foot=-.28+s*.24,knee=hip+s*.21;
      stroke(skin,.17,foot,-.12,knee,waist+.37);
      stroke('#202c40',.245,knee,waist+.32,hip+s*.13,waist);
      stroke('#ece6dc',.11,foot-.068,-.12,foot+.068,-.12);
    }
    stroke('#152335',.57,hip,waist,x,y+.06);
    stroke(shirt,.535,hip,waist,x,y+.06);
    stroke(stripe,.09,x-.24,y+.17,x+.24,y+.17);
    stroke(stripe,.055,hip-.22,waist+.02,hip+.23,waist+.02);
    oval(skin,x,y-.12,.177,.202);
    oval('#302427',x,y-.18,.195,.192);
    if(d>0)stroke(trim,.065,x-.18,y-.23,x+.18,y-.23);
    const grip=1.54+.045*beat;
    stroke(shirt,.19,x+.18,y,x+.49,y-.09);
    stroke(skin,.115,x+.49,y-.09,band(grip),-grip);
    oval(skin,band(grip),-grip,.084,.085);
    const elbow=x-.43,ey=y-.07-.28*beat;
    const hand=x-.59+.28*beat,hy=ey-.12-.25*beat;
    stroke(shirt,.19,x-.18,y,elbow,ey);
    stroke(skin,.117,elbow,ey,hand,hy);
    oval(skin,hand,hy,.073,.099);
    oval(trim,0,-.08,.15,.09);
    c.restore();
  }
  c.restore();
}

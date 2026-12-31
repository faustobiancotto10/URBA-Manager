import {buildAthlete,drawBody,poseAt,uniform} from './athlete.mjs';
import {reaction,temperament,phrase,pulse} from './body-language.mjs';
import {defaultCoach,coachColors} from '../club/identity.mjs';
import {clubMedia} from './club-media.mjs';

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
    const staff=[own?'staff:manager':'staff:'+teamId,own&&options.assistant!=null?'staff:'+options.assistant:'staff:assistant:'+teamId].map((id,i)=>{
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
  const ratio=gate?.total?(gate.visitors/gate.total):0;
  const split=end-(end*2-100)*ratio;
  return (c,project,unit,W,H,beat,playing,period,tee,cut=null)=>{
    const sec=playing/1000;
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
          const x=left+width*(i+.5)/count;
          const [u,v]=project({x,y:-4.35});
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
          const named=i===Math.floor(count/2)||count>4&&i===0;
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
            if(!low&&level>.23){
              c.strokeStyle=j%2?kit.accent:'#e7cba7';c.lineWidth=.105;c.beginPath();
              for(let n=-3;n<4;n++){
                const dx=(j-1)*w*.29+n*.35,dy=-1.82-level*Math.abs(Math.cos(phase+n))*.92;
                c.moveTo(dx-.22,dy);c.lineTo(dx,-1.62);c.lineTo(dx+.23,dy);
              }
              c.stroke();
            }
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
        const stride=(i?.44:1.25)*Math.cos(t);
        const x=(side?60:40)+(i?2.8:0)+(i?.8:1.8)*Math.sin(t);
        const [u,v]=project({x,y:i?-2.28:-1.45});
        if(u< -unit||u>W+unit||v<0||v>H+unit*4)continue;
        const excited=feel.mood>.26,down=feel.mood<-.26;
        const kind=sub?'CLAP':excited?'PUMP':down?'HEAD':phrase(id,'bench',['DIRECT','CLAP','CROSS','SETTLE','CALL'],Math.floor(sec/6));
        const gesture=pulse(kind,sub||excited||down?feel.age-i*.24:(sec+i*2)%6,sub?3:2.44,p);
        const listen=sec%16>12&&!excited&&!down;
        const pose=poseAt({model,gesture,heading:listen?(i?2.8:-.27):Math.PI/2-stride*.4,speed:Math.abs(stride),
          stride:Math.sin(t)*1.65,carrier:false,action:'RUN',age:sec});
        const scale=unit*.078;
        c.save();c.translate(u,v);c.scale(scale,scale);
        c.fillStyle='#07152469';c.beginPath();c.ellipse(-3,0,10,3,0,0,Math.PI*2);c.fill();
        drawBody(c,pose,model,outfit,null,false,scale<.65);c.restore();
      }
    }
  };
}

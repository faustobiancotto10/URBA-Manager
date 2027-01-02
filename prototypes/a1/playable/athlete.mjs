import {strideAt,cycle} from '../match/stride.mjs';
import {playerVariation,buildTraits,playerStyle} from '../players/rugby-profile.mjs';

import {identity,palette} from '../club/identity.mjs';
const ink='#11252a';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const blend=(a,b,t)=>a+(b-a)*t;
const dye=(hex,amount)=>{
  const n=parseInt(hex.slice(1),16);
  return '#'+[16,8,0].map(shift=>clamp(((n>>shift)&255)+amount,0,255).toString(16).padStart(2,'0')).join('');
};

export function uniform(kit){
  const [base,accent,pattern,trim=accent]=kit;
  const bright=parseInt(base.slice(1,3),16)*.3+parseInt(base.slice(3,5),16)*.6+parseInt(base.slice(5),16)*.1>165;
  return {base,accent,pattern,trim,bright,light:dye(base,32),shade:dye(base,-34),
    shorts:bright?'#172a42':'#edf0e8',socks:pattern==='solid'?base:accent};
}
export function buildAthlete(id,position,code=null,varied=false,director=null,faceOverride=null){
  const seed=playerVariation(id);
  const build=buildTraits(id,position,varied);
  const power=clamp((build.width-.93)*2.55,0,1);
  const quick=code==null?.5:(code&3)/3;
  const fast=code==null?.5:(code>>2&3)/3;
  const agile=code==null?.5:(code>>4&3)/3;
  const style=playerStyle(id,null,position);
  const rhythm=code==null?null:{power,quick,fast,agile,
    stride:clamp(1+.17*(fast-.5)-.11*(agile-.5)-.06*power+(1-style.cadence)*.48,.8,1.21),
    lift:.73+.33*quick+.29*fast-.17*power,
    drive:.78+.33*quick+.21*power,
    sway:.5+.63*power+.35*agile};
  const d=identity(id,director?0:position,director,faceOverride),face=palette.skin[d.skin];
  return {...d,face,shadow:dye(face,-38),hair:palette.hair[d.hair],eyes:palette.eyes[d.eyes],
    style,rhythm,idle:seed%997,...build};
}

// Contacts live in pitch metres, independent of zoom and of the rotation of the camera.
// The swing leg alone can change its landing point. A seek discards contact history.
export function plantFeet(prior,x,y,angle,dt,model,seed=0,fatigue=0){
  const dx=x-(prior?.x??x),dy=y-(prior?.y??y);
  const d=Math.hypot(dx,dy);
  if(prior&&dt===0&&!d)return prior;
  const c=Math.cos(angle),s=Math.sin(angle);
  const speed=Math.min(10,d/(dt||1));
  const vx=speed*dx/(d||1),vy=speed*dy/(d||1);
  const prevVx=prior?.vx??vx,prevVy=prior?.vy??vy;
  const dvx=vx-prevVx,dvy=vy-prevVy;
  const brakeForce=dt>0?clamp((Math.hypot(prevVx,prevVy)-speed)/(dt*8),0,1):0;
  const turnDelta=prior?Math.abs(Math.atan2(Math.sin(angle-prior.angle),Math.cos(angle-prior.angle))):0;
  const cutting=turnDelta>.22||brakeForce>.35;
  const across=Math.abs(vy*c-vx*s),back=vx*c+vy*s<-.25;
  const diagBack=back&&across>.25;
  const sprint=clamp((speed-1.35)/5.8,0,1);
  const rhythm=model.rhythm;
  const length=rhythm?1+sprint*(rhythm.stride-1)-.09*fatigue:1;
  const cycle=model.stride*length*(1.15+.36*speed)*(diagBack?.72:back?.79:1-.21*across/(speed||1));
  const duty=.61-.30*Math.sqrt(sprint)+(rhythm?.power??0)*.045+fatigue*.055;
  const phase=(((prior&&!prior.moving&&speed>.1)?(seed<.5?0:.5)+duty*.5:prior?.phase??seed)+d/cycle)%1;
  const feet=[-1,1].map((sign,i)=>{
    const q=(phase+i*.5)%1,old=prior?.feet[i];
    const half=duty*cycle*.5;
    const width=sign*(.165*model.width+.04*across/(speed||1)+(diagBack?.045:0));
    const baseX=x-s*width,baseY=y+c*width;
    const contact=q<duty;
    const locked=old&&old.contact&&contact&&q>=old.q&&dt<.23&&turnDelta<.45&&Math.hypot(old.x-x,old.y-y)<.87;
    if(locked)return {...old,q};
    const swing=clamp((q-duty)/(1-duty),0,1);
    const reach=contact?half-q*cycle:half;
    const cutX=cutting&&!contact?clamp(dvx*.02,-.12,.12):0;
    const cutY=cutting&&!contact?clamp(dvy*.02,-.12,.12):0;
    const targetX=baseX+reach*vx/(speed||1)+cutX,targetY=baseY+reach*vy/(speed||1)+cutY;
    if(contact||speed<.08)return {x:targetX,y:targetY,z:0,q,contact};
    const arc=Math.sin(Math.PI*swing);
    const ease=1-(1-swing)**2;
    // At high replay rates an entire stance can fall between two samples.
    // Reconstruct the last toe-off instead of dragging an old world anchor.
    const contiguous=old&&dt>0&&dt<.19&&d<cycle*.34&&old.q<=q&&turnDelta<.65;
    const sx=old?.startX??old?.x,sy=old?.startY??old?.y;
    const reuse=contiguous&&Math.hypot(sx-baseX,sy-baseY)<1.13;
    const startX=reuse?sx:baseX-half*vx/(speed||1);
    const startY=reuse?sy:baseY-half*vy/(speed||1);
    return {startX,startY,q,contact,
      x:blend(startX,targetX,ease)-arc*vx*.034,
      y:blend(startY,targetY,ease)-arc*vy*.034,
      z:arc*(.11+.39*sprint)*(rhythm?.lift??1)*(1-.27*fatigue)*(1.2-.45*swing)*Math.min(speed,1)};
  });
  return {x,y,vx,vy,moving:speed>.1,feet,phase,back,across,sprint,duty,angle};
}

function solveLeg(point,steps,i,pelvis,model){
  const foot=steps.feet[i],dx=foot.x-steps.x,dy=foot.y-steps.y;
  const c=Math.cos(steps.angle),s=Math.sin(steps.angle);
  const scale=12.82*Math.min(1,model.height/(Math.hypot(dx,dy)||1));
  const along=(dx*c+dy*s)*scale,side=(dy*c-dx*s)*scale;
  const ankle=1.35+foot.z*12.82;
  const drop=Math.max(1,(pelvis-ankle)*model.height);
  const maxReach=15.18*model.height;
  const rawLength=Math.hypot(along,drop)||1;
  const length=Math.min(rawLength,maxReach);
  const bend=Math.sqrt(Math.max(0,(7.62*model.height)**2-length*length*.25));
  const kneeForward=Math.max(along*.5+bend*drop/rawLength,along*.5+1.1);
  const knee=point(kneeForward,(side+(i?1:-1)*2.1*model.width)*.5,
    pelvis-(drop*.5-bend*along/rawLength)/model.height);
  return {knee,toe:point(along,side,ankle)};
}

// Joint coordinates are relative to the pelvis: forward, lateral, height.
// Turning rotates a body's local axes before projecting them onto the pitch.
export function poseAt({stretch=null,throwPhase=null,liftPhase=null,gesture=null,heading,speed,stride,action,age,carrier,model,sidePass=0,brake=0,driveOff=0,tuck=0,shield=0,slide=0,steps=null,bank=0,lower=null,offer=0,signal=null,slot=0,braceMix=null,catchHeight=1,catchSide=0,offloadReady=0,offloadHands=2,skillDir=1,skillAge=null,scoop=0,power=false,counter=false,atBoot=null,foot=1,impact=null,fend=0,bump=false,recoil=0,air=0,tap=0,finish=null,effort=0,chase=0,fatigue=0,recover=0,support=0}){
  const forward=Math.cos(heading),lateral=Math.sin(heading);
  const run=clamp(speed/7,0,1);
  const stStyle=model.style??{cadence:1,upright:0,armSwing:1};
  const t=clamp(age,0,1),st=clamp(skillAge??age,0,1),pulse=Math.sin(t*Math.PI);
  const dir=skillDir<0?-1:1;
  const miss=action==='MISS'||action==='CLIP';
  const isOffload=action==='OFFLOAD';
  const fall=action==='DOWN'||action==='TRY'||action==='FALL';
  const ground=lower??(action==='FALL'?clamp(t*3.6,0,1):action==='DOWN'?1:action==='TRY'?clamp(t*2.8,0,1):0);
  const maul=action==='MAUL',wrap=action==='WRAP'||action==='TACKLE',bind=action==='SCRUM',lift=action==='LIFT';
  const brace=miss||['RUCK','SCRUM','TACKLE','WRAP','MAUL'].includes(action);
  const braceAmt=braceMix??(brace?1:0);
  const drive=bind?Math.sin(age*3+slot*.3)*.74:brace?Math.sin(age*9)*Math.min(.72,speed*.34):0;
  const settle=wrap?clamp(t*2,0,1):0;
  const isSide=['SIDE_STEP','IN_OUT','OUT_IN'].includes(action),isDouble=action==='DOUBLE_STEP',isGoose=action==='GOOSE_STEP';
  const isFeint=action==='BODY_FEINT',isStopGo=action==='STOP_GO',isPace=action==='PACE'||isStopGo,isWrong=action==='WRONG';
  const motion=strideAt(action,st*(cycle[action]??1),true);
  const {hop:goose,land:goosePlant,reach:extension,load:cutLoad,push:cutDrive,burst,check:paceCheck}=motion;
  const cutDir=dir*motion.foot;
  const waiting=action==='LINE_READY'||bind;
  // A small change of height as the front row takes the strain, and a
  // deeper squat before the lift. Never translate feet at a fixed mark.
  const setLoad=waiting?.5+.5*Math.cos(age*2.6+slot*.42):0;
  const wrong=isWrong?Math.sin(Math.PI*clamp(t/.85,0,1)):0;
  const jump=liftPhase!=null&&action==='LINEOUT'?Math.sin(liftPhase*Math.PI/2):air||(action==='LINEOUT'?Math.sin(Math.PI*clamp(t/.86,0,1)):0);
  const liftArc=lift&&liftPhase!=null?Math.sin(liftPhase*Math.PI/2):lift?Math.sin(Math.PI*clamp(t/.86,0,1)):0;
  const sweep=isWrong?-wrong*dir*2.25:
    (isSide||isDouble||isFeint)?cutDir*(cutDrive*2.25-cutLoad*(isFeint?2.65:1.65)-(motion.sell??0)*1.85):
    isGoose?dir*(goose*.65+burst*.95):
    action==='SWERVE'?dir*pulse*1.95:0;
  // Place kick: backswing, foot beside the tee at t=0, extension and follow through.
  const placing=atBoot!==null&&atBoot>-.36&&atBoot<.52;
  const wind=placing&&atBoot<0?Math.sin(Math.PI*(-atBoot)/.36):0;
  const contact=placing?clamp(1-Math.abs(atBoot)/.17,0,1):0;
  const kick=placing?(atBoot>0?Math.sin(Math.PI*atBoot/.52):0):action==='KICK'&&atBoot===null?Math.sin(Math.PI*clamp(t*1.9,0,1)):0;
  const fake=action==='DUMMY_PASS'?Math.sin(Math.PI*clamp(st/.66,0,1)):0;
  const push=action==='DUMMY_PASS'?fake*2.15:(action==='PASS'||isOffload)?1-t:0;
  const phase=stride*stStyle.cadence+(isPace?Math.max(0,st-.28)*5.4:0)-goose*1.2+(isDouble?st*3.8:0)+burst*4.8+effort*.6;
  // A planted foot stays low while the opposite knee drives through.
  const gait=steps?Math.cos((steps.phase-.025)*2*Math.PI):Math.sin(phase);
  const footworkPose=clamp(cutLoad+cutDrive+goosePlant*.86+paceCheck*(isStopGo?.9:.68)+wrong*.82,0,.95);
  const weight=steps?clamp(speed*1.4,0,1)*(1-ground)*(1-braceAmt*.84)*(1-goose)*(1-jump)*(1-footworkPose):0;
  const rhythm=model.rhythm;
  const load=weight*(rhythm?.power??0);
  const rise=weight*(rhythm?.quick??0)*driveOff;
  const turnHip=gait*weight*(rhythm?.agile??0)*(1+run);
  const twist=(placing?foot*2.6*(wind-kick):0)+fake*sidePass*3.5+gait*weight*(.48+run*.85+effort*.25)*(rhythm?.drive??1)+turnHip*.38+(cutDrive*cutDir*2.4-cutLoad*cutDir*2.7+dir*extension*1.55);
  const roll=bank*weight+Math.sin(phase)*weight*(rhythm?.sway??.38)+cutDir*cutDrive*1.45-cutDir*cutLoad*.75-wrong*dir*1.4+(action==='SWERVE'?dir*pulse*.85:0);
  const gaitDrive=gait*(run+effort*.18-fatigue*.12);
  const dive=stretch!=null&&['DIVE','PRESSURE_DIVE','SLIDE','CORNER'].includes(finish)?
    Math.sin(Math.PI*stretch)*(finish==='SLIDE'?.55:1):action==='TRY'&&finish==='DIVE'?Math.sin(Math.PI*clamp(age/.47,0,1)):0;
  const slump=action==='TRY'&&finish==='FALL'?Math.sin(Math.PI*clamp(age/.66,0,1)):0;
  const liftY=dive*6+goose*7.4+jump*8+(steps?(1-Math.cos((steps.phase-steps.duty*.5)*4*Math.PI))*.55*weight*(1-fatigue*.25):Math.abs(gaitDrive)*1.7);
  const lowCatch=action==='CATCH'&&catchHeight<.55?1:0;
  const highCatch=action==='CATCH'&&catchHeight>1.5?1:0;
  const driven=impact?.duel==='DRIVEN_BACK',chaseHit=impact?.angle==='CHASE';
  const shoulder=impact?.angle==='SIDE'||impact?.angle==='DIAGONAL'?impact.flank:0;
  const compression=(impact?.shock??0)*Math.exp(-Math.max(0,age)*4)*braceAmt;
  const stepDrop=compression*3.1+(bump?2.6:0)+(impact&&!carrier&&chaseHit?3.5:0)+(isSide?cutLoad*2.1:0)+(isStopGo?paceCheck*3.9:0)+setLoad*1.45+cutLoad*(isFeint?1.3:4.4)+cutDrive*2.2+goosePlant*4.1+burst*1.3+paceCheck*1.4+wrong*1.7+recover*3.6+fatigue*.75;
  const pelvis=blend(15.4+liftY-load*1.6-rise*.9-scoop*6.9-(power?2.45:0)-(counter?1.8:0)-(maul?2:5)*braceAmt-Math.abs(sweep)*.55-stepDrop-settle*3-brake-lowCatch*2.4,3,ground);
  const styleLean=load*1.85+rise*2.35+weight*fatigue*1.8-stStyle.upright*.7+effort*1.85+chase*2.05-support*.45-fatigue*.55;
  const focus=atBoot!==null?clamp((-atBoot-.7)/1.1,0,1)*clamp((atBoot+5)/1.4,0,1):0;
  const freeLean=focus*3.8+dive*8+slump*4+(isSide?cutLoad*3.4:0)+.45+styleLean+cutLoad*1.6+cutDrive*2.8+setLoad*1.7+scoop*7.5+(power?4.1:0)+run*1.58+driveOff*2.1+burst*4.5-goose*4.7-paceCheck*(isStopGo?4.2:2.5)-wrong*3.1-kick*3-brake*2.5;
  const contactLean=counter?10.4+drive:maul?5.3+drive:8.5+drive;
  const bindAngle=impact?(carrier?(driven?-4.8:chaseHit?9.2:5.8):driven?11.7:chaseHit?13.5:8.8):contactLean;
  const address=['DIRECT','PUMP','COUNT'].includes(gesture?.kind)?gesture.amount:0;
  const nod=gesture?.kind==='NOD'?gesture.beat*gesture.amount:0;
  const rest=gesture?.kind==='REST'?gesture.amount:0;
  const lean=rest*5.8+address*2.5+compression*(carrier?-3.2:2.5)+blend(blend(freeLean-recoil*11+(bump?3.6:0),bindAngle,braceAmt),driven&&carrier?-9:10,ground);
  const chest=pelvis-rest*3.5-scoop*4.3-(power?2:0)+blend(blend(9.2,maul?7:bind?2.7:4.4,braceAmt),0,ground);
  const point=(f,s,z)=>[f*forward-s*lateral,(f*lateral+s*forward)*.6-z*model.height];
  const shift=compression*shoulder*(carrier?1.6:-1.6)+(gesture?.kind==='HIPS'?gesture.amount*1.7:0)+turnHip*.55+shoulder*(carrier?2.3:-1.4)+cutDir*(cutDrive*3.15-cutLoad*2.5);
  const hip=point(0,shift,pelvis),neck=point(lean,sweep*3.1+roll,chest);
  const head=point(lean+1.3+nod*1.5+(gesture?.kind==='LOOK'?gesture.amount*1.8:0)+weight*fatigue*1.6-rise*.8-recoil*1.4+ground*3.5+burst*.8+effort*.5,sweep*3.2+roll*.85-cutLoad*cutDir*1.5+fake*sidePass*2.2,chest-nod*1.4+5.1*(1-ground)+.9-fatigue*.35);
  const single=fend?1:carrier&&!scoop&&!fake&&action!=='TRY'&&!brace?Math.abs(tuck):0;
  const armsBusy=scoop||carrier||['PASS','OFFLOAD','CATCH','THROW','LINEOUT','TRY','DUMMY_PASS'].includes(action);
  const overhead=action==='THROW'||action==='LINEOUT'||highCatch;
  const reach=action==='CATCH'?3.8*clamp(1-t*3,0,1):0;
  const offloadPop=isOffload?push*(ground>.5?5.2:2.4):0;
  const touchDown=stretch??(action==='TRY'&&finish?Math.sin(Math.PI*clamp(age/.82,0,1)):0);
  const raise=clamp(throwPhase??0,0,1);
  const release=clamp(((throwPhase??0)-.75)*2.3,0,1);
  const gripZ=throwPhase!=null?chest-2+12*raise-9*release*release:touchDown?blend(chest-2,1.4,touchDown):scoop?blend(chest-2.4,1.8,scoop):isOffload?Math.max(4.5,chest-1.6+offloadPop):fall?blend(chest-2,1.8,ground):overhead?chest+(highCatch?5.5:9):lowCatch?chest-5.2:
    chest-2.4+goose*.25+fake*1.2+reach*.48-single*(1.25+gaitDrive*.65)+offloadReady*2.6;
  const grip=point(lean-8*raise+13*release-tap*6+touchDown*(finish==='REACH'||finish==='CORNER'||finish==='PRESSURE_DIVE'||finish==='DIVE'?9:3)+4.5+scoop*1.6+goose*1.4+burst*1.1+reach+push*1.3-single*(1.7+shield*1.1)+offloadReady*1.2+(isOffload?push*1.4:0),
    1.7*(1-single)+tuck*4.8+sweep*2.1+push*(sidePass||-1)*(isOffload&&offloadHands===1?7.4:5.6)+(action==='CATCH'?catchSide*3.4:0),gripZ);
  const armScale=stStyle.armSwing*(rhythm?.drive??1)*(1+rise*.24)*(1+effort*.22+chase*.28-fatigue*.16);
  const limbs=[];
  for(const side of [-1,1]){
    const front=side===(placing?foot:1);
    // The lead leg folds and reaches regardless of the stride on entry.
    // The trailing foot supplies the takeoff instead of mirroring that knee.
    const swing=blend((brace?drive*.29:gaitDrive)*side,front?.56:-.52,goose);
    const kneeLift=front?goose*10.2+kick*7+(burst+effort*.35)*Math.max(0,gait*side)*2.6:goose*2.8+(burst+effort*.35)*Math.max(0,gait*side)*2.6;
    const extend=front?goose*8.8+kick*11:-goose*4.2;
    const high=Math.max(0,Math.cos(phase)*side)*(run+burst*.45+effort*.25)*(1-goose);
    const origin=point((twist*.5+turnHip)*side,side*2.1*model.width+shift,pelvis);
    let knee=point(blend(2+swing*5+(front?goose*3.4+kick*4:0)+burst*2.2,-5,ground),side*(2+Math.abs(sweep)*.6),blend(pelvis-6+high*4.2+kneeLift,2,ground));
    let toe=point(blend(swing*(8.7+run*2.4+burst*3.0+effort*1.4)*(1-slide*.64)-high*4+extend-(brace?4:0),-11,ground),
      side*(2.4+Math.abs(sweep)*1.4+slide*gaitDrive*4)+(side*sweep<0?-sweep*2.2:0),blend(1.4+goose*6.8+jump*8+high*6.2+(front?goose*8.4+kick*7:kneeLift),2,ground));
    if(isStopGo&&paceCheck>.12&&ground<.4){
      // Sharp two-foot braking plant for STOP_GO before forward re-acceleration.
      const leadStop=side===1;
      const sk=point(leadStop?5.2:-1.2,side*3.2,pelvis-5.6);
      const stoe=point(leadStop?8.2:-3.4,side*3.8,1.1);
      knee=[blend(knee[0],sk[0],paceCheck),blend(knee[1],sk[1],paceCheck)];
      toe=[blend(toe[0],stoe[0],paceCheck),blend(toe[1],stoe[1],paceCheck)];
    }else if((cutLoad>0||cutDrive>0)&&ground<.4){
      const isPlant=side===-cutDir;
      const kF=isPlant?(cutLoad*3.2-cutDrive*2.2):(cutLoad*1.4+cutDrive*6.4);
      const kS=isPlant?(-cutDir*(5.0*cutLoad+5.4*cutDrive)):(cutDir*(2.0*cutLoad+5.0*cutDrive));
      const kZ=isPlant?(pelvis-5.4):(pelvis-4.6+cutDrive*2.4);
      const tF=isPlant?(cutLoad*7.3-cutDrive*6.4):(cutLoad*-5.3+cutDrive*8.4);
      const tS=isPlant?(-cutDir*(10.2*cutLoad+8.6*cutDrive)):(cutDir*(2.0*cutLoad+6.8*cutDrive));
      const tZ=isPlant?(1.1+cutDrive*.4):(4.2*cutLoad+5.0*cutDrive);
      const cutMix=clamp(cutLoad+cutDrive,0,1);
      const ck=point(kF,kS,kZ),ct=point(tF,tS,tZ);
      knee=[blend(knee[0],ck[0],cutMix),blend(knee[1],ck[1],cutMix)];
      toe=[blend(toe[0],ct[0],cutMix),blend(toe[1],ct[1],cutMix)];
    }else if(wrong>0&&ground<.4){
      const wk=point(side*dir*2.8,side*4.8-dir*1.8,pelvis-5.8);
      const wt=point(side*dir*5.2,side*7.2-dir*3.0,1.2);
      knee=[blend(knee[0],wk[0],wrong),blend(knee[1],wk[1],wrong)];
      toe=[blend(toe[0],wt[0],wrong),blend(toe[1],wt[1],wrong)];
    }
    if(weight>0){
      const leg=solveLeg(point,steps,front?1:0,pelvis,model);
      const amount=weight*(front?1-kick:1);
      for(let j=0;j<2;j++){
        knee[j]=blend(knee[j],leg.knee[j],amount);
        toe[j]=blend(toe[j],leg.toe[j],amount);
      }
    }
    if(isGoose){
      // Knee leads the skip. Only then does the shin unfold, plant and
      // sweep behind the hips. Opposite heel folds up underneath the runner.
      const lead=side===dir;
      const k=lead?point(8,2.6*side,pelvis-4+goose*5):point(-2,side*3,pelvis-6);
      const boot=lead?point(3+10*extension-goosePlant*5,side*3.8,1+goose*9+extension*3):
        point(-9+goosePlant*7,side*3,2+goose*11);
      const f=clamp(goose+goosePlant+extension*.6,0,1);
      for(let j=0;j<2;j++){
        toe[j]=blend(toe[j],boot[j],f);
        knee[j]=blend(knee[j],k[j],f);
      }
    }
    if(placing){
      const plant=front?Math.max(contact,wind,kick):clamp(contact+wind*.65+kick,0,1);
      const ankle=front?point(5-14*wind+9*kick,foot*(2.2-5*kick),1+6*wind+12*kick):point(-kick*5,-foot*2.6,1);
      const joint=front?point(4-6*wind+4*kick,foot*(2-2*kick),pelvis-6+6*kick):point(2-kick*3,-foot*2.6,pelvis-6);
      for(let j=0;j<2;j++){
        toe[j]=blend(toe[j],ankle[j],plant);
        knee[j]=blend(knee[j],joint[j],plant);
      }
    }
    const shoulder=point(lean-twist*side,sweep*3.1+roll+side*4.1*model.width,chest-.5);
    const free=side*tuck<0?single:0;
    const armSwing=clamp(swing,-.85,.85)*armScale;
    const rested=!armsBusy&&!brace&&!fall&&!lift&&speed<.35&&fatigue>.45;
    const elbow=point(lean+blend(wrap?6:armsBusy?1.2:-armSwing*4.8-1.4,-armSwing*5.2-1.2,free),
      side*(5.5+wrong*2.8+chase*.9)+sweep*3.1,chest+(overhead?4:wrong?-2.2:rested?-3.2:armsBusy?-4:-5));
    const oneHandOffload=isOffload&&offloadHands===1&&side!==(sidePass||1);
    let hand=armsBusy&&!oneHandOffload?[grip[0]+side*1.8,grip[1]+side*1.6]:
      oneHandOffload?point(lean+1.6,side*4.6,Math.max(1.8,chest-4.2)):
      wrong>0?point(lean+1.2-wrong*2.2,side*(5.2+wrong*4.2)-dir*wrong*1.6,chest-2.4-wrong*.8):
      rested?point(lean+1.4,side*3.4,pelvis+1.2):
      point(lean+(wrap?8:brace?4.4:2.7-armSwing*5.8+chase*1.4),side*(wrap?2:3.8+chase*.6),
        chest-(wrap?6:maul?1:brace?3:4+armSwing*3.8));
    if(tap&&side<0){
      const balance=point(lean+1,-8,chest-4);
      hand=hand.map((x,i)=>blend(x,balance[i],tap));
    }
    if(recoil>0){
      const loose=point(lean+2,side*10,chest+.5);
      hand=hand.map((x,j)=>blend(x,loose[j],recoil));
    }
    if(scoop){
      const reach=point(lean+2.6,side*4.2,chest-5.4);
      elbow.splice(0,2,...reach);
    }else if(bind){
      // Slot-specific scrum binds: front row wide on shoulders, locks deep, loose forwards angled in.
      const frontRow=slot>=1&&slot<=3,lock=slot===4||slot===5;
      const e=point(lean+(frontRow?2.8:3.4),side*(frontRow?6.2:lock?3.6:4.8),chest-(lock?2.5:1.2));
      const h=point(lean+(frontRow?5.6:lock?6.4:5.8),side*(frontRow?4.4:lock?2.2:slot===8?2.4:3.5),chest-(frontRow?1.5:lock?3.6:2.6));
      elbow.splice(0,2,...e);hand=h;
    }else if(lift){
      const e=point(lean+1.8,side*4.4,chest+1.2+liftArc*3.6);
      const h=point(lean+3.2,side*2.6,chest+3.2+liftArc*6.2);
      elbow.splice(0,2,...e);hand=h;
    }else if(maul){
      const e=point(lean+2.4,side*4.8,chest-1.6);
      const h=point(lean+5.4,side*3.1,chest-1.4);
      elbow.splice(0,2,...e);hand=h;
    }
    if(waiting&&!bind&&!lift){
      const h=point(3+setLoad*2,side*4.2,chest-3+setLoad*4);
      hand=h;
    }
    const readyHands=Math.max(offer,support*.55);
    if(readyHands&&!armsBusy&&!brace&&!fall&&!lift){
      const target=point(lean+6,side*3.7,chest-1.1);
      for(let j=0;j<2;j++)hand[j]=blend(hand[j],target[j],readyHands);
    }
    if(free){
      const pump=armSwing*(5.6+burst*1.6)*(1-goose)-goose*3.6;
      const swingHand=point(lean+2.2-pump+burst*1.2,side*(4.8+cutDrive*3.8+cutLoad*4+extension*2.2),chest-3.2-armSwing*(3.2+burst*.8));
      for(let j=0;j<2;j++)hand[j]=blend(hand[j],swingHand[j],free);
    }
    if(impact&&!carrier){
      // Lower wrap from a chase, staggered shoulders when closing side-on.
      const low=chaseHit?6.5:driven?3:4.8;
      elbow.splice(0,2,...point(lean+3,side*6.6,chest-low*.45));
      hand=point(lean+8+side*shoulder*1.8,side*2.6,chest-low);
    }
    if(fend===side){
      const extend=.54+.46*Math.sin(Math.PI*clamp(age/.6,0,1));
      elbow.splice(0,2,...point(lean+4.5*extend,side*7.8,chest-2));
      hand=point(lean+10*extend,side*(5+extend*4.8),chest-1.6);
    }
    if(placing){
      const spread=clamp(wind+contact+kick,0,1);
      const balance=side===-foot;
      const aim=point(lean+(balance?3-8*kick:7*kick-4),side*(balance?12:7),chest+(balance?2:0)-3*kick);
      const bend=point(lean+(balance?1-4*kick:3*kick-3),side*(balance?8:6),chest-2);
      for(let j=0;j<2;j++){
        elbow[j]=blend(elbow[j],bend[j],spread);hand[j]=blend(hand[j],aim[j],spread);
      }
    }
    if(gesture?.amount>0&&!armsBusy&&!brace&&!fall){
      const {kind,amount}=gesture;
      let reach=null,bend=null;
      if(kind==='REST'){
        reach=point(3,side*2.8,pelvis-4.7);
        bend=point(lean+1,side*5.2,chest-4);
      }else if(kind==='CROSS'){
        reach=point(lean+3,-side*3,chest-2);bend=point(lean+3,side*4.6,chest-5);
      }else if(kind==='WINGS'){
        reach=point(lean-2,side*13,chest+1+gesture.beat*2);
        bend=point(lean-1,side*8,chest+1);
      }else if(kind==='CREST'){
        if(side===gesture.hand){
          reach=point(lean+3,-side*2,chest-1+gesture.beat);
          bend=point(lean+4,side*5,chest-4);
        }else{
          reach=point(lean+5,side*9,chest+8);bend=point(lean+3,side*7,chest+4);
        }
      }else if(kind==='SKY'){
        reach=point(lean,side*(3+gesture.beat),chest+12);
        bend=point(lean+1,side*5,chest+6);
      }else if(kind==='FISTS'){
        const pull=gesture.beat*5;
        reach=point(lean+6,side*5,chest+5-pull);
        bend=point(lean+2-pull,side*7,chest-pull);
      }else if(kind==='CLAP'){
        reach=point(lean+8,side*(.48+4*(1-gesture.beat)),chest+1);
        bend=point(lean+4,side*6,chest-3);
      }else if(kind==='MOUTH'&&side===gesture.hand){
        reach=point(lean+4,side*.6,chest+3);bend=point(lean+3,side*6,chest-2);
      }else if(kind==='SETTLE'){
        reach=point(lean+8,side*5,chest+2-5*gesture.beat);bend=point(lean+4,side*6,chest-2);
      }else if((kind==='PUMP'||kind==='COUNT')&&side===gesture.hand){
        reach=point(lean+5,side*6,chest+3+gesture.beat*(kind==='PUMP'?7:2));
        bend=point(lean+3,side*8,chest+gesture.beat*3-1);
      }else if(kind==='DIRECT'&&side===(gesture.hand??1)){
        // Lead with a bent elbow, then extend and point across the line.
        reach=point(lean+9,side*(3+3*amount),chest+7-10*amount);
        bend=point(lean+4,side*7,chest+2-4*amount);
      }else if(kind==='HIPS'){
        reach=point(1,side*4,pelvis+1);bend=point(-1,side*9,chest-4);
      }else if(kind==='BOTH'||side===1&&kind==='RAISE'){
        reach=point(lean+2,side*8,chest+11);bend=point(lean+1,side*8,chest+5);
      }else if(side===1&&kind==='CALL'){
        reach=point(lean+8,side*9,chest+4);bend=point(lean+4,side*7,chest+1);
      }else if(side===1&&kind==='HEAD'){
        reach=point(lean+2,3,chest+8);bend=point(lean+4,8,chest+2);
      }else if(side===1&&kind==='SHIRT'){
        reach=point(lean+3,-1,chest-3);bend=point(lean+5,6,chest-5);
      }
      if(reach)for(let i=0;i<2;i++){
        elbow[i]=blend(elbow[i],bend[i],amount);hand[i]=blend(hand[i],reach[i],amount);
      }
    }
    if(signal==='FREE_KICK'&&side===1){
      elbow.splice(0,2,...point(lean+5,7,chest));hand=point(lean+5,7,chest+6);
    }else if(signal&&side===1){
      const up=['YELLOW','RED','TRY','FLAG_UP'].includes(signal);
      const a=point(lean+2,5,chest+(up?5:2));
      const b=point(lean+(up?2:signal==='PENALTY'?11:7),up?5:signal==='PENALTY'?4:9,chest+(up?11:signal==='PENALTY'?5:0));
      // Keep the card outside the face, including a three-quarter view.
      if(signal==='YELLOW'||signal==='RED'){
        b[0]=Math.sign(forward||1)*8;
        a[0]=b[0]*.78;
      }
      elbow.splice(0,2,...a);hand.splice(0,2,...b);
    }
    if(dive){
      const trail=point(-14,side*2,pelvis+1.6*side);
      const bend=point(-7,side*2,pelvis-1);
      knee=knee.map((v,i)=>blend(v,bend[i],dive));
      toe=toe.map((v,i)=>blend(v,trail[i],dive));
    }
    limbs.push({side,origin,knee,toe,shoulder,elbow,hand});
  }
  if(forward<0)limbs.reverse();
  return {signal,address,hip,neck,head,limbs,grip,forward,lateral,ground,lift:liftY,burst,boot:limbs.find(l=>l.side===foot).toe};
}

// Project the neighbouring shoulder into this player's local coordinates.
// Only link settled neighbours, never pull a runner into the circle.
export function linkShoulders(actors,huddle,scale){
  const ring=huddle.ring.map(n=>actors.find(a=>a.team===huddle.side&&a.runner.number===n));
  for(const [i,a] of ring.entries()){
    if(!a?.joined)continue;
    for(const arm of a.pose.limbs){
      const cue=a.gesture;
      const free=cue&&(['BOTH','CLAP','SETTLE'].includes(cue.kind)||
        !['NOD','LOOK'].includes(cue.kind)&&arm.side===(['CALL','SHIRT'].includes(cue.kind)?1:cue.hand));
      const step=arm.side*(huddle.x>50?-1:1);
      const b=ring[(i+step+ring.length)%ring.length];
      if(!b?.joined||Math.hypot(a.runner.x-b.runner.x,a.runner.y-b.runner.y)>1.22)continue;
      const weight=Math.min(a.joined,b.joined)*(free?1-cue.amount:1);
      for(let j=0;j<2;j++){
        const target=(b.xy[j]-a.xy[j])/scale+b.pose.neck[j]-(j?1:0);
        const joint=blend(arm.shoulder[j],target,.54)-(j?2.1:0);
        arm.elbow[j]=blend(arm.elbow[j],joint,weight);
        arm.hand[j]=blend(arm.hand[j],target,weight);
      }
    }
  }
}

function jersey(c,kit,x,y,w,h){
  const {base,accent,trim,pattern,shade,light}=kit;
  // Broad shoulders taper to the waistband.
  c.beginPath();
  c.moveTo(x+w*.32,y-1);
  c.lineTo(x+w*.68,y-1);c.quadraticCurveTo(x+w+1.3,y-.4,x+w+.8,y+2.2);
  c.quadraticCurveTo(x+w-.7,y+h*.7,x+w-.7,y+h);
  c.quadraticCurveTo(x+w*.5,y+h+1.4,x+.7,y+h);
  c.quadraticCurveTo(x+.7,y+h*.7,x-.8,y+2.2);
  c.quadraticCurveTo(x-1.3,y-.4,x+w*.32,y-1);c.closePath();
  c.lineWidth=1.4;c.strokeStyle=ink;c.stroke();
  c.save();c.clip();
  const patch=(color,a,b,width,height)=>{c.fillStyle=color;c.fillRect(x+a,y+b,width,height);};
  patch(base,-1,-1,w+2,h+2);
  if(pattern.startsWith('hoops')||pattern==='sic'){
    for(let i=1;i<h;i+=4)patch(pattern==='sic'&&i===5?ink:accent,0,i,w,2);
  }else if(pattern.startsWith('halves')||pattern==='quarters'){
    patch(accent,0,0,w/2,pattern==='quarters'?h/2:h);
    if(pattern==='quarters')patch(accent,w/2,h/2,w/2,h/2);
  }else if(pattern==='vertical'){
    patch(accent,1,0,2,h);patch(accent,w-3,0,2,h);
  }else if(pattern==='biei-topography'){
    patch(trim,0,0,2,2);patch(trim,w-2,0,2,2);
    for(let i=0;i<w;i++)patch('#d4dae1',i,3+Math.round(Math.sin(i*.7)),1,1);
    patch(accent,w/2-2,0,4,1);
  }else if(pattern==='cuba-chevron'){
    for(let i=0;i<w;i++)patch(accent,i,1+Math.floor(Math.min(i,w-i-1)*.75),1,2);
  }else if(pattern==='yoke'){
    patch('#244f88',0,0,w,4);patch(accent,0,4,w,1);
  }else if(pattern!=='solid'){
    patch(accent,0,0,w,1);patch(trim,0,h-1,w,1);
  }
  // Keep hoops and split kits visible through the shading.
  patch('#0b192d42',w-2.2,0,3,h);patch('#ffffff32',-.5,0,2,h-1);
  patch('#12203522',0,h-2,w,2);
  patch(pattern==='biei-topography'?accent:trim,w/2-1.5,0,3,1);
  patch(shade,1,h-1,w-2,1);
  patch(light,1,0,2,1);
  c.restore();
}

// Finish the previous arm swing after a release, without moving feet or
// changing a receiver's grip. Match time keeps the same duration at every speed.
export function followThrough(pose,previous,elapsed){
  const u=clamp(elapsed/.18,0,1);
  const weight=1-u*u*(3-2*u);
  for(const arm of pose.limbs){
    const prior=previous.limbs[0].side===arm.side?previous.limbs[0]:previous.limbs[1];
    for(const key of ['hand','elbow'])for(let i=0;i<2;i++){
      const offset=prior[key][i]-prior.shoulder[i];
      arm[key][i]=blend(arm[key][i],arm.shoulder[i]+offset,weight);
    }
  }
}

function drawHead(c,model,forward,lateral){
  const {face,hair,cut,shadow}=model;
  const look=forward*1.15;
  c.scale(model.jaw===2?.92:model.jaw===1?1.09:1,1);
  c.beginPath();c.ellipse(0,0,3.55,4.05,0,0,2*Math.PI);
  c.fillStyle=shadow;c.fill();c.lineWidth=1.12;c.strokeStyle=ink;c.stroke();
  c.beginPath();c.ellipse(look*.36,-.28,3.05,3.63,0,0,2*Math.PI);
  c.fillStyle=face;c.fill();
  const fringe=lateral<-.52?2.8:-1.55+cut*.36;
  c.beginPath();c.moveTo(-3.6,.1);
  c.bezierCurveTo(-4,-4.8-cut*.35,2.3,-5.5-cut*.23,3.5,-2.1);
  c.lineTo(3.5,fringe+1);c.quadraticCurveTo(look,fringe-1.5,-3.6,fringe+1);
  c.fillStyle=hair;
  if(cut<4)c.fill();
  if(cut===4)c.fillRect(-2.65,-3.6,5.3,1);
  if(cut===2)for(let i=-2;i<=2;i++){
    c.beginPath();c.arc(i*1.36,-3.7+.25*i*i,1.46,0,2*Math.PI);c.fill();
  }
  if(lateral>=-.52){
    c.fillStyle=model.eyes;
    if(lateral>.68){c.fillRect(-1.9+look,.1,1,1);c.fillRect(.9+look,.1,1,1)}
    else c.fillRect(look*2-.5,.1,1.1,1);
    if(model.beard){
      c.fillStyle=hair;
      if(model.beard===4)c.fillRect(-1.7+look,1.4,3.5,.8);
      else c.fillRect(-2.05+look,2.1,4.1,.6+model.beard*.45);
    }
  }
  if(model.headgear==='cap'){
    c.strokeStyle='#132033';c.lineWidth=2.35;c.beginPath();c.arc(0,-.58,3.68,2.76,6.69);c.stroke();
    c.fillStyle='#8ba4af';for(let i=-1;i<=1;i++)c.fillRect(2*i,-5,1,1.6);
  }else if(model.headgear){c.fillStyle='#fff8df';c.fillRect(-3.6,-2.3,7.2,model.headgear==='ears'?1.85:1.05)}
}

export function drawBody(c,pose,model,kit,number,captain=false,small=false){
  const {hip,neck,head,limbs,forward,lateral,ground}=pose;
  const {face,shadow}=model;
  const segment=(a,b,width,color)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  };
  const joint=(a,b,width,color)=>{segment(a,b,width+1.12,ink);segment(a,b,width,color)};
  const part=(a,b,t)=>[blend(a[0],b[0],t),blend(a[1],b[1],t)];
  const arm=(limb,near)=>{
    const {shoulder,elbow,hand,side}=limb;
    const sleeve=kit.pattern==='sleeves'?(side===1?kit.accent:kit.trim):kit.base;
    const cuff=part(shoulder,elbow,.57);
    joint(shoulder,elbow,3.55*model.width,near?face:shadow);
    joint(elbow,hand,2.8,near?face:shadow);
    segment(shoulder,cuff,4.15*model.width,sleeve);
    if(small)return;
    segment(shoulder,part(shoulder,cuff,.42),3.3*model.width,kit.light);
    segment(cuff,part(cuff,elbow,.15),3.75*model.width,kit.accent);
    if(captain&&side===1)segment(cuff,part(cuff,elbow,.36),4.2,'#ffda54');
    if(model.outfit>=2)segment(cuff,part(elbow,hand,.78),3.64,kit.base);
    if(model.tape)segment(part(elbow,hand,.65),part(elbow,hand,.76),3.15,'#eae7de');
    segment(hand,part(hand,elbow,.08),3.1,near?face:shadow);
  };
  c.lineCap='round';
  arm(limbs[0],false);
  for(const limb of limbs){
    const {origin,knee,toe}=limb;
    const near=limb===limbs[1];
    joint(origin,knee,4.6*model.width,near?face:shadow);
    segment(origin,part(origin,knee,.49),5.65*model.width,kit.shorts);
    joint(knee,toe,3.15,kit.socks);
    if(model.thigh&&!small)segment(part(origin,knee,.62),part(origin,knee,.8),4.88,'#f7eed9');
    if(model.outfit===3){segment(origin,knee,5.1,kit.shorts);segment(knee,toe,3.52,kit.shorts)}
    if(!small){
      segment(knee,part(knee,toe,.24),3.42,near?face:shadow);
      segment(part(knee,toe,.32),part(knee,toe,.39),3.4,kit.trim);
    }
    const tip=[toe[0]+forward*3.25,toe[1]+lateral*1.85];
    segment(toe,tip,3.2,ink);
    if(!small)segment(toe,tip,1.9,model.bootColor);
  }
  const w=(9.9-Math.abs(forward)*.85)*model.width;
  c.save();c.translate(...hip);
  const angle=Math.atan2(neck[0]-hip[0],hip[1]-neck[1]);
  c.rotate(angle);
  const h=Math.max(6.5,Math.hypot(neck[0]-hip[0],hip[1]-neck[1]));
  if(small){
    c.fillStyle=kit.base;c.fillRect(-w/2,-h,w,h);
    c.fillStyle=kit.accent;c.fillRect(-w/2,-h*.7,w,h*.35);
  }else{
    jersey(c,kit,-w/2,-h,w,h);
    if(model.outfit>=2)segment([0,-h],[0,0],.72,kit.accent);
    if(model.outfit===0||model.outfit>=2){
      segment([-3,-h],[0,-h+2],1.25,kit.accent);segment([3,-h],[0,-h+2],1.25,kit.accent);
    }
  }
  c.fillStyle=kit.shorts;c.fillRect(-w/2+.5,0,w-1,2.4);
  c.restore();
  c.save();c.translate(...head);
  if(small){
    c.beginPath();c.arc(0,0,3.75,0,Math.PI*2);c.fillStyle=model.headgear==='cap'?ink:model.cut===5?face:model.hair;c.fill();
    c.fillStyle=face;c.fillRect(-2+forward,-.5,4,3.2);
  }else{
    c.rotate(angle*.48);drawHead(c,model,forward,lateral);
    if(pose.address&&lateral>.65){
      c.fillStyle='#4b2124';
      c.beginPath();c.ellipse(forward,2.2,1.12,.18+.78*pose.address,0,0,Math.PI*2);c.fill();
      c.fillStyle=ink;
      for(const side of [-1,1]){
        c.save();c.translate(forward+side*1.32,-.34);c.rotate(-side*.32);
        c.fillRect(-.81,-.24,1.62,.48);c.restore();
      }
    }
  }
  c.restore();arm(limbs[1],true);
  if(number!=null&&!small&&ground<.5&&h>7){
    // Keep the shirt number readable through a lean, without rotating it upside down.
    c.save();c.translate(...hip);c.rotate(angle);c.translate(0,-h*.47);c.rotate(-angle*.62);
    c.font='900 7.4px sans-serif';c.lineWidth=1.65;c.lineJoin='round';
    c.strokeStyle=kit.bright?'#fffff4':'#0a1523';c.fillStyle=kit.bright?'#0b1a2a':'#fff';
    c.textAlign='center';c.strokeText(number,0,2.6,9);c.fillText(number,0,2.6,9);
    c.restore();
  }
  if(['YELLOW','RED'].includes(pose.signal)){
    const [x,y]=limbs.find(l=>l.side===1).hand;
    c.fillStyle=ink;c.fillRect(x-3.5,y-10,7,10);
    c.fillStyle=pose.signal==='RED'?'#ff273e':'#ffe827';c.fillRect(x-2.5,y-9,5,8);
  }else if(pose.signal==='FLAG_UP'){
    const [x,y]=limbs.find(l=>l.side===1).hand;
    c.strokeStyle='#f4f8fb';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y+1);c.lineTo(x,y-13);c.stroke();
    c.fillStyle='#ff7c2a';c.fillRect(x,y-13,8,5.5);
    c.fillStyle='#ffe83b';c.fillRect(x+4,y-13,4,5.5);
  }
}

export function drawBall(c,x,y,angle,scale,spin=0,spinType='FLAT'){
  c.save();c.translate(x,y);
  const tumble=spinType==='TUMBLE';
  const wobble=spinType==='WOBBLE';
  const spiral=spinType==='SPIRAL';
  const rot=angle+(wobble?Math.sin(spin*1.7)*.34:0);
  c.rotate(rot);
  const rx=tumble?5.8*(.66+.34*Math.abs(Math.cos(spin))):5.8;
  const ry=wobble?3.25*(.88+.14*Math.sin(spin*2.3)):3.25;
  c.scale(scale,scale);
  c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);
  c.fillStyle='#fffef1';c.fill();c.strokeStyle='#102333';c.lineWidth=1.32;c.stroke();
  c.beginPath();c.moveTo(-rx*.92,0);c.quadraticCurveTo(0,ry*1.32,rx*.92,0);
  c.quadraticCurveTo(0,ry*1.85,-rx*.92,0);c.fillStyle='#6b888d88';c.fill();
  const bandX=rx*.64;
  c.fillStyle='#cf5026';
  c.fillRect(-bandX,-ry*.64,rx*.26,ry*1.28);
  c.fillRect(bandX-rx*.26,-ry*.64,rx*.26,ry*1.28);
  c.strokeStyle='#543323';c.lineWidth=1.03;
  const seam=spiral?Math.sin(spin)*ry*1.35:tumble?Math.sin(spin*.5)*ry*.8:Math.sin(spin)*ry*.95;
  c.beginPath();c.moveTo(-rx*.7,0);c.quadraticCurveTo(0,seam,rx*.7,0);c.stroke();
  if(spiral){
    // Longitudinal corkscrew glint for spin passes and torpedo/spiral kicks.
    const bandY=Math.cos(spin)*ry*.52;
    c.fillStyle='rgba(255,255,255,0.45)';
    c.fillRect(-rx*.42,bandY-.5,rx*.84,1.0);
  }
  c.fillStyle='#392e2c';
  c.fillRect(-rx*.27,Math.sin(spin)*ry*.58-.46,rx*.54,.92);
  c.restore();
}

// Congratulate only if the existing track brings two available players
// within reach. No authored translation or attached ball.
export function salute(actors,id,age,scale){
  const ready=a=>a.action==='RUN'&&a.gesture&&!a.runner.active&&!a.joined;
  const a=actors.find(x=>x.id===id&&ready(x));
  if(!a)return;
  const b=actors.find(x=>x!==a&&x.team===a.team&&ready(x)&&
    Math.hypot(a.runner.x-x.runner.x,a.runner.y-x.runner.y)<1.12);
  if(!b)return;
  const arms=[a,b].map((player,i)=>{
    const delta=(i?a:b).xy[0]-player.xy[0];
    return player.pose.limbs.reduce((l,r)=>delta*(r.shoulder[0]-l.shoulder[0])>0?r:l);
  });
  const points=arms.map((arm,i)=>arm.shoulder.map((v,j)=>v+[a,b][i].xy[j]/scale));
  const target=points[0].map((v,j)=>(v+points[1][j])*.5-(j?3.6:0));
  const reach=Math.max(...points.map(([x,y])=>Math.hypot(target[0]-x,target[1]-y)));
  if(reach>10)return;
  const mix=clamp(Math.min((age-1.28)/.39,(2.45-age)/.42,(10-reach)/1.5),0,1);
  for(const [i,arm] of arms.entries())for(const j of [0,1]){
    const next=target[j]-[a,b][i].xy[j]/scale;
    arm.hand[j]=blend(arm.hand[j],next,mix);
    arm.elbow[j]=blend(arm.elbow[j],(next+arm.shoulder[j])*.5+(j?2:0),mix);
  }
}

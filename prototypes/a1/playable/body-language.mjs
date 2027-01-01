import {sample} from '../club/identity.mjs';
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function temperament(id,life={}){
  const r=k=>sample(id,'manner/'+k);
  return {hand:r('side')<.24?-1:1,expression:r('energy'),calm:r('calm'),discipline:r('discipline'),
    leadership:life.lead==null?r('lead'):clamp(life.lead/100),morale:(life.m??65)/100,delay:r('timing')};
}
// One stable permutation per situation. A gesture cannot repeat until the
// rest of the bag has been used, even when seeking backwards or dropping frames.
export function phrase(id,group,options,index){
  const ordered=options.map(kind=>[kind,sample(id,group+kind)]).sort((a,b)=>a[1]-b[1]);
  return ordered[index%ordered.length][0];
}
export function pulse(kind,at,duration,person,intensity=1){
  const t=at/duration;
  if(!(t>0&&t<1))return null;
  const amount=smooth(t/.24)*smooth((1-t)/.32)*clamp(intensity);
  return {kind,amount,hand:person.hand,phase:t,beat:Math.sin(Math.PI*t*2)**2};
}
export function huddleCue(id,p,seat,elapsed,duration,context,joined){
  const pressure=context.tight&&context.late||context.deficit>=14;
  const intensity=joined*(.66+.21*p.expression+.17*p.leadership+(pressure?.17:0)-context.fatigue*.09);
  const t=elapsed-.12*p.delay;
  const remaining=duration-t;
  if(t<0||remaining<.1)return null;
  if(remaining<1.85)return pulse(seat===0?'BOTH':seat%3?'NOD':'CLAP',1.75-remaining,1.58,p,intensity);
  if(t<2.1)return pulse(seat===0?'CALL':seat%2?'LOOK':'NOD',t-.32,1.49,p,intensity);
  const slot=Math.floor((t-2.1)/2.25);
  const at=(t-2.1)%2.25;
  const second=seat===5&&slot%3===1;
  const speaking=second||seat===0&&slot%3!==1;
  const heated=p.expression+.3*p.morale+.35*Number(pressure)>.61+.44*p.calm;
  const options=speaking?(heated?['DIRECT','PUMP','CALL','CLAP']:['DIRECT','SETTLE','COUNT','LOOK']):
    ['NOD','LOOK','MOUTH','SHIRT','CLAP'];
  if(!speaking&&seat!==0&&(seat+slot)%3!==0)return null;
  const index=speaking?(second?Math.floor(slot/3):slot-Math.floor((slot+1)/3)):slot;
  const kind=phrase(id,speaking?'talk':'listen',options,index+context.goals);
  return pulse(kind,at-.19*p.delay,1.25+.53*p.calm,p,intensity*smooth((remaining-1.85)/.3));
}
// Prefix state is computed once per report. No future score or final score enters the scene.
export function matchBeats(report){
  let diff=0,goals=0,tries=0,last=null;
  return report.frames.map(f=>{
    const e=f.events[0],side=report.teams.findIndex(t=>t.teamId===e.teamId);
    if(side>=0&&e.type==='SCORE'){
      diff+=(side?-1:1)*(e.points??0);goals++;if(e.kind==='TRY')tries++;
    }
    const type=e.card||e.ruling?.card?'CARD':e.type;
    if(side>=0&&['SCORE','CARD','SUBSTITUTION','PENALTY','KNOCK_ON','TACKLE','LINE_BREAK'].includes(type)){
      last={type,side,time:f.tick==null?f.clockMs:f.tick*200,period:f.period};
    }
    return {diff,goals,tries,last,tight:Math.abs(diff)<=7,late:f.period===2&&f.clockMs>1800000};
  });
}
export function reaction(beat,playing,period,side){
  const e=beat.last,age=e&&period===e.period?(playing-e.time)/1000:Infinity;
  const big=e?.type==='SCORE',breakout=e?.type==='LINE_BREAK',positive=big||breakout||e?.type==='SUBSTITUTION'||e?.type==='TACKLE';
  const energy=age<0?0:Math.exp(-age/(big?3.8:1.4))*(big?1:breakout?.67:.42);
  const edge=(side?-1:1)*beat.diff;
  const mood=(positive===(side===e?.side)?1:-1)*energy;
  return {mood,age,level:clamp(.25+Math.max(-.18,Math.min(.13,edge*.006))+(beat.late&&beat.tight?.15:0)+mood*.67)};
}

// Only cut away when the entire shot fits after tee setup. The circle and
// two chargers are simulated independently of these optional close-ups.
export function tryScene(left,duration,beat,pace,view){
  if(pace>2||view==='full'||duration<14.4)return 'field';
  if(left>2.8&&left<8.8)return 'huddle';
  if(beat.supported&&pace===1&&view==='auto'&&duration>=18&&beat.tries%2===0&&left>=8.8&&left<11.7)return 'stand';
  const feature=beat.late&&beat.tight||beat.tries%2===1;
  return pace===1&&view==='auto'&&duration>=17&&feature&&left>=8.8&&left<11.2?'bench':'field';
}

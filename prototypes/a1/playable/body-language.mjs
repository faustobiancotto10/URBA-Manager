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
// Only confirmed results reach the stands. A kick option and a missed
// conversion can have the same intent as a successful one.
function crowdCue(e,tries){
  if(e.type==='KICK_TOUCH'&&e.fifty)return 'cincuenta';
  if(e.type==='INFRINGEMENT'&&e.reason==='HIGH_TACKLE')return 'alta';
  if(e.type==='TACKLE'&&e.outcome==='DOMINANT')return 'tackle';
  if(e.type==='LINE_BREAK')return 'corte';
  if(e.type!=='SCORE')return null;
  if(e.kind==='TRY'||e.kind==='PENALTY_TRY')return tries%2?'try':'ovacion';
  if(e.kind==='CONVERSION')return 'conversion';
  return 'points';
}

// Use the scoring team's margin at this instant. A kick can complete
// a comeback even when the preceding try still left the side behind.
function standMotion(cue,comeback,margin,late,tries){
  if(cue==='cincuenta')return 'wave';
  if(comeback)return 'jump';
  if(cue==='conversion'||cue==='points')return 'clap';
  if(cue!=='try'&&cue!=='ovacion')return null;
  if(Math.abs(margin)>14||late&&Math.abs(margin)>7)return 'arms';
  if(late&&margin>=0)return 'jump';
  if(margin<0)return 'wave';
  return ['jump','wave','clap','arms'][(tries-1)%4];
}

// Prefix state is computed once per report. No future score or final score enters the scene.
export function matchBeats(report){
  let diff=0,goals=0,tries=0,last=null;
  return report.frames.map(f=>{
    const e=f.events[0],side=report.teams.findIndex(t=>t.teamId===e.teamId);
    const previous=diff,late=f.period===2&&f.clockMs>1800000;
    if(side>=0&&e.type==='SCORE'){
      diff+=(side?-1:1)*(e.points??0);goals++;if(e.kind==='TRY'||e.kind==='PENALTY_TRY')tries++;
    }
    const type=e.card||e.ruling?.card?'CARD':e.type;
    const cue=crowdCue(e,tries);
    if(side>=0&&(cue||['CARD','SUBSTITUTION','PENALTY','KNOCK_ON'].includes(type))){
      const sign=side?-1:1,margin=sign*diff;
      const comeback=e.type==='SCORE'&&sign*previous<0&&margin>0;
      const motion=standMotion(cue,comeback,margin,late,tries);
      last={type,cue,side:cue==='alta'?1-side:side,motion,comeback,time:f.tick==null?f.clockMs:f.tick*200,period:f.period};
    }
    return {diff,goals,tries,last,tight:Math.abs(diff)<=7,late};
  });
}
const responses={try:[1,3.8],ovacion:[1,3.8],points:[.73,2.7],conversion:[.74,2.55],
  cincuenta:[.95,3.35],corte:[.8,1.9],tackle:[.34,.8],alta:[.31,.85]};
export function reaction(beat,playing,period,side){
  const e=beat.last,age=e&&period===e.period?(playing-e.time)/1000:Infinity;
  const cue=e?.cue??(e?.type==='SCORE'?'points':null),positive=!!cue||e?.type==='SUBSTITUTION';
  const [strength,decay]=e?.comeback?responses.try:responses[cue]??[.42,1.4];
  const energy=age<0?0:Math.exp(-age/decay)*strength;
  const edge=(side?-1:1)*beat.diff;
  const mood=(positive===(side===e?.side)?1:-1)*energy;
  return {mood,age,energy,motion:side===e?.side?e.motion:null,cue:side===e?.side?cue:null,level:clamp(.25+Math.max(-.18,Math.min(.13,edge*.006))+(beat.late&&beat.tight?.15:0)+mood*.67)};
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

// A beat persists for animation, but a shout belongs only to the frame
// that caused it. Consume even muted events, including shared seam samples.
export function broadcastCue(report,index,mode){
  if(report.review)return null;
  const after=report.soundThrough??(index-1);
  report.soundThrough=index;
  let cue=null;
  for(let i=index;i>after&&i>=0;i--){
    const event=report.beats[i].last;
    if(!event?.cue||report.beats[i-1]?.last===event)continue;
    if((event.cue==='tackle'||event.cue==='alta')&&mode!=='full'&&report.segment.fast)continue;
    if(event.type==='SCORE')return event;
    cue??=event;
  }
  return cue;
}

const limit=(n,a,b)=>Math.max(a,Math.min(n,b));
const rating=n=>Math.round(limit(n,1,20)*10)/10;

export const clubStyles=Object.freeze({
  'urba-newman-first':'DYNAMIC','urba-hindu-club-first':'DYNAMIC',
  'urba-san-cirano-first':'CONSERVATIVE','urba-san-albano-first':'CONSERVATIVE',
  'urba-belgrano-athletic-first':'PHYSICAL','urba-regatas-bella-vista-first':'TERRITORIAL',
  'urba-sic-first':'TECHNICAL'
});
const styles={
  DYNAMIC:{width:.08,pace:.07,carryBias:-.045,kickBias:-.04,defensivePressure:.025},
  CONSERVATIVE:{width:-.07,pace:-.045,carryBias:.075,kickBias:.04,defensivePressure:-.025},
  PHYSICAL:{width:-.04,pace:0,carryBias:.1,kickBias:0,defensivePressure:.08},
  TERRITORIAL:{width:-.035,pace:-.03,carryBias:-.02,kickBias:.12,defensivePressure:0},
  TECHNICAL:{width:.045,pace:.035,carryBias:0,kickBias:0,defensivePressure:.035},
  BALANCED:{width:0,pace:0,carryBias:0,kickBias:0,defensivePressure:0}
};
export const styleOf=id=>clubStyles[id]??'BALANCED';
export function withClubStyle(tactics,id){
  const biases=styles[styleOf(id)];
  return Object.fromEntries(Object.entries(tactics).map(([key,value])=>[key,limit(value+biases[key],0,1)]));
}
export function playerVariation(id){
  let n=2166136261;
  for(const character of id)n=Math.imul(n^character.charCodeAt(0),16777619);
  return n>>>0;
}

// A stable identity produces variation. The trained attributes and experience
// supply development and the club field stays outside permanent ratings.
// Adjacent shirt IDs share a long prefix. Sampling raw bit windows gave
// whole squads nearly identical balance or stride. Mix once per player,
// independently for body and skill, without drawing from match randomness.
function variation(id,domain){
  let x=playerVariation(id+'#'+domain);
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
export function rugbyProfile(player,varied=false){
  const id=player.playerId,position=player.position??player.eligiblePositions?.[0]??10;
  const attributes=player.attributes,hash=varied?variation(id,'skills'):playerVariation(id);
  const noise=offset=>(((hash>>>offset)&31)/31-.5)*(varied?.70:1);
  const young=limit((27-(player.age??25))*.14,-.85,1);
  const experience=limit((player.matchMs??(player.matchMinutes??0)*60000)/72000000,0,1)*1.1;
  const training=limit((player.trainingMinutes??0)/2400,0,1)*.7;
  const forward=position<=8,front=position<=3;
  const speed=rating(attributes.carry*.54+5.7+(forward?-1.15:.9)+noise(0)*5.8+young);
  const acceleration=rating(speed*.62+4.2+noise(5)*5.5);
  const agility=rating(attributes.passing*.27+attributes.carry*.33+4.2+noise(10)*7.2+training);
  const balance=rating(attributes.carry*.58+4.1+noise(15)*5.8+(front?.6:0));
  const vision=rating(attributes.passing*.55+4.2+noise(20)*5.2+experience);
  const decisions=rating(attributes.defense*.28+attributes.passing*.30+4+noise(25)*4.5+experience);
  const stamina=rating(attributes.defense*.42+6+noise(6)*5);
  const flair=rating(10+noise(17)*14);
  const proficiency=agility*.44+balance*.23+vision*.18+attributes.passing*.15+training*.8+experience*.7+noise(14)*1.7;
  const stars=[8.5,10.8,13,15.2].filter(value=>proficiency>=value).length+1;
  return {speed,acceleration,agility,balance,vision,decisions,stamina,flair,stars};
}

export const moves=Object.freeze({
  PACE:{stars:1,label:'Cambio de ritmo',setup:1.5,turn:1,difficulty:0},
  SIDE_STEP:{stars:2,label:'Cambio de paso',setup:1.7,turn:3.6,difficulty:1},
  SWERVE:{stars:2,label:'Curva exterior',setup:3.25,turn:2.65,difficulty:.6},
  BODY_FEINT:{stars:3,label:'Amague corporal',setup:1.65,turn:2.95,difficulty:1.35},
  DUMMY_PASS:{stars:3,label:'Amague de pase',setup:2.35,turn:1.9,difficulty:1.55},
  GOOSE_STEP:{stars:4,label:'Goose step',setup:2.45,turn:1.25,difficulty:2.2},
  DOUBLE_STEP:{stars:5,label:'Doble cambio de paso',setup:2.7,turn:3.8,difficulty:3.1}
});

const v8Ranges={
  PACE:[2.05,3.6],SIDE_STEP:[2.05,3.75],SWERVE:[2.65,4.35],
  BODY_FEINT:[1.95,3.55],DUMMY_PASS:[2.0,3.65],GOOSE_STEP:[2.25,4.1],DOUBLE_STEP:[2.25,4.05]
};

export function selectFootwork(profile,{gap,support,load,lateral,random,v8=false,wing=false,allowDouble=true}){
  const chance=limit(.15+(wing?.15:0)+profile.flair*.012+(profile.decisions-10)*.005+Math.max(0,lateral)*.015-load*.24,.08,.62);
  if(random[0]>=chance)return null;
  if(v8){
    const candidates=Object.entries(moves).filter(([name,move])=>{
      if(!allowDouble&&name==='DOUBLE_STEP'||move.stars>profile.stars||(name==='DUMMY_PASS'&&!support))return false;
      const [lo,hi]=v8Ranges[name];
      return gap>=lo&&gap<=hi;
    });
    if(!candidates.length)return null;
    const flair=Math.max(0,profile.flair-9);
    const space=Math.max(0,lateral);
    const ranked=candidates.map(([name,move])=>{
      const base=name==='SIDE_STEP'?1.65+space*.14:
        name==='GOOSE_STEP'?2.15+flair*.18+space*.06:
        name==='DOUBLE_STEP'?2.5+flair*.2+space*.08:
        name==='SWERVE'?.78+space*.09:
        name==='BODY_FEINT'?1.0+flair*.05:
        name==='DUMMY_PASS'?.88:.82;
      return {name,move,weight:wing&&name==='SWERVE'?base*.25:base};
    });
    let draw=random[1]*ranked.reduce((total,item)=>total+item.weight,0);
    return (ranked.find(item=>(draw-=item.weight)<=0)??ranked.at(-1)).name;
  }
  const candidates=Object.entries(moves).filter(([name,move])=>move.stars<=profile.stars&&
    Math.abs(gap-move.setup)<1.45&&(name!=='DUMMY_PASS'||support));
  if(!candidates.length)return null;
  const ranked=candidates.map(([name,move])=>({name,move,
    weight:(1+Math.max(0,lateral)*(name==='SWERVE'||name==='SIDE_STEP'?.14:.02))*
      (1+Math.max(0,profile.flair-10)*move.difficulty*.035)/(1+move.difficulty*.65)}));
  let draw=random[1]*ranked.reduce((total,item)=>total+item.weight,0);
  return (ranked.find(item=>(draw-=item.weight)<=0)??ranked.at(-1)).name;
}

// Stable build shared by the renderer and physical model. Keep it independent
// of the persisted skill profile so historical squads retain their identity.
export function buildTraits(id,slot,varied=false){
  const seed=varied?variation(id,'build'):playerVariation(id),noise=shift=>(((seed>>>shift)&63)/63-.5)*(varied?.75:1);
  const lock=slot===4||slot===5,front=slot<=3;
  const height=(lock?1.11:slot===9?.94:1)+noise(11)*.14;
  const width=(front?1.26:slot<=8?1.10:slot===9?.92:.99)+noise(5)*.24;
  return {height,width,stride:height*(1+noise(18)*.12),inertia:width*.75+height*.25};
}

// Stable individual movement style & sporting temperament derived outside
// the persisted profile so historical career hashes remain unchanged.
export function playerStyle(id,profile=null,slot=10){
  const seed=playerVariation(id+'#style');
  const unit=shift=>((seed>>>shift)&63)/63;
  const flair=(profile?.flair??10)/20,agility=(profile?.agility??10)/20;
  const balance=(profile?.balance??10)/20,decisions=(profile?.decisions??10)/20;
  return {
    cadence:.88+unit(0)*.26+(agility-.5)*.08,
    upright:(unit(6)-.5)*2.1+(slot<=5?-.35:slot>=11?.2:0),
    armSwing:.80+unit(12)*.42,
    boldness:limit(.22+flair*.46+agility*.16+(unit(18)-.5)*.28,.05,.96),
    security:limit(.30+balance*.36+decisions*.26+(unit(24)-.5)*.22,.1,.95)
  };
}

// Never append to the historical move table. Old fixtures index that table.
export const repertoire=Object.freeze({...moves,
  DOUBLE_STEP:{...moves.DOUBLE_STEP,stars:4},
  IN_OUT:{stars:3,label:'Adentro y afuera',turn:3.7,difficulty:1.7},
  OUT_IN:{stars:3,label:'Afuera y adentro',turn:3.5,difficulty:1.6},
  STOP_GO:{stars:2,label:'Freno y arranque',turn:.2,difficulty:1.2}
});

// In the rated catalogue, ONE historical team estimate is copied to six
// attributes, then used again for speed, balance, decision-making and stamina.
// Shrink just this shared prior when projecting synthetic adults into V13.
// Keep individual offsets, development, academy and saved ratings untouched.
// Empirical modelling choice, not a URBA coefficient. See XV-V13-CIERRE.
export const seniorPriorWeight=.28;
// XV15: the same estimate also affects every decision and repeated duel.
// Change only the shared starting bias, never an individual training gain.
export const matchPriorWeight=.085;
export function seniorProjection(player,strength,weight=seniorPriorWeight){
  if(player.origin!=='SYNTHETIC_ADULT'||!strength)return player;
  const attributes={...player.attributes};
  for(const k of ['carry','defense','ruck','passing','goalKicking','kicking']){
    const bias=k==='kicking'?Math.sign(strength):strength;
    attributes[k]=limit(attributes[k]-bias*(1-weight),1,20);
  }
  return {...player,attributes};
}

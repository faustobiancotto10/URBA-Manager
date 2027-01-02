import {youthQuality} from '../club/staff.mjs';
import {deriveStream} from '../deterministic.ts';
import {seasonDays,isRatedTop14,isTop14} from '../competition/catalog.mjs';

export const ACADEMY_LEVELS=['M15','M16','M17','M19'];
import {urbaRating} from '../competition/urba-ratings.mjs';
const attributes=['carry','defense','passing','goalKicking','kicking','ruck'];
const focuses={
  CONTACT:['carry','ruck'],
  DEFENSE:['defense','ruck'],
  SKILLS:['passing','kicking','goalKicking'],
};
const firstNames=['Nicolás','Mateo','Ignacio','Lautaro','Franco','Bruno','Santiago','Tadeo','Dante','Pedro','Julián','Teo','Juan','Tomás','Gael'];
const surnames=['Arrieta','Gadea','Roldán','Morales','Funes','Blanco','Coria','Soria','Garay','Ibarra','Correa','Ríos','Figueroa','Paz','Ponce'];
const requireThat=(condition,code)=>{if(!condition)throw Error(code)};

export function academyName(id){
  const match=/^(.+-first)-m(15|16|17|19)-(\d{4})(?:-r(\d{2}))?(?:-([b-d]))?-p(\d{2})$/.exec(id);
  if(!match)return null;
  const shift=4*Math.max(0,Number(match[3])-2027)+Array.from(match[1]).reduce((count,letter)=>count+letter.charCodeAt(0),0)+Number(match[2])-19+(Number(match[4]??0)*3);
  const squad=(match[5]?.charCodeAt(0)??97)-97;
  const index=Number(match[6])-1;
  if(index<0||index>=firstNames.length)return null;
  return firstNames[(index+shift+3*squad+15)%15]+' '+surnames[(index*7+shift+4*squad+15)%15];
}

export function academy(state,edition,teamId,level='M19'){
  const existing=level==='M19'?state.academy:state.youthGroups?.[level];
  if(existing)return existing;
  const ceiling=Number(level.slice(1));
  const seed=Number.parseInt(state.seed.slice(0,8),16)+(19-ceiling)*97+Math.max(0,edition.season-2027)*17;
  const form=isRatedTop14(edition)&&level==='M19'?Math.round(urbaRating(teamId,level)*.6):0;
  const players=Array.from({length:15},(_,index)=>{
    const position=index+1;
    const playerId=teamId+'-'+level.toLowerCase()+'-'+edition.season+'-p'+String(position).padStart(2,'0');
    return {playerId,position,age:level==='M19'?17+(index+seed)%3:ceiling-(index+seed)%2,appearances:0,attributes:Object.fromEntries(
      attributes.map((key,slot)=>[key,7+form-Math.floor((19-ceiling)/2)+(seed+index*13+slot*7)%6+(position>=9&&slot>=2&&slot<=4?1:0)])
    )};
  });
  return {players,results:[],seniorSlots:{}};
}

export function academyReservePlayers(state,edition,teamId,level){
  return academy({seed:state.seed},edition,teamId,level).players;
}

const eligible=player=>player.age>=18&&player.appearances>=2;
const graduated=(group,id)=>Object.values(group.seniorSlots).includes(id);
const currentRound=(state,edition)=>seasonDays(edition).findIndex(day=>day+1>state.day)+1;

// One draw per age. Permute only unplayed dates within each leg so a
// migrating career retains its recorded opponents, local dates and scores.
export function youthRound(edition,level,round,cutoff=0){
  if(!isTop14(edition)||level==='M19'||round<=cutoff||!round)return round;
  const leg=edition.roundCount/2;
  const start=Math.max(cutoff,round<=leg?0:leg);
  const count=(round<=leg?leg:2*leg)-start;
  return start+1+(round-start-1+{M15:7,M16:4,M17:1}[level])%count;
}
export function cutoffRound(state,edition){
  return state.alignedAt?.through??Math.max(seasonDays(edition).filter(day=>day<=state.day).length,...Object.values(state.youthGroups??{}).map(g=>g.results?.at(-1)?.round??0));
}

export function academyReadModel(state,edition,teamId,level='M19'){
  if(!teamId)return null;
  const group=academy(state,edition,teamId,level),round=currentRound(state,edition);
  const source=state.alignedAt||!state.revision?youthRound(edition,level,round,cutoffRound(state,edition)):round;
  const fixture=edition.fixtures.find(row=>row.round===source&&[row.homeTeamId,row.awayTeamId].includes(teamId));
  const opponent=fixture&&(fixture.homeTeamId===teamId?fixture.awayTeamId:fixture.homeTeamId);
  const day=state.day;
  return {
    next:opponent&&!group.results.some(result=>result.round===round)?{round,opponent,home:fixture.homeTeamId===teamId}:null,
    results:group.results,
    lastIntake:group.lastIntake??null,
    players:group.players.map(player=>{
      const promoted=graduated(group,player.playerId);
      const recovery=Math.max(0,day-(player.lastPlayedDay??0))*.055;
      return {...player,promoted,minutes:player.minutes??player.appearances*70,
        fatigue:Math.max(0,(player.fatigue??0)-recovery),injured:(player.readyDay??0)>day,
        replacements:level==='M19'&&eligible(player)&&round&&!promoted&&(player.readyDay??0)<=day
          ? Object.values(state.players).filter(senior=>senior.teamId===teamId&&senior.position===player.position&&senior.origin==='SYNTHETIC_ADULT'&&!state.life?.exits.some(x=>x.pid===senior.playerId)).map(senior=>senior.playerId)
          : []};
    }),
  };
}

export async function playAcademyMatch(state,edition,teamId,{round,focus,level='M19'},modern=false){
  requireThat(typeof focus==='string'&&Object.hasOwn(focuses,focus),'ACADEMY_FOCUS');
  requireThat(ACADEMY_LEVELS.includes(level),'ACADEMY_LEVEL');
  const view=academyReadModel(state,edition,teamId,level);
  requireThat(view.next?.round===round,'ACADEMY_FIXTURE');
  if(modern&&level==='M19'){
    const updated=await playM19(state,edition,teamId,view.next,focus,false);
    return {...updated,revision:state.revision+1};
  }
  const group=structuredClone(academy(state,edition,teamId,level));
  const squad=group.players.filter(player=>!graduated(group,player.playerId));
  const rng=await deriveStream(state.seed,'xoshiro128ss-v1',state.universeId,'academy',teamId,String(round),level.toLowerCase()+'-v1');
  const outcome=(chance,kicking)=>{
    let score=0;
    for(let step=0;step<9;step++)if(rng()/4294967296<chance)score+=5+(rng()/4294967296<kicking?2:0);
    for(let step=0;step<3;step++)if(rng()/4294967296<.28)score+=3;
    return score;
  };
  const average=squad.reduce((total,p)=>total+p.attributes.carry+p.attributes.passing,0)/Math.max(1,squad.length*2);
  const replacements=15-squad.length;
  const quality=youthQuality(state.staff,level);
  const score=outcome(.30+quality*.025+average*.011+(view.next.home?.035:0)+(focus==='CONTACT'?.035:0)-replacements*.012,focus==='SKILLS'?.69:.60);
  const rival=isRatedTop14(edition)&&level==='M19'?urbaRating(view.next.opponent,level)*.019:0;
  const against=outcome(.38+rival+replacements*.012-(focus==='DEFENSE'?.047:0),.63);
  for(const player of squad){
    player.appearances++;
    for(const attribute of focuses[focus]){
      const gain=(.16+(rng()/4294967296)*.20)*(1+.18*quality);
      player.attributes[attribute]=Math.min(18,Math.round((player.attributes[attribute]+gain)*100)/100);
    }
  }
  group.results.push({...view.next,focus,score,against,replacements});
  return {...state,revision:state.revision+1,...(level==='M19'?{academy:group}:{youthGroups:{...state.youthGroups,[level]:group}})};
}

export function promoteAcademyPlayer(state,edition,teamId,{prospectId,replacesId}){
  const group=academy(state,edition,teamId);
  const prospect=group.players.find(player=>player.playerId===prospectId);
  const senior=state.players[replacesId];
  requireThat(currentRound(state,edition)&&prospect&&eligible(prospect)&&(prospect.readyDay??0)<=state.day&&!graduated(group,prospectId)&&
    senior?.teamId===teamId&&senior.position===prospect.position&&senior.origin==='SYNTHETIC_ADULT','ACADEMY_PROMOTION');
  const players={...state.players};
  delete players[replacesId];
  players[prospectId]={...senior,playerId:prospectId,origin:'ACADEMY_GRADUATE',age:prospect.age,familiarity:.72,
    attributes:{...prospect.attributes},potential:Object.fromEntries(attributes.map(key=>[key,Math.min(20,prospect.attributes[key]+5)])),
    job:state.life?.growthFrom?'FLEXIBLE':'STUDENT',blockedTrainingDays:state.life?.growthFrom?[]:[1],fatigue:{CONTACT:0,RUNNING:0,MENTAL:0},fitness:{CONTACT:.65,RUNNING:.65,MENTAL:.65},
    trainingMinutes:0,matchMs:0,attendedSessions:0};
  delete players[prospectId].injury;
  return {...state,revision:state.revision+1,players,academy:{...group,seniorSlots:{...group.seniorSlots,[replacesId]:prospectId}}};
}

export function recruitM15(state,edition,teamId,finance){
  const group=academy(state,edition,teamId,'M15');
  requireThat(currentRound(state,edition)&&finance.month!==group.lastIntake?.month,'ACADEMY_INTAKE');
  const weakest=[...group.players].sort((a,b)=>
    Object.values(a.attributes).reduce((sum,n)=>sum+n,0)-Object.values(b.attributes).reduce((sum,n)=>sum+n,0)||a.position-b.position)[0];
  const month=finance.month.slice(5);
  const playerId=teamId+'-m15-'+edition.season+'-r'+month+'-p'+String(weakest.position).padStart(2,'0');
  const base=7+finance.intakeBonus;
  const recruit={playerId,position:weakest.position,age:15,appearances:0,
    attributes:Object.fromEntries(attributes.map((key,index)=>[key,base+(weakest.position+Number(month)+index)%3]))};
  const players=group.players.map(player=>player===weakest?recruit:player);
  const lastIntake={month:finance.month,playerId,replacedId:weakest.playerId};
  return {...state,revision:state.revision+1,youthGroups:{...state.youthGroups,M15:{...group,players,lastIntake}}};
}

// One fixture, one deterministic stream, whether played manually or at the
// senior match day. The caller owns the revision and the atomic save.
async function playM19(state,edition,teamId,fixture,focus,automatic){
  const {round,opponent,home}=fixture;
  const day=seasonDays(edition)[round-1];
  const group=structuredClone(academy(state,edition,teamId));
  // Select exactly one fit player per position. An academy cover player
  // keeps his identity and development after the original starter returns.
  let replacements=0;
  const squad=academyReservePlayers(state,edition,teamId,'M19').map(base=>{
    const fit=group.players.find(p=>p.position===base.position&&!graduated(group,p.playerId)&&(p.readyDay??0)<=day);
    if(fit){
      if(fit.cover)replacements++;
      return fit;
    }
    const code=String(round).padStart(2,'0');
    const player={...base,playerId:base.playerId.replace(/-p([0-9]{2})$/,'-r'+code+'-p$1'),cover:true,
      attributes:Object.fromEntries(Object.entries(base.attributes).map(([k,n])=>[k,Math.max(1,n-1)]))};
    group.players.push(player);
    replacements++;
    return player;
  });
  const visitors=academyReservePlayers(state,edition,opponent,'M19');
  const random=await deriveStream(state.seed,'xoshiro128ss-v1',state.universeId,'academy',teamId,edition.season===2027?String(round):edition.season+'-'+round,'m19-v2');
  const roll=()=>random()/4294967296;
  const load=p=>Math.max(0,(p.fatigue??0)-Math.max(0,day-(p.lastPlayedDay??0))*.055);
  const average=(players,key)=>players.reduce((sum,p)=>sum+p.attributes[key]*(1-.2*load(p)),0)/Math.max(1,players.length);
  const actions=[];
  function attack(players,defenders,own){
    const strength=(average(players,'carry')+average(players,'passing')+average(players,'ruck'))/3;
    const chance=.38+(own?youthQuality(state.staff,'M19')*.024:(state.life?.clubs[opponent]?.youth.M19.skills.youth??0)*.0012)+.024*(strength-average(defenders,'defense'))+(own===home?.035:0)
      +(own&&focus==='CONTACT'?.04:0)-(!own&&focus==='DEFENSE'?.05:0)+(own?-1:1)*replacements*.012;
    const kicker=players.reduce((best,p)=>!best||p.attributes.goalKicking>best.attributes.goalKicking?p:best,null);
    const accuracy=Math.min(.92,.23+(kicker?.attributes.goalKicking??7)*.037+(own&&focus==='SKILLS'?.06:0));
    let score=0,tries=0;
    for(let i=0;i<12;i++){
      const penalty=i%4===3;
      if(roll()>=(penalty?.4*accuracy:chance))continue;
      const scorer=penalty?kicker:players[Math.floor(roll()*players.length)];
      const points=penalty?3:roll()<accuracy?7:5;
      if(!penalty)tries++;
      score+=points;
      actions.push({minute:1+Math.floor((i+roll())*70/12),own,points,scorer:scorer?.playerId??null,kicker:kicker?.playerId??null});
    }
    return {score,tries};
  }
  const us=attack(squad,visitors,true),them=attack(visitors,squad,false);
  actions.sort((a,b)=>a.minute-b.minute);
  for(const player of squad){
    const fatigue=load(player);
    player.minutes=(player.minutes??player.appearances*70)+70;
    player.appearances++;
    player.lastPlayedDay=day;
    player.fatigue=Math.min(1,fatigue+.35+roll()*.12);
    if(roll()<.003+fatigue*.02)player.readyDay=day+10;
    const scored=actions.filter(a=>a.own&&a.scorer===player.playerId&&a.points>=5).length;
    player.tries=(player.tries??0)+scored;
    player.points=(player.points??0)+scored*5+actions.reduce((n,a)=>n+(a.own&&a.kicker===player.playerId?a.points%5:0),0);
    for(const key of focuses[focus]){
      const gain=(.16+roll()*.20)*(1-fatigue*.5)*(1+.18*youthQuality(state.staff,'M19'));
      player.attributes[key]=Math.min(18,Math.round((player.attributes[key]+gain)*100)/100);
    }
  }
  group.results.push({...fixture,focus,automatic,replacements,lineup:squad.map(p=>p.playerId),score:us.score,against:them.score,
    tries:us.tries,triesAgainst:them.tries,actions});
  group.results.sort((a,b)=>a.round-b.round);
  return {...state,academy:group};
}

export async function settleM19(state,edition,teamId){
  if(!teamId)return state;
  const days=seasonDays(edition);
  const played=new Set(state.academy?.results.map(r=>r.round));
  let next=state;
  for(const f of edition.fixtures){
    if(days[f.round-1]>state.day||played.has(f.round))continue;
    const home=f.homeTeamId===teamId;
    if(!home&&f.awayTeamId!==teamId)continue;
    const fixture={round:f.round,home,opponent:home?f.awayTeamId:f.homeTeamId};
    next=await playM19(next,edition,teamId,fixture,next.academy?.results.at(-1)?.focus??'SKILLS',true);
    played.add(f.round);
  }
  return next;
}

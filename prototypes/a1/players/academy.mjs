import {deriveStream} from '../deterministic.ts';
import {seasonDays,TOP14_RATED} from '../competition/catalog.mjs';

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
  const shift=Array.from(match[1]).reduce((count,letter)=>count+letter.charCodeAt(0),0)+Number(match[2])-19+(Number(match[4]??0)*3);
  const squad=(match[5]?.charCodeAt(0)??97)-97;
  const index=Number(match[6])-1;
  if(index<0||index>=firstNames.length)return null;
  return firstNames[(index+shift+3*squad+15)%15]+' '+surnames[(index*7+shift+4*squad+15)%15];
}

function academy(state,edition,teamId,level='M19'){
  const existing=level==='M19'?state.academy:state.youthGroups?.[level];
  if(existing)return existing;
  const ceiling=Number(level.slice(1));
  const seed=Number.parseInt(state.seed.slice(0,8),16)+(19-ceiling)*97;
  const form=edition.catalogVersion===TOP14_RATED&&level==='M19'?Math.round(urbaRating(teamId,level)*.6):0;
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

export function academyReadModel(state,edition,teamId,level='M19'){
  if(!teamId)return null;
  const group=academy(state,edition,teamId,level),round=currentRound(state,edition);
  const fixture=edition.fixtures.find(row=>row.round===round&&[row.homeTeamId,row.awayTeamId].includes(teamId));
  const opponent=fixture&&(fixture.homeTeamId===teamId?fixture.awayTeamId:fixture.homeTeamId);
  return {
    next:opponent&&!group.results.some(result=>result.round===round)?{round,opponent,home:fixture.homeTeamId===teamId}:null,
    results:group.results,
    lastIntake:group.lastIntake??null,
    players:group.players.map(player=>{
      const promoted=graduated(group,player.playerId);
      return {...player,promoted,
        replacements:level==='M19'&&eligible(player)&&round&&!promoted
          ? Object.values(state.players).filter(senior=>senior.teamId===teamId&&senior.position===player.position&&senior.origin==='SYNTHETIC_ADULT').map(senior=>senior.playerId)
          : []};
    }),
  };
}

export async function playAcademyMatch(state,edition,teamId,{round,focus,level='M19'}){
  requireThat(typeof focus==='string'&&Object.hasOwn(focuses,focus),'ACADEMY_FOCUS');
  requireThat(ACADEMY_LEVELS.includes(level),'ACADEMY_LEVEL');
  const view=academyReadModel(state,edition,teamId,level);
  requireThat(view.next?.round===round,'ACADEMY_FIXTURE');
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
  const score=outcome(.30+average*.011+(view.next.home?.035:0)+(focus==='CONTACT'?.035:0)-replacements*.012,focus==='SKILLS'?.69:.60);
  const rival=edition.catalogVersion===TOP14_RATED&&level==='M19'?urbaRating(view.next.opponent,level)*.019:0;
  const against=outcome(.38+rival+replacements*.012-(focus==='DEFENSE'?.047:0),.63);
  for(const player of squad){
    player.appearances++;
    for(const attribute of focuses[focus]){
      const gain=.16+(rng()/4294967296)*.20;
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
  requireThat(currentRound(state,edition)&&prospect&&eligible(prospect)&&!graduated(group,prospectId)&&
    senior?.teamId===teamId&&senior.position===prospect.position&&senior.origin==='SYNTHETIC_ADULT','ACADEMY_PROMOTION');
  const players={...state.players};
  delete players[replacesId];
  players[prospectId]={...senior,playerId:prospectId,origin:'ACADEMY_GRADUATE',age:prospect.age,familiarity:.72,
    attributes:{...prospect.attributes},potential:Object.fromEntries(attributes.map(key=>[key,Math.min(20,prospect.attributes[key]+5)])),
    job:'STUDENT',blockedTrainingDays:[1],fatigue:{CONTACT:0,RUNNING:0,MENTAL:0},fitness:{CONTACT:.65,RUNNING:.65,MENTAL:.65},
    trainingMinutes:0,matchMs:0,attendedSessions:0};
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

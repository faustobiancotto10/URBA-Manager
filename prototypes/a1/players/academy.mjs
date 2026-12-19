import {deriveStream} from '../deterministic.ts';
import {seasonDays} from '../competition/catalog.mjs';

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
  const match=/^(.+-first)-m19-\d{4}-p(\d{2})$/.exec(id);
  if(!match)return null;
  const shift=Array.from(match[1]).reduce((count,letter)=>count+letter.charCodeAt(0),0);
  const index=Number(match[2])-1;
  if(index<0||index>=firstNames.length)return null;
  return firstNames[(index+shift)%15]+' '+surnames[(index*7+shift)%15];
}

function academy(state,edition,teamId){
  if(state.academy)return state.academy;
  const seed=Number.parseInt(state.seed.slice(0,8),16);
  const players=Array.from({length:15},(_,index)=>{
    const position=index+1;
    const playerId=teamId+'-m19-'+edition.season+'-p'+String(position).padStart(2,'0');
    return {playerId,position,age:17+(index+seed)%3,appearances:0,attributes:Object.fromEntries(
      attributes.map((key,slot)=>[key,7+(seed+index*13+slot*7)%6+(position>=9&&slot>=2&&slot<=4?1:0)])
    )};
  });
  return {players,results:[],seniorSlots:{}};
}

const eligible=player=>player.age>=18&&player.appearances>=2;
const graduated=(group,id)=>Object.values(group.seniorSlots).includes(id);
const currentRound=(state,edition)=>seasonDays(edition).findIndex(day=>day+1>state.day)+1;

export function academyReadModel(state,edition,teamId){
  if(!teamId)return null;
  const group=academy(state,edition,teamId),round=currentRound(state,edition);
  const fixture=edition.fixtures.find(row=>row.round===round&&[row.homeTeamId,row.awayTeamId].includes(teamId));
  const opponent=fixture&&(fixture.homeTeamId===teamId?fixture.awayTeamId:fixture.homeTeamId);
  return {
    next:opponent&&!group.results.some(result=>result.round===round)?{round,opponent,home:fixture.homeTeamId===teamId}:null,
    results:group.results,
    players:group.players.map(player=>{
      const promoted=graduated(group,player.playerId);
      return {...player,promoted,
        replacements:eligible(player)&&round&&!promoted
          ? Object.values(state.players).filter(senior=>senior.teamId===teamId&&senior.position===player.position&&senior.origin==='SYNTHETIC_ADULT').map(senior=>senior.playerId)
          : []};
    }),
  };
}

export async function playAcademyMatch(state,edition,teamId,{round,focus}){
  requireThat(typeof focus==='string'&&Object.hasOwn(focuses,focus),'ACADEMY_FOCUS');
  const view=academyReadModel(state,edition,teamId);
  requireThat(view.next?.round===round,'ACADEMY_FIXTURE');
  const group=structuredClone(academy(state,edition,teamId));
  const squad=group.players.filter(player=>!graduated(group,player.playerId));
  const rng=await deriveStream(state.seed,'xoshiro128ss-v1',state.universeId,'academy',teamId,String(round),'m19-v1');
  const outcome=(chance,kicking)=>{
    let score=0;
    for(let step=0;step<9;step++)if(rng()/4294967296<chance)score+=5+(rng()/4294967296<kicking?2:0);
    for(let step=0;step<3;step++)if(rng()/4294967296<.28)score+=3;
    return score;
  };
  const average=squad.reduce((total,p)=>total+p.attributes.carry+p.attributes.passing,0)/Math.max(1,squad.length*2);
  const replacements=15-squad.length;
  const score=outcome(.30+average*.011+(view.next.home?.035:0)+(focus==='CONTACT'?.035:0)-replacements*.012,focus==='SKILLS'?.69:.60);
  const against=outcome(.38+replacements*.012-(focus==='DEFENSE'?.047:0),.63);
  for(const player of squad){
    player.appearances++;
    for(const attribute of focuses[focus]){
      const gain=.16+(rng()/4294967296)*.20;
      player.attributes[attribute]=Math.min(18,Math.round((player.attributes[attribute]+gain)*100)/100);
    }
  }
  group.results.push({...view.next,focus,score,against,replacements});
  return {...state,academy:group,revision:state.revision+1};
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

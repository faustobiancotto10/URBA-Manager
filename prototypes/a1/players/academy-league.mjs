import {initialYouth} from '../club/community.mjs';
import {seasonDays} from '../competition/catalog.mjs';
import {academyReservePlayers,youthRound,cutoffRound} from './academy.mjs';

import {urbaRating,youthDepth} from '../competition/urba-ratings.mjs';

const levels=['M15','M16','M17','M19'];
const letters=['A','B','C','D'];
export const youthPaths={
  BALANCED:{label:'Equilibrado',training:'Pase, apoyo y defensa con carga pareja.'},
  RESULTS:{label:'Priorizar resultados',training:'Contacto, defensa colectiva y situaciones de partido. Favorece el rendimiento inmediato.'},
  DEVELOPMENT:{label:'Priorizar desarrollo',training:'Destrezas, toma de decisiones y juego en espacios chicos. Acelera la mejora técnica.'}
};

export function academyLetters(teamId,level,division='TOP14'){
  if(division==='DEVELOPMENT')return ['A'];
  if(division!=='TOP14')return letters.slice(0,division==='CLASSIC'?1:2);
  const count=level==='M19'?3:Math.min(4,Math.max(2,youthDepth(teamId,level)));
  return letters.slice(0,count);
}

export function setYouthPath(state,level,path){
  if(!levels.slice(0,-1).includes(level)||typeof path!=='string'||!Object.hasOwn(youthPaths,path))throw Error('ACADEMY_PATH');
  const history=state.youthPaths?.[level]??[];
  if((history.at(-1)?.path??'BALANCED')===path)throw Error('NO_DOMAIN_CHANGE');
  const updated=history.filter(entry=>entry.day!==state.day);
  return {...state,revision:state.revision+1,youthPaths:{...state.youthPaths,[level]:[...updated,{day:state.day,path}]}};
}

function pathOn(state,level,day){
  return state.youthPaths?.[level]?.findLast(entry=>entry.day<=day)?.path??'BALANCED';
}

function hash(value){
  let number=2166136261;
  for(const char of value)number=Math.imul(number^char.charCodeAt(0),16777619);
  return number>>>0;
}

const skills=['passing','kicking','goalKicking'];
function simulatedScore(seed,level,letter,round,team,home,path,coaching){
  const attack=3.6+coaching+urbaRating(team,level,letter)*.29+(home?.25:0)+(path==='RESULTS'?.65:path==='DEVELOPMENT'?-.20:0);
  const draw=hash([seed,level,letter,round,team].join('/'));
  const tries=Math.max(0,Math.floor(attack+(draw%61-30)/10));
  return tries*5+Math.floor(tries*(.45+((draw>>>8)%37)/100))*2+((draw>>>16)%3)*3;
}

// The background M19 divisions use the same players as their displayed
// rosters. Calculate attacking and defensive strength once per side.
function strengths(state,edition,team,letter){
  const group=academyReservePlayers(state,edition,team,'M19');
  const squad=letter==='A'?group:youthRoster(group,team,'M19',letter,0,[]);
  const average=key=>squad.reduce((sum,p)=>sum+p.attributes[key],0)/squad.length;
  return {attack:(average('carry')+average('passing')+average('ruck'))/3,
    defense:average('defense'),kicker:Math.max(...squad.map(p=>p.attributes.goalKicking))};
}
function reserveScore(seed,round,letter,team,other,home,power,coaching){
  const {attack,kicker}=power.get(team),{defense}=power.get(other);
  const chance=.38+coaching*.06+.024*(attack-defense)+(home?.035:0);
  const accuracy=Math.min(.92,.23+kicker*.037);
  let score=0;
  const roll=(i,k)=>hash([seed,round,letter,team,other,i,k].join('/'))%10000/10000;
  for(let i=0;i<12;i++){
    if(i%4===3){
      if(roll(i,'goal')<.4*accuracy)score+=3;
    }else if(roll(i,'try')<chance)score+=roll(i,'conversion')<accuracy?7:5;
  }
  return score;
}

function leagueSchedule(edition,teams,level,letter,cutoff){
  const draws=edition.fixtures;
  const old=cutoff?historicalDraw(edition,teams,letter).filter(f=>f.round<=cutoff):[];
  const entered=new Set(teams);
  for(let round=cutoff+1;round<=edition.roundCount;round++){
    const source=youthRound(edition,level,round,cutoff);
    for(const f of draws){
      if(f.round===source&&entered.has(f.homeTeamId)&&entered.has(f.awayTeamId))
        old.push({round,homeTeamId:f.homeTeamId,awayTeamId:f.awayTeamId});
    }
  }
  return old;
}
function historicalDraw(edition,teams,letter){
  if(letter==='A')return edition.fixtures;
  const circle=[...teams];
  if(circle.length%2)circle.push(null);
  const rounds=circle.length-1;
  const fixtures=[];
  for(let week=0;week<edition.roundCount;week++){
    for(let i=0;i<circle.length/2;i++){
      const pair=[circle[i],circle[circle.length-1-i]];
      if((week%rounds+i+Math.floor(week/rounds))%2)pair.reverse();
      if(pair.every(Boolean))fixtures.push({round:week+1,homeTeamId:pair[0],awayTeamId:pair[1]});
    }
    circle.splice(1,0,circle.pop());
  }
  return fixtures;
}

function youthRoster(players,team,level,letter,played,paths,development=0){
  const depth=letters.indexOf(letter);
  return players.map(player=>{
    const adjustment=urbaRating(team,level,letter)*.36-depth*.72;
    const playerId=depth?player.playerId.replace(/-p(\d+)$/,'-'+letter.toLowerCase()+'-p$1'):player.playerId;
    const variation=depth?(hash(playerId)%11-5)*.3:0;
    const gains=key=>paths.reduce((total,path)=>total+(path==='DEVELOPMENT'?(skills.includes(key)?.17:.08)
      :path==='RESULTS'?(skills.includes(key)?.02:.075):.055),0);
    const attributes=Object.fromEntries(Object.entries(player.attributes).map(([key,value])=>
      [key,Math.min(18,Math.round((value+adjustment+variation+gains(key)+development)*100)/100)]));
    return {...player,playerId,attributes,appearances:Math.max(player.appearances,played),...(level==='M19'?{minutes:played*70}:{}),
      promoted:depth?false:player.promoted,replacements:depth?[]:player.replacements};
  });
}

export function academyLeague(state,edition,teamId,level,group,top14){
  const division=top14?'TOP14':'CLASSIC';
  const teams=edition.clubs.map(club=>club.teamId);
  const days=seasonDays(edition);
  const seed=edition.season===2027?state.seed:state.seed+'-'+edition.season;
  const program=pathOn(state,level,state.day);
  const squads=Object.fromEntries(academyLetters(teamId,level,division).map(letter=>{
    const enrolled=teams.filter(team=>academyLetters(team,level,division).includes(letter));
    const rows=new Map(enrolled.map(team=>[team,{teamId:team,played:0,won:0,drawn:0,lost:0,points:0,difference:0,pointsFor:0,pointsAgainst:0,bonus:0}]));
    const results=[],fixtures=[];
    const power=level==='M19'?new Map(enrolled.map(id=>[id,strengths(state,edition,id,letter)])):null;
    const training=[];let development=0;
    const tableOnly=level!=='M19'||letter!=='A';
    for(const {round,homeTeamId:home,awayTeamId:away} of leagueSchedule(edition,enrolled,level,letter,cutoffRound(state,edition))){
      const day=days[round-1];
      const own=home===teamId||away===teamId;
      const prior=own&&letter==='A'?group.results.find(row=>row.round===round):null;
      const match={round,homeTeamId:home,awayTeamId:away,localDate:edition.fixtures.find(f=>f.round===round)?.localDate};
      if(!prior&&(state.day<day||own&&!tableOnly)){
        fixtures.push(match);
        continue;
      }
      const path=level==='M19'?'BALANCED':pathOn(state,level,day);
      const grade=state.life?.academyWeeks[round]?.[level];
      const coaching=team=>((grade?.[team]??65)-65)*.009;
      const score=(team,other,isHome)=>power&&day>(state.academyAfter??(state.academyFrom?0:state.day))
        ?reserveScore(seed,round,letter,team,other,isHome,power,coaching(team))
        :simulatedScore(seed,level,letter,round,team,isHome,team===teamId?path:'BALANCED',coaching(team));
      const a=prior?(home===teamId?prior.score:prior.against):score(home,away,true);
      const b=prior?(away===teamId?prior.score:prior.against):score(away,home,false);
      fixtures.push({...match,homeScore:a,awayScore:b});
      for(const [team,scored,conceded] of [[home,a,b],[away,b,a]]){
        const row=rows.get(team);
        row.played++;
        row.won+=Number(scored>conceded);
        row.drawn+=Number(scored===conceded);
        row.lost+=Number(scored<conceded);
        const bonus=Number(top14&&scored<conceded&&conceded-scored<=7);
        row.bonus+=bonus;
        row.points+=(scored>conceded?4:scored===conceded?2:0)+bonus;
        row.pointsFor+=scored;
        row.pointsAgainst+=conceded;
        row.difference+=scored-conceded;
      }
      if(own){
        if(!prior){training.push(path);development+=coaching(teamId)*.15}
        results.push(prior??{round,home:home===teamId,opponent:home===teamId?away:home,
          score:home===teamId?a:b,against:home===teamId?b:a,path});
      }
    }
    const table=[...rows.values()].sort((a,b)=>b.points-a.points||b.difference-a.difference||a.teamId.localeCompare(b.teamId));
    const base=letter==='A'?group.players:academyReservePlayers(state,edition,teamId,level);
    let players=tableOnly?youthRoster(base,teamId,level,letter,rows.get(teamId).played,training,development):base;
    if(state.life)players=players.map(p=>{
      const h=state.life.people[p.playerId]??state.life.academyMood[p.playerId];
      const m=h?.m??initialYouth(state.seed,p.playerId);
      return {...p,motivation:m,trend:h?.delta??0};
    });
    return [letter,{players,table,results,fixtures,next:tableOnly?null:group.next}];
  }));
  return {...group,program,squads};
}

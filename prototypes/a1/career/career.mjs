import {drawCup,nextCup,previousOrder,priorRanks,recordCup,scheduled,chronology} from '../competition/playoffs.mjs';
import {top14Table} from '../competition/season.mjs';
import {squads as startingRatings} from '../competition/top14-squads.mjs';
import {withProgression,prospect} from '../players/development.mjs';
import {withLiving} from '../club/evolution.mjs';
import {withLife,lifeCommand,afterLife,lifeView} from '../club/life.mjs';
import {learn,natural} from '../players/positions.mjs';
import {publicAcademy} from '../players/ratings.mjs';
import {matchCrowd} from '../club/support.mjs';
import {agenda,staffAction,sessionDay,automated,closeStaff} from '../club/microcycle.mjs';
import {currentStaff,staffLabel,rotateStaff} from '../club/staff.mjs';
import {allocation,share,pairPractice,maintain,transfer,rehearse} from '../match/playbook.mjs';
import {penaltyPlanAllowed} from '../match/penalty.mjs';
import {validBook,trained,validChanges} from '../match/strategy.mjs';
import {COVER_XV,contactModel,consolidated,isSpatialModel} from '../match/spatial-laws.mjs';
import {academyLeague,setYouthPath} from '../players/academy-league.mjs';
// Experimental career composition. UI never supplies pins, logs, reducers or decisions.
import {canonicalJSON,canonicalHash} from '../deterministic.ts';
import {makeEdition,validateEdition,isTop14,seasonDays} from '../competition/catalog.mjs';
import {award,DOCUMENTARY} from '../competition/rules.mjs';
import {ENGINE_VERSION,RNG_VERSION,simulateMatch,recordedSpatialResult,summarize} from '../match/engine.mjs';
import {VERSION,createPlayerCycle,makeTrainingWindow,applyTraining,preparePlayerFixture,applyPlayerMatch,restDay,playerReadModel,teamTrainingAvailability,playRivalRound,simultaneous} from '../players/cycle.mjs';
import {reconstruct} from '../integration/confirm.mjs';
import {snapshot,requireThat as ok,prepareCommand,classify,verifyEnvelope} from '../persistence/envelope.mjs';
import {openPersistence} from '../persistence/indexeddb.mjs';
import {cutoffRound,ACADEMY_LEVELS,academyReservePlayers,academyReadModel,settleM19,playAcademyMatch,promoteAcademyPlayer,recruitM15} from '../players/academy.mjs';
import {enhancedPhases} from '../sport-validation.mjs';
import {closeRound,renewClubs} from "../club/evolution.mjs";
import {withManagement,settleMatch,withClubs,financeAction,financeReadModel,settleFinances} from '../club/finances.mjs';
function eq(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(a)){
    if(!Array.isArray(b)||a.length!==b.length)return false;
    for(let i=0;i<a.length;i++)if(!eq(a[i],b[i]))return false;
    return true;
  }
  if(Array.isArray(b))return false;
  const ak=Object.keys(a),bk=Object.keys(b);
  if(ak.length!==bk.length)return false;
  for(const k of ak)if(!Object.hasOwn(b,k)||!eq(a[k],b[k]))return false;
  return true;
}
const own=(o,k)=>Object.hasOwn(o,k);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>own(v,k));
const reject=code=>({accepted:false,reasonCodes:[code]});
const managedTeam = state => state.managedTeamId ?? state.genesis.managedTeamId ?? null;
const clubExists = (edition, id) => edition.clubs.some(club => club.teamId === id);
const includesTeam = (fixture, id) => fixture.homeTeamId === id || fixture.awayTeamId === id;
export const TACTICS = Object.freeze(Object.fromEntries(Object.entries({
  balanced: {carryBias:.5,width:.5,defensivePressure:.5,pace:.5,kickBias:.5},
  territory: {carryBias:.48,width:.38,defensivePressure:.56,pace:.42,kickBias:.84},
  carries: {carryBias:.84,width:.30,defensivePressure:.64,pace:.40,kickBias:.27},
  wide: {carryBias:.27,width:.86,defensivePressure:.54,pace:.74,kickBias:.32}
}).map(([id,tactics])=>[id,Object.freeze(tactics)])));

function rivalPlans(cycle, edition, day, teamId) {
  return edition.clubs.filter(club=>club.teamId!==teamId).map((club,index)=>{
    const squad=Object.values(cycle.players).filter(p=>p.teamId===club.teamId);
    const contactFatigue=squad.reduce((sum,p)=>sum+p.fatigue.CONTACT,0)/squad.length;
    const focus=contactFatigue>.20?'RECOVERY':day%7===3?'SKILLS':['DEFENSE','SCRUM','SKILLS'][(index+Math.floor(day/7))%3];
    return {teamId:club.teamId,focus,minutes:focus==='RECOVERY'?35:day%7===3?45:60};
  });
}
export const MANIFEST=Object.freeze({schemaVersion:'career-v1',catalogVersion:'synthetic-clubs-v1',contractsVersion:'career-experimental-v1',engineVersion:ENGINE_VERSION,rulesetId:'synthetic-match-v2',rulesetVersion:'v2',rngVersion:RNG_VERSION,configVersion:VERSION,calibrationVersion:'synthetic-uncalibrated-v1',hashVersion:'restricted-json-sha256-v1'});
const dateFor=(e,day)=>{const d=new Date(e.startDate+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+day-5);return d.toISOString().slice(0,10)};
const livePreset=tactic=>({balanced:1,territory:2,wide:3,carries:4})[tactic];
const businessErrors=new Set(['LIFE_INVALID','TRAINING_SCOPE','TRAINING_PLAN','TRAINING_FOCUS','TRAINING_SESSION','TRAINING_ATTENDANCE','MISSING_ATTENDANCE','PLAYER_IDEMPOTENCY_CONFLICT','PLAYER_CLOCK','PENDING_FIXTURES','PENDING_WEEK_CLOSURE','REST_WINDOW','FIXTURE_DISPOSITIONS','FIXTURE_DISPOSITION','FIXTURE_DISPOSITION_SCOPE','UNKNOWN_FIXTURE','FIXTURE_ALREADY_APPLIED','FIXTURE_CLOSED_UNPLAYED','POSITION_OR_FRONT_ROW_SHORTFALL','ROSTER_OR_FRONT_ROW_SHORTFALL','MANAGER_LINEUP','MANAGER_POSITION','RIVAL_ROUND']);
for(const code of ['STAFF_INVALID','STAFF_OVERLAP','STAFF_DATE','STAFF_MOVE','STAFF_CONFLICT','ACADEMY_FOCUS','ACADEMY_FIXTURE','ACADEMY_PROMOTION','ACADEMY_LEVEL','ACADEMY_INTAKE','ACADEMY_PATH','FINANCE_ACTION','FINANCE_BUDGET','FINANCE_CASH'])businessErrors.add(code);
const rejectionCodes=new Set([...businessErrors,'INVALID_CAREER_COMMAND','NO_DOMAIN_CHANGE','ROSTER_UNAVAILABLE','MINUTES_SHORTFALL','MATCH_INTERRUPTED','MANAGER_SCOPE','MANAGER_TACTICS']);
export async function createCareerInitial(options){
  const x=snapshot(options);
  ok(exact(x,['edition','seed','constraints'])||exact(x,['edition','seed','constraints','managedTeamId']),'CAREER_OPTIONS');
  const e=makeEdition(x.edition), cycle=await createPlayerCycle(e,{seed:x.seed,constraints:x.constraints});
  const genesis={seed:cycle.seed,constraints:x.constraints};
  if(isTop14(e))ok(clubExists(e,x.managedTeamId),'MANAGER_SCOPE');
  if (own(x,'managedTeamId')) {
    ok(clubExists(e,x.managedTeamId),'MANAGER_SCOPE');
    genesis.managedTeamId=x.managedTeamId;
  }
  return {simDate:dateFor(e,0),seed:cycle.seed,state:{edition:e,genesis,cycle,journal:[]}};
}
async function startNextSeason(s,e,teamId,log){
  const edition=makeEdition({mode:e.catalogVersion,universeId:e.universeId,season:e.season+1});
  const fresh=await createPlayerCycle(edition,{seed:s.seed,constraints:[]});
  const players=Object.fromEntries(Object.entries(s.players).map(([id,p])=>[id,{
    ...p,age:p.age+1,matchMs:0,trainingMinutes:0,attendedSessions:0,fatigue:{CONTACT:0,RUNNING:0,MENTAL:0}
  }]));
  for(const p of Object.values(players))if(p.injury){
    const days=(Date.parse(p.injury.returnDate)-Date.parse(dateFor(edition,0)))/86400000;
    if(days>0)p.injury={...p.injury,until:days};
    else delete p.injury;
  }
  const graduates=s.academy?.seniorSlots??{};
  const retained=academyReadModel(s,e,teamId).players.filter(p=>!p.promoted&&p.age<19);
  const youth=academyReservePlayers(fresh,edition,teamId,'M19').map(incoming=>{
    const prior=retained.find(p=>p.position===incoming.position);
    if(!prior)return incoming;
    return {...incoming,playerId:prior.playerId,attributes:prior.attributes,age:prior.age+1};
  });
  const academy={players:youth,seniorSlots:graduates,results:[]};
  const youthPaths=Object.fromEntries(Object.entries(s.youthPaths??{}).map(([level,items])=>
    [level,[{day:0,path:items.at(-1).path}]]));
  const settled=settleFinances(s,dateFor(e,s.day),dateFor(edition,0)).finances;
  const finances=settled.clubs?renewClubs(settled):settled;
  const {table,results}=aggregates(e,s,log);
  const history=[...(s.history??[]),{season:e.season,table,results,...(s.cup?{cup:s.cup}:{}),m19:s.academy?.results??[]}];
  return {edition,cycle:{...fresh,players,finances,academy,youthPaths,history,...(s.life?.formatFrom?{priorOrder:previousOrder(e.clubs,history)}:{}),
    revision:s.revision+1,academyFrom:s.academyFrom??s.revision+1}};
}
// Capture caller-owned inputs before the transition can await.
export async function transition(base,input){
  return transitionSnapshot(snapshot(base),snapshot(input));
}
async function transitionSnapshot(b,c,capture,modern=true,align=true,archive=null){
  // The archive is immutable and only NEXT_SEASON reads it. Do not pass
  // years of results through every daily player snapshot and clone.
  const {edition:e,cycle,journal}=b.state;
  const {history,...current}=cycle;
  const original=history&&c.type!=='NEXT_SEASON'?current:cycle;
  const teamId=managedTeam(b.state);
  const currentWeek=align&&isTop14(e)&&!original.alignedAt?
    {...original,alignedAt:{revision:b.revision+1,through:cutoffRound(original,e)}}:original;
  // The first upgraded command pins the new model. Replay old receipts
  // without introducing a retroactive ledger or changing historic matches.
  const enabled=isTop14(e)&&teamId&&(!archive||archive.state.cycle.finances?.clubsFrom<=b.revision+1);
  const support=!archive||archive.state.cycle.finances?.supportFrom<=b.revision+1;
  const clubState=enabled?withClubs(currentWeek,dateFor(e,currentWeek.day),teamId,support):currentWeek;
  const business=enabled&&(!archive||archive.state.cycle.finances?.businessFrom<=b.revision+1);
  const living=business&&(!archive||archive.state.cycle.finances?.livingFrom<=b.revision+1);
  const managed=business?withManagement(living?withLiving(clubState):clubState,dateFor(e,currentWeek.day)):clubState;
  const settled=modern?await settleM19(managed,e,teamId):managed;
  const live=enabled&&(!archive||archive.state.cycle.life?.from<=b.revision+1);
  const press=!archive||archive.state.cycle.life?.pressFrom<=b.revision+1;
  const initialized=live?withLife(settled,e,teamId,press):settled;
  const journey=live&&(!archive||archive.state.cycle.life?.journeyFrom<=b.revision+1);
  const ready=journey&&!initialized.life.journeyFrom?
    {...initialized,life:{...initialized.life,journeyFrom:b.revision+1}}:initialized;
  const growth=journey&&(!archive||archive.state.cycle.life?.growthFrom<=b.revision+1);
  const developed=growth&&!ready.life.growthFrom?withProgression(ready,playerReadModel(ready)):ready;
  const rules=growth&&(!archive||archive.state.cycle.life?.formatFrom<=b.revision+1);
  const s=rules?withFormat(developed,e,history,b.log):developed;
  ok(c.universeId===e.universeId&&c.expectedRevision===b.revision&&s.revision===b.revision,'CAREER_SCOPE');
  let next,events=[],resultRef=null,edition=e,confirmedScore;
  let claimedTeam=b.state.managedTeamId;
  try{
    if(s.staff?.week&&s.staff.week.done<4&&['PLAY','TRAIN','CLOSE_WEEK'].includes(c.type))return reject('STAFF_DATE');
    if(c.type==='LIFE'&&live){
      next=lifeCommand(s,e,teamId,c.payload);
    }else if(c.type==='STAFF'||c.type==='SESSION_DAY'){
      if(!teamId||!isTop14(e)||!modern||!c.payload||typeof c.payload!=='object')return reject('MANAGER_SCOPE');
      next=c.type==='STAFF'?staffAction(s,e,teamId,c.payload):await sessionDay(s,e,teamId,c.payload,rivalPlans);
    }else if(c.type==='NEXT_SEASON'&&exact(c.payload,[])){
      if(!modern||!teamId||!isTop14(e)||e.season>=2099)return reject('INVALID_CAREER_COMMAND');
      if(nextCup(s.cup))return reject('PENDING_FIXTURES');
      if(s.day<=seasonDays(e).at(-1))return reject('PENDING_WEEK_CLOSURE');
      ({edition,cycle:next}=await startNextSeason(s,e,teamId,b.log));
      if(s.staff){
        next.staff=rotateStaff(s.staff,dateFor(edition,0));
        if(s.coach){
          next.coach=structuredClone(s.coach);
          maintain(next.coach,edition.season*366);
        }
        automated(next,agenda(next,edition,teamId));
      }
    }else if(c.type==='MANAGE'&&exact(c.payload,['teamId'])){
      if(teamId||!clubExists(e,c.payload.teamId))return reject('MANAGER_SCOPE');
      claimedTeam=c.payload.teamId;
      next={...s,revision:s.revision+1};
    }else if(c.type==='FINANCE_ACTION'&&exact(c.payload,['action'])){
      if(!teamId)return reject('MANAGER_SCOPE');
      next=financeAction(s,dateFor(e,s.day),c.payload.action);
    }else if(c.type==='ACADEMY_PATH'&&exact(c.payload,['level','path'])){
      if(!teamId)return reject('MANAGER_SCOPE');
      next=setYouthPath(s,c.payload.level,c.payload.path);
    }else if(c.type==='ACADEMY_INTAKE'&&exact(c.payload,[])){
      if(!teamId)return reject('MANAGER_SCOPE');
      const date=dateFor(e,s.day);
      const club=settleFinances(s,date,date);
      next=recruitM15(club,e,teamId,financeReadModel(club,date));
    }else if(c.type==='ACADEMY_PLAY'&&(exact(c.payload,['round','focus'])||exact(c.payload,['round','focus','level']))){
      if(!teamId)return reject('MANAGER_SCOPE');
      next=await playAcademyMatch(s,e,teamId,c.payload,modern);
    }else if(c.type==='ACADEMY_PROMOTE'&&exact(c.payload,['prospectId','replacesId'])){
      if(!teamId)return reject('MANAGER_SCOPE');
      if(s.life?.exits.some(x=>x.pid===c.payload.replacesId))return reject('ACADEMY_PROMOTION');
      next=promoteAcademyPlayer(s,e,teamId,c.payload);
    }else if(c.type==='COACH'&&exact(c.payload,['book'])){
      const {book}=c.payload;
      if(!teamId||!isTop14(e)||!modern)return reject('MANAGER_SCOPE');
      if(book!==null&&!validBook(book))return reject('MANAGER_TACTICS');
      if(eq(book,s.coach?.book??null))return reject('NO_DOMAIN_CHANGE');
      const {coach,...prior}=s;
      const practice=book&&trained(coach,book);
      const extras=book?.library?{individual:{}}:{};
      if(book?.library?.v===2&&coach?.pack)extras.pack=coach.pack;
      if(book?.library&&coach?.individual){
        for(const [id,previous] of Object.entries(coach.individual))
          extras.individual[id]=trained({book:coach.book,practice:previous},book);
      }
      next={...prior,revision:s.revision+1,...(book?{coach:{book,practice,...transfer(coach,book),...extras}}:{})};
    }else if(c.type==='TRAIN'){
      const {day,plan}=c.payload;
      let plans;
      if(teamId){
        const {study}=c.payload;
        const practice=plan&&s.coach&&(Number.isInteger(study)||s.coach.book.library?.v===2)&&allocation(study)&&exact(c.payload,['day','plan','study']);
        const targeted=exact(plan,['focus','minutes','playerId','slot'])&&
          s.players[plan.playerId]?.teamId===teamId&&Number.isInteger(plan.slot)&&plan.slot>=1&&plan.slot<=15&&plan.focus!=='RECOVERY';
        if(!(practice||exact(c.payload,['day','plan']))||(plan!==null&&!targeted&&!exact(plan,['focus','minutes'])))return reject('MANAGER_SCOPE');
        plans=rivalPlans(s,e,day,teamId);
        if(plan) plans.push({focus:plan.focus,minutes:plan.minutes,teamId});
        if(!plans.length)return reject('TRAINING_PLAN');
      }else{
        if(!exact(c.payload,['day','plans'])||!Array.isArray(c.payload.plans))return reject('INVALID_CAREER_COMMAND');
        plans=c.payload.plans;
      }
      next=await applyTraining(s,e,makeTrainingWindow(s,e,day,plans));
      if(teamId&&plan?.playerId){
        const id=plan.playerId,p=structuredClone(next.players[id]);
        const attended=p.trainingMinutes-s.players[id].trainingMinutes;
        if(attended>0){
          learn(p,plan.slot,attended*(s.coach?.individual?.[id]?.length?.8:.65));
          if(plan.slot!==natural(p))p.practiceSlot=plan.slot;
          else delete p.practiceSlot;
          next={...next,players:{...next.players,[id]:p}};
        }
      }
      if(teamId&&own(c.payload,'study')){
        const {study}=c.payload,coach=structuredClone(s.coach),row=coach.practice[coach.book.active];
        const squad=Object.values(next.players).filter(p=>p.teamId===teamId);
        const parts=allocation(study),stamp=e.season*366+day;
        maintain(coach,stamp);
        const recent=Object.values(s.confirmed).sort((a,b)=>b.day-a.day).slice(0,2)
          .map(m=>m.pinned.input.teams.find(t=>t.teamId===teamId)?.starters??[]);
        const continuity=recent.length<2?0:recent[0].filter(({playerId:id})=>
          recent[1].some(p=>p.playerId===id)&&next.players[id].trainingMinutes>s.players[id].trainingMinutes).length/15;
        for(const [part,[study]] of parts.entries()){
          const minutesFor=p=>share(p.trainingMinutes-s.players[p.playerId].trainingMinutes,parts,part);
          const attendance=squad.reduce((sum,p)=>sum+minutesFor(p),0);
          const rate=.18+.045*continuity+(study===coach.book.specialty?.035:0);
          row[study]=Math.min(100,row[study]+Math.round(attendance/squad.length*rate));
          if(coach.individual){
            for(const p of squad){
              const elapsed=minutesFor(p);
              const skills=coach.individual[p.playerId]??=coach.practice.map(r=>r.map(()=>0));
              const session=skills[coach.book.active];
              session[study]=Math.min(100,session[study]+Math.round(elapsed*rate*(1-session[study]/125)));
            }
          }
          if(study===5)rehearse(coach,squad,s.players,day,rate,minutesFor,stamp);
          if(study===4&&coach.book.library?.v===2)
            pairPractice(coach.pack??={},squad.filter(p=>p.position<=8).map(p=>({id:p.playerId,minutes:minutesFor(p)})),rate);
        }
        next={...next,coach};
      }
    }else if(c.type==='RIVALS'&&exact(c.payload,['round'])){
      if(!teamId||!isTop14(e)||!Number.isSafeInteger(c.payload.round))return reject('RIVAL_ROUND');
      const current=seasonDays(e).findIndex(day=>day+1>s.day)+1;
      if(c.payload.round!==current)return reject('RIVAL_ROUND');
      const ownFixture=e.fixtures.find(f=>f.round===current&&includesTeam(f,teamId));
      if(!own(s.confirmed,ownFixture.fixtureId)&&!own(s.closedFixtures,ownFixture.fixtureId))return reject('PENDING_FIXTURES');
      next=await playRivalRound(s,e,current,teamId);
    }else if(c.type==='PLAY'&&typeof c.payload.fixtureId==='string'){
      const {fixtureId,selection,tactic,phaseModel,penalty,redCardMode}=c.payload;
      const f=scheduled(s,e,fixtureId);
      const knockout=!!f?.stage;
      if(knockout){
        if(nextCup(s.cup)?.fixtureId!==fixtureId)return reject('PENDING_FIXTURES');
        if(!includesTeam(f,teamId)&&!exact(c.payload,['fixtureId']))return reject('MANAGER_SCOPE');
      }else{
        if(isTop14(e)&&(!f||!includesTeam(f,teamId)))return reject('MANAGER_SCOPE');
        if(isTop14(e)&&f.round!==seasonDays(e).findIndex(day=>day+1>s.day)+1)return reject('PENDING_WEEK_CLOSURE');
      }
      let manager;
      const {matchday,...plan}=c.payload;
      if(own(c.payload,'matchday')&&(matchday!==1||!isTop14(e)))return reject('INVALID_CAREER_COMMAND');
      if(!exact(plan,['fixtureId'])){
        // Pin the release algorithm in new commands. Historical PLAY entries
        // and archived tapes keep their original inputs and decisions.
        const {changes,execution,medical,sideline,...regular}=plan;
        if(own(plan,'sideline')&&(sideline!==1||s.coach||!isTop14(e)||phaseModel!==COVER_XV))
          return reject('MANAGER_TACTICS');
        if(own(c.payload,'medical')&&(medical!==1||!consolidated(phaseModel)||!isTop14(e)))return reject('MANAGER_TACTICS');
        if(own(c.payload,'execution')&&(![3,4,5].includes(execution)||!consolidated(phaseModel)||s.coach?.book.library?.v!==2))
          return reject('MANAGER_TACTICS');
        if(own(c.payload,'changes')&&((!s.coach&&!sideline)||!consolidated(phaseModel)||!validChanges(changes)))return reject('MANAGER_TACTICS');
        const enhanced=exact(regular,['fixtureId','selection','tactic','phaseModel','penalty'])||
          exact(regular,['fixtureId','selection','tactic','phaseModel','penalty','redCardMode']);
        if(!enhanced&&!exact(plan,['fixtureId','selection','tactic']))return reject('INVALID_CAREER_COMMAND');
        if(!teamId||!f||!includesTeam(f,teamId))return reject('MANAGER_SCOPE');
        if(typeof tactic!=='string'||!own(TACTICS,tactic))return reject('MANAGER_TACTICS');
        manager={teamId,selection,tactics:TACTICS[tactic],...(sideline?{sideline:livePreset(tactic)}:{})};
        if(enhanced){
          if(!(enhancedPhases(phaseModel)||isSpatialModel(phaseModel))||!penaltyPlanAllowed(phaseModel,penalty))return reject('MANAGER_TACTICS');
          if(redCardMode!==undefined&&!['PERMANENT','RED_20_MIN'].includes(redCardMode))return reject('MANAGER_TACTICS');
          Object.assign(manager,{phaseModel,penalty,execution,medical,changes:changes??[],...(redCardMode?{redCardMode}:{})});
        }
      }
      const p=preparePlayerFixture(s,e,fixtureId,manager);
      if(p.status!=='READY')return reject(p.reason);
      let result;
      if(archive&&isSpatialModel(p.match.input.phaseModel)){
        const start=b.log.length,record=archive.state.cycle.confirmed[fixtureId];
        let end=start;
        while(archive.log[end]?.fixtureId===fixtureId)end++;
        // Older seasons retain events and table history but drop coaching
        // phases and receipts. The complete rebuilt career must still match.
        try{
          result=await recordedSpatialResult(p.match,archive.log.slice(start,end),record?.phases);
          ok(result.status==='COMPLETED'&&(!record||record.logHash===result.logHash&&record.inputHash===result.inputHash),'CAREER_REPLAY_MISMATCH');
        }catch{throw Error('CAREER_REPLAY_MISMATCH')}
      }else result=await simulateMatch(p.match,capture?{capture:true,continuous:true}:{});
      if(result.segments){
        const {logHash,inputHash,segments}=result;
        capture({universeId:e.universeId,fixtureId,logHash,inputHash,segments});
        delete result.segments;
      }
      if(result.status!=='COMPLETED')return reject('MATCH_INTERRUPTED');
      next=await applyPlayerMatch(s,e,p.match,result,manager);events=result.events;resultRef=fixtureId;confirmedScore=result.score;
      if(knockout){
        next={...next,cup:recordCup(s,e,f,result.score,events)};
      }else if(matchday===1){
        const batch=await simultaneous(s,e,f);
        next={...next,rivalResults:{...next.rivalResults,...batch}};
      }
    }else if(c.type==='CLOSE_WEEK'&&(exact(c.payload,['day','dispositions'])||
      exact(c.payload,['day','dispositions','clubManagement'])&&c.payload.clubManagement===true&&teamId)){
      next=await restDay(s,e,c.payload.day,c.payload.dispositions);
      if(c.payload.clubManagement||s.staff)next=settleFinances(next,dateFor(e,s.day),dateFor(e,next.day));
      if(enabled){
        const round=seasonDays(e).indexOf(next.day-1)+1;
        const fixtures=e.fixtures.filter(f=>f.round===round);
        next={...next,finances:closeRound(next.finances,fixtures,next,b.log)};
      }
      if(s.staff)next=closeStaff(s,next,e,teamId,b.log);
    }else return reject('INVALID_CAREER_COMMAND');
  }catch(error){if(businessErrors.has(error.message))return reject(error.message);throw error;}
  if(enabled&&next.day!==s.day)next=settleFinances(next,dateFor(e,s.day),dateFor(edition,next.day));
  if(business&&c.type==='PLAY'&&!s.cup){
    const match=e.fixtures.find(f=>f.fixtureId===resultRef);
    next=settleMatch(next,dateFor(e,next.day),match,confirmedScore);
  }
  if(s.coach&&!next.coach&&c.type!=='COACH')next={...next,coach:s.coach};
  if(next.revision===s.revision)return reject('NO_DOMAIN_CHANGE');
  ok(next.revision===s.revision+1,'CAREER_REVISION');
  if(modern&&(claimedTeam||teamId)){
    if(next.coach?.book.library?.v===2&&next.day!==s.day&&next.coach.work){
      const coach=structuredClone(next.coach);
      maintain(coach,edition.season*366+next.day);
      next={...next,coach};
    }
    next=await settleM19(next,edition,claimedTeam??teamId);
    // Pin the first command under the new calendar. Older commands must
    // reproduce their original results, including manual M19 selections.
    if(!next.academyFrom)next={...next,academyFrom:next.revision,academyAfter:original.day};
  }
  if(live){
    let totals;
    const standings=()=> (totals??=aggregates(e,{...next,history:[]},b.log)).table;
    next=afterLife(s,next,e,edition,teamId,c,confirmedScore,events,standings);
    if(rules&&c.type==='CLOSE_WEEK'&&next.day>seasonDays(e).at(-1)&&totals.results.length===e.fixtures.length)
      next={...next,cup:drawCup(e,totals.table)};
  }
  if(s.alignedAt)next={...next,alignedAt:edition===e?s.alignedAt:{revision:s.alignedAt.revision,through:0}};
  if(original!==cycle)next={...next,history};
  const state={...b.state,edition,cycle:next,journal:[...journal,c]};
  if(claimedTeam)state.managedTeamId=claimedTeam;
  return {accepted:true,state,simDate:dateFor(edition,next.day),appendEvents:events,cursors:{commands:next.revision,fixtureEvents:b.log.length+events.length},resultRef};
}
// Old command prefixes must keep their own table order and news. A completed
// 26-round save receives its draw on read and pins it on its next command.
function withFormat(state,e,history,log){
  if(state.life.formatFrom)return state;
  const s={...state,life:{...state.life,formatFrom:state.revision+1},priorOrder:previousOrder(e.clubs,history)};
  if(s.day>seasonDays(e).at(-1)){
    const totals=aggregates(e,s,log.filter(x=>own(s.confirmed,x.fixtureId)));
    if(totals.results.length===e.fixtures.length)s.cup=drawCup(e,totals.table);
  }
  return s;
}
function rankTeams(a,b){
  return b.points-a.points||(b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst)||b.pointsFor-a.pointsFor||(a.teamId<b.teamId?-1:1);
}
function aggregates(e,s,log){
  if(s.history)log=log.filter(event=>own(s.confirmed,event.fixtureId));
  const pins=Object.values(s.confirmed).map(x=>x.pinned);
  const rebuilt=reconstruct({fixtures:pins,results:[],table:{},exposureMs:{}},e.universeId,log);
  for(const p of Object.values(s.players))ok(p.matchMs===(rebuilt.exposureMs[p.playerId]??0),'CAREER_EXPOSURE');
  if(!isTop14(e)){
    const table=e.clubs.map(c=>({teamId:c.teamId,name:c.name,...(rebuilt.table[c.teamId]??{played:0,points:0,pointsFor:0,pointsAgainst:0})}));
    table.sort(rankTeams);
    return {table,results:rebuilt.results.map(({fixtureId,resultRevision,score})=>({fixtureId,resultRevision,score}))};
  }
  const tries = {},actions={};
  for(const event of log){
    if(s.life?.formatFrom&&(event.type==='SCORE'||event.payload.ruling?.card))
      (actions[event.fixtureId]??=[]).push(...chronology([event]));
    if(event.type==='SCORE'&&(event.payload.kind==='TRY'||s.life?.formatFrom&&event.payload.kind==='PENALTY_TRY')){
      const byTeam=tries[event.fixtureId]??={};
      byTeam[event.teamId]=(byTeam[event.teamId]??0)+1;
    }
  }
  const results=rebuilt.results.map(({fixtureId,resultRevision,score})=>({fixtureId,resultRevision,score,tries:tries[fixtureId]??{},detail:'FULL',...(s.confirmed[fixtureId].crowd?{crowd:s.confirmed[fixtureId].crowd}:{})}));
  results.push(...Object.values(s.rivalResults));
  if(s.life?.formatFrom){
    const knocks=new Map((s.cup?.games??[]).map(g=>[g.fixtureId,g]));
    for(const r of results){
      const ko=knocks.get(r.fixtureId);
      if(ko){
        r.stage=ko; r.score=ko.score;
        if(ko.extra?.kind==='TRY')r.tries[ko.extra.teamId]=(r.tries[ko.extra.teamId]??0)+1;
      }else if(r.detail==='FULL')r.actions=actions[r.fixtureId]??[];
    }
    const regular=results.filter(r=>!r.stage);
    return {table:top14Table(e.clubs,regular,priorRanks(s.priorOrder)),results};
  }
  const rows=new Map(e.clubs.map(c=>[c.teamId,{teamId:c.teamId,name:c.name,played:0,points:0,pointsFor:0,pointsAgainst:0,bonus:0}]));
  for(const result of results){
    const teams=Object.keys(result.score);
    const records=award(DOCUMENTARY,teams.map(id=>result.score[id]),teams.map(id=>result.tries[id]??0));
    for(const [i,id] of teams.entries()){
      const row=rows.get(id);
      row.played++;
      row.points+=records[i].points;
      row.bonus+=records[i].bo+records[i].bd;
      row.pointsFor+=result.score[id];
      row.pointsAgainst+=result.score[teams[1-i]];
    }
  }
  return {table:[...rows.values()].sort(rankTeams),results};

}
// Verify accepted commands by replay from genesis (or an internally verified
// prefix). Rejected receipts carry no payload in the inherited envelope, so
// only their structure, chronology, and supported reason codes are verifiable.
export function createVerifier(){
  const replay=domainVerifier();
  return async raw=>replay(await verifyEnvelope(raw,MANIFEST,raw.universeId));
}
function domainVerifier(){
  let cached;
  return async function verify(b){
    const {universeId:id,state}=b;
    ok((exact(state,['edition','genesis','cycle','journal'])||exact(state,['edition','genesis','cycle','journal','managedTeamId']))&&
      (exact(state.genesis,['seed','constraints'])||exact(state.genesis,['seed','constraints','managedTeamId']))&&Array.isArray(state.journal),'CAREER_STATE');
    const e=validateEdition(state.edition);
    if(own(state.genesis,'managedTeamId'))ok(clubExists(e,state.genesis.managedTeamId)&&!own(state,'managedTeamId'),'MANAGER_SCOPE');
    ok(e.universeId===id&&state.genesis.seed===b.seed&&state.cycle.catalogHash===await canonicalHash(e)&&state.cycle.catalogIdentity===canonicalJSON(e),'CAREER_CATALOG_PIN');
    ok(state.journal.length===b.revision&&state.cycle.revision===b.revision,'CAREER_REVISION');
    let rev=0,idx=0;
    for(const receipt of b.receipts){
      if(receipt.accepted){
        const c=state.journal[idx++],p=await prepareCommand(c);
        ok(c.universeId===id&&c.expectedRevision===rev&&c.commandId===receipt.commandId&&p.requestHash===receipt.requestHash&&receipt.newRevision===++rev&&receipt.resultRef===(c.type==='PLAY'?c.payload.fixtureId:null),'CAREER_RECEIPT');
      }else ok(receipt.newRevision===rev&&receipt.reasonCodes.length===1&&rejectionCodes.has(receipt.reasonCodes[0]),'CAREER_REJECTED_RECEIPT');
    }
    ok(rev===b.revision,'CAREER_RECEIPT_COUNT');
    // Old match events stay in the journal. Replay always begins at the
    // original edition, even when opening a save several seasons later.
    const elapsed=state.journal.filter(c=>c.type==='NEXT_SEASON').length;
    const first=elapsed?makeEdition({mode:e.catalogVersion,universeId:e.universeId,season:e.season-elapsed}):e;
    const prior=cached?.id===id?cached:null;
    const usable=prior&&eq(prior.state.edition,e)&&eq(prior.state.genesis,state.genesis)&&prior.revision<=b.revision&&eq(prior.state.journal,state.journal.slice(0,prior.revision))&&eq(prior.log,b.log.slice(0,prior.log.length));
    const baseLen=usable?prior.log.length:0;
    let replay=usable?{revision:prior.revision,state:snapshot(prior.state),log:prior.log}:{revision:0,state:{edition:first,genesis:state.genesis,cycle:await createPlayerCycle(first,state.genesis),journal:[]},log:[]};
    for(const c of state.journal.slice(replay.revision)){
      // Replay and journal entries already belong to this verifier. Avoid
      // serializing the growing log again for each accepted command.
      const modern=state.cycle.academyFrom<=replay.revision+1;
      const d=await transitionSnapshot(replay,c,undefined,modern,state.cycle.alignedAt?.revision<=replay.revision+1,b);
      ok(d.accepted,'CAREER_REPLAY_REJECTED');
      replay={revision:replay.revision+1,state:d.state,log:d.appendEvents.length?[...replay.log,...d.appendEvents]:replay.log};
    }
    ok(eq(replay.state,state)&&eq(replay.log,b.log),'CAREER_REPLAY_MISMATCH');
    ok(b.simDate===dateFor(e,state.cycle.day)&&eq(b.cursors,b.revision?{commands:b.revision,fixtureEvents:b.log.length}:{}),'CAREER_CURSOR');
    const totals=aggregates(e,state.cycle,b.log);
    const cachedLog=replay.log.length===baseLen?replay.log:[...replay.log.slice(0,baseLen),...snapshot(replay.log.slice(baseLen))];
    cached={id,revision:replay.revision,state:snapshot(replay.state),log:cachedLog};
    return {envelope:b,totals};
  };
}
async function model({envelope:b,totals}){
  const {edition:e,cycle}=b.state;
  const teamId=managedTeam(b.state);
  // Recover even a finished legacy season on read without rewriting any
  // signed history. The next accepted command persists the exact projection.
  const settled=await settleM19(cycle,e,teamId);
  const aligned=settled.alignedAt?settled:{...settled,alignedAt:{through:cutoffRound(settled,e)}};
  const ready=teamId&&isTop14(e)?withLife(aligned,e,teamId):aligned;
  const developed=ready.life&&!ready.life.growthFrom?withProgression(ready,playerReadModel(ready)):ready;
  const s=developed.life?withFormat(developed,e,cycle.history,b.log):developed;
  if(s!==developed)totals=aggregates(e,s,b.log);
  const clubGrade=s.finances?.clubs?.[teamId]?.overall??startingRatings[teamId]?.overall??80;
  const academyGroups=teamId?Object.fromEntries(ACADEMY_LEVELS.map(level=>[level,publicAcademy(academyLeague(s,e,teamId,level,academyReadModel(s,e,teamId,level),isTop14(e)),s.life?p=>prospect(p,clubGrade):null)])):null;
  const budget=teamId&&isTop14(e)?withManagement(withLiving(withClubs(s,b.simDate,teamId)),b.simDate):s;
  const calendar=[];
  if(budget.finances?.board){
    for(const f of e.fixtures.filter(f=>includesTeam(f,teamId))){
      if(f.localDate.slice(0,7)<b.simDate.slice(0,7)){
        // Beyond this season, repeat only the month and venue for the estimate.
        calendar.push({...f,localDate:String(e.season+1)+f.localDate.slice(4)});
      }else if(f.localDate>=b.simDate&&!s.confirmed[f.fixtureId]&&!s.closedFixtures[f.fixtureId])calendar.push(f);
    }
  }
  const finances=teamId?financeReadModel(budget,b.simDate,calendar):null;
  if(finances)finances.ledger=finances.ledger.map(r=>r.action==='STAFF'?{...r,label:staffLabel(r.label)}:r);
  const appearances={};
  const observations={};
  if(s.coach)for(const ev of b.log){
    if(!own(s.confirmed,ev.fixtureId))continue;
    const id=ev.payload.feedTeamId??ev.teamId;
    if(!id)continue;
    const o=observations[id]??={passes:0,kicks:0,subs:0,rucks:0,ms:0,tackles:0,carries:0,opponentHalf:0,wide:0,line:[0,0],scrum:[0,0]};
    o.lastDay=s.confirmed[ev.fixtureId].day;
    if(ev.type==='CARRY'){
      const home=s.confirmed[ev.fixtureId].pinned.pins.homeTeamId;
      o.carries++;
      if((home===id)===(ev.period===1)?ev.fieldAfter.x>5000:ev.fieldAfter.x<5000)o.opponentHalf++;
      if(Math.abs(ev.fieldAfter.y-5000)>3000)o.wide++;
    }
    if(ev.type==='TACKLE')o.tackles++;
    if(ev.type==="PASS")o.passes++;
    if(ev.type==="KICK"||ev.type==="BOX_KICK")o.kicks++;
    if(ev.type==="SUBSTITUTION")o.subs++;
    if(ev.type==="RUCK"&&ev.payload.recycleMs>0){o.rucks++;o.ms+=ev.payload.recycleMs;}
    if(ev.type==="SCRUM"||ev.type==="LINEOUT"){
      const pair=ev.type==="SCRUM"?o.scrum:o.line;pair[1]++;if(id===ev.teamId)pair[0]++;
    }
  }
  for(const [fixtureId,act] of Object.entries(s.confirmed)){
    const round=scheduled(s,e,fixtureId).round;
    for(const [id,row] of Object.entries(act.exposure)){
      if(row.ms>0)(appearances[id]??=[]).push({fixtureId,round,minutes:Math.round(row.ms/60000),contacts:row.contactActions,runs:row.runningActions});
    }
  }
  const staffInfo=teamId&&isTop14(e)?{staff:currentStaff(s.staff),agenda:agenda(s,e,teamId)}:{};
  return snapshot({...staffInfo,...(s.life?{life:lifeView(s,teamId)}:{}),universeId:b.universeId,appearances,observations,coach:s.coach??null,managedTeamId:teamId,academy:academyGroups?.M19??null,academyGroups,finances,history:s.history??[],trainingCalendar:teamTrainingAvailability(s,e,teamId),revision:b.revision,simDate:b.simDate,day:s.day,week:seasonDays(e).findIndex(day=>day+1>s.day)+1||e.roundCount,matchDays:seasonDays(e),mode:isTop14(e)?'TOP14':'CLASSIC',season:e.season,roundCount:e.roundCount,clubs:e.clubs.map(({clubId,teamId,name})=>({clubId,teamId,name})),players:playerReadModel(s),...(s.life?{priorOrder:s.priorOrder,cup:s.cup??null}:{}),fixtures:[...e.fixtures,...(s.cup?.fixtures??[])].map(({fixtureId,homeTeamId,awayTeamId,round,localDate,localTime,stage,label})=>({...(stage?{stage,label,neutral:true}:{}),fixtureId,homeTeamId,awayTeamId,round,localDate,localTime,status:own(s.confirmed,fixtureId)||own(s.rivalResults??{},fixtureId)?'COMPLETED':s.closedFixtures[fixtureId]?.status??'PENDING'})),byes:e.byes.map(({teamId,round,localDate})=>({teamId,round,localDate})),...totals});
}

// Public API: local career store, narrow UI projection. The adapter remains
// private; test fault injection is separate from the command payload.
export async function openCareer(name,{signal}={}){
  const store=await openPersistence(name,MANIFEST,{signal});
  let latest,lastTape,verify=domainVerifier();
  // Only a committed local write can supply this envelope. Cold reads and
  // concurrent changes must still replay the journal through validated().
  function committed(envelope){
    const {edition,cycle}=envelope.state;
    latest={envelope,totals:aggregates(edition,cycle,envelope.log)};
    return latest;
  }
  const validated=async stored=>{
    // The adapter verifies the stored bytes on every read. Reuse the domain
    // replay and aggregates only for the same verified snapshot.
    const id=stored.universeId;
    if(latest?.envelope.universeId===id&&latest.envelope.checksum===stored.checksum)return latest;
    if(lastTape?.universeId!==id)lastTape=null;
    const verified=await verify(stored);
    latest={envelope:stored,totals:verified.totals};
    return latest;
  };
  const checked=async id=>validated(await store.inspect(id));
  async function create(options){
    const initial=await createCareerInitial(options);
    const stored=await store.create(initial.state.edition.universeId,initial);
    lastTape=null;
    // The initial state came from createCareerInitial on this connection.
    // Release any cached prefix from the previous slot and reuse the sealed
    // genesis instead of generating every player and calendar a second time.
    verify=domainVerifier();
    return model(committed(stored));
  }
  async function read(id){return model(await checked(id))}
  async function selection(id,fixtureId){
    const {envelope:b}=await checked(id),teamId=managedTeam(b.state);
    const {cycle,edition}=b.state;
    const state=teamId&&isTop14(edition)?withFormat(withLife(cycle,edition,teamId),edition,cycle.history,b.log):cycle;
    const p=preparePlayerFixture(state,edition,fixtureId,
      teamId?{teamId,phaseModel:COVER_XV,penalty:'AUTO'}:undefined);
    if(p.status!=='READY')return snapshot({status:p.status,fixtureId,reason:p.reason,blocked:p.blocked});
    return snapshot({status:'READY',fixtureId,revision:b.revision,teams:p.match.input.teams.map(({teamId,starters,bench,plannedSubstitutions})=>({teamId,starters,bench,plannedSubstitutions}))});
  }
  function projectFrames(events){
    return events.map(event=>({
      period:event.period,clockMs:event.clockMs,tick:event.payload.tick??null,x:event.fieldAfter.x,y:event.fieldAfter.y,recycleMs:event.payload.recycleMs??null,fromX:event.fieldBefore.x,
      teamId:event.possessionAfter,priorTeamId:event.possessionBefore,
      events:[{type:event.type,teamId:event.teamId,actorIds:event.actorIds,points:event.type==='SCORE'?event.payload.points:0,
        ...(event.type==='POSTS_KICK'?{shot:{from:event.payload.from,to:event.payload.to,height:event.payload.height}}:{}),
        ...(event.payload.uncontested?{uncontested:true}:{}),
        ...(event.payload.leaders?{leaders:event.payload.leaders}:{}),
        ...(event.payload.toss?{toss:event.payload.toss}:{}),
        ...(event.payload.injury?{injury:event.payload.injury}:{}),
        ...(event.payload.celebration?{celebration:event.payload.celebration}:{}),
        ...(event.payload.ground?{ground:true}:{}),
        ...(event.payload.restart?{restart:event.payload.restart}:{}),
        ...(event.payload.finish?{finish:event.payload.finish}:{}),
        ...(event.payload.forward?{forward:true}:{}),
        ...(event.payload.aerial?{aerial:event.payload.aerial,handId:event.payload.handId??null,handTick:event.payload.handTick??null,handHeight:event.payload.handHeight??null}:{}),
        ...(event.payload.weather?{weather:event.payload.weather}:{}),
        ...(event.payload.foot?{foot:event.payload.foot}:{}),
        ...(event.payload.delivery?{delivery:event.payload.delivery}:{}),
        ...(event.payload.spinType?{spinType:event.payload.spinType}:{}),
        ...(event.payload.kickStyle?{kickStyle:event.payload.kickStyle}:{}),
        ...(event.payload.hands?{hands:event.payload.hands}:{}),
        ...(event.payload.release?{release:event.payload.release}:{}),
        ...(event.payload.errant?{errant:true}:{}),
        ...(event.payload.contact?{contact:event.payload.contact}:{}),
        ...(event.payload.fend?{fend:event.payload.fend}:{}),
        ...(event.payload.counter?{counter:true}:{}),
        ...(event.payload.lane?{lane:event.payload.lane}:{}),
        ...(event.payload.combination?{combination:event.payload.combination}:{}),
        line:event.payload.line?.target??null,feed:event.payload.feedTeamId??null,kind:event.payload.kind??null,pattern:event.payload.pattern??null,outcome:event.payload.outcome??null,
        choice:event.payload.choice??null,success:event.payload.success??null,meters:event.payload.metersDelta??null,
        defenderId:event.payload.defenderId??null,airMs:event.payload.airMs??null,intent:event.payload.intent??null,impact:event.payload.impact??null,
        position:event.payload.position??null,carrierId:event.payload.carrierId??null,contenderId:event.payload.contenderId??null,
        ...(event.payload.ruling?{ruling:event.payload.ruling,number:event.payload.number,card:event.payload.ruling.card}:{}),
        reason:event.payload.reason??null,move:event.payload.move??null,fifty:event.payload.fifty===true,gap:event.payload.gap??null}]
    }));
  }
  async function previewMatch(id,payload,trial=null){
    const {envelope:b}=await checked(id);
    const {edition:e,cycle:s}=b.state,teamId=managedTeam(b.state);
    const {fixtureId,selection,tactic,phaseModel,penalty,redCardMode}=payload;
    ok(teamId&&typeof fixtureId==='string'&&typeof tactic==='string'&&own(TACTICS,tactic),'MANAGER_TACTICS');
    const manager={teamId,selection,tactics:TACTICS[tactic],changes:payload.changes??[],phaseModel,penalty,...(redCardMode?{redCardMode}:{})};
    if(!trial&&payload.medical===1)manager.medical=1;
    if(!trial&&payload.sideline===1)manager.sideline=livePreset(tactic);
    if(trial?.book?.library?.v===2)manager.execution=5;
    else if([3,4,5].includes(payload.execution))manager.execution=payload.execution;
    let projected=!trial&&isTop14(e)?withLife(withLiving(withClubs(s,b.simDate,teamId)),e,teamId):s;
    if(trial){
      ok(validBook(trial.book)&&Number.isSafeInteger(trial.seed)&&trial.seed>0&&[0,1,2,3].includes(trial.system),'DRILL');
      const book=trial.book,coach={book,practice:trained(s.coach,book),...transfer(s.coach,book)};
      if(book.library?.v===2&&s.coach){
        if(s.coach.pack)coach.pack=s.coach.pack;
        coach.individual={};
        for(const [id,practice] of Object.entries(s.coach.individual??{}))
          coach.individual[id]=trained({book:s.coach.book,practice},book);
      }
      projected={...s,coach};
    }
    if(!trial&&isTop14(e))projected=withFormat(projected,e,s.history,b.log);
    const p=preparePlayerFixture(projected,e,fixtureId,manager);
    if(p.status!=='READY')throw Error(p.reason??p.status);
    const input=trial?structuredClone(p.match):p.match;
    if(trial){
      input.seed=trial.seed.toString(16).padStart(32,'0');
      const other=input.coaching[Number(input.pins.homeTeamId===teamId)];
      delete other.scouting;
      for(const plan of other.book.plans)plan.system=trial.system;
    }
    const result=await simulateMatch(input,{capture:true,continuous:true});
    if(result.status!=='COMPLETED')throw Error('MATCH_INTERRUPTED');
    if(trial){
      const side=Number(input.pins.awayTeamId===teamId);
      const clips=result.phases.filter(p=>p.move&&p.side===side&&p.started!=null).map(p=>{
        const samples=[];
        for(const segment of result.segments){
          if(segment.period!==p.period)continue;
          const start=segment.startMs??segment.samples[0][6];
          for(const [i,row] of segment.samples.entries()){
            const tick=Math.round((start+i*segment.sampleMs)/200);
            if(tick>=p.tick-2&&tick<=p.tick+65&&row[0]<=(p.end??p.at+8)+1&&samples.at(-1)?.tick!==tick)
              samples.push({tick,row});
          }
        }
        return {...p,samples:samples.map(x=>x.row)};
      }).filter(p=>p.samples.length>1);
      return {clips,log:result.logHash,side};
    }
    const frames=projectFrames(result.events);
    // Show the original substitution instructions. Medical exits are only
    // revealed by the event at the stoppage, never by the pre-match bench.
    const teams=p.match.input.teams.map(({teamId:tid,starters,bench,plannedSubstitutions})=>({
      teamId:tid,starters,bench,plannedSubstitutions:plannedSubstitutions.flatMap(change=>{
        if(!change.injury)return [change];
        const {outPlayerId,inPlayerId,priorMinute:m}=change;
        return m?[{outPlayerId,inPlayerId,period:m<40?1:2,notBeforeClockMs:m%40*60000}]:[];
      })
    }));
    const simultaneousGames=!trial&&!projected.cup&&payload.matchday===1&&isTop14(e)?
      await simultaneous(projected,e,e.fixtures.find(x=>x.fixtureId===fixtureId)):null;
    return {segments:result.segments,live:true,simultaneousGames,crowd:matchCrowd(projected.finances,scheduled(projected,e,fixtureId)??p.match.pins),payload:snapshot(payload),
      ...snapshot({frames,teams,...bodySlots(p.match.input),phases:result.phases??[],coaching:p.match.coaching??null,phaseModel:p.match.pins.phaseModel??null,tactic,managedTeamId:teamId,
        stats:summarize(result.events,p.match.pins),score:result.score,logHash:result.logHash,inputHash:result.inputHash})};
  }
  async function matchReport(id,fixtureId){
    const {envelope:b}=await checked(id);
    const confirmed=b.state.cycle.confirmed[fixtureId];
    if(!own(b.state.cycle.confirmed,fixtureId))throw Error('UNKNOWN_RESULT');
    const events=b.log.filter(event=>event.fixtureId===fixtureId);
    const {pins}=confirmed.pinned;
    const frames=projectFrames(events);
    const teams=confirmed.pinned.input.teams.map(({teamId,starters,bench})=>({teamId,starters,bench}));
    const play=b.state.journal.find(c=>c.type==='PLAY'&&c.payload.fixtureId===fixtureId);
    let segments=null,replaySource='reconstructed';
    if(isSpatialModel(pins.phaseModel)){
      const {edition,cycle}=b.state;
      const tactics=Object.fromEntries(teams.map(({teamId})=>[
        teamId,teamId===confirmed.pinned.input.penaltyPlan.teamId?TACTICS[play.payload.tactic]:
          edition.clubs.find(club=>club.teamId===teamId).tactics
      ]));
      const persisted=lastTape?.logHash===confirmed.logHash&&lastTape.inputHash===confirmed.inputHash?null:
        await store.getReplay(id,fixtureId);
      let replay=null;
      if(lastTape?.logHash===confirmed.logHash&&lastTape.inputHash===confirmed.inputHash){
        replay=lastTape;replaySource='memory';
      }else if(persisted&&persisted.logHash===confirmed.logHash&&persisted.inputHash===confirmed.inputHash&&Array.isArray(persisted.segments)){
        replay=persisted;replaySource='indexeddb';
      }else{
        replay=await simulateMatch({...confirmed.pinned,seed:cycle.seed,tactics,...(confirmed.coaching?{coaching:confirmed.coaching}:{})},{capture:true,continuous:true});
        if(replay.logHash!==confirmed.logHash||replay.inputHash!==confirmed.inputHash){
          replaySource='events';
          replay=null;
        }else await store.putReplay({universeId:id,fixtureId,inputHash:confirmed.inputHash,logHash:confirmed.logHash,segments:replay.segments});
      }
      // Transfer ownership to the report. Persistent replays are detached
      // IDB reads and the next request will reload or reconstruct the tape.
      segments=replay?.segments;
      lastTape=null;
    }
    return {...(segments?{segments}:{}),replaySource,...snapshot({frames,teams,...bodySlots(confirmed.pinned.input),crowd:confirmed.crowd??null,phases:confirmed.phases??[],coaching:confirmed.coaching??null,phaseModel:pins.phaseModel??null,tactic:play?.payload?.tactic??'balanced',managedTeamId:managedTeam(b.state),stats:summarize(events,pins)})};
  }
  async function execute(input,fault='NONE'){
    let tape;
    const {outcome,envelope}=await store.update(input,async(base,prepared)=>{
      tape=undefined;
      await validated(base);
      if(classify(base,prepared).kind!=='READY')return;
      return transitionSnapshot(base,prepared.command,value=>{tape=value});
    },fault);
    if(envelope){
      // This connection just verified the prefix and produced the suffix.
      // Rebuild and check exposure from the sealed log without simulating it
      // again. Another tab or a cold load still requires domain verification.
      committed(envelope);
      if(tape&&outcome.kind==='COMMITTED'){
        lastTape=tape;
        await store.putReplay(tape);
      }
    }
    return outcome;
  }
  const slots=()=>store.catalog((id,e)=>{
    const state=e?.state,edition=state?.edition;
    if(!edition||!Array.isArray(edition.clubs)||!state.genesis)return {id,unreadable:true};
    const team=managedTeam(state),club=edition.clubs.find(c=>c.teamId===team);
    return {id,checksum:e.checksum,team:club?.teamId,name:club?.name??'Club por elegir',
      season:edition.season,simDate:e.simDate,revision:e.revision};
  });
  return {slots,remove:store.remove,create,read,selection,previewMatch,matchReport,execute,close:()=>store.close()};
}

// A change of shirt should never change body proportions on a replay.
function bodySlots(input){
  return contactModel(input.phaseModel)?{buildSlots:Object.fromEntries(
    input.snapshots.map(s=>[s.playerId,s.eligiblePositions[0]]))}:{};
}

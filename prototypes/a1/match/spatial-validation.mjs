import {maulFoul,ruling,timing} from './world.mjs';
import {legalThrow,restartFault} from './set-play.mjs';
import {referee,matchPolicy} from './discipline.mjs';
import {moves,repertoire,rugbyProfile} from '../players/rugby-profile.mjs';
import {touchMark} from './unit.mjs';
import {penaltyPlanAllowed} from './penalty.mjs';
import {coordinates,identityModel,consolidated,liveSpaceModel,BALANCED_XV,duelsModel,phasePlayModel,TEMPO_MODEL,withinPosts,isFlowLawsModel,isLawsModel,LAWS_MODEL,CONTINUITY_MODEL,isUnitModel,isTacticalModel,isSpatialModel,TICK_MS,HALF_MS,metres,direction,progress,distance,passIsLegal,fiftyTwentyTwo} from './spatial-laws.mjs';
import {passReleaseLegal} from './ball-physics.mjs';

const ok=(value,code)=>{if(!value)throw Error('SPATIAL_'+code);};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const pitchPoint=p=>p&&integer(p.x,0,10000)&&integer(p.y,0,10000);
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const sameSpot=(a,b)=>distance(a,b)<.04;
const scoreKinds={TRY:5,CONVERSION:2,DROP_GOAL:3,PENALTY_GOAL:3};
const attempts={CONVERSION_ATTEMPT:'CONVERSION',GOAL_ATTEMPT:'PENALTY_GOAL',DROP_ATTEMPT:'DROP_GOAL'};
const nextTeam=(t,home,away)=>t===home?away:home;

// Validate the persisted milestones independently of the movement loop.
// The tracking samples are derived from the seed at report time, not stored.
export function validateSpatialLog(input,pins,scope,events,{rosters,players,nominalShortfalls}){
  const {homeTeamId:home,awayTeamId:away}=pins;
  const v14=liveSpaceModel(input.phaseModel);
  const motionPoint=p=>p&&Number.isFinite(p.x)&&p.x>=(v14?-30:0)&&p.x<=(v14?130:100)&&Number.isFinite(p.y)&&p.y>=(v14?-24:0)&&p.y<=(v14?94:70);
  const v13=consolidated(input.phaseModel);
  const plan=input.penaltyPlan,v7=isFlowLawsModel(input.phaseModel),laws=isLawsModel(input.phaseModel),waves=laws||input.phaseModel===CONTINUITY_MODEL;
  ok(input.phaseModel===pins.phaseModel&&isSpatialModel(pins.phaseModel)&&input.sportProfile==='synthetic-match-v2'&&pins.sportProfile===input.sportProfile&&
    plan&&rosters.has(plan.teamId)&&penaltyPlanAllowed(input.phaseModel,plan.choice),'PROFILE');
  ok(scope.universeId===input.universeId&&scope.fixtureId===input.fixtureId&&integer(scope.resultRevision,1,Number.MAX_SAFE_INTEGER)&&Array.isArray(events),'SCOPE');
  const rulingFor=referee(matchPolicy(input)),excluded=new Map(),red20Ready=new Map();
  const played=new Map([...players.keys()].map(id=>[id,0]));
  const scores={[home]:0,[away]:0},seen=new Set();
  const minutes=()=>Object.fromEntries([...played].map(([id,ms])=>[id,ms/60000]));
  const interrupted=code=>({status:'INTERRUPTED',score:null,minutesPlayed:minutes(),diagnostics:[code],acceptedEvents:seen.size});
  if(nominalShortfalls.length)return interrupted('NOMINAL_MINUTES_LIMIT:'+nominalShortfalls.join(','));
  const covers=new Map();
  let pending=null,originRestart=null;
  let prev=null,carrier=null,pass=null,kick=null,tryEvent=null,expectedScore=null,award=null,feed=null,periodEnd=0;
  const teamOf=id=>players.get(id)?.teamId;
  const due=(s,e)=>s.period<e.period||s.period===e.period&&s.notBeforeClockMs<=e.clockMs||
    e.period===1&&e.clockMs===HALF_MS&&s.period===2&&s.notBeforeClockMs===0;
  for(const [i,e] of events.entries()){
    if(i>=10000)return interrupted('EVENT_GUARD');
    const {payload:p,type,teamId:t,period,clockMs,actorIds:actors,possessionBefore:before,possessionAfter:after}=e;
    const roster=rosters.get(t),offense=direction(t,home,period);
    ok(e.sequence===i+1&&e.fixtureId===scope.fixtureId&&e.universeId===scope.universeId&&e.resultRevision===scope.resultRevision&&
      e.payloadVersion===2&&typeof e.eventId==='string'&&e.eventId.length<=128&&!seen.has(e.eventId)&&
      typeof e.phaseId==='string'&&e.phaseId.startsWith('phase-'+period+'-')&&
      e.causeEventIds?.length===(prev?1:0)&&(!prev||e.causeEventIds[0]===prev.eventId)&&
      (t===null||roster)&&Array.isArray(actors)&&actors.length<=(type==='MAUL'&&duelsModel(input.phaseModel)?6:5)&&new Set(actors).size===actors.length,'EVENT_SCOPE');
    ok(integer(period,1,2)&&integer(p?.tick,0,v13?16500:isUnitModel(input.phaseModel)?12420:12175)&&clockMs===Math.min(HALF_MS,p.tick*TICK_MS)&&
      pitchPoint(e.fieldBefore)&&pitchPoint(e.fieldAfter),'CLOCK_FIELD');
    if(prev?.period===period)ok(p.tick>=prev.payload.tick&&same(e.fieldBefore,prev.fieldAfter)&&before===prev.possessionAfter&&
      (periodEnd!==period||type==='MATCH_END')&&prev.type!=='MATCH_END','CHAIN');
    else ok(type==='RESTART'&&p.kind==='KICKOFF'&&p.tick===0&&before===null&&period===(prev?2:1)&&
      (!prev||prev.period===1&&prev.type==='PERIOD_END')&&e.fieldAfter.x===5000,'KICKOFF');
    const now=(period-1)*HALF_MS+clockMs;
    const until=id=>excluded.get(teamOf(id)+'/'+rosters.get(teamOf(id))?.active.get(id))??0;
    const delta=clockMs-(prev?.period===period?prev.clockMs:0);
    for(const r of rosters.values())for(const id of r.active.keys()){
      const ms=played.get(id)+(laws?Math.max(0,Math.min(delta,now-until(id))):delta);
      if(ms>players.get(id).allowedMinutes*60000)return interrupted('ACTUAL_MINUTES_LIMIT:'+id);
      played.set(id,ms);
    }
    for(const [state,key] of [[before,'ballStatusBefore'],[after,'ballStatusAfter']]){
      ok(state===null?e[key]==='DEAD':rosters.has(state)&&e[key]==='LIVE','POSSESSION');
    }
    if(duelsModel(input.phaseModel)&&(type==='SUBSTITUTION'||type==='PERIOD_END')){
      for(const r of rosters.values()){
        // The simulator services temporary front-row cover before normal
        // substitutions. Don't discard a due change while its specialist
        // is returning to the bench at this very stoppage.
        const returning=s=>{
          if(!covers.size||type!=='SUBSTITUTION')return false;
          for(const [id,c] of covers){
            if(s.inPlayerId!==id&&s.outPlayerId!==c.nominated)continue;
            if((red20Ready.get(c.key)?.readyAt??excluded.get(c.key))<=now&&until(id)<=now)return true;
          }
          return false;
        };
        while(r.plan[r.index]&&due(r.plan[r.index],e)&&!returning(r.plan[r.index])&&
          (until(r.plan[r.index].outPlayerId)>(r.plan[r.index].period-1)*HALF_MS+r.plan[r.index].notBeforeClockMs||
            v13&&(!r.active.has(r.plan[r.index].outPlayerId)||!r.bench.has(r.plan[r.index].inPlayerId))))r.index++;
      }
    }
    if(type!=='SUBSTITUTION')ok(actors.every(id=>rosters.get(teamOf(id))?.active.has(id)&&(!laws||now>=until(id))),'ACTOR');
    if(tryEvent&&!expectedScore)ok(['POSTS_KICK','CONVERSION_ATTEMPT'].includes(type),'MISSING_CONVERSION');
    if(expectedScore)ok(type==='SCORE','MISSING_SCORE');
    const actor=id=>actors[0]===id&&roster?.active.has(id);
    const unchanged=()=>ok(before===after,'UNEXPECTED_POSSESSION');
    const location=v14&&p.world?p.world:metres(e.fieldAfter);
    if(v14&&p.world)ok(motionPoint(p.world)&&same(coordinates(p.world),e.fieldAfter),'WORLD');
    switch(type){
      case 'RESTART':{
        originRestart=p.kind;
        const drop22=phasePlayModel(input.phaseModel)&&p.kind==='DROP_22'&&progress(location.x,offense)===22;
        ok(before===null&&after===t&&actor(p.carrierId)&&p.teamId===t&&
          (drop22||['KICKOFF','SCORE_RESTART','DEAD_BALL_RESTART'].includes(p.kind)||
            isUnitModel(input.phaseModel)&&p.kind==='GOAL_DROP'&&t===feed&&progress(location.x,offense)===0),'RESTART');
        if(v13&&p.kind==='KICKOFF'){
          const toss=events[0].payload.toss;
          ok(toss&&[home,away].includes(toss.winner)&&['KICK','END'].includes(toss.choice)&&
            toss.first===(toss.choice==='KICK'?toss.winner:nextTeam(toss.winner,home,away))&&
            t===(period===1?toss.first:nextTeam(toss.first,home,away)),'TOSS');
        }else if(p.kind==='KICKOFF')ok(t===(period===1?home:away),'KICKOFF_TEAM');
        if(feed)ok(t===feed&&(['DEAD_BALL_RESTART','GOAL_DROP'].includes(p.kind)||v14&&drop22),'RESTART_FEED');
        carrier=p.carrierId;feed=null;kick=null;pass=null;award=null;
        break;
      }
      case 'CARRY':{
        unchanged();
        ok(actor(p.actorId)&&p.actorId===carrier&&before===t&&motionPoint(p.from)&&motionPoint(p.to)&&sameSpot(p.to,location)&&
          Number.isFinite(p.metersDelta)&&Math.abs(p.to.x-p.from.x-p.metersDelta)<.03&&integer(p.elapsedMs,200,HALF_MS)&&
          distance(p.from,p.to)<=9.4*p.elapsedMs/1000+.25,'CARRY');
        break;
      }
      case 'PASS':
      case 'OFFLOAD':
      case 'SET_PIECE_FEED':{
        const set=type==='SET_PIECE_FEED';
        unchanged();
        const v11Pass=duelsModel(input.phaseModel);
        ok(actor(p.actorId)&&actors[1]===p.targetId&&p.actorId!==p.targetId&&
          motionPoint(p.from)&&motionPoint(p.to)&&(isUnitModel(input.phaseModel)&&set&&prev?.type==='SCRUM'?
            integer(p.airMs,3600,7200):integer(p.airMs,400,1000))&&sameSpot(p.from,location)&&
          (set?before===null&&['SCRUM','LINEOUT'].includes(prev?.type):before===t&&p.actorId===carrier&&roster.active.has(p.targetId)&&
          (v11Pass?passReleaseLegal(p.from,p.to,offense,players.get(p.actorId).attributes.passing,p.carrierVx??0,p.airMs/1000,true):
            passIsLegal(p.from,p.to,offense,players.get(p.actorId).attributes.passing))),'PASS');
        ok(type!=='OFFLOAD'||prev?.type==='TACKLE'&&prev.payload.outcome==='HELD','OFFLOAD');
        if(identityModel(input.phaseModel)&&!set){
          const dx=offense*(p.released.x-p.from.x);
          const drift=Math.max(0,Math.min(1.35,offense*p.carrierVx*p.airMs*.00058));
          ok(motionPoint(p.released)&&motionPoint(p.catchAt)&&Number.isFinite(drift)&&
            p.forward===(dx-drift>.06)&&Math.abs(p.released.x-p.to.x)<7&&p.released.y===p.to.y,'RELEASE');
          if(!p.weather)ok(same(p.catchAt,p.released),'CATCH');
        }
        if(identityModel(input.phaseModel)&&p.weather){
          const drift=.046*(p.airMs/1000)**2;
          ok(p.weather&&motionPoint(p.catchAt)&&distance(p.catchAt,{
            x:Math.max(v14?-10:0,Math.min(v14?110:100,p.released.x+p.weather.x*drift)),
            y:Math.max(0,Math.min(70,p.released.y+p.weather.y*drift))})<.01,'WIND_CATCH');
        }
        // A validated throw consumes the feed even if the jumper spills it.
        if(set)feed=null;
        pass=e;carrier=null;break;
      }
      case 'RECEPTION':{
        ok(pass&&!(identityModel(input.phaseModel)&&pass.payload.forward)&&actor(p.receiverId)&&p.receiverId===pass.payload.targetId&&p.from===pass.payload.actorId&&after===t&&
          p.tick-pass.payload.tick===pass.payload.airMs/TICK_MS&&distance(location,identityModel(input.phaseModel)&&pass.payload.catchAt||pass.payload.to)<.04,'RECEPTION');
        carrier=p.receiverId;pass=null;feed=null;break;
      }
      case 'SKILL':{
        unchanged();
        const profile=players.get(carrier),book=duelsModel(input.phaseModel)?repertoire:moves;
        const stars=profile&&(profile.rugby??rugbyProfile({...profile,position:roster?.active.get(carrier)},input.phaseModel===BALANCED_XV)).stars;
        ok(isTacticalModel(input.phaseModel)&&actors.length===1&&actor(carrier)&&t===before&&
          roster&&teamOf(p.defenderId)===nextTeam(t,home,away)&&Object.hasOwn(book,p.move)&&p.stars===stars&&
          stars>=book[p.move].stars,'SKILL');
        break;
      }
      case 'EVASION':
      case 'LINE_BREAK':
        unchanged();
        ok(actors.length===1&&actor(carrier)&&t===before&&teamOf(p.defenderId)===nextTeam(t,home,away)&&
          (type==='EVASION'||p.gap>=3.5&&p.gap<=12.1),'EVASION');break;
      case 'MAUL':
        unchanged();
        ok(isUnitModel(input.phaseModel)&&before===t&&actor(carrier)&&p.carrierId===carrier&&
          actors.slice(1).some(id=>teamOf(id)===t)&&actors.some(id=>teamOf(id)!==t)&&
          prev?.type==='RECEPTION'&&events[i-2]?.type==='SET_PIECE_FEED'&&events[i-3]?.type==='LINEOUT','MAUL');
        break;
      case 'TACKLE':
        unchanged();
        if(duelsModel(input.phaseModel)){
          const c=p.contact;
          ok(c&&['FRONT','DIAGONAL','SIDE','CHASE'].includes(c.angle)&&integer(c.ticks,4,14)&&
            (c.net===undefined||Number.isFinite(c.net)&&(c.net<-.45)===(p.outcome==='DOMINANT'))&&
            Array.isArray(p.tacklerIds)&&p.tacklerIds.length===actors.length&&
            actors.every((id,j)=>id===p.tacklerIds[j]&&roster?.active.has(id))&&
            (actors.length===1?!c.assist:actors.length===2&&['DOUBLE','JOIN'].includes(c.assist)&&integer(c.joinTick,1,c.ticks-1)),'WRAP');
        }
        ok((actors.length===1||duelsModel(input.phaseModel)&&actors.length===2)&&t===nextTeam(before,home,away)&&teamOf(p.carrierId)===before&&p.carrierId===carrier&&
          actor(p.tacklerIds?.[0])&&['DOMINANT','HELD','GROUNDED'].includes(p.outcome),'TACKLE');break;
      case 'RUCK':
        unchanged();
        ok(t===before&&actors.length>0&&['FORMED','RETAINED'].includes(p.outcome)&&
          (p.outcome==='RETAINED'?p.retainedByTeamId===t&&actor(actors[0]):p.retainedByTeamId===null),'RUCK');
        if(p.outcome==='RETAINED')carrier=actors[0];break;
      case 'PICKUP':
        ok(actor(p.actorId)&&after===t&&(before===t||before===null),'PICKUP');
        carrier=p.actorId;pass=null;break;
      case 'BOX_KICK':
      case 'KICK':{
        unchanged();
        const penalty=p.kind==='PENALTY';
        ok(actor(p.actorId)&&(penalty?before===null&&award===t:p.actorId===carrier&&before===t)&&
          ['PENALTY','BOX','RESTART','TERRITORY'].includes(p.kind)&&(type==='BOX_KICK')===(p.kind==='BOX')&&
          (type!=='BOX_KICK'||roster.active.get(p.actorId)===9)&&motionPoint(p.from)&&motionPoint(p.to)&&
          motionPoint(p.land)&&sameSpot(p.from,location)&&offense*(p.to.x-p.from.x)>=(penalty?-5:0)&&
          (!p.bounce||motionPoint(p.bounce)&&same(p.bounce,p.land)&&p.bounce.y>0&&p.bounce.y<70)&&
          integer(p.airMs,2000,6500)&&typeof p.eligible==='boolean'&&Array.isArray(p.line)&&p.line.length<=14&&
          new Set(p.line.map(q=>q.id)).size===p.line.length&&p.line.every(q=>q.id!==p.actorId&&roster.active.has(q.id)&&
            q.x>=(v14?-30:0)&&q.x<=(v14?130:100)&&typeof q.retreating==='boolean'&&(q.retreating||offense*(q.x-p.from.x)>=.03)),'KICK');
        if(award===t)award=null;
        kick=e;carrier=null;break;
      }
      case 'CHARGE_DOWN':
        unchanged();
        ok(v13&&kick&&prev===kick&&p.tick===kick.payload.tick+1&&['TERRITORY','BOX'].includes(kick.payload.kind)&&
          actor(p.actorId)&&kick.teamId!==t&&p.kickerId===kick.payload.actorId&&p.height>=.57&&p.height<=2.41&&
          distance(location,kick.payload.from)<11,'CHARGE');
        break;
      case 'HIGH_BALL':{
        ok(kick&&actor(p.winnerId)&&after===t&&kick.teamId===p.kickingTeamId&&
          ['REGAINED','RECEIVED'].includes(p.outcome)&&p.outcome===(t===kick.teamId?'REGAINED':'RECEIVED')&&p.tick>kick.payload.tick,'HIGH_BALL');
        const check=(id,cleared)=>{
          if(!id)return;
          ok(rosters.get(teamOf(id))?.active.has(id),'KICK_ACTIVE');
          const start=kick.payload.line.find(q=>q.id===id);
          if(!start||v13&&prev.type==='CHARGE_DOWN'&&!start.retreating)return;
          const sign=direction(kick.teamId,home,period);
          ok(cleared&&cleared.tick>=kick.payload.tick&&cleared.tick<=p.tick&&cleared.x>=(v14?-30:0)&&cleared.x<=(v14?130:100)&&
            sign*(cleared.by?.x-cleared.x)>=.04&&
            (sign*(kick.payload.land.x-start.x)>=10||sign*(kick.payload.land.x-cleared.x)>=9.98)&&rosters.get(kick.teamId).active.has(cleared.by.id),'KICK_OFFSIDE');
        };
        check(p.winnerId,p.cleared);check(p.contenderId,p.contenderClearance);
        carrier=p.winnerId;kick=null;pass=null;break;
      }
      case 'MARK':
        ok(consolidated(input.phaseModel)&&prev.type==='HIGH_BALL'&&prev.payload.aerial&&
          prev.payload.outcome==='RECEIVED'&&events[i-2]?.payload.kind!=='RESTART'&&
          p.kind==='FREE_KICK'&&p.claimant===carrier&&actors[0]===carrier&&before===t&&after===null&&
          progress(location.x,offense)<=22&&p.depth<=22,'MARK');
        carrier=null;feed=t;break;
      case 'RESTART_FAULT':{
        const atTouch=location.y===0||location.y===70;
        const line=p.kind==='DROP_22'?22:p.kind==='GOAL_DROP'?5:50;
        const depth=progress(location.x,-offense);
        ok(v13&&kick?.payload.kind==='RESTART'&&p.kind===originRestart&&t===nextTeam(kick.teamId,home,away)&&
          before===kick.teamId&&after===null&&actors.length===1&&actors[0]===kick.payload.actorId&&
          p.kickerId===actors[0]&&p.tick-kick.payload.tick===kick.payload.airMs/TICK_MS&&
          sameSpot(location,v14&&atTouch?kick.payload.touchPlane??kick.payload.to:kick.payload.to)&&restartFault(p.kind,depth,{touch:atTouch})===p.reason&&
          Math.abs(progress(p.lineX,-offense)-Math.max(5,Math.min(line,depth)))<.02&&
          (['SCRUM','RETAKE'].includes(p.choice)||atTouch&&['LINEOUT','QUICK_THROW'].includes(p.choice)),'RESTART_FAULT');
        feed=p.choice==='RETAKE'?null:t;carrier=null;kick=null;break;
      }
      case 'QUICK_THROW':
        ok(v13&&before===null&&after===null&&t===feed&&actor(p.actorId)&&actors.length===2&&
          actors[1]===p.targetId&&roster.active.has(p.targetId)&&p.lineX===prev.payload.lineX&&
          (prev.type==='KICK_TOUCH'||prev.type==='RESTART_FAULT'&&prev.payload.choice==='QUICK_THROW')&&
          motionPoint(p.from)&&motionPoint(p.to)&&sameSpot(p.from,metres(prev.fieldAfter))&&
          sameSpot(p.from,location)&&legalThrow(p.lineX,p.from,p.to,offense)&&
          Number.isFinite(p.feetY)&&(p.from.y===0?p.feetY<0:p.feetY>70)&&
          integer(p.tick-prev.payload.tick,1,20)&&integer(p.airMs,200,1200),'QUICK_THROW');
        pass=e;carrier=null;feed=null;break;
      case 'KICK_TOUCH':{
        ok(kick&&t===kick.teamId&&actor(p.kickerId)&&p.kickerId===kick.payload.actorId&&after===null&&
          (v14&&p.contact&&(p.contact.y<=0||p.contact.y>=70)||sameSpot(location,kick.payload.to))&&(location.y===0||location.y===70)&&
          p.fifty===fiftyTwentyTwo(kick.payload.from,v14?location:kick.payload.to,offense,{bounced:v14?p.bounced:!!kick.payload.bounce,eligible:kick.payload.eligible})&&
          p.feedTeamId===(p.fifty||kick.payload.kind==='PENALTY'?t:nextTeam(t,home,away)),'TOUCH');
        if(isUnitModel(input.phaseModel)){
          const touch=touchMark(kick.payload.from,v14?location:kick.payload.to,offense,v14?p.bounced:!!kick.payload.bounce,p.clear,kick.payload.kind==='PENALTY');
          ok(typeof p.clear==='boolean'&&touch.x===p.lineX&&touch.noGain===p.noGain,'TOUCH_MARK');
        }
        feed=p.feedTeamId;kick=null;carrier=null;break;
      }
      case 'LINEOUT':
      case 'SCRUM':
        if(v13&&type==='SCRUM'){
          ok(Array.isArray(p.packs)&&p.packs.length===2&&(!p.uncontested||p.feedTeamId===t),'PACKS');
          for(const [index,pack] of p.packs.entries()){
            const active=rosters.get(index?away:home).active;
            ok(Array.isArray(pack)&&pack.length<=8&&(!p.uncontested||pack.length===8)&&
              new Set(pack.map(a=>a.id)).size===pack.length&&new Set(pack.map(a=>a.slot)).size===pack.length&&
              pack.every(a=>active.has(a.id)&&now>=until(a.id)&&integer(a.slot,1,8)),'PACK');
            if(!p.uncontested)for(const n of [1,2,3]){
              const id=pack.find(a=>a.slot===n)?.id;
              ok(players.get(id)?.frontRowEligibility.includes(n)&&
                (active.get(id)===n||covers.get(id)?.front===n),'FRONT_ROW');
            }
          }
        }
        unchanged();
        ok(before===null&&roster.active.has(p.receiverId)&&actors[0]===p.receiverId&&actors.length===2&&
          p.feedTeamId===feed&&p.winnerTeamId===t&&p.outcome===(t===feed?'RETAINED':'STOLEN'),'SET_PIECE');break;
      case 'TURNOVER':
        ok(after===t&&before===p.fromTeamId&&p.toTeamId===t&&before===nextTeam(t,home,away)&&actor(actors[0])&&
          ['INTERCEPTION','JACKAL','COUNTER_RUCK','LOOSE_BALL'].includes(p.reason)&&
          (p.reason!=='INTERCEPTION'||pass&&p.tick-pass.payload.tick<=pass.payload.airMs/TICK_MS),'TURNOVER');
        carrier=actors[0];pass=null;break;
      case 'HANDLING_ERROR':
        unchanged();ok(pass&&!(identityModel(input.phaseModel)&&pass.payload.forward)&&actor(p.receiverId)&&p.receiverId===pass.payload.targetId&&typeof p.underPressure==='boolean','SPILL');break;
      case 'ADVANTAGE':
        unchanged();
        ok(laws&&before===t&&actors.length===1&&teamOf(actors[0])===nextTeam(t,home,away)&&
          ['PLAY','OVER','RETURN'].includes(p.outcome)&&motionPoint(p.origin)&&
          (p.kind==='SCRUM'&&(p.reason==='KNOCK_ON'||v7&&p.reason==='FORWARD_PASS')||
            p.kind==='PENALTY'&&(p.reason==='LATE_HANDS'||v14&&maulFoul(p.reason)||v7&&['SIDE_ENTRY','NOT_ROLLING'].includes(p.reason))),'ADVANTAGE');
        if(v13){
          if(p.outcome==='PLAY'){
            ok(!pending,'ADVANTAGE_DUPLICATE');
            pending=e;
          }else{
            ok(pending?.teamId===t&&pending.actorIds[0]===actors[0]&&pending.payload.kind===p.kind&&
              pending.payload.reason===p.reason&&same(pending.payload.origin,p.origin),'ADVANTAGE_PAIR');
            if(p.resolution==='TRY')ok(p.outcome==='OVER'&&events[i+1]?.payload.kind==='TRY','ADVANTAGE_TRY');
            if(p.resolution==='SECOND_PENALTY'){
              const next=events[i+1],first=p.selected==='FIRST';
              ok(next?.type==='INFRINGEMENT'&&next.teamId!==t&&next.payload.tick===p.tick&&
                (first?p.kind==='PENALTY'&&p.outcome==='RETURN'&&sameSpot(metres(next.fieldAfter),p.origin)&&
                 motionPoint(next.payload.evidence.incident)&&sameSpot(next.payload.evidence.incident,location):
                 p.selected==='SECOND'&&p.outcome==='OVER'&&same(e.fieldAfter,next.fieldAfter)),'ADVANTAGE_MARK');
            }
            pending=null;
          }
        }
        break;
      case 'INFRINGEMENT':
        ok((before||(v7&&p.reason==='SCRUM_PENALTY'||phasePlayModel(input.phaseModel)&&p.reason==='LINEOUT_CONTACT')&&feed)&&after===null&&actor(actors[0])&&p.offendingTeamId===t&&
          (v14&&maulFoul(p.reason)?p.evidence?.maul?.id===actors[0]||prev?.type==='ADVANTAGE'&&prev.payload.reason===p.reason:(v7&&p.reason==='SCRUM_PENALTY'||phasePlayModel(input.phaseModel)&&p.reason==='LINEOUT_CONTACT')?before===null:waves&&p.reason==='HOLDING_ON'?t===before&&actors[0]===carrier:
            t===nextTeam(before,home,away)&&(p.reason==='RUCK_OFFSIDE'||laws&&['HIGH_TACKLE','DELIBERATE_KNOCK'].includes(p.reason)||
              waves&&['OFF_FEET','LATE_HANDS'].includes(p.reason)||v7&&['SIDE_ENTRY','NOT_ROLLING'].includes(p.reason))),'PENALTY');
        if(laws){
          const id=actors[0],danger=p.evidence?.danger;
          ok(integer(danger,0,p.reason==='HIGH_TACKLE'?2:0)&&integer(p.number,1,23),'EVIDENCE');
          const incident=v13&&prev?.payload.selected==='FIRST'?p.evidence.incident:location;
          const expected=rulingFor({team:t,id,reason:p.reason,time:now,redZone:progress(incident.x,-offense)>=78,danger});
          ok(Object.entries(expected).every(([key,value])=>p.ruling?.[key]===value),'SANCTION');
          if(expected.card){
            const key=t+'/'+roster.active.get(id);
            excluded.set(key,expected.redKind==='RED_20_MIN'?Infinity:(expected.until??Infinity));
            if(expected.redKind==='RED_20_MIN')red20Ready.set(key,{outId:id,readyAt:expected.until});
          }
        }
        award=nextTeam(t,home,away);feed=null;carrier=null;break;
      case 'PENALTY_DECISION':{
        unchanged();
        const within=100-progress(location.x,offense)<=45.04;
        const phasePlay=phasePlayModel(input.phaseModel);
        const repeat=phasePlay&&prev?.payload.reason==='LINEOUT_CONTACT';
        const requested=phasePlay||input.phaseModel===TEMPO_MODEL?withinPosts(location.x,location.y,offense):within;
        ok(before===null&&t===award&&p.awardedTeamId===t&&(['GOAL','TOUCH','TAP'].includes(p.choice)||waves&&p.choice==='SCRUM'||phasePlay&&p.choice==='FIELD'||repeat&&p.choice==='LINEOUT')&&
          (p.choice!=='GOAL'||within)&&
          (plan.teamId!==t||plan.choice==='AUTO'||p.choice===(plan.choice==='GOAL'&&!requested||plan.choice==='LINEOUT'&&!repeat?'TOUCH':plan.choice)),'PENALTY_CHOICE');
        if(p.choice==='TAP'||p.choice==='SCRUM'||p.choice==='LINEOUT')feed=t;
        break;
      }
      case 'POSTS_KICK':
        unchanged();
        ok(actor(p.kickerId)&&motionPoint(p.from)&&motionPoint(p.to)&&sameSpot(location,p.from)&&
          ['CONVERSION','PENALTY','DROP'].includes(p.kind)&&p.tryEventId===(tryEvent?.eventId??null)&&
          (p.kind==='CONVERSION'?tryEvent?.teamId===t&&before===null:p.kind==='PENALTY'?award===t&&before===null:before===t&&carrier===p.kickerId),'POSTS_RELEASE');
        break;
      case 'CONVERSION_ATTEMPT':
      case 'GOAL_ATTEMPT':
      case 'DROP_ATTEMPT':{
        const conversion=type==='CONVERSION_ATTEMPT',penalty=type==='GOAL_ATTEMPT';
        const sign=direction(t,home,period),right=sign===1?100:0;
        if(v13&&type==='DROP_ATTEMPT'&&p.impact==='BLOCK'){
          ok(prev?.type==='POSTS_KICK'&&prev.payload.kind==='DROP'&&p.kind==='DROP'&&p.tryEventId===null&&
            actor(p.kickerId)&&carrier===p.kickerId&&p.kickerId===prev.payload.kickerId&&
            actors.length===2&&actors[1]===p.chargeId&&teamOf(p.chargeId)===nextTeam(t,home,away)&&
            p.tick===prev.payload.tick+1&&p.airMs===TICK_MS&&t===before&&after===before&&p.success===false&&
            same(p.from,prev.payload.from)&&motionPoint(p.to)&&sameSpot(location,p.to)&&
            p.height>=.57&&p.height<=2.41&&sign*(p.to.x-p.from.x)>=0&&distance(p.to,p.from)<7,'DROP_BLOCK');
          carrier=null;break;
        }
        ok(actor(p.kickerId)&&motionPoint(p.from)&&motionPoint(p.to)&&p.to.x===right&&sameSpot(location,p.to)&&
          Number.isFinite(p.height)&&p.height>=0&&Number.isFinite(p.distance)&&
          Math.abs(p.distance-distance(p.from,{x:right,y:35}))<.03&&Number.isFinite(p.angle)&&
          Math.abs(p.angle-Math.atan2(Math.abs(p.from.y-35),Math.abs(right-p.from.x))*180/Math.PI)<.04&&
          (!laws||p.impact===prev.payload.impact&&[null,'SHORT','POST','BAR','BLOCK'].includes(p.impact)&&
            (p.impact!=='BLOCK'||conversion&&teamOf(p.chargeId)===nextTeam(t,home,away)))&&
          p.success===((!laws||!p.impact)&&Math.abs(p.to.y-35)<2.8&&p.height>=3)&&after===null&&
          prev?.type==='POSTS_KICK'&&prev.payload.kind===p.kind&&prev.payload.kickerId===p.kickerId&&
          same(prev.payload.from,p.from)&&same(prev.payload.to,p.to)&&prev.payload.height===p.height&&p.tick-prev.payload.tick===p.airMs/TICK_MS&&
          (conversion?before===null&&tryEvent&&tryEvent.teamId===t&&p.tryEventId===tryEvent.eventId&&
            Math.abs(p.from.y-metres(tryEvent.fieldAfter).y)<.02&&p.tick-tryEvent.payload.tick<=300:
            p.tryEventId===null&&(penalty?before===null&&t===award&&sameSpot(p.from,metres(prev.fieldAfter)):
              t===before&&carrier===p.kickerId)),'GOAL_GEOMETRY');
        if(p.success)expectedScore={kind:attempts[type],actor:p.kickerId,team:t};
        else if(conversion)tryEvent=null;
        if(penalty)award=null;
        carrier=null;break;
      }
      case 'SCORE':
        if(v13&&p.kind==='PENALTY_TRY'){
          ok(t===award&&prev.type==='INFRINGEMENT'&&prev.payload.reason==='HIGH_TACKLE'&&
            prev.payload.ruling.card&&teamOf(prev.payload.evidence.prevented)===t&&
            progress(metres(prev.fieldAfter).x,offense)>=95&&actors.length===0&&p.scorerId===null&&
            before===null&&after===null&&p.points===7&&progress(location.x,offense)===100&&location.y===35,'PENALTY_TRY');
          scores[t]+=7;award=null;carrier=null;break;
        }
        ok(actor(p.scorerId)&&Object.hasOwn(scoreKinds,p.kind)&&p.points===scoreKinds[p.kind]&&after===null&&
          (p.kind==='TRY'?t===before&&p.scorerId===carrier&&p.tryEventId===null&&(v14?
            p.ground&&p.tick-p.begin===timing[p.finish]&&progress(location.x,offense)>=100&&progress(location.x,offense)<110&&location.y>0&&location.y<70:progress(location.x,offense)===100):
            before===null&&expectedScore?.kind===p.kind&&expectedScore.team===t&&expectedScore.actor===p.scorerId&&
            p.tryEventId===(tryEvent?.eventId??null)),'SCORE');
        scores[t]+=p.points;tryEvent=p.kind==='TRY'?e:null;expectedScore=null;carrier=null;break;
      case 'STOPPAGE':
        if(v14&&p.entry){
          const end=location.x<50?0:100,defender=direction(home,home,period)===(end===0?1:-1)?0:1;
          const d=ruling({reason:p.reason,entry:p.entry,end,defender,y:location.y,delayed:p.delayed});
          ok(t===null&&after===null&&p.actorId===actors[0]&&p.entry.end===end&&
            ['TOUCH_DOWN','HELD_UP','KNOCK_ON','TOUCH_IN_GOAL','DEAD_LINE','DOUBT'].includes(p.reason)&&
            p.ground===(p.reason==='TOUCH_DOWN')&&p.restart===d.kind&&sameSpot(d.where,p.where)&&
            p.feedTeamId===(d.side?away:home),'IN_GOAL');
          feed=p.feedTeamId;kick=null;pass=null;carrier=null;break;
        }
        if(v14&&p.reason==='MAUL_STOP'){
          ok(before&&after===null&&p.feedTeamId===nextTeam(before,home,away),'MAUL_STOP');
          feed=p.feedTeamId;carrier=null;pass=null;kick=null;break;
        }
        if(isUnitModel(input.phaseModel)&&p.reason==='HELD_UP'){
          ok(t===null&&after===null&&actors.length===2&&actors[0]===carrier&&carrier===p.carrierId&&
            before===teamOf(carrier)&&actors[1]===p.defenderId&&teamOf(p.defenderId)===nextTeam(before,home,away)&&
            p.feedTeamId===teamOf(p.defenderId)&&progress(location.x,direction(before,home,period))===100,'HELD_UP');
          feed=p.feedTeamId;carrier=null;pass=null;kick=null;break;
        }
        ok(t===null&&after===null&&(['DEAD_BALL','KNOCK_ON','CARRIER_TOUCH','UNPLAYABLE'].includes(p.reason)||v7&&p.reason==='FORWARD_PASS'||duelsModel(input.phaseModel)&&p.reason==='NOT_STRAIGHT')&&
          (p.reason==='DEAD_BALL'||p.reason==='UNPLAYABLE'?actors.length===0:actors.length===1&&actors[0]===p.offenderId),'STOPPAGE');
        if(p.reason==='KNOCK_ON'||p.reason==='CARRIER_TOUCH'||p.reason==='FORWARD_PASS'||p.reason==='NOT_STRAIGHT')feed=nextTeam(teamOf(p.offenderId),home,away);
        if(p.reason==='UNPLAYABLE'){ok(p.feedTeamId===before,'SCRUM_FEED');feed=before;}
        carrier=null;pass=null;kick=null;break;
      case 'SUBSTITUTION':{
        const position=roster?.active.get(p.outPlayerId);
        if(v13&&['FRONT_COVER','FRONT_RETURN'].includes(p.reason)){
          const key=t+'/'+p.front;
          const deadline=red20Ready.get(key)?.readyAt??excluded.get(key);
          const [out,id]=actors;
          ok(before===null&&after===null&&actors.length===2&&out===p.outPlayerId&&id===p.inPlayerId&&
            position===p.position&&integer(position,4,7)&&integer(p.front,1,3)&&until(out)<=now,'FRONT_CHANGE');
          if(p.reason==='FRONT_COVER'){
            ok(deadline>now&&roster.bench.get(id)?.has(p.front)&&players.get(id).frontRowEligibility.includes(p.front)&&
              ![...covers.values()].some(c=>c.key===key),'FRONT_COVER');
            covers.set(id,{front:p.front,key,nominated:out,positions:roster.bench.get(id)});
            roster.bench.delete(id);
          }else{
            const entry=covers.get(out);
            ok(entry?.key===key&&deadline<=now&&entry.nominated===id,'FRONT_RETURN');
            roster.bench.set(out,entry.positions);covers.delete(out);
          }
          roster.active.delete(out);roster.active.set(id,position);break;
        }
        if(duelsModel(input.phaseModel)&&p.reason==='RED_20_MIN'){
          const key=t+'/'+position,pending=red20Ready.get(key);
          ok(before===null&&after===null&&pending&&pending.outId===p.outPlayerId&&now>=pending.readyAt&&
            position===p.position&&roster.bench.has(p.inPlayerId)&&actors.length===2&&
            actors[0]===p.outPlayerId&&actors[1]===p.inPlayerId,'SUBSTITUTION');
          excluded.delete(key);red20Ready.delete(key);
          roster.active.delete(p.outPlayerId);roster.bench.delete(p.inPlayerId);roster.active.set(p.inPlayerId,position);
          break;
        }
        const s=roster?.plan[roster.index];
        ok(before===null&&after===null&&s&&s.injury?.kind===p.injury?.kind&&s.injury?.days===p.injury?.days&&due(s,e)&&position===p.position&&s.outPlayerId===p.outPlayerId&&
          s.inPlayerId===p.inPlayerId&&roster.bench.get(p.inPlayerId)?.has(position)&&actors.length===2&&
          actors[0]===p.outPlayerId&&actors[1]===p.inPlayerId,'SUBSTITUTION');
        roster.active.delete(p.outPlayerId);roster.bench.delete(p.inPlayerId);roster.active.set(p.inPlayerId,position);roster.index++;
        break;
      }
      case 'PERIOD_END':
        ok(t===null&&before===null&&after===null&&p.period===period&&actors.length===0&&clockMs===HALF_MS&&
          !tryEvent&&!expectedScore&&[...rosters.values()].every(r=>!r.plan[r.index]||!due(r.plan[r.index],e)),'PERIOD_END');
        periodEnd=period;feed=null;break;
      case 'MATCH_END':
        ok(period===2&&periodEnd===2&&t===null&&after===null&&actors.length===0&&prev?.type==='PERIOD_END'&&p.status==='COMPLETED','MATCH_END');break;
      default: throw Error('SPATIAL_EVENT_TYPE');
    }
    if(pending)ok(after===pending.teamId,'ADVANTAGE_UNRESOLVED');
    prev=e;seen.add(e.eventId);
  }
  if(prev?.type!=='MATCH_END')return interrupted('INCOMPLETE_LOG');
  return {status:'COMPLETED',score:scores,minutesPlayed:minutes(),diagnostics:[],acceptedEvents:events.length};
}

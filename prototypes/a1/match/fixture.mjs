// Fictional adults; no imported names or actual player ratings.
import {STRICT_SPORT_PROFILE} from '../sport-validation.mjs';
import {ENGINE_VERSION,RNG_VERSION} from './engine.mjs';
export function makeMatch(seed='00112233445566778899aabbccddeeff'){
  const scope={universeId:'u',fixtureId:'f',windowId:'w'},teams=[],snapshots=[],snapshotRevisions={},selectionRevisions={},tactics={};
  for(const teamId of ['home','away']){
    const starters=[],bench=[];
    for(let i=1;i<=23;i++){
      const playerId=teamId+'-'+i,position=i<=15?i:i-15,snapshotRevision=i+10;
      snapshots.push({...scope,playerId,teamId,snapshotRevision,eligiblePositions:[position],frontRowEligibility:position<=3?[position]:[],availability:'AVAILABLE',allowedMinutes:100,attributes:{carry:11+(i%4),defense:11+(i%4),passing:9+(i%5),goalKicking:position===10?16:8,kicking:position>=9?14:7,ruck:11+(i%4)}});
      snapshotRevisions[playerId]=snapshotRevision;
      if(i<=15)starters.push({playerId,position});else bench.push({playerId,eligiblePositions:[position]});
    }
    teams.push({teamId,fixtureId:'f',windowId:'w',selectionRevision:3,starters,bench,plannedSubstitutions:[{outPlayerId:teamId+'-1',inPlayerId:teamId+'-16',period:1,notBeforeClockMs:1200000}]});
    selectionRevisions[teamId]=3;tactics[teamId]={carryBias:.5,width:.5,defensivePressure:.5,pace:.5,kickBias:.5};
  }
  return {input:{...scope,teams,snapshots,sportProfile:STRICT_SPORT_PROFILE},pins:{...scope,sportProfile:STRICT_SPORT_PROFILE,homeTeamId:'home',awayTeamId:'away',snapshotRevisions,selectionRevisions},resultRevision:1,seed,tactics,engineVersion:ENGINE_VERSION,rngVersion:RNG_VERSION};
}

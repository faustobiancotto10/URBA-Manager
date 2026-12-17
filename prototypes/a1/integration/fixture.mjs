const HALF=2400000;
export function fixture(universeId='u',fixtureId='f'){
  const scope={universeId,fixtureId,windowId:'w'},snapshots=[],teams=[],snapshotRevisions={},selectionRevisions={};
  for(const teamId of ['home','away']){
    const starters=[],bench=[];
    for(let i=1;i<=23;i++){
      const playerId=teamId+'-'+i,pos=i<=15?i:i-15,snapshotRevision=i+10;
      snapshots.push({...scope,teamId,playerId,snapshotRevision,eligiblePositions:[pos],frontRowEligibility:pos<=3?[pos]:[],availability:'AVAILABLE',allowedMinutes:100});snapshotRevisions[playerId]=snapshotRevision;
      if(i<=15)starters.push({playerId,position:pos});else bench.push({playerId,eligiblePositions:[pos]});
    }
    selectionRevisions[teamId]=3;teams.push({teamId,fixtureId,windowId:'w',selectionRevision:3,starters,bench,plannedSubstitutions:[]});
  }
  snapshots[0].allowedMinutes=2;
  teams[0].plannedSubstitutions=[{outPlayerId:'home-1',inPlayerId:'home-16',period:1,notBeforeClockMs:60000}];
  const input={...scope,teams,snapshots},pins={...scope,homeTeamId:'home',awayTeamId:'away',snapshotRevisions,selectionRevisions},logScope={universeId:'u',fixtureId:'f',resultRevision:1};
  const events=[];let period=1,x=5000,ball='DEAD',poss=null;
  function add(type,clockMs,teamId,payload,actorIds=[],causeEventIds=[],nextX=x,nextBall=ball,nextPoss=poss){
    const eventId='e'+(events.length+1);
    events.push({...logScope,eventId,sequence:events.length+1,phaseId:'phase-'+eventId,payloadVersion:1,type,period,clockMs,teamId,payload,actorIds,causeEventIds,fieldBefore:{x,y:5000},fieldAfter:{x:nextX,y:5000},ballStatusBefore:ball,ballStatusAfter:nextBall,possessionBefore:poss,possessionAfter:nextPoss});x=nextX;ball=nextBall;poss=nextPoss;return eventId;
  }
  function restart(ms,team,kind){return add('RESTART',ms,team,{kind,teamId:team},[],[],5000,'LIVE',team)}
  function carry(ms,actor,nextX=x){return add('CARRY',ms,poss,{actorId:actor,targetId:null,outcome:'RETAINED',metersDelta:(nextX-x)/100},[actor],[],nextX)}
  function tryScore(ms,actor,cause){return add('SCORE',ms,poss,{kind:'TRY',points:5,scorerId:actor,tryEventId:null},[actor],[cause],x,'DEAD',null)}
  function attempt(ms,team,actor,tr,success){const a=add('CONVERSION_ATTEMPT',ms,team,{tryEventId:tr,success,kickerId:actor},[actor],[tr]);if(success)add('SCORE',ms,team,{kind:'CONVERSION',points:2,scorerId:actor,tryEventId:tr},[actor],[a]);}
  function closePeriod(actor){for(let ms=120000;ms<HALF;ms+=30000)carry(ms,actor);add('STOPPAGE',HALF,null,{reason:'DEAD_BALL'},[],[],x,'DEAD',null);add('PERIOD_END',HALF,null,{period});}
  restart(0,'home','KICKOFF');carry(20000,'home-1',7500);const c=carry(60000,'home-1',10000),tr=tryScore(60000,'home-1',c);attempt(70000,'home','home-2',tr,true);
  add('SUBSTITUTION',70000,'home',{outPlayerId:'home-1',inPlayerId:'home-16',position:1},['home-1','home-16']);restart(80000,'away','SCORE_RESTART');
  add('TURNOVER',90000,'home',{fromTeamId:'away',toTeamId:'home',reason:'CONTACT_LOSS'},['home-16'],[],x,'LIVE','home');closePeriod('home-16');
  period=2;x=5000;restart(0,'away','KICKOFF');carry(20000,'away-1',7500);const c2=carry(60000,'away-1',10000),tr2=tryScore(60000,'away-1',c2);attempt(70000,'away','away-2',tr2,false);restart(80000,'home','SCORE_RESTART');closePeriod('home-16');add('MATCH_END',HALF,null,{status:'COMPLETED'});
  return {input,pins,logScope,events};
}

export const manifest=Object.fromEntries(['schemaVersion','catalogVersion','contractsVersion','engineVersion','rulesetId','rulesetVersion','rngVersion','configVersion','calibrationVersion','hashVersion'].map(k=>[k,'v1']));
export const initial=(state)=>({simDate:'2027-01-01',seed:'00112233445566778899aabbccddeeff',state});
export const pinned=f=>({input:f.input,pins:f.pins,resultRevision:f.logScope.resultRevision});
export const command=(f,id='confirm',expectedRevision=0)=>({universeId:f.input.universeId,commandId:id,expectedRevision,type:'CONFIRM_FIXTURE',payload:{fixtureId:f.input.fixtureId,resultRevision:f.logScope.resultRevision,log:f.events}});

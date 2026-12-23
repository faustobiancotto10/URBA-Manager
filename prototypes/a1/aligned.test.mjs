import test from 'node:test';
import assert from 'node:assert/strict';
import {createCareerInitial} from './career/career.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {academyReadModel} from './players/academy.mjs';
import {academyLeague} from './players/academy-league.mjs';

test('each age travels together, including reserve byes and legacy boundaries',async()=>{
  const id='urba-newman-first';
  const {state:{cycle,edition}}=await createCareerInitial({edition:{universeId:'calendar',mode:TOP14_SQUADS},managedTeamId:id,seed:'00112233445566778899aabbccddeeff',constraints:[]});
  const first=new Set();
  for(const through of [0,3,16])for(const level of ['M15','M16','M17','M19']){
    const s={...cycle,alignedAt:{revision:1,through}};
    const group=academyReadModel(s,edition,id,level);
    const {squads}=academyLeague(s,edition,id,level,group,true);
    if(!through)first.add(group.next.opponent);
    for(const sq of Object.values(squads)){
      const ids=sq.table.map(t=>t.teamId);
      const pairs=fs=>fs.filter(f=>f.round>through&&ids.includes(f.homeTeamId)&&ids.includes(f.awayTeamId))
        .map(f=>[f.round,f.homeTeamId,f.awayTeamId,f.localDate]);
      assert.deepEqual(pairs(sq.fixtures),pairs(squads.A.fixtures));
      if(!through)assert.equal(new Set(sq.fixtures.map(f=>f.homeTeamId+'/'+f.awayTeamId)).size,ids.length*(ids.length-1));
    }
  }
  assert.equal(first.size,4);
});

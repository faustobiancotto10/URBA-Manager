import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialClubs,withLiving,nextMembership,renewClubs,closeRound} from './club/evolution.mjs';
import {withClubs,withManagement,settleMatch} from './club/finances.mjs';
import {matchCrowd} from './club/support.mjs';
import {gameCash} from './club/business.mjs';
import {defaultCoach,identity,palette,readCoach} from './club/identity.mjs';
import {buildAthlete} from './playable/athlete.mjs';
import {portrait} from './playable/portraits.mjs';
import {huddleCue,matchBeats,phrase,reaction,temperament} from './playable/body-language.mjs';
import {banners} from './playable/touchline.mjs';

const sc='urba-san-cirano-first',sic='urba-sic-first',casi='urba-casi-first',ros='urba-atletico-del-rosario-first';
const date='2027-03-13',old=()=>withClubs({revision:13},date,sc);
const fx={fixtureId:'living-game',homeTeamId:sc,awayTeamId:sic,localTime:'15:30',weather:'CLEAR'};
test('Living | old saves keep earned progress, no second adoption or automatic subscription spike',()=>{
  const s=old(),original=structuredClone(s);
  const n=withLiving(s),f=n.finances;
  assert.deepEqual(s,original);
  assert.equal(f.livingFrom,14);
  assert.equal(f.clubs[sic].reputation,90);
  assert.equal(f.clubs[casi].reputation,94);
  assert.equal(f.reputation,38);
  assert.equal(withLiving(n),n);
  for(const [id,c] of Object.entries(f.clubs)){
    assert.ok(banners[id.slice(5,-6)]);
    assert.equal(nextMembership(c,c.reputation).change,0);
  }
  s.finances.reputation=46;
  assert.ok(withLiving(s).finances.reputation>38&&withLiving(s).finances.reputation<90);
  s.finances.reputation=100;
  assert.equal(withLiving(s).finances.reputation,100);
  let c=f.clubs[sc];
  for(let i=0;i<120;i++)c=nextMembership(c,100);
  assert.ok(c.count>13000&&c.count<=18000);
});
test('Living | sustained overperformance by a small club carries across seasons',()=>{
  let f=withLiving(old()).finances;
  const game={rivalResults:{'living-game':{score:{[sc]:24,[sic]:21}}}};
  for(let year=0;year<3;year++){
    for(let r=0;r<26;r++)f=closeRound(f,[fx],game,[]);
    assert.equal(f.clubs[sc].points,104);
    f=renewClubs(f);
    assert.equal(f.clubs[sc].points,0);
  }
  assert.ok(f.reputation>38&&f.clubs[sic].reputation<90);
});
test('Living | same fixture, near vs far, derby, neutral final, rain, capacity and ticket reconciliation',()=>{
  const s=withManagement(withLiving(old()),date),f=s.finances;
  const crowd=matchCrowd(f,fx);
  assert.deepEqual(crowd,matchCrowd(f,fx));
  assert.ok(crowd.total>matchCrowd(f,{...fx,weather:'RAIN'}).total);
  assert.ok(crowd.total>matchCrowd(f,{...fx,localTime:'11:00'}).total);
  assert.ok(matchCrowd(f,{...fx,homeTeamId:casi}).classic);
  const neutral=matchCrowd(f,{...fx,neutral:true,stage:'FINAL',capacity:1234});
  assert.ok(neutral.final&&neutral.visitors>neutral.local&&neutral.other>0);
  assert.equal(neutral.total,neutral.local+neutral.visitors+neutral.other);
  assert.ok(neutral.total<=1234);
  const local={...s,confirmed:{[fx.fixtureId]:{crowd}}};
  f.clubs[ros]={...f.clubs[sic]};
  assert.ok(matchCrowd(f,{...fx,awayTeamId:ros}).visitors<crowd.visitors);
  f.clubs[sc].slump=3;
  assert.ok(matchCrowd(f,fx).local<crowd.local);
  const booked=settleMatch(local,date,fx,{[sic]:22,[sc]:7});
  const r=booked.finances.ledger.at(-1);
  assert.equal(r.tickets,gameCash(true,crowd.total).tickets);
  assert.equal(settleMatch(booked,date,fx,{}),booked);
});
test('Living | same face in pitch, menu and other clubs. Gear has probabilities, never absolutes',()=>{
  const counts=[0,0],looks=new Set();
  for(let i=0;i<1000;i++){
    const id='opaque-'+i;
    const a=identity(id,4),b=identity(id,11);
    for(const k of ['skin','hair','eyes','cut','beard','jaw'])assert.equal(a[k],b[k]);
    counts[0]+=Number(a.headgear==='cap');counts[1]+=Number(b.headgear==='cap');
    looks.add([a.skin,a.hair,a.cut,a.beard,a.jaw].join('-'));
    assert.equal(buildAthlete(id,4).face,palette.skin[a.skin]);
  }
  assert.ok(counts[0]>counts[1]&&counts[0]<240&&counts[1]>0);
  assert.ok(looks.size>280);
  const d={...defaultCoach,first:'Ariel',last:'Luna',hair:3};
  assert.deepEqual(readCoach(JSON.stringify(d)),d);
  assert.equal(buildAthlete('manager',10,null,false,d).hair,palette.hair[3]);
  assert.equal(portrait('id',sc,5),portrait('id',sc,5));
  for(const bad of [{...d,cut:9},{...d,last:'<x>'},{...d,skin:-1},null])
    assert.throws(()=>readCoach(JSON.stringify(bad)),/LIFE_INVALID/);
  console.log('Caps per 1000 locks / wings',counts,'distinct face combinations',looks.size);
});
test('Living | five gestures without repetition, same result across seeks, responses to decisive tries and cards',()=>{
  const pool=['NOD','CLAP','CALL','PUMP','DIRECT'];
  const seq=Array.from({length:20},(_,i)=>phrase('a','talk',pool,i));
  for(let i=0;i<=15;i++)assert.equal(new Set(seq.slice(i,i+5)).size,5);
  const report={teams:[sc,sic].map(teamId=>({teamId})),frames:['SCORE','CARD','SCORE'].map((type,i)=>({
    period:2,clockMs:2300000+i*10000,events:[{type,teamId:sc,points:i===0?5:35}]}))};
  const beats=matchBeats(report);
  assert.ok(beats[0].tight&&beats[0].late&&!beats[2].tight);
  assert.ok(reaction(beats[0],2300100,2,0).level>reaction(beats[0],2300100,2,1).level);
  assert.ok(reaction(beats[1],2310100,2,0).mood<0);
  const cues=id=>Array.from({length:120},(_,i)=>huddleCue(id,temperament(id),0,i/10,12,{...beats[0],deficit:5,fatigue:.7},1));
  assert.deepEqual(cues('a'),cues('a'));
  assert.notDeepEqual(cues('a'),cues('b'));
  assert.ok(cues('a').filter(Boolean).length<105);
});

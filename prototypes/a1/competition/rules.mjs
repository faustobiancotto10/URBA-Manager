import {freeze,requireThat} from './catalog.mjs';
export const SYNTHETIC='synthetic-4-2-0-v1',DOCUMENTARY='urba-superior-2026-documentary-v1';
export const RULESETS=freeze({
 [SYNTHETIC]:{id:SYNTHETIC,revision:1,status:'SYNTHETIC',win:4,draw:2,loss:0,bonus:false,tiebreak:'SYNTHETIC_GLOBAL_ID'},
 [DOCUMENTARY]:{id:DOCUMENTARY,revision:1,status:'DOCUMENTED_2026_PROJECTION_ONLY',season:2026,scope:'URBA Division Superior regular stage, documentary test only',win:4,draw:2,loss:0,bonus:true,minTryDiff:3,maxDeficit:7,tiebreak:'URBA_2026_ART_5',provenance:{url:'https://urbaweb-659150f8efd973a5-endpoint.azureedge.net/wp-content/uploads/2026/03/CAMPEONATO-2026-FINAL.pdf',circular:'15/2026',published:'2026-02-25',accessed:'2026-12-17',locator:'arts. 5–6, pp. 8–9; handoff 7827576185 and receipt 7828006411'}},
 'urba-superior-2027-unverified':{id:'urba-superior-2027-unverified',revision:1,status:'NOT_VERIFIED',season:2027}
});
export function ruleset(id){const r=Object.hasOwn(RULESETS,id)?RULESETS[id]:null;requireThat(r&&r.status!=='NOT_VERIFIED','RULESET_UNKNOWN_OR_UNVERIFIED');return r}
const nat=n=>Number.isSafeInteger(n)&&n>=0;
// Arithmetic helper only; standings consume validated logs, never submitted score/tries.
export function award(id,score,tries){
 const r=ruleset(id);requireThat(Array.isArray(score)&&score.length===2&&score.every(nat)&&Array.isArray(tries)&&tries.length===2&&tries.every(nat)&&tries.every((n,i)=>n*5<=score[i]),'SCORING_INPUT');
 return score.map((s,i)=>{const o=1-i,d=s-score[o],win=d>0,loss=d<0,bo=Number(r.bonus&&win&&tries[i]-tries[o]>=r.minTryDiff),bd=Number(r.bonus&&loss&&-d<=r.maxDeficit),base=win?r.win:loss?r.loss:r.draw;return {base,bo,bd,points:base+bo+bd}});
}

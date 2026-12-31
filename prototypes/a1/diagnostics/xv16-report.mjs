import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load=path=>{
 const rows=readFileSync(path,'utf8').trim().split('\n').map(s=>JSON.parse(s)).sort((a,b)=>a.i-b.i);
 assert.deepEqual(rows.map(r=>r.i),Array.from({length:206},(_,i)=>i));
 return rows;
};
const [before,after]=process.argv.slice(2).map(load);
const groups=[before.slice(0,182),after.slice(0,182),before.slice(182),after.slice(182)];
const sum=(a,f)=>a.reduce((n,r)=>n+f(r),0);
const diff=r=>Math.abs(r.a-r.b);
const metrics={
  'Puntos':r=>r.a+r.b,'Margen absoluto':diff,'Goleadas ≥35 (%)':r=>100*Number(diff(r)>=35),
  'Tries':'try','Penales a palos':'pen_GOAL','Touch':'pen_TOUCH','Scrum':'pen_SCRUM','Rápido':'pen_TAP',
  'Gestos de evasión':'SKILL','Evasiones registradas':'EVASION','Limpias':'escape_CLEAN',
  'Parciales':'escape_PARTIAL','Caídas del defensor':'escape_FALL','Topetazos ganados':'escape_BUMP',
  'Hand-offs ganados':'escape_HANDOFF','Contactos de tackle':'TACKLE','Con ayuda':'assisted',
  'Dominantes':'duel_DRIVEN_BACK','Avance':'duel_ADVANCE','Disputa':'duel_WRESTLE',
  'Frontal':'angle_FRONT','Lateral':'angle_SIDE','Diagonal':'angle_DIAGONAL','Persecución':'angle_CHASE',
  'Quiebres':'LINE_BREAK','Offloads':'OFFLOAD',
};
for(const name of new Set([...before,...after].flatMap(r=>Object.keys(r).filter(k=>/^(from_|finish_)/.test(k)))))metrics[name]=name;
console.log('|Por partido|XV15 (182)|XV16 (182)|XV15 (24)|XV16 (24)|\n|---|---:|---:|---:|---:|');
for(const [label,k] of Object.entries(metrics)){
 const mean=(rows,i)=>i%2===0&&['escape_CLEAN','escape_PARTIAL','escape_FALL'].includes(k)?'s/d':
   (sum(rows,typeof k==='function'?k:r=>r[k]??0)/rows.length).toFixed(2);
 console.log('|'+label+'|'+groups.map(mean).join('|')+'|');
}
console.log('|Metros netos por contacto medido|'+groups.map(rows=>(sum(rows,r=>r.metres)/sum(rows,r=>r.measured)).toFixed(2)).join('|')+'|');
for(const [label,cond] of [
 ['A más de 40 m',([,d])=>d>40],
 ['Últimos 2 min, perdiendo por 4–7',([,,t,s])=>t>=4680&&s<=-4&&s>=-7],
 ['Últimos 5 min, ganando por 1–3 y dentro de 35 m',([,d,t,s])=>d<=35&&t>=4500&&s>=1&&s<=3]
]){
 console.log('|Palos / decisiones · '+label+'|'+groups.map(rows=>{
   const pens=rows.flatMap(r=>r.pens).filter(cond);
   return pens.filter(([k])=>k==='GOAL').length+'/'+pens.length;
 }).join('|')+'|');
}

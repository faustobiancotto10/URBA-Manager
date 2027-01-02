import {playerVariation} from '../players/rugby-profile.mjs';

// Independent feature streams. Opaque player IDs, never names, club, body or behaviour.
export function sample(id,key){
  let n=playerVariation(key+'|'+id);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export const palette={
  skin:['#f8d2b0','#efbb90','#df9c71','#bf825d','#996040','#70422f'],
  hair:['#201b1a','#483025','#835336','#be8a50','#ca602d','#9c9991'],
  eyes:['#412c26','#7d542f','#51704c','#4b7b9a']
};
export const choices={
  skin:['Piel','Claro','Arena','Dorado','Bronce','Café','Oscuro'],
  eyes:['Ojos','Marrón','Avellana','Verde','Azul'],
  hair:['Pelo','Negro','Castaño','Castaño claro','Rubio','Cobrizo','Canoso'],
  cut:['Corte','Corto','Raya','Rulos','Alto','Rapado','Sin pelo'],
  beard:['Barba','Afeitado','Sombra','Corta','Completa','Bigote'],
  jaw:['Cara','Ovalada','Cuadrada','Fina'],
  outfit:['Ropa','Chomba','Remera','Campera','Conjunto'],
  scheme:['Colores','Del club','Azul noche','Gris claro']
};
export const defaultCoach={first:'',last:'',skin:1,eyes:0,hair:1,cut:1,beard:2,jaw:0,outfit:2,scheme:0};
export function readCoach(value){
  let d;
  try{d=JSON.parse(value)}catch{throw Error('LIFE_INVALID')}
  if(!d||Object.keys(d).length!==Object.keys(defaultCoach).length||
    ![d.first,d.last].every(v=>typeof v==='string'&&v.length<=28&&!/[<>\u0000-\u001f]/.test(v))||
    !Object.entries(choices).every(([key,list])=>Number.isInteger(d[key])&&d[key]>=0&&d[key]<list.length-1))
    throw Error('LIFE_INVALID');
  return {...d,first:d.first.trim(),last:d.last.trim()};
}
export const features=['skin','eyes','hair','cut','beard','jaw'];
export function readFace(d){
  if(!d||Object.keys(d).length!==features.length||
    !features.every(k=>Object.hasOwn(d,k)&&Number.isInteger(d[k])&&d[k]>=0&&d[k]<choices[k].length-1))
    throw Error('LIFE_INVALID');
  return Object.fromEntries(features.map(k=>[k,d[k]]));
}
export function identity(id,pos=0,coach=null,appearance=null){
  const r=k=>sample(id,k),pick=(k,weights)=>weights.findIndex(n=>r(k)<n);
  const adult=String(id).startsWith('staff:');
  const skin=pick('skin',[.15,.47,.73,.88,.96,1]);
  const hair=pick('hair',[.32,.71,.87,.96,1]);
  const face=coach??appearance??{skin,hair:adult&&r('grey')<.35?5:hair,eyes:pick('eyes',[.61,.81,.91,1]),
    jaw:Math.floor(r('jaw')*3),cut:pick('cut',[.26,.52,.72,.88,.98,1]),
    beard:pick('beard',[.48,.68,.86,.94,1])};
  const pack=pos>0&&pos<=8,gear=r('gear');
  const headgear=!pos||coach?'':gear<(pack?.15:.025)?'cap':gear<(pack?.25:.04)?'ears':gear<(pack?.31:.11)?'band':'';
  return {...face,headgear,tape:!!pos&&r('wrist')<(pack?.38:.26),thigh:!!pos&&r('lift')<([4,5,6,7,8].includes(pos)?.62:.023),
    bootColor:['#152332','#2a3741','#fff5d8','#c44435','#cedb44'][pick('boots',[.39,.65,.88,.95,1])]};
}
export function coachColors(d,base,accent){
  return d.scheme===1?['#17283d',base]:d.scheme===2?['#dee8ed',base]:[base,accent];
}

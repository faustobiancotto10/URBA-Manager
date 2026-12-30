// Fictional offers. As elsewhere in the ledger one unit is ARS 100,000.
export const offers=[
  {id:'FIXED',name:'Cooperativa Sur',term:18,advance:90,base:82,bonus:0,exit:130,goal:'Ingreso fijo sin condiciones'},
  {id:'WINS',name:'Pampa Motor',term:9,advance:140,base:55,bonus:210,exit:190,goal:'Ganar 3 partidos de Primera por trimestre'},
  {id:'GATE',name:'Río Equipamientos',term:12,advance:100,base:68,bonus:135,exit:160,goal:'Convocatoria acumulada de local por trimestre'}
];
export const gyms=[
  {name:'Básico',cost:0,maintenance:12,boost:0},
  {name:'Equipado',cost:240,maintenance:21,boost:10},
  {name:'Alto rendimiento',cost:480,maintenance:41,boost:22}
];
export const categories=['Infantil','Juvenil','Activo','Familiar'];
const fees=[3000,4000,6000,10000];
const priceSteps=[-1000,0,1000];
export const priceLabels=['Social','Base','Plena'];
export function duesBreakdown(count,prices){
  // Split the simulated roll in groups of twenty. Residual members pay
  // the active rate. The base mix preserves the original $6,000 average.
  const n=Math.floor(count/20);
  return [2*n,3*n,count-8*n,3*n].map((members,i)=>{
    const price=fees[i]+priceSteps[prices[i]];
    return {name:categories[i],members,price,amount:members*price/100000,
      options:priceSteps.map((delta,k)=>({price:fees[i]+delta,label:priceLabels[k],action:'FEE_'+i+'_'+k}))};
  });
}
export function feeEffect(c,prices){
  if(!prices)return 0;
  // Maximum impact +/- 0.25% of the roll each month. Avoid rounding
  // smaller categories away at a small club.
  return Math.round(duesBreakdown(c.count,prices).reduce((n,row,i)=>n+row.members*(1-prices[i]),0)*.0025);
}
export const projectNames={STARTER:'Escuela barrial',EXPAND:'Ampliación de la escuela',SCHOOL:'Escuela completa',GYM:'Gimnasio',FACILITIES:'Predio'};
export const argumentsFor={
  YOUTH:'Formar jugadores para el ingreso a M15',
  FITNESS:'Mejorar la preparación física del plantel',
  VENUE:'Recibir más público en el predio'
};
export function budget(f,year,margin){
  const limit=Math.max(0,Math.floor(Math.min(f.cash*.8,f.cash*.42+margin*2+f.reputation)));
  return {year,limit,spent:0,grant:null,request:null};
}
export function projectQuote(f,action,cost){
  const b=f.board;
  const grant=b?.grant?.project===action?Math.min(cost,b.grant.amount):0;
  const netCost=cost-grant;
  const reserved=b?.grant;
  const conflicts=reserved&&reserved.project!==action&&
    (['SCHOOL','STARTER'].includes(reserved.project)&&['SCHOOL','STARTER'].includes(action)||
    reserved.project==='EXPAND'&&action==='CLOSE_STARTER');
  const allowed=!conflicts&&(!b||!Object.hasOwn(projectNames,action)||
    netCost+(reserved&&!grant?reserved.share:0)<=b.limit-b.spent);
  return {grant,netCost,allowed};
}
export function requestFunds(f,project,cost,reason){
  const b=f.board;
  if(b.grant||b.request?.month===f.month||!Object.hasOwn(argumentsFor,reason))throw Error('FINANCE_ACTION');
  const fit=reason==='YOUTH'?['STARTER','EXPAND','SCHOOL'].includes(project):
    reason==='FITNESS'?project==='GYM':project==='FACILITIES';
  const amount=Math.floor(cost*(f.reputation>=65?.45:.35));
  const verdict=!fit?'La justificación no corresponde al proyecto.':
    f.cash<cost-amount?'La caja no cubre la parte del club.':
    b.spent+cost-amount>b.limit?'El aporte no alcanza para cubrir el exceso de presupuesto.':'';
  const request={project,reason,month:f.month,amount,verdict};
  return {...f,board:{...b,request,grant:verdict?null:{project,amount,share:cost-amount}}};
}
export function gymFactor(f,id){
  return f?.board&&f.owner===id?1+gyms[f.gym].boost/100:1;
}
export function contract(f,o){
  const target=o.id==='GATE'?Math.ceil(f.clubs[f.owner].count*.5):o.id==='WINS'?3:0;
  return {...o,target,paid:0,progress:0,earned:0};
}
export function payout(f){
  const d=f.deal;
  if(!d)return {base:f.sponsor?95:0,bonus:0};
  const bonus=(d.paid+1)%3===0&&d.progress>=d.target?d.bonus:0;
  return {base:d.base,bonus};
}
export function advanceDeal(f,bonus){
  const d=f.deal;
  if(!d)return f;
  const paid=d.paid+1;
  const deal={...d,paid,earned:d.earned+bonus,progress:paid%3===0?0:d.progress};
  return paid===d.term?{...f,deal:null,lastDeal:deal}:{...f,deal};
}
export function overhead(f,services){
  const scale=(f.clubs[f.owner].base-2500)*.05;
  const costs={fields:49+(f.facilities?25:0),gym:gyms[f.gym].maintenance,rooms:18,
    equipment:24,medical:22,operations:20+scale,school:f.school?60:f.starter?4:0,services};
  return costs;
}
export function gameCash(home,crowd){
  if(!home)return {tickets:0,buffet:0,merch:0,travel:12};
  // Only part of the crowd pays at the gate. Sales are net of stock costs.
  return {tickets:Math.round(crowd*.32)*5/100,buffet:Math.round(crowd*.45)*3/100,merch:Math.round(crowd*.04)*12/100,travel:0};
}
export function eventPlan(f){
  const members=f.clubs[f.owner].count;
  const guests=Math.floor(members*(.08+f.reputation*.001));
  return {guests,cost:12+Math.ceil(guests*.02),income:guests*.09};
}

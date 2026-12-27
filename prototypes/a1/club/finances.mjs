import {initialClubs,forecastMembers,nextMonth,clubSummary} from './evolution.mjs';
// Keep ledger amounts stable for existing careers. One model unit represents ARS 100,000.
export const ARS_PER_UNIT=100_000;
const initialCash=1200;
const baseIncome=120;
const baseCosts=145;
const monthOf=date=>date.slice(0,7);
const monthIndex=month=>Number(month.slice(0,4))*12+Number(month.slice(5))-1;
const monthName=index=>Math.floor(index/12)+'-'+String(index%12+1).padStart(2,'0');
const clampReputation=value=>Math.max(0,Math.min(100,value));

export const financeOptions=Object.freeze({
  STARTER:{label:'Abrir escuela barrial',cost:80,monthly:-4,reputation:4,detail:'Grupo inicial de M15. Aporta un punto de formación y permite ampliar la escuela más adelante.'},
  EXPAND:{label:'Ampliar la escuela',cost:360,monthly:-56,reputation:8,detail:'Pasa de uno a dos puntos de formación en M15. Se descuenta lo invertido en la escuela barrial.'},
  CLOSE_STARTER:{label:'Cerrar la escuela barrial',cost:0,monthly:4,reputation:-4,detail:'Deja de pagar el grupo inicial y pierde su aporte formativo.'},
  SCHOOL:{label:'Abrir escuela de rugby',cost:440,monthly:-60,reputation:12,detail:'La escuela mejora el nivel de los ingresantes de M15.'},
  CLOSE_SCHOOL:{label:'Cerrar la escuela',cost:0,monthly:60,reputation:-9,detail:'Deja de pagar mantenimiento y pierde el aporte formativo.'},
  SPONSOR:{label:'Firmar con un sponsor local',cost:0,monthly:95,reputation:-4,detail:'Adelanto al firmar y aportes mensuales. La campaña comercial tiene un costo de imagen.'},
  END_SPONSOR:{label:'Rescindir el patrocinio',cost:90,monthly:-95,reputation:3,detail:'Se paga una rescisión y se pierden los aportes del sponsor.'},
  COMMUNITY:{label:'Organizar una jornada de club',cost:110,monthly:0,reputation:7,detail:'Una por mes. Sube la reputación y con ella la recaudación de cuotas.'},
  FACILITIES:{label:'Mejorar el predio',cost:320,monthly:-25,reputation:9,detail:'Inversión inicial, más mantenimiento y mejor imagen del club.'}
});

function finance(state,date){
  return state.finances??{cash:initialCash,reputation:35,school:false,sponsor:false,sponsorUsed:false,facilities:false,communityMonth:null,month:monthOf(date),ledger:[]};
}
// Effective monthly contribution to rugby in simulated pesos.
export const CONTRIBUTION=6000;
const exactUnits=value=>Math.round(value*100)/100;
export function withClubs(state,date,owner,support=true){
  if(state.finances?.clubs&&(!support||state.finances.supportFrom))return state;
  // Close any legacy arrears under their original terms before upgrading.
  const f=settleFinances(state,date,date).finances;
  const current=f.clubs?f:{...f,owner,clubs:initialClubs(),clubsFrom:state.revision+1};
  return {...state,finances:support?{...current,supportFrom:state.revision+1}:current};
}
function monthly(finance){
  const club=finance.clubs?.[finance.owner];
  if(club){
    const {count,change}=forecastMembers(finance,finance.owner);
    const dues=count*CONTRIBUTION/ARS_PER_UNIT;
    const sponsor=finance.sponsor?95:0;
    // New members require services too. Keep the opening fixed costs and
    // charge half of each additional contribution for running those services.
    const services=finance.supportFrom?Math.max(0,count-club.base)*.03:0;
    const costs=baseCosts+(club.base-2500)*.05+(finance.school?60:finance.starter?4:0)+(finance.facilities?25:0)+services;
    return {dues,sponsor,costs,net:exactUnits(dues+sponsor-costs),count,change};
  }
  const dues=baseIncome+finance.reputation;
  const sponsor=finance.sponsor?95:0;
  const costs=baseCosts+(finance.school?60:0)+(finance.facilities?25:0);
  return {dues,sponsor,costs,net:dues+sponsor-costs};
}
function available(f,action){
  switch(action){
    case 'STARTER': return f.supportFrom&&!f.school&&!f.starter;
    case 'CLOSE_STARTER': case 'EXPAND': return !!f.starter;
    case 'SCHOOL': return !f.school&&!f.starter;
    case 'CLOSE_SCHOOL': return f.school;
    case 'SPONSOR': return !f.sponsorUsed;
    case 'END_SPONSOR': return f.sponsor;
    case 'COMMUNITY': return f.communityMonth!==f.month;
    case 'FACILITIES': return !f.facilities;
  }
}
function record(f,entry,reputation=f.reputation){
  const cash=exactUnits(f.cash+entry.amount);
  return {...f,cash,reputation:clampReputation(reputation),ledger:[...f.ledger,{...entry,balance:cash}]};
}
export function settleFinances(state,fromDate,toDate){
  let f=finance(state,fromDate);
  for(let index=monthIndex(f.month)+1;index<=monthIndex(monthOf(toDate));index++){
    const month=monthName(index);
    const totals=monthly(f);
    const membership=f.clubs?{count:totals.count,change:totals.change}:{};
    if(f.clubs)f={...f,clubs:nextMonth(f)};
    f=record({...f,month},{month,...membership,action:'MONTH',amount:totals.net,dues:totals.dues,sponsor:totals.sponsor,costs:totals.costs},
      f.reputation+(f.school||f.starter&&index%3===0?1:0)+(f.cash+totals.net<0?-2:0));
    for(const p of state.staff?.people??[]){
      if(p.active&&p.term===1&&p.end>index&&monthIndex(p.start.slice(0,7))<index)
        f=record(f,{month,action:'STAFF',label:'Honorarios · '+p.name,amount:-p.fee});
    }
  }
  return f===state.finances?state:{...state,finances:f};
}
export function charge(f,date,label,amount){
  if(amount>f.cash)throw Error('FINANCE_CASH');
  return record(f,{month:monthOf(date),date,label,action:'STAFF',amount:-amount});
}
export function financeAction(state,date,action){
  const current=settleFinances(state,date,date);
  const f=current.finances, option=financeOptions[action];
  if(typeof action!=='string'||!Object.hasOwn(financeOptions,action)||!available(f,action))throw Error('FINANCE_ACTION');
  if(option.cost>0&&f.cash<option.cost)throw Error('FINANCE_CASH');
  const amount=action==='SPONSOR'?180:-option.cost;
  return {...current,revision:state.revision+1,
    finances:record({...f,...decision(f,action)},{month:f.month,action,amount},f.reputation+option.reputation)};
}
function decision(f,action){
  return {
    STARTER:{starter:true},EXPAND:{starter:false,school:true},CLOSE_STARTER:{starter:false},
    SCHOOL:{school:true},CLOSE_SCHOOL:{school:false},SPONSOR:{sponsor:true,sponsorUsed:true},
    END_SPONSOR:{sponsor:false},COMMUNITY:{communityMonth:f.month},FACILITIES:{facilities:true}
  }[action];
}
export function financeReadModel(state,date){
  const current=settleFinances(state,date,date).finances;
  const forecast=monthly(current);
  const index=monthIndex(current.month)+1;
  const wages=state.staff?.people.filter(p=>p.active&&p.term===1&&p.end>index).reduce((n,p)=>n+p.fee,0)??0;
  forecast.costs+=wages;forecast.net=exactUnits(forecast.net-wages);
  return {
    ...(current.clubs?{clubs:clubSummary(current),contribution:CONTRIBUTION}:{}),
    cash:current.cash,reputation:current.reputation,school:current.school,starter:!!current.starter,facilities:current.facilities,month:current.month,monthly:forecast,
    intakeBonus:Math.floor(current.reputation/25)+(current.school?2:current.starter?1:0),
    ledger:current.ledger,
    choices:Object.entries(financeOptions).filter(([action])=>available(current,action)).map(([action,option])=>{
      const after={...current,...decision(current,action),reputation:clampReputation(current.reputation+option.reputation)};
      return {action,...option,affordable:option.cost===0||current.cash>=option.cost,
        projectedNet:exactUnits(monthly(after).net-wages)};
    })
  };
}

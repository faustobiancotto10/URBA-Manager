// Keep ledger amounts stable for existing careers. One model unit represents ARS 100,000.
export const ARS_PER_UNIT=100_000;
import {newSociety,renewMembers,nextCount,grades} from './society.mjs';
const roundCash=n=>Math.round(n*ARS_PER_UNIT)/ARS_PER_UNIT;
const contribution=6000;
export function withSociety(s,date,id,from){
 if(s.finances?.society)return s;
 return {...s,finances:{...finance(s,date),society:newSociety(s,id,from)}};
}
const initialCash=1200;
const baseIncome=120;
const baseCosts=145;
const monthOf=date=>date.slice(0,7);
const monthIndex=month=>Number(month.slice(0,4))*12+Number(month.slice(5))-1;
const monthName=index=>Math.floor(index/12)+'-'+String(index%12+1).padStart(2,'0');
const clampReputation=value=>Math.max(0,Math.min(100,value));

export const financeOptions=Object.freeze({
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
function monthly(finance){
  const local=finance.society?.teams[finance.society.managed];
  const dues=local?local.count*contribution/ARS_PER_UNIT:baseIncome+finance.reputation;
  // Scale the cost of the existing infrastructure with the opening roster.
  const overhead=local?(local.initial-2500)*5500/ARS_PER_UNIT:0;
  const sponsor=finance.sponsor?95:0;
  const costs=baseCosts+overhead+(finance.school?60:0)+(finance.facilities?25:0);
  return {dues,sponsor,costs,net:roundCash(dues+sponsor-costs)};
}
function available(f,action){
  switch(action){
    case 'SCHOOL': return !f.school;
    case 'CLOSE_SCHOOL': return f.school;
    case 'SPONSOR': return !f.sponsorUsed;
    case 'END_SPONSOR': return f.sponsor;
    case 'COMMUNITY': return f.communityMonth!==f.month;
    case 'FACILITIES': return !f.facilities;
  }
}
function record(f,entry,reputation=f.reputation){
  const cash=roundCash(f.cash+entry.amount);
  return {...f,cash,reputation:clampReputation(reputation),ledger:[...f.ledger,{...entry,balance:cash}]};
}
export function settleFinances(state,fromDate,toDate){
  let f=finance(state,fromDate);
  for(let index=monthIndex(f.month)+1;index<=monthIndex(monthOf(toDate));index++){
    const month=monthName(index);
    if(f.society)f={...f,society:renewMembers(f.society,f.reputation)};
    const local=f.society?.teams[f.society.managed];
    const totals=monthly(f);
    f=record({...f,month},{month,action:'MONTH',...(local?{members:local.count,change:local.change,reputation:f.reputation}:{}),amount:totals.net,dues:totals.dues,sponsor:totals.sponsor,costs:totals.costs},
      f.reputation+(f.school?1:0)+(f.cash+totals.net<0?-2:0));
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
  const changes={
    SCHOOL:{school:true},CLOSE_SCHOOL:{school:false},SPONSOR:{sponsor:true,sponsorUsed:true},
    END_SPONSOR:{sponsor:false},COMMUNITY:{communityMonth:f.month},FACILITIES:{facilities:true}
  };
  const amount=action==='SPONSOR'?180:-option.cost;
  return {...current,revision:state.revision+1,
    finances:record({...f,...changes[action]},{month:f.month,action,amount},f.reputation+option.reputation)};
}
export function financeReadModel(state,date){
  const current=settleFinances(state,date,date).finances;
  const league=current.society;
  const forecast=monthly(league?{...current,society:renewMembers(league,current.reputation)}:current);
  const social=league?{contribution,teams:Object.fromEntries(Object.entries(league.teams).map(([id,t])=>{
    const rep=id===league.managed?current.reputation:t.rep;
    return [id,{...grades(t),initial:t.initial,count:t.count,change:t.change,rep,forecast:nextCount(t,rep)}];
  }))}:null;
  const index=monthIndex(current.month)+1;
  const wages=state.staff?.people.filter(p=>p.active&&p.term===1&&p.end>index).reduce((n,p)=>n+p.fee,0)??0;
  forecast.costs+=wages;forecast.net=roundCash(forecast.net-wages);
  return {
    ...(social?{social}:{}),cash:current.cash,reputation:current.reputation,school:current.school,facilities:current.facilities,month:current.month,monthly:forecast,
    intakeBonus:Math.floor(current.reputation/25)+(current.school?2:0),
    ledger:current.ledger,
    choices:Object.entries(financeOptions).filter(([action])=>available(current,action)).map(([action,option])=>({
      action,...option,affordable:option.cost===0||current.cash>=option.cost
    }))
  };
}

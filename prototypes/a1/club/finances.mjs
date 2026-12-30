import {offers,gyms,duesBreakdown,projectNames,budget,requestFunds,projectQuote,contract,payout,advanceDeal,overhead,gameCash,eventPlan} from './business.mjs';
import {matchCrowd} from './support.mjs';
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
// A separate adoption revision keeps older monthly receipts and match inputs intact.
const boardYear=month=>Math.floor((monthIndex(month)-2)/12);
export function withManagement(state,date){
  if(state.finances?.board)return state;
  const f=settleFinances(state,date,date).finances;
  const managed={...f,businessFrom:state.revision+1,prices:[1,1,1,1],gym:0,deal:null,board:{}};
  return {...state,finances:{...managed,board:assignBudget(managed,state.staff)}};
}
function assignBudget(f,staff){
  const m=monthly(f);
  return budget(f,boardYear(f.month),m.net-m.bonus-wagesDue(staff,monthIndex(f.month)+1));
}
const sum=items=>exactUnits(Object.values(items).reduce((a,b)=>a+b,0));
function monthly(finance){
  const club=finance.clubs?.[finance.owner];
  if(club){
    const {count,change}=forecastMembers(finance,finance.owner);
    const dues=count*CONTRIBUTION/ARS_PER_UNIT;
    const sponsor=finance.sponsor?95:0;
    // New members require services too. Keep the opening fixed costs and
    // charge half of each additional contribution for running those services.
    const services=finance.supportFrom?Math.max(0,count-club.base)*.03:0;
    if(finance.board){
      const categories=duesBreakdown(count,finance.prices);
      const fees=exactUnits(categories.reduce((n,c)=>n+c.amount,0));
      const breakdown=overhead(finance,exactUnits(services)),expenses=sum(breakdown);
      const {base,bonus}=payout(finance);
      return {dues:fees,categories,sponsor:base+bonus,bonus,breakdown,costs:expenses,
        net:exactUnits(fees+base+bonus-expenses),count,change};
    }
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
    case 'SPONSOR': return !f.board&&!f.sponsorUsed;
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
    const commercial=f.board?{bonus:totals.bonus,sponsorName:f.deal?.name??null,breakdown:totals.breakdown}:{};
    const membership=f.clubs?{count:totals.count,change:totals.change}:{};
    if(f.clubs)f={...f,clubs:nextMonth(f)};
    if(f.board)f=advanceDeal(f,totals.bonus);
    f=record({...f,month},{month,...commercial,...membership,action:'MONTH',amount:totals.net,dues:totals.dues,sponsor:totals.sponsor,costs:totals.costs},
      f.reputation+(f.school||f.starter&&index%3===0?1:0)+(f.cash+totals.net<0?-2:0));
    for(const p of state.staff?.people??[]){
      if(p.active&&p.term===1&&p.end>index&&monthIndex(p.start.slice(0,7))<index)
        f=record(f,{month,action:'STAFF',label:'Honorarios · '+p.name,amount:-p.fee});
    }
    if(f.board&&f.board.year!==boardYear(month))f={...f,board:assignBudget(f,state.staff)};
  }
  return f===state.finances?state:{...state,finances:f};
}
export function charge(f,date,label,amount){
  if(amount>f.cash)throw Error('FINANCE_CASH');
  return record(f,{month:monthOf(date),date,label,action:'STAFF',amount:-amount});
}
function choices(f){
  const options=Object.fromEntries(Object.entries(financeOptions).filter(([a])=>available(f,a)));
  if(f.board&&f.gym<gyms.length-1){
    const gym=gyms[f.gym+1];
    options.GYM={label:'Gimnasio · '+gym.name,cost:gym.cost,monthly:gyms[f.gym].maintenance-gym.maintenance,
      reputation:0,detail:'Mejora un '+gym.boost+' % la ganancia física en los entrenamientos de Primera.'};
  }
  return options;
}
function decision(f,action){
  return {
    STARTER:{starter:true},EXPAND:{starter:false,school:true},CLOSE_STARTER:{starter:false},
    SCHOOL:{school:true},CLOSE_SCHOOL:{school:false},SPONSOR:{sponsor:true,sponsorUsed:true},
    END_SPONSOR:{sponsor:false},COMMUNITY:{communityMonth:f.month},FACILITIES:{facilities:true},
    GYM:{gym:f.gym+1}
  }[action];
}
function managementAction(f,date,action,options){
  const log=(after,label,amount=0,extra={})=>record(after,{month:f.month,date,action,label,amount,...extra});
  const offer=offers.find(o=>action==='SIGN_'+o.id);
  if(offer&&!f.deal&&!f.sponsor){
    return log({...f,deal:contract(f,offer)},'Anticipo · '+offer.name,offer.advance);
  }
  if(action==='CANCEL_DEAL'&&f.deal){
    if(f.cash<f.deal.exit)throw Error('FINANCE_CASH');
    return log({...f,deal:null},'Rescisión · '+f.deal.name,-f.deal.exit);
  }
  if(action==='RELEASE_GRANT'&&f.board.grant){
    const board={...f.board,grant:null,request:{...f.board.request,released:true}};
    return log({...f,board},'Aporte liberado · '+projectNames[f.board.grant.project]);
  }
  if(action==='EVENT'&&f.eventMonth!==f.month){
    const {cost,income,guests}=eventPlan(f);
    if(f.cash<cost)throw Error('FINANCE_CASH');
    return log({...f,eventMonth:f.month},'Fiesta del club · '+guests+' asistentes',exactUnits(income-cost),{income:exactUnits(income),costs:cost});
  }
  const fee=/^FEE_([0-3])_([0-2])$/.exec(action);
  if(fee){
    const i=+fee[1],k=+fee[2],prices=f.prices.slice();
    if(prices[i]===k)throw Error('FINANCE_ACTION');
    prices[i]=k;
    const row=duesBreakdown(f.clubs[f.owner].count,prices)[i];
    return log({...f,prices},row.name+' · cuota de $'+row.price);
  }
  const request=/^REQUEST_([A-Z]+)_([A-Z]+)$/.exec(action);
  if(request&&Object.hasOwn(projectNames,request[1])&&Object.hasOwn(options,request[1])){
    const [,project,reason]=request;
    const after=requestFunds(f,project,options[project].cost,reason);
    return log(after,(after.board.grant?'Aprobado · ':'Rechazado · ')+projectNames[project],0,{reason});
  }
  throw Error('FINANCE_ACTION');
}
export function financeAction(state,date,action){
  if(typeof action!=='string')throw Error('FINANCE_ACTION');
  const current=settleFinances(state,date,date);
  const f=current.finances,options=choices(f);
  if(!Object.hasOwn(options,action)){
    if(!f.board)throw Error('FINANCE_ACTION');
    return {...current,revision:state.revision+1,finances:managementAction(f,date,action,options)};
  }
  const option=options[action],{grant,netCost,allowed}=projectQuote(f,action,option.cost);
  if(!allowed)throw Error('FINANCE_BUDGET');
  if(netCost>0&&f.cash<netCost)throw Error('FINANCE_CASH');
  let after={...f,...decision(f,action)};
  if(f.board&&Object.hasOwn(projectNames,action)){
    after.board={...f.board,spent:f.board.spent+netCost,grant:grant?null:f.board.grant};
    if(grant)after=record(after,{month:f.month,date,action:'GRANT',label:'Aporte de directiva · '+projectNames[action],amount:grant});
  }
  const amount=action==='SPONSOR'?180:-option.cost;
  return {...current,revision:state.revision+1,finances:record(after,{month:f.month,action,amount,
    ...(f.board?{label:option.label,date}:{})},f.reputation+option.reputation)};
}

// Called only after a confirmed PLAY. Previews, substitutions, archive reads
// and summary games between two other clubs never book cash.
export function settleMatch(state,date,fixture,score){
  const f=state.finances;
  if(!f?.board)return state;
  const {fixtureId,homeTeamId:h,awayTeamId:a}=fixture;
  const crowd=state.confirmed[fixtureId]?.crowd;
  if(!crowd||![h,a].includes(f.owner)||f.ledger.some(r=>r.fixtureId===fixtureId))return state;
  const home=h===f.owner,won=score[f.owner]>score[home?a:h];
  const sales=gameCash(home,crowd.total);
  const income=exactUnits(sales.tickets+sales.buffet+sales.merch);
  const d=f.deal;
  const progress=d?.id==='WINS'?Number(won):d?.id==='GATE'&&home?crowd.total:0;
  const deal=progress?{...d,progress:d.progress+progress}:d;
  return {...state,finances:record({...f,deal},{date,month:f.month,fixtureId,action:'MATCHDAY',...sales,
    label:home?'Local · '+crowd.total+' espectadores':'Visitante · traslado',amount:exactUnits(income-sales.travel)})};
}

function wagesDue(staff,index){
  return staff?.people.filter(p=>p.active&&p.term===1&&p.end>index&&monthIndex(p.start.slice(0,7))<index)
    .reduce((n,p)=>n+p.fee,0)??0;
}
function firstQuarter(f,calendar){
  const start=monthIndex(f.month);
  const games=calendar.filter(g=>{
    const offset=monthIndex(monthOf(g.localDate))-start;
    return offset>=0&&offset<3;
  });
  return {games:games.length,home:games.filter(g=>g.homeTeamId===f.owner).length};
}
function forecastYear(state,f,calendar){
  const months=[];
  let account={...f,ledger:[]};
  const start=monthIndex(f.month);
  for(let i=1;i<=12;i++){
    const until=monthName(start+i),opening=account.cash;
    let sales=0,travel=0,games=0;
    for(const fixture of calendar){
      if(monthIndex(fixture.localDate.slice(0,7))!==start+i-1)continue;
      const home=fixture.homeTeamId===f.owner;
      const amounts=gameCash(home,matchCrowd(account,fixture).total);
      sales+=amounts.tickets+amounts.buffet+amounts.merch;
      travel+=amounts.travel;games++;
    }
    account=settleFinances({finances:{...account,cash:exactUnits(opening+sales-travel),ledger:[]},staff:state.staff},
      account.month+'-01',until+'-01').finances;
    const row=account.ledger[0];
    months.push({until,games,sales:exactUnits(sales),travel,income:exactUnits(row.dues+row.sponsor+sales),
      costs:exactUnits(row.costs+travel+wagesDue(state.staff,start+i)),balance:account.cash,
      net:exactUnits(account.cash-opening),dues:row.dues,sponsor:row.sponsor});
  }
  return months;
}
export function financeReadModel(state,date,calendar){
  const current=settleFinances(state,date,date).finances;
  const forecast=monthly(current);
  const wages=wagesDue(state.staff,monthIndex(current.month)+1);
  forecast.costs=exactUnits(forecast.costs+wages);forecast.net=exactUnits(forecast.net-wages);
  if(current.board)forecast.breakdown.staff=wages;
  const contribution=current.board?Math.round(forecast.dues*ARS_PER_UNIT/forecast.count):CONTRIBUTION;
  const commercial=current.board?{
    board:current.board,deal:current.deal,lastDeal:current.lastDeal??null,gym:current.gym,prices:current.prices,
    event:current.eventMonth===current.month?null:eventPlan(current),
    offers:current.sponsor||current.deal?[]:offers.map(o=>contract(current,o)),
    ...(calendar?{year:forecastYear(state,current,calendar),quarter:firstQuarter(current,calendar)}:{})
  }:{};
  return {
    ...commercial,...(current.clubs?{clubs:clubSummary(current),contribution}:{}),
    cash:current.cash,reputation:current.reputation,school:current.school,starter:!!current.starter,facilities:current.facilities,month:current.month,monthly:forecast,
    intakeBonus:Math.floor(current.reputation/25)+(current.school?2:current.starter?1:0),
    ledger:current.ledger,
    choices:Object.entries(choices(current)).map(([action,option])=>{
      const after={...current,...decision(current,action),reputation:clampReputation(current.reputation+option.reputation)};
      const quote=projectQuote(current,action,option.cost);
      return {action,...option,...quote,affordable:quote.allowed&&(quote.netCost===0||current.cash>=quote.netCost),
        projectedNet:exactUnits(monthly(after).net-wages)};
    })
  };
}

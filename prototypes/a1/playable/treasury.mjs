import {argumentsFor,gyms,projectNames} from '../club/business.mjs';
import {financeOptions} from '../club/finances.mjs';

const count=n=>n.toLocaleString('es-AR');
const tone=n=>n<0?'loss':'gain';
const costNames={fields:'Canchas',gym:'Gimnasio',rooms:'Vestuarios',equipment:'Equipamiento',
  medical:'Atención médica',operations:'Operación del club',school:'Escuela de rugby',services:'Servicios a nuevos socios',staff:'Honorarios mensuales'};
const month=m=>m.slice(5)+'/'+m.slice(2,4);
export function treasury(ctx,{btn,nav,panes,esc,money,signedMoney}){
  const f=ctx.view.finances,b=f.board,m=f.monthly,club=f.clubs[ctx.club];
  const line=(k,n,style='')=>`<div class="book-line"><span>${k}</span><b class="${style}">${money(n)}</b></div>`;
  const jump=(label,i)=>btn(ctx,label,'pane',`data-group="finance" data-index="${i}"`,'text-button');
  const act=(title,a,disabled=false,style='subtle')=>btn(ctx,title,'finance-action',
    `data-decision="${a}" ${ctx.blocked||disabled?'disabled':''}`,style);
  const section=(name,content)=>`<div class="finance-block"><h3>${name}</h3>${content}</div>`;
  const summary=`<section class="panel balance-panel">
    <small>CAJA DEL CLUB · ${month(f.month)}</small>
    <div class="cash-total ${tone(f.cash)}">${money(f.cash)}</div>
    ${line('Cuotas',m.dues)}${line('Sponsor',m.sponsor)}${line('Gastos fijos',-m.costs)}
    ${line('Flujo fijo',m.net,tone(m.net))}
    <hr><div class="fund-label">Obras disponibles</div>
    <b>${money(b.limit-b.spent)}</b><progress max="${b.limit||1}" value="${b.limit-b.spent}"></progress>
    <div class="fund-label">Reputación <b>${f.reputation}/100</b></div>
    ${nav(ctx,'Socios · '+count(club.count),'Socios')}
    ${jump(f.deal?f.deal.name+' ›':f.offers.length?'Ver las 3 ofertas ›':'Sponsor local ›',1)}
    </section>`;

  const choices=f.choices.filter(c=>c.action!=='END_SPONSOR').map(c=>
    `<article class="fund-project"><header><h3>${esc(c.label)}</h3><strong>${money(c.netCost)}</strong></header>
      <p>${esc(c.detail)}</p>
      <p>${c.grant?'Aporte aprobado '+money(c.grant)+' · ':''}Por mes ${signedMoney(c.monthly)} · Reputación ${c.reputation>0?'+':''}${c.reputation}</p>
      <footer><span>Flujo fijo previsto <b class="${tone(c.projectedNet)}">${signedMoney(c.projectedNet)}</b></span>
      ${!c.allowed?jump(b.grant?'Ver reserva ›':'Pedir fondos ›',3):act(c.affordable?'Aplicar':'Sin caja',c.action,!c.affordable)}</footer>
    </article>`).join('');
  const event=f.event;
  const projects=`<div class="fund-heading"><span>Gimnasio · ${gyms[f.gym].name}</span><b>Escuela · ${f.school?'Completa':f.starter?'Barrial':'Cerrada'}</b></div>
    ${choices}
    ${section('Fiesta del club',event?`<p>${count(event.guests)} asistentes · Entrada total ${money(event.income)} · Organización ${money(event.cost)}</p>
      ${act('Organizar · '+signedMoney(event.income-event.cost),'EVENT',event.cost>f.cash)}`:'Ya se organizó la fiesta de este mes.')}
    ${nav(ctx,'Ir a instalaciones','Instalaciones')}`;

  function terms(o){
    return o.id==='GATE'?'Reunir '+count(o.target)+' espectadores de local por trimestre':o.goal;
  }
  function offer(o){
    const paid=Math.min(12,o.term),guaranteed=o.advance+o.base*paid;
    const upcoming=o.id==='GATE'?f.quarter.home:f.quarter.games;
    const possible=o.id==='GATE'?upcoming>0:upcoming>=o.target;
    const schedule=o.bonus?`<p class="${possible?'':'loss'}">Primer trimestre · ${upcoming} partido${upcoming===1?'':'s'}${o.id==='GATE'?' de local':''}${possible?'':' · sin opción de premio'}</p>`:'';
    return `<article class="sponsor-card">
      <header><small>${o.id==='FIXED'?'FIJO':o.id==='WINS'?'RESULTADOS':'PÚBLICO'} · ${o.term} MESES</small><h3>${o.name}</h3></header>
      <strong>${money(o.base)}</strong><small> fijos por mes</small>
      <p>Anticipo <b>${money(o.advance)}</b></p>
      <div class="sponsor-goal">${o.bonus?`<b>+${money(o.bonus)}</b>`:'<b>Sin objetivos</b>'}<p>${terms(o)}</p>${schedule}</div>
      <div><small>Garantizado en 12 meses</small><b>${money(guaranteed)}</b>
      ${o.bonus?`<small>Máximo teórico</small><b>${money(guaranteed+Math.floor(paid/3)*o.bonus)}</b>`:''}</div>
      <p>Salida ${money(o.exit)}</p>${act('Firmar','SIGN_'+o.id,false,'primary')}</article>`;
  }
  const d=f.deal;
  const sponsors=d?section(d.name,`
      <div class="fund-heading">Contrato activo <b>${d.term-d.paid} meses restantes</b></div>
      ${line('Fijo mensual',d.base)}${line('Anticipo cobrado',d.advance)}${line('Premios cobrados',d.earned)}
      ${d.bonus?`<p>${terms(d)} · ${count(d.progress)} / ${count(d.target)}</p>
        <progress max="${d.target}" value="${Math.min(d.progress,d.target)}"></progress>
        <p>Premio de ${money(d.bonus)} al cierre del trimestre. Faltan ${3-d.paid%3} meses.</p>`:'<p>Ingreso asegurado hasta el vencimiento.</p>'}
      ${act('Rescindir · '+money(d.exit),'CANCEL_DEAL',f.cash<d.exit)}`):
    f.offers.length?`${f.lastDeal?`<p>Finalizó el contrato con ${f.lastDeal.name}. Premios cobrados ${money(f.lastDeal.earned)}.</p>`:''}
      <div class="offer-cards">${f.offers.map(offer).join('')}</div>
      <p>Un sponsor por vez. Importes simulados en pesos. El primer trimestre empieza al firmar. Cada tres cierres se reinicia el objetivo. Las cifras a 12 meses incluyen el anticipo y excluyen renovaciones.</p>`:
    section('Sponsor local','<p>Se mantiene tu contrato anterior de ARS 9.500.000 por mes.</p>'+act('Rescindir · '+money(90),'END_SPONSOR',f.cash<90));

  const fees=`<div class="fund-heading">Próximo padrón · ${count(m.count)} socios <b>${money(m.dues)}</b></div>
    <p>Elegí una cuota mensual por categoría. La tarifa social favorece las altas y la plena reduce la retención. Cada socio figura una sola vez.</p>
    ${m.categories.map((row,i)=>`<div class="fee-row"><header><h3>${row.name} · ${count(row.members)}</h3><b>${money(row.amount)}</b></header>
      <div>${row.options.map((o,k)=>act(o.label+' · $'+count(o.price),o.action,f.prices[i]===k,f.prices[i]===k?'selected-price':'subtle')).join('')}</div></div>`).join('')}`;

  const r=b.request;
  const board=`
    ${section('Presupuesto de obras · '+b.year+' / '+(b.year+1),`${line('Asignado por la comisión',b.limit)}${line('Utilizado',b.spent)}
      ${line('Disponible',b.limit-b.spent,'gain')}
      <p>Se revisa en marzo según caja, margen y reputación. Los fondos aprobados se aplican solo al invertir en el proyecto.</p>`)}
    ${r?`<div class="board-answer ${r.verdict?'loss':'gain'}"><b>${projectNames[r.project]} · ${r.verdict?'Rechazado':r.released?'Liberado':b.grant?'Aprobado':'Aplicado'}</b>
      <p>${argumentsFor[r.reason]}</p>${r.verdict||money(r.amount)}</div>`:''}
    ${b.grant?'<p>Parte del presupuesto reservada hasta marzo · '+money(b.grant.share)+'</p>'+jump('Ir a inversiones ›',0)+act('Liberar aporte','RELEASE_GRANT'):r?.month===f.month?'<p>Podés presentar otra solicitud el mes próximo.</p>':
      section('Fondos extraordinarios',f.choices.filter(c=>projectNames[c.action]).map(c=>`
        <div class="request-line"><b>${c.label}</b><p>Inversión ${money(c.cost)} · Aporte solicitado ${money(Math.floor(c.cost*(f.reputation>=65?.45:.35)))}</p>
        <label>Justificación<select id="reason-${c.action}"><option value="">Elegí el motivo</option>
          ${Object.entries(argumentsFor).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
        ${act('Solicitar aporte','REQUEST_'+c.action)}</div>`).join('')||'Todos los proyectos están completos.')}
    ${section('Gastos fijos del próximo mes',Object.entries(m.breakdown).map(([k,n])=>line(costNames[k],n)).join(''))}`;

  const year=`<div class="fund-heading">Caja estimada en 12 meses <b class="${tone(f.year.at(-1).balance)}">${money(f.year.at(-1).balance)}</b></div>
    <p>Importes en millones de pesos. Cada cierre incluye las fechas pendientes hasta el día 1 del mes indicado.</p>
    <table class="budget-table"><thead><tr><th>Hasta</th><th>Ingresos</th><th>Gastos</th><th>Neto</th><th>Caja</th></tr></thead>
    <tbody>${f.year.map(row=>`<tr><td>${month(row.until)}</td>${['income','costs','net','balance'].map(k=>`<td class="${k==='net'||k==='balance'?tone(row[k]):''}">${(row[k]/10).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p>Incluye cuotas, sponsor vigente, premios ya alcanzados, ventas estimadas de local, viajes, honorarios comprometidos y mantenimiento. Se repite el calendario para estimar la próxima temporada. Excluye nuevos contratos, eventos, obras, sesiones a demanda y resultados futuros.</p>`;
  const ledger=f.ledger.slice().reverse().map(row=>{
    const title=row.action==='MONTH'?'Cierre mensual':row.label??financeOptions[row.action]?.label??row.action;
    const detail=row.action==='MONTH'?`Cuotas ${money(row.dues)} · Sponsor ${money(row.sponsor)}${row.bonus?' (incluye premio '+money(row.bonus)+')':''} · Gastos ${money(row.costs)}`:
      row.action==='MATCHDAY'?row.travel?'Traslado '+money(row.travel):`Entradas ${money(row.tickets)} · Buffet ${money(row.buffet)} · Merchandising ${money(row.merch)}`:
      row.action==='EVENT'?`Ingresos ${money(row.income)} · Gastos ${money(row.costs)}`:'';
    return `<div class="book-item"><small>${esc(row.date??row.month)} · Saldo ${money(row.balance)}</small>
      <header><b>${esc(title)}</b><strong class="${tone(row.amount)}">${signedMoney(row.amount)}</strong></header>
      ${detail?`<p>${detail}</p>`:''}</div>`;
  }).join('');
  return `<div class="two-up treasury accounts">${summary}<section class="panel">${panes(ctx,'finance',[
    ['Gestión',projects],['Sponsors',sponsors],['Cuotas',fees],['Directiva',board],['12 meses',year],['Caja',ledger||'<p>Sin movimientos por ahora.</p>']
  ])}</section></div>`;
}

import {prepareChoices} from './choices.mjs';
import {curve,lengthOf,template,issue,routeAt,origins,kinds,jobs,conditions,triggers,common,emptyLibrary,validLibrary} from '../match/playbook.mjs';
const copy=structuredClone,limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const btn=(id,label,on=false,off=false)=>`<button type="button" data-do="${id}" class="${on?'primary':''}" ${off?'disabled':''}>${label}</button>`;
const pick=(id,name,options,value)=>`<label>${name}<select data-k="${id}">${options.map((v,i)=>`<option value="${i}" ${i===value?'selected':''}>${v}</option>`).join('')}</select></label>`;
const field=(k,label,v,min,max)=>`<label>${label}<input data-k="${k}" value="${v}" ${min==null?'maxlength="'+max+'"':'type="number" min="'+min+'" max="'+max+'"'}></label>`;
const numeric=(n,min,max)=>limit(Math.round(Number(n)||0),min,max);
const shirts=Array.from({length:7},(_,i)=>i+9);
const rate=[.5,1,2];
const color=['#80dfff','#ffdb60','#83e5c1','#e0f7ff','#ffa466','#ee9efc'];
// Ramer–Douglas–Peucker in field metres. Keep pinned corners and both ends.
export function simplify(points,tolerance){
  if(points.length<3)return points;
  const [x,y]=points[0],[u,v]=points.at(-1),dx=u-x,dy=v-y;
  let best=tolerance,split=0;
  for(let i=1;i<points.length-1;i++){
    const [a,b]=points[i];
    const t=limit(((a-x)*dx+(b-y)*dy)/(dx*dx+dy*dy||1),0,1);
    const distance=points[i][5]?Infinity:Math.hypot(x+t*dx-a,y+t*dy-b);
    if(distance>best){best=distance;split=i}
  }
  return split?[...simplify(points.slice(0,split+1),tolerance).slice(0,-1),...simplify(points.slice(split),tolerance)]:[points[0],points.at(-1)];
}
export function ideal(m,t,first=9){
  const positions=shirts.map((n,i)=>routeAt(m.routes[i],t));
  let owner=first,ball=positions[first-9],warning='',last=0;
  for(const [i,[from,kind,to,at]] of m.actions.entries()){
    const start=at/10;
    if(start<last&&!warning)warning='Acción '+(i+1)+' · esperá la recepción.';
    if(kind===4||kind===5)continue;
    const a=routeAt(m.routes[from-9],start);
    const target=s=>routeAt(m.routes[to-9],s);
    const dest=target(start);
    const duration=kind===6?2:limit(Math.hypot(a.x-dest.x,a.y-dest.y)/20,.24,.95);
    const b=target(start+duration);
    if(kind!==6&&b.y<a.y-.5&&!warning)warning='Acción '+(i+1)+' · receptor adelantado.';
    last=start+duration;
    if(t<=start||!owner)continue;
    if(t<last||kind===6){
      const f=limit((t-start)/duration,0,1);owner=0;
      ball={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
    }else{owner=to;ball=positions[to-9]}
  }
  return {positions,ball,owner,warning};
}
export function openBoard(ctx,save,simulate,playerName){
  const key='urba-backs-1:'+ctx.view.universeId,plan=ctx.edit;
  const base=ctx.coachDraft.library??emptyLibrary();
  let lib=copy(base),m=copy(lib.moves.find(x=>!x.archived)??template(1,lib.next,plan));
  const trail=[];
  const first=()=>trail.length?trail.at(-1).owner:9;
  function combined(){
    let row=m;
    for(let i=trail.length-1;i>=0;i--){
      const {parent,index}=trail[i],{routes,actions,forks}=row;
      row={...parent,forks:{...parent.forks,[index]:{routes,actions,...(forks?{forks}:{})}}};
    }
    return row;
  }
  function enterBranch(){
    const owner=m.actions[act]?.[6];
    if(!owner||trail.length>=3)return;
    const next=m.forks?.[act]??{routes:copy(m.routes),actions:[[owner,0,owner===13?15:13,5,30,0,0,1,2]]};
    trail.push({parent:m,index:act,owner,undo,redo});
    const {forks,...baseMove}=m;
    m={...baseMove,...copy(next)};undo=[];redo=[];sel=owner-9;
    time=act=node=0;trial=raw=null;tab=1;draft();draw();
  }
  function leaveBranch(discard){
    if(!discard&&issue(m,first())){notice='Revisá las acciones de la variante.';draw();return}
    const {parent,index,undo:back,redo:forward}=trail.pop();
    const {actions,routes,forks}=m;
    m=parent;undo=back;redo=forward;act=index;time=node=0;trial=raw=null;tab=1;
    if(discard)draw();
    else change(()=>{(m.forks??={})[index]={actions,routes,...(forks?{forks}:{})}});
    draft();
  }
  let mode=0,tab=0,tool=0,sel=1,node=0,act=0,speed=1,time=0,raf=0,last=0;
  let raw=null,smooth=1,undo=[],redo=[],dirty=false,busy=false,notice='',trial=null,clip=0,seed=704,system=0;
  let view=[-37,-19,74,40],gesture=null,anchor=null;
  const pointers=new Map();
  function resetPointers(){
    if(gesture){m=gesture.before;gesture=null;raw=null}
    anchor=null;
    pointers.clear();
  }
  const modal=document.createElement('section'),app=document.querySelector('#app');
  modal.className='back-board';modal.role='dialog';modal.setAttribute('aria-label','Pizarra de backs');
  app.inert=true;document.querySelector('#game-frame').append(modal);
  try{
    const draft=JSON.parse(localStorage.getItem(key));
    if(draft&&draft.base===JSON.stringify(base)&&validLibrary(draft.lib)&&!issue(draft.m.actions.length?draft.m:{...draft.m,actions:[[9,0,10,0,32,0,0,0,2]]})&&confirm('¿Recuperar el borrador de esta carrera?')){
      m=draft.m;lib=draft.lib;dirty=true;
    }
  }catch{}
  const old=()=>base.moves.find(x=>x.id===m.id);
  const selected=()=>m.routes[sel];
  const stop=()=>{cancelAnimationFrame(raf);raf=0;last=0};
  const duration=()=>trial?(trial.clips[clip].samples.length-1)*.2:Math.max(7,(m.actions.at(-1)?.[3]??0)/10+3,...m.routes.map(r=>r.slice(1).reduce((a,[x,y,v,,wait],i)=>a+wait/10+lengthOf(r[i],r[i+1])/v,0)));
  function draft(){
    dirty=true;
    try{localStorage.setItem(key,JSON.stringify({base:JSON.stringify(base),m:combined(),lib}))}catch{notice='Sin espacio para el borrador local.'}
  }
  function change(fn){
    stop();trial=null;time=0;notice='';raw=null;
    undo.push(copy(m));if(undo.length>60)undo.shift();redo=[];
    fn();draft();draw();
  }
  function choose(next){
    if(dirty&&!confirm('¿Dejar el borrador actual sin guardar?'))return;
    try{localStorage.removeItem(key)}catch{}
    stop();trial=null;time=0;raw=null;undo=[];redo=[];dirty=false;notice='';
    m=copy(next);node=act=tool=0;tab=0;draw();
  }
  function close(){
    if(busy||dirty&&!confirm('¿Salir? El borrador queda en este dispositivo.'))return;
    stop();modal.remove();app.inert=false;document.removeEventListener('visibilitychange',pause);
  }
  function pause(){if(document.hidden){stop();draw()}}
  document.addEventListener('visibilitychange',pause);
  function compile(forTrial=false){
    const next=copy(lib),entry=copy(combined()),prev=old();
    next.v=2;
    if(prev){
      const modified=JSON.stringify(prev)!==JSON.stringify(m);
      if(modified){
        entry.version=prev.version+1;
        next.history=[...next.history,prev].slice(-48);
      }
    }else next.next++;
    next.moves=next.moves.filter(x=>x.id!==m.id);
    next.moves.push(entry);
    if(!entry.archived)next.focus=entry.id;
    else if(next.focus===entry.id)next.focus=0;
    const b={...copy(ctx.coachDraft),library:next};
    if(forTrial){
      entry.archived=false;entry.plans[plan]=3;
      b.active=plan;b.rules.fill(0);
      b.library={...emptyLibrary(),moves:[entry],focus:entry.id,next:next.next};
    }
    return b;
  }
  async function commit(remove=false){
    if(remove&&!confirm('¿Borrar la jugada y sus versiones de la biblioteca? Los partidos quedan intactos.'))return;
    const b=compile();
    if(remove){
      const l=b.library;
      l.moves=l.moves.filter(x=>x.id!==m.id);l.history=l.history.filter(x=>x.id!==m.id);
      if(l.focus===m.id)l.focus=0;
    }
    if(!validLibrary(b.library)){notice=issue(m)||'Máximo de 24 jugadas. Liberá una plaza.';draw();return}
    busy=true;stop();draw();
    try{
      if(await save(b)){
        try{localStorage.removeItem(key)}catch{}
        busy=dirty=false;close();return;
      }
      notice='No se confirmó el guardado. Revisá el plan.';
    }catch(e){notice=e.message}
    busy=false;draw();
  }
  function timeline(){
    const lanes=shirts.map((n,i)=>{
      let t=0;
      return `<div><b>${n}</b>${m.routes[i].slice(1).map(([x,y,v,j,w],k)=>{
        const initial=t+w/10;
        t=initial+lengthOf(m.routes[i][k],m.routes[i][k+1])/v;
        return `<i style="left:${initial/duration()*100}%;width:${(t-initial)/duration()*100}%;background:${color[j]}"></i>`;
      }).join('')}</div>`;
    });
    return `<section class="lanes"><div><b>●</b>${m.actions.map((a,i)=>`<input type="range" aria-label="Salida ${i+1}" data-k="time-${i}" min="0" max="${Math.min(160,Math.ceil(duration()*10))}" value="${a[3]}">`).join('')}</div>${lanes.join('')}</section>`;
  }
  function panel(){
    const r=selected(),pt=r[node],a=m.actions[act];
    if(tab===0)return `<div class="brow">${['Inicio','Trazar','Nodos','Pase'].map((t,i)=>btn('tool'+i,t,tool===i)).join('')}</div>
      <small>${['Arrastrá un dorsal para ubicar su salida.','Dibujá la carrera del '+(sel+9)+' y revisá el trazo.','Arrastrá un punto o ajustá sus metros.','Tocá el destinatario desde el '+actor()+'.'][tool]}</small>
      <div class="brow nums">${shirts.map((n,i)=>btn('shirt'+i,n,i===sel)).join('')}</div>
      ${raw?pick('smooth','Corrección',['Fina','Media','Fuerte'],smooth)+btn('accept','Aceptar',true)+btn('reject','Revertir'):''}
      <div class="bcols">${pick('node','Punto',r.map((v,i)=>i||'Inicio'),node)}${pick('job','Intención',jobs,pt[3])}
      ${field('x','Lateral · m',pt[0],-34,34)}${field('y','Prof. · m',pt[1],-16,18)}
      ${mode?field('v','Ritmo m/s',pt[2],1,9)+field('w','Espera 0,1 s',pt[4],0,60)+(node?field('bend','Curva lateral · m',pt[6]??0,-5,5):''):''}</div>
      ${btn('addnode','+ Nodo',false,r.length>=28)}${btn('delnode','Quitar',false,!node)}
      ${btn('pin',pt[5]?'Soltar':'Fijar',!!pt[5])}${btn('clear','Borrar ruta')}${btn('reset','Centrar')}`;
    if(tab===1)return `<div class="brow">${btn('add','+ Acción',true,!actor()||m.actions.length>=12)}${btn('del','Quitar',false,!a)}</div>
      ${a?pick('act','Posesión prevista',m.actions.map(([f,k,t],i)=>(i+1)+' · '+f+' '+kinds[k]+' → '+t),act)+
      '<div class="bcols">'+pick('kind','Acción',kinds,a[1])+pick('target','Destino',shirts,a[2]-9)+field('at','Salida 0,1 s',a[3],0,160)+
      (mode?field('window','Ventana 0,1 s',a[4],2,60)+pick('trigger','Disparador',triggers,a[7])+pick('condition','Condición',conditions,a[5])+pick('branch','Alternativa',['Juego libre',...shirts],a[6]?a[6]-8:0)+field('weight','Preferencia',a[8],1,3):'')+'</div>':''}
      ${mode&&a?.[6]&&trail.length<3?btn('fork','Continuar con el '+a[6],true):''}
      ${m.forks?.[act]?btn('unfork','Quitar variante'):''}
      ${timeline()}<small>Arrastrá los pases en la pista superior. Azul carrera · amarillo señuelo.</small>`;
    if(tab===2)return `${field('name','Jugada',m.name,null,36)}<div class="bcols">${field('tag','Etiqueta',m.tag,null,18)}
      ${pick('origin','Origen',origins,m.origin)}${pick('zone','Zona',['Todas','22 propios','Propio','Medio','22 rival'],m.zone)}
      ${pick('side','Lado',['Abierto','Ciego'],m.side<0?1:0)}</div>
      ${m.plans.map((n,i)=>pick('plan'+i,'Plan '+'ABC'[i],['Fuera','Baja','Media','Alta'],n)).join('')}
      <small>Al guardar queda seleccionada para Jugadas si está activa en el plan base.</small>
      ${btn('archive',m.archived?'Reactivar':'Archivar') }${btn('copy','Duplicar') }${btn('delete','Borrar',false,!old())}
      ${base.history.filter(x=>x.id===m.id).map(x=>btn('restore'+x.version,'Restaurar v'+x.version)).join('')}`;
    if(tab===3)return `<div class="bcols">${['Desde cero','Cruce','Salteo','Redoble'].map((s,i)=>btn('new'+i,s)).join('')}</div>
      <h3>Mis jugadas · ${lib.moves.length}/24</h3>${lib.moves.map((x,i)=>btn('load'+i,(x.archived?'Archivo · ':'')+x.name+' · v'+x.version+' '+x.tag,m.id===x.id)).join('')}`;
    const work=ctx.view.coach?.work?.[m.id];
    const team=ctx.view.players.filter(p=>p.teamId===ctx.club&&p.position>=9&&p.position<=15);
    return `<div class="bcols">${field('seed','Semilla',seed,1,999999)}${pick('system','Defensa',['Mixta','Blitz','Drift','Contención'],system)}</div>
    ${btn('trial','Ensayar XV',true,!!issue(m))}${btn('ideal','Sin oposición',false,!trial)}
    ${trial?pick('clip','Secuencias · '+trial.log.slice(0,8),trial.clips.map((p,i)=>(i+1)+' · '+(p.finished?'Completa':p.abort)+(p.steps.some(s=>s.branch)?' · variante':'')),clip):''}
    <h3>Coordinación · ${work?.together??0}%</h3>
    <small>${work?.minutes??0} min juntos · ${work?.sessions??0} ${work?.sessions===1?'sesión':'sesiones'}. Entrená Jugadas con este plan base.</small>
    ${work?.decayed?'<small>Semanas con pérdida de coordinación por inactividad · '+work.decayed+'</small>':''}
    ${work?.pairs?'<details><summary>Coordinación por pareja</summary>'+Object.entries(work.pairs).flatMap(([key,row])=>{
      const ids=JSON.parse(key),players=ids.map(id=>team.find(p=>p.playerId===id));
      if(players.includes(undefined)||!m.actions.some(a=>[a[2],a[6]].some(n=>[a[0],n].sort().join()===players.map(p=>p.position).sort().join())))return [];
      return ['<p>'+ids.map(id=>playerName(id)).join(' + ')+' · '+row.skill+'% · '+row.minutes+' min</p>'];
    }).join('')+'</details>':''}
    ${team.map(p=>{
      const row=work?.players[p.playerId];
      return `<p>${p.position} · ${playerName(p.playerId)}<br>${row?.skill??0}% · ${row?.minutes??0} min · última ${row?.last??0} min</p>`;
    }).join('')}`;
  }
  function draw(){
    resetPointers();
    node=limit(node,0,selected().length-1);act=limit(act,0,Math.max(0,m.actions.length-1));
    const scroll=modal.querySelector('aside')?.scrollTop??0;
    const problem=issue(m,first()),prev=old(),warning=problem||ideal(m,0,first()).warning;
    modal.innerHTML=`<header>${trail.length?btn('cancelFork','Cancelar'):btn('exit','‹ Salir')}<strong>${m.name} · v${m.version}${dirty?' *':''}</strong>
      ${btn('undo','↶',false,!undo.length)}${btn('redo','↷',false,!redo.length)}${trail.length?'':btn('mirror','Espejar')}
      ${btn('mode',mode?'Avanzado':'Simple')}${trail.length?btn('closeFork','Aplicar rama',true,!!problem||!!raw):btn('save','Guardar',true,!!problem||!!raw)}</header>
      <main><section class="bfield"><svg viewBox="${view.join(' ')}"></svg><small role="status"></small></section>
      <footer>${btn('start','|‹')}${btn('back','−')}${btn('play',raf?'Pausa':'Play',true)}${btn('next','+')}
        <input aria-label="Tiempo del ensayo" type="range" min="0" max="${duration()}" step=".01" value="${time}" data-seek>
        ${btn('rate',rate[speed]+'×')}</footer></main>
      <section class="bside"><nav>${['Rutas','Pelota','Plan','Mis jugadas','Ensayo'].slice(0,trail.length?2:5).map((v,i)=>btn('tab'+i,v,tab===i)).join('')}</nav>
      <aside>${trail.length?'<p>Variante '+trail.length+' · después de recibir el '+first()+' · tiempo desde la recepción</p>':''}${panel()}</aside><small class="bhint"></small></section>`;
    prepareChoices(modal);
    modal.querySelector('aside').scrollTop=scroll;
    modal.querySelector('.bhint').textContent=notice||warning||(prev?'Conservás '+common(prev,combined())+'% del aprendizaje.':'Asignación inicial · plan '+'ABC'[plan]);
    modal.inert=busy;
    paint();
  }
  function actor(){
    const a=m.actions.at(-1);
    return !a?first():a[1]<4?a[2]:a[1]===4?a[0]:0;
  }
  function add(to){
    const from=actor(),at=(m.actions.at(-1)?.[3]??-8)+8;
    if(!from||from===to||at>160||m.actions.length>=12)return;
    change(()=>{act=m.actions.length;m.actions.push([from,0,to,at,32,0,0,from===9?0:1,2])});
  }
  function link(){
    for(let i=1;i<m.actions.length;i++){
      const prev=m.actions[i-1];m.actions[i][0]=prev[1]<4?prev[2]:prev[0];
    }
  }
  function corrected(){
    const filtered=raw.map((p,i)=>{
      if(!smooth||!i||i===raw.length-1||p[5])return p;
      const a=raw[i-1],b=raw[i+1];
      const dot=(p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1]);
      if(dot<=0)return p;
      return [0,1].map(k=>Math.round((a[k]+2*p[k]+b[k])/4)).concat(p.slice(2));
    });
    const points=simplify(filtered,[.55,1.1,2.4][smooth]);
    return points.length>28?[...points.slice(0,27),points.at(-1)]:points;
  }
  function path(points,stroke,dash='',width=.32,arrow=false){
    return `<polyline points="${points.map(p=>p[0]*m.side+','+p[1]).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash}" ${arrow?'marker-end="url(#tip)"':''}/>`;
  }
  const dot=(x,y,n,fill,attr='')=>`<g transform="translate(${x} ${y})" ${attr}><circle r="1.64" stroke="#fff" stroke-width=".18" fill="${fill}"/><text text-anchor="middle" y=".55" font-size="1.75" font-weight="800" fill="#fff">${n}</text><circle r="2.3" fill="transparent"/></g>`;
  function paint(){
    const svg=modal.querySelector('svg'),seek=modal.querySelector('[data-seek]');
    seek.value=time;
    let ball,content='',message;
    if(trial){
      const c=trial.clips[clip],samples=c.samples,row=samples[Math.min(samples.length-1,Math.round(time/.2))];
      svg.setAttribute('viewBox','-2 -2 104 74');
      content='<path d="M0 0H100V70H0Z M22 0V70M50 0V70M78 0V70" stroke="#ffffff70" stroke-width=".32" fill="none"/>';
      for(let i=0;i<30;i++){
        const k=7+i*3;if(!(row[k+2]&8192))content+=dot(row[k],row[k+1],i%15+1,Math.floor(i/15)===trial.side?'#0863a2':'#a23849');
      }
      ball=[row[1],row[2]];
      message='XV · azul · '+(c.period)+'T · '+(row[6]/60000).toFixed(1)+'′ · '+(time>=duration()?(c.abort||'Completa'):'Con oposición');
    }else{
      const {positions,ball:b,owner}=ideal(m,time,first());
      ball=[m.side*b.x+1.4,b.y-.55];
      message='Ideal · '+time.toFixed(1)+' s · '+(owner?'pelota del '+owner:'en vuelo')+' · ↑ ataque';
      svg.setAttribute('viewBox',view.join(' '));
      content='<defs><marker id="tip" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="white"/></marker></defs><path d="M-35 -18H35V20H-35Z M-35 0H35" stroke="#fff9" stroke-width=".2" fill="none"/><path d="M-35 -10H35M-35 10H35" stroke="#fff6" stroke-width=".17" stroke-dasharray="1 1"/><circle r=".6" fill="#fff"/>';
      m.routes.forEach((r,i)=>{
        for(let j=1;j<r.length;j++){
          const job=r[j][3];
          content+=path(curve(r[j-1],r[j]),color[job],job===1?'1 .5':job===2?'.55 .3':'',sel===i?.55:.3,true);
        }
      });
      for(const [from,k,to,at,,,alt] of m.actions){
        if(k===5)continue;
        const xy=n=>{const q=routeAt(m.routes[n-9],at/10);return [q.x,q.y]};
        content+=path([xy(from),xy(to)],k===4?'#ffac49':'#fff','.34 .36',.27,true);
        if(alt)content+=path([xy(from),xy(alt)],'#ffbc59','.5 .4');
      }
      if(raw)content+=path(raw,'#ff8d91','',.18)+path(corrected(),'#d5ff56','',.42,true);
      positions.forEach(({x,y},i)=>content+=dot(m.side*x,y,i+9,i===sel?'#9a610a':'#084c80',`data-i="${i}"`));
      if(tool===2&&!time)selected().forEach(([x,y],i)=>content+=`<circle data-node="${i}" cx="${m.side*x}" cy="${y}" r="1" stroke="#fff" stroke-width=".2" fill="${i===node?'#f78140':'#22768a'}"/>`);
    }
    svg.innerHTML=content+`<ellipse cx="${ball[0]}" cy="${ball[1]}" rx="1" ry=".59" fill="#fff" stroke="#172531" stroke-width=".23" pointer-events="none"/>`;
    modal.querySelector('[role=status]').textContent=busy?'Calculando…':message;
  }
  function animate(now){
    if(last)time=Math.min(duration(),time+(now-last)*rate[speed]/1000);
    last=now;paint();
    if(time>=duration()){stop();draw()}else raf=requestAnimationFrame(animate);
  }
  modal.onchange=e=>{
    const el=e.target,k=el.dataset.k;if(!k)return;
    const n=el.type==='number'?numeric(el.value,+el.min,+el.max):+el.value;
    if(k==='node')node=n;
    else if(k==='smooth')smooth=n;
    else if(k==='act')act=n;
    else if(k==='clip'){stop();clip=n;time=0}
    else if(['seed','system'].includes(k)){stop();trial=null;time=0;if(k==='seed')seed=n;else system=n}
    else{
      if(['name','tag'].includes(k)&&(!/^[\p{L}\p{N} ._()·-]*$/u.test(el.value)||k==='name'&&!el.value.trim())){notice='Usá letras, números o guiones.';draw();return}
      change(()=>{
        const props=['x','y','v','job','w'],keys=['from','kind','target','at','window','condition','branch','trigger','weight'];
        if(k==='bend')selected()[node][6]=n;
        else if(props.includes(k)){
          const index=props.indexOf(k);
          if(node===0&&index>=2)for(const point of selected().slice(1))point[index]=n;
          selected()[node][index]=n;
        }
        else if(k.startsWith('time-'))m.actions[+k.slice(5)][3]=n;
        else if(keys.includes(k)){
          if(k==='branch'&&m.forks?.[act]&&n+8!==m.actions[act][6])delete m.forks[act];
          if(k==='kind'&&n>=4){m.actions[act][6]=0;if(m.forks)delete m.forks[act]}
          m.actions[act][keys.indexOf(k)]=k==='target'?n+9:k==='branch'&&n?n+8:n;link();
        }else if(k.startsWith('plan'))m.plans[+k.slice(4)]=n;
        else if(k==='side')m.side=n?-1:1;
        else if(['name','tag'].includes(k))m[k]=el.value;
        else m[k]=n;
      });return;
    }
    draw();
  };
  modal.oninput=e=>{if(e.target.hasAttribute('data-seek')){stop();time=+e.target.value;paint();modal.querySelector('[data-do=play]').textContent='Play'}};
  modal.onclick=async e=>{
    const id=e.target.closest('[data-do]')?.dataset.do;if(!id||busy)return;
    const n=Number(id.match(/\d+/)?.[0]);
    if(id==='fork')return enterBranch();
    if(id==='closeFork'||id==='cancelFork')return leaveBranch(id==='cancelFork');
    if(id==='unfork')return change(()=>delete m.forks[act]);
    if(id==='exit')return close();
    if(id==='save'||id==='delete')return commit(id==='delete');
    if(id==='trial'){
      busy=true;stop();notice='Simulando los dos XV…';draw();
      try{
        const result=await simulate(compile(true),seed,system);
        if(result.clips.length){trial=result;clip=time=0;notice=result.clips.length+' ensayos · sin efecto en la carrera.'}
        else notice='Sin inicios. Revisá zona, origen y portador del lanzamiento.';
      }catch(e){notice=e.message}
      busy=false;draw();return;
    }
    if(id==='play'){
      if(raf)stop();else{if(time>=duration())time=0;raf=requestAnimationFrame(animate)}
      draw();return;
    }
    if(id==='rate'){speed=(speed+1)%3;draw();return}
    stop();
    if(id==='undo'||id==='redo'){
      const [a,b]=id==='undo'?[undo,redo]:[redo,undo];b.push(m);m=a.pop();raw=trial=null;time=0;draft();
    }else if(id==='ideal'){trial=null;time=0;notice=''}
    else if(id==='back'||id==='next'||id==='start')time=id==='start'?0:limit(time+(id==='back'?-.2:.2),0,duration());
    else if(id==='mode')mode=1-mode;
    else if(id==='mirror')return change(()=>m.side*=-1);
    else if(id==='archive')return change(()=>m.archived=!m.archived);
    else if(id==='copy')return change(()=>{m={...m,id:lib.next,name:m.name.slice(0,28)+' copia',version:1,archived:false};tab=2});
    else if(id==='restore'+n)return change(()=>m={...copy(base.history.find(x=>x.id===m.id&&x.version===n)),version:m.version});
    else if(id.startsWith('new'))return choose(template(n,lib.next,plan));
    else if(id.startsWith('load'))return choose(lib.moves[n]);
    else if(id==='accept'){const points=corrected();return change(()=>{m.routes[sel]=points;node=points.length-1})}
    else if(id==='reject')raw=null;
    else if(id==='add')return add(actor()===10?12:10);
    else if(id==='del')return change(()=>{m.actions.splice(act,1);
      if(m.forks)m.forks=Object.fromEntries(Object.entries(m.forks).filter(([k])=>Number(k)!==act).map(([k,v])=>[k>act?k-1:k,v]));
      link()});
    else if(id==='addnode')return change(()=>{const p=copy(selected().at(-1));p[1]=Math.max(-16,p[1]-3);selected().push(p);node=selected().length-1});
    else if(id==='delnode')return change(()=>selected().splice(node,1));
    else if(id==='clear')return change(()=>selected().splice(1));
    else if(id==='pin')return change(()=>selected()[node][5]^=1);
    else if(id==='reset')view=[-37,-19,74,40];
    else if(id.startsWith('tab')){tab=n;modal.querySelector('aside').scrollTop=0}
    else if(id.startsWith('tool')){tool=n;time=0;raw=trial=null}
    else if(id.startsWith('shirt')){if(tool===3)return add(n+9);sel=n;node=0;raw=null}
    draw();
  };
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(modal.querySelector('svg').getScreenCTM().inverse());
  const pinch=()=>{
    const [a,b]=pointers.values();
    return [(a.x+b.x)/2,(a.y+b.y)/2,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))];
  };
  modal.onpointerdown=e=>{
    if(!e.target.closest('svg')||trial||raf)return;
    modal.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));
    if(pointers.size===2&&!anchor){
      if(gesture?.before)m=gesture.before;
      raw=gesture=null;anchor={view:[...view],matrix:modal.querySelector('svg').getScreenCTM().inverse(),p:pinch()};return;
    }
    if(pointers.size>1)return;
    const id=e.target.closest('[data-i]')?.dataset.i,j=e.target.dataset.node;
    if(tool===3){if(id!=null)add(+id+9);return}
    if(id!=null&&tool!==1){sel=+id;node=0}
    if(j!=null)node=+j;
    time=0;
    if(tool===1)raw=copy(selected().slice(0,1+Math.max(0,selected().findLastIndex(p=>p[5]))));
    if(tool===1||tool===0&&id!=null||tool===2&&j!=null)gesture={before:copy(m),index:tool===0?0:node};
    paint();
  };
  modal.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const p=anchor?new DOMPoint(e.clientX,e.clientY).matrixTransform(anchor.matrix):point(e);
    pointers.set(e.pointerId,p);
    if(anchor&&pointers.size===2){
      const [x,y,d]=pinch(),[cx,cy,start]=anchor.p,[u,v,w,h]=anchor.view;
      // Ignore tremor and very close contacts. Preserve the initial
      // distance, so a small movement never compounds between frames.
      if(!anchor.active&&Math.abs(start-d)<Math.max(1.5,start*.06)&&Math.hypot(x-cx,y-cy)<1.5)return;
      anchor.active=true;
      const z=start<3?1:limit(w*start/d,24,90)/w;
      view=[limit(cx-(x-u)*z,-48,30),limit(cy-(y-v)*z,-30,14),w*z,h*z];paint();return;
    }
    if(!gesture)return;
    const x=numeric(p.x*m.side,-34,34),y=numeric(p.y,-16,18);
    if(tool===1){
      if(raw.length<300&&(raw.at(-1)[0]!==x||raw.at(-1)[1]!==y))raw.push([x,y,...selected().at(-1).slice(2,4),0,0]);
    }else{
      const a=selected()[gesture.index];if(!a[5]){a[0]=x;a[1]=y}
    }
    paint();
  };
  modal.onpointerup=modal.onpointercancel=modal.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(anchor){resetPointers();paint();return}
    if(gesture){
      if(e.type!=='pointerup'){m=gesture.before;raw=null}
      else if(tool!==1&&JSON.stringify(m)!==JSON.stringify(gesture.before)){undo.push(gesture.before);if(undo.length>60)undo.shift();redo=[];draft()}
      else if(raw?.length===1)raw=null;
      gesture=null;
    }
    draw();
  };
  draw();
}

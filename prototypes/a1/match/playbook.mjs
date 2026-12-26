// Compiler 2 uses reception-relative continuations. Compiler 1 stays replayable. Units: metres relative to gain line and open side, tenths of a
// second for windows. Sequences are acyclic; branches exit to open play.
export const origins=['Libre','Ruck','Scrum','Lineout','Penal rápido','Recuperación'];
export const kinds=['Pase','Salteo','Por detrás','Offload','Amague','Conservar','Patada'];
export const jobs=['Recibir','Señuelo','Apoyo','Amplitud','Perseguir','Interior'];
export const triggers=['Reloj','Al recibir','Al iniciar ruta','Al llegar al nodo','Tras el pase'];
export const conditions=['Disponible','Bajo presión','Con espacio','Pelota rápida','Defensa cerrada'];
const inRange=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const list=(a,min,max)=>Array.isArray(a)&&inRange(a.length,min,max);
const label=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&/^[\p{L}\p{N} ._()·-]*$/u.test(s);
const exact=(o,keys)=>o&&Object.keys(o).sort().join(' ')===keys;
export const emptyLibrary=()=>({v:2,next:1,focus:0,moves:[],history:[]});
export function template(i,id,plan=0,compiler=2){
  const routes=[[0,1],[6,4],[-9,5],[12,6],[18,8],[30,10],[23,12]].map(([x,y],n)=>
    [[x,y,5,n===0||n===6?2:n===2||n===5?3:0,0,0],[x+(n?2:0),y-6,5,n===0||n===6?2:n===2||n===5?3:0,n?5:0,0]]);
  const step=(from,to,at)=>[from,0,to,at,32,0,0,from===9?0:1,2];
  const actions=i?[step(9,10,0),step(10,i===2?13:12,7)]:[];
  if(i===1){
    routes[3][1]=[19,-1,6,0,4,0];routes[4][1]=[11,2,6,0,8,0];actions.push(step(12,13,14));
  }
  if(i===2){
    routes[3][1]=[11,-3,7,1,0,0];actions[1]=[10,1,13,6,33,2,12,1,2];
  }
  if(i===3){
    routes[1].splice(1,1,[8,7,8,2,0,0],[17,7,9,0,0,0],[20,1,7,0,0,0]);
    routes[3][1]=[11,0,5,0,0,0];
    if(compiler>=2){
      routes[1]=[[6,4,5,0,0,0],[7,4,5,0,5,0],[11,7,8,2,0,0,2],[17,5,8,0,0,0],[21,0,7,0,0,0]];
      routes[3]=[[11,7,5,0,0,0],[11,6,4,0,7,0],[10,-2,4,0,0,0]];
    }
    actions.push(step(12,10,15));actions[2][8]=3;if(compiler>=2)actions[2][3]=22;
  }
  return {id,version:1,name:['Nueva jugada','Cruce de centros','Salteo','Redoble'][i],tag:'',origin:1,
    side:1,zone:0,plans:[0,1,2].map(n=>n===plan?2:0),archived:false,routes,actions};
}
export function issue(m,first=9){
  if(!exact(m,(m?.forks?'actions archived forks':'actions archived')+' id name origin plans routes side tag version zone')||
    !inRange(m.id,1,999999)||!inRange(m.version,1,999999)||!label(m.name,1,36)||!label(m.tag,0,18)||
    !inRange(m.origin,0,5)||![1,-1].includes(m.side)||!inRange(m.zone,0,4)||typeof m.archived!=='boolean'||
    !list(m.plans,3,3)||!m.plans.every(x=>inRange(x,0,3)))return 'Revisá nombre, etiqueta y contexto.';
  return checkSequence(m,first,0,{left:12});
}
function checkSequence(m,first,depth,budget){
  if(depth>3||!list(m.routes,7,7))return 'Faltan dorsales.';
  for(const [i,r] of m.routes.entries()){
    if(!list(r,1,28)||r.some((p,j)=>!list(p,6,7)||!p.every((x,k)=>inRange(x,[-34,-16,1,0,0,0,-5][k],[34,18,9,5,60,1,5][k]))))
      return 'Ruta inválida del '+(i+9);
  }
  if(!list(m.actions,1,12))return 'Agregá entre 1 y 12 acciones.';
  if(m.forks){
    if(typeof m.forks!=='object'||Array.isArray(m.forks))return 'Ramas inválidas.';
    for(const [id,next] of Object.entries(m.forks)){
      const a=m.actions[id];
      if(!/^(0|[1-9]|1[01])$/.test(id)||!a?.[6]||!exact(next,next?.forks?'actions forks routes':'actions routes')||--budget.left<0)
        return 'Revisá la alternativa de la acción '+(Number(id)+1)+'.';
      const problem=checkSequence(next,a[6],depth+1,budget);
      if(problem)return problem;
    }
  }
  let actor=first,last=-1;
  for(const [i,a] of m.actions.entries()){
    if(!list(a,9,9)||!a.every((x,k)=>inRange(x,[9,0,9,0,2,0,0,0,1][k],[15,6,15,160,60,4,15,4,3][k]))||
      a[0]!==actor||a[2]===actor||a[3]<=last||a[6]&&(a[6]<9||a[6]===actor||a[6]===a[2]||a[1]>=4))
      return 'Acción '+(i+1)+' · revisá portador, receptor y orden de salida.';
    if(a[1]<4)actor=a[2];
    if(a[1]>=5)actor=0;
    last=a[3];
  }
  return '';
}
export function validLibrary(l){
  return exact(l,'focus history moves next v')&&[1,2].includes(l.v)&&inRange(l.next,1,1000000)&&list(l.moves,0,24)&&list(l.history,0,48)&&
    new Set(l.moves.map(m=>m?.id)).size===l.moves.length&&l.moves.every(m=>!issue(m)&&m.id<l.next&&(l.v===2||!m.forks&&m.routes.every(r=>r.every(p=>p.length===6))))&&
    l.history.every(m=>!issue(m)&&l.moves.some(n=>n.id===m.id&&n.version>m.version))&&
    (l.focus===0||l.moves.some(m=>m.id===l.focus&&!m.archived));
}
// A signed control offset in metres. Approximate arc length with the
// same subdivisions in the editor and on the pitch. Keep the input immutable.
export function curve(a,b){
  const bend=b[6]??0,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(!bend||!len)return [a,b];
  const offset=Math.sign(bend)*Math.min(Math.abs(bend),len*.5);
  return Array.from({length:13},(_,i)=>{
    const t=i/12,h=4*t*(1-t)*offset/len;
    return [a[0]+t*dx-h*dy,a[1]+t*dy+h*dx];
  });
}
export const lengthOf=(a,b)=>curve(a,b).reduce((s,p,i,r)=>i?s+Math.hypot(p[0]-r[i-1][0],p[1]-r[i-1][1]):0,0);
export function routeAt(route,time){
  let [x,y]=route[0],t=time;
  for(let i=1;i<route.length;i++){
    const [a,b,pace,job,wait,bound,bend]=route[i];
    if(bend){
      const points=curve(route[i-1],route[i]);
      t-=wait/10;
      for(let j=1;j<points.length;j++){
        const [u,v]=points[j-1],[dx,dy]=[points[j][0]-u,points[j][1]-v];
        const seconds=Math.hypot(dx,dy)/pace;
        if(t<seconds&&seconds>0){
          const f=Math.max(0,t/seconds);
          return {x:u+dx*f,y:v+dy*f,pace:t<0?2:pace,job,node:i-1};
        }
        t-=seconds;
      }
      x=a;y=b;continue;
    }
    const duration=Math.hypot(a-x,b-y)/pace;
    t-=wait/10;
    if(t<duration){
      const k=Math.max(0,t/duration);
      return {x:x+(a-x)*k,y:y+(b-y)*k,pace:t<0?2:pace,job,node:i-1};
    }
    t-=duration;x=a;y=b;
  }
  return {x,y,pace:route.at(-1)[2],job:route.at(-1)[3],node:route.length-1};
}
export function common(old,m){
  if(!old)return 0;
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const geometry=m.routes.filter((r,i)=>same(r,old.routes[i])).length/7;
  const links=m.actions.filter((a,i)=>same(a,old.actions[i])).length/Math.max(old.actions.length,m.actions.length);
  const shared=40*geometry+50*links+10*Number(m.origin===old.origin);
  return Math.round(shared*(same(old.forks,m.forks)?1:.8));
}
export function transfer(coach,b){
  if(!b.library)return {};
  const work={};
  for(const m of b.library.moves){
    const prev=coach?.work?.[m.id];
    if(!prev)continue;
    const scale=common(coach.book.library.moves.find(x=>x.id===m.id),m)/100;
    const row=structuredClone(prev);
    row.version=m.version;row.together=Math.round(row.together*scale);
    for(const p of Object.values(row.players))p.skill=Math.round(p.skill*scale);
    if(row.pairs)for(const pair of Object.values(row.pairs))pair.skill=Math.round(pair.skill*scale);
    work[m.id]=row;
  }
  return {work};
}
// Shared minutes require attendance of both players in the same part of the
// session. Do not add the same minutes again for a repeated pass.
export function allocation(study){
  if(inRange(study,0,6))return [[study,100]];
  if(!list(study,2,7)||!study.every(x=>list(x,2,2)&&inRange(x[0],0,6)&&inRange(x[1],1,99))||
     new Set(study.map(x=>x[0])).size!==study.length||study.reduce((sum,x)=>sum+x[1],0)!==100)return null;
  return study;
}
export function share(minutes,parts,i){
  const before=parts.slice(0,i).reduce((s,x)=>s+x[1],0);
  return Math.round(minutes*(before+parts[i][1])/100)-Math.round(minutes*before/100);
}
const pairKey=(a,b)=>JSON.stringify([a,b].sort());
export const joint=(pairs,a,b)=>pairs?.[pairKey(a,b)]?.skill??0;
export function pairPractice(pairs,group,rate){
  for(let i=0;i<group.length;i++)for(const other of group.slice(0,i)){
    const p=group[i],n=Math.min(p.minutes,other.minutes);
    if(!n)continue;
    const row=pairs[pairKey(p.id,other.id)]??={skill:0,minutes:0};
    row.minutes+=n;row.skill=Math.min(100,row.skill+Math.round(n*rate*(1-row.skill/125)));
  }
}
export function maintain(coach,day){
  if(coach.book.library?.v!==2)return;
  for(const row of Object.values(coach.work??{})){
    if(row.practiced==null)continue;
    // Two weeks without decay, then 5% per complete inactive week.
    const missed=Math.max(0,Math.floor((day-row.practiced-14)/7));
    const steps=missed-(row.decayed??0);
    if(steps<=0)continue;
    const scale=.95**steps;
    row.together=Math.round(row.together*scale);
    for(const p of [...Object.values(row.players),...Object.values(row.pairs??{})])p.skill=Math.round(p.skill*scale);
    row.decayed=missed;
  }
}
export function rehearse(coach,squad,prior,day,rate,minutesFor,stamp=day,moveId){
  const b=coach.book,m=b.library?.moves.find(x=>x.id===(moveId??b.library.focus));
  if(!m||!m.plans[b.active]||m.archived)return;
  const work=coach.work??={},row=work[m.id]??={version:m.version,players:{},together:0,sessions:0,minutes:0};
  const group=[];
  for(const p of squad){
    if(!inRange(p.position,9,15))continue;
    const id=p.playerId,minutes=minutesFor?minutesFor(p):p.trainingMinutes-prior[id].trainingMinutes;
    const r=row.players[id]??={role:p.position,minutes:0,skill:0,sessions:0};
    r.last=minutes;r.day=day;
    if(!minutes)continue;
    r.sessions++;r.minutes+=minutes;
    r.skill=Math.min(100,r.skill+Math.round(rate*minutes*(1-r.skill/125)));
    group.push(p);
  }
  if(b.library.v===2&&group.length){
    pairPractice(row.pairs??={},group.map(p=>({id:p.playerId,minutes:row.players[p.playerId].last})),rate);
    row.practiced=stamp;row.decayed=0;
  }
  const involved=new Set(m.actions.flatMap(a=>[a[0],a[2],a[6]]).filter(Boolean));
  const minutes=Math.min(...Array.from(involved,n=>Math.max(0,...group.filter(p=>p.position===n).map(p=>row.players[p.playerId].last))));
  if(minutes){row.together=Math.min(100,row.together+Math.round(minutes*rate));row.sessions++;row.minutes+=minutes}
}
export function pickMove(coach,t,source,field,sequence,last,request,random){
  const origin=['','RUCK','SCRUM','LINEOUT','QUICK_TAP','TURNOVER'].indexOf(source==='HIGH_BALL'||source==='INTERCEPTION'?'TURNOVER':source);
  const zone=field<=22?1:field<43?2:field>=78?4:3;
  const pool=coach.book.library.moves.filter(m=>!m.archived&&m.plans[t.index]&&(!m.zone||m.zone===zone)&&(!m.origin||origin===m.origin));
  if(request)return pool.find(m=>m.id===request);
  if(!pool.length)return;
  if(coach.execution===4||coach.execution===5){
    // One eligible combination may repeat. The coach sets how much room
    // to leave for open play. Use the match RNG, never the display clock.
    const weight=m=>m.plans[t.index]*(m.id===last&&pool.length>1?.5:1);
    const chance=[0,.45,.76,.94][Math.max(...pool.map(m=>m.plans[t.index]))];
    const draw=random();
    if(draw>=chance)return;
    let at=draw/chance*pool.reduce((s,m)=>s+weight(m),0);
    return pool.find(m=>(at-=weight(m))<0)??pool.at(-1);
  }
  if(sequence%4===0)return;
  const bag=pool.flatMap(m=>m.id===last?[]:Array(m.plans[t.index]).fill(m));
  return bag[sequence%bag.length];
}

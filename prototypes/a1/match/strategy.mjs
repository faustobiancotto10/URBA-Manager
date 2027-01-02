import {validLibrary} from './playbook.mjs';
// XV coaching v1. All orders are JSON data. The older match path never imports
// a default plan into an existing input, even when reopening an archived tape.
import {clamp} from './spatial-laws.mjs';
export const styles=['Equilibrado','Expansivo','Físico','Territorial','Posesión','Contraataque','Formaciones','Personalizado'];
export const modules=['Ataque','Defensa','Roles','Pie','Formaciones','Jugadas','Transición'];
export const contexts=['22 propios','Campo propio','Mitad de cancha','22 rivales','Ganando al cierre','Perdiendo al cierre','Superioridad','Inferioridad','Recuperación'];
export const groups={
  Ataque:{
    mentality:['Mentalidad','Muy conservadora','Conservadora','Equilibrada','Ambiciosa','Muy ambiciosa'],
    shape:['Forwards','1-3-3-1','2-4-2','1-3-2-2','2-2-3-1'],
    width:['Amplitud','Muy cerrada','Cerrada','Media','Abierta','Muy abierta'],
    depth:['Profundidad','Plana','Media','Profunda','Muy plana','Muy profunda'],pace:['Ritmo','Pausado','Medio','Alto'],
    release:['Salida de ruck','Paciente','Normal','Inmediata'],carry:['Distribución','Backs','Mixta','Forwards'],
    offload:['Descarga','Restringida','Selectiva','Frecuente'],freedom:['Improvisación','Estructura','Mixta','Libre'],
    clean:['Limpieza','Mínima','Según disputa','Doble'],direction:['Canal','Lectura','Abierto','Ciego','Alternar','Centro'],
    passing:['Pase','Corto','Mixto','Largo']
  },
  Defensa:{
    system:['Sistema','Mixto','Blitz','Drift','Contención'],rush:['Subida','Lenta','Media','Rápida'],
    span:['Separación','Estrecha','Media','Amplia'],ten:['Presión al 10','Normal','Anticipar'],
    dispute:['Ruck rival','Replegar','Selectivo','Contraruck'],deep:['Fondo','Uno','Dos','Tres'],
    cover:['Rupturas','Interior','Lectura','Exterior'],discipline:['Disciplina','Cauta','Normal','Agresiva']
  },
  Pie:{
    kicks:['Frecuencia','Baja','Media','Alta'],foot:['Objetivo','Lectura','Box kick','Larga','Touch','A disputar','Grubber','Chip','Cruzada','50:22'],
    kicker:['Pateador','Lectura','9','10','12','15'],chase:['Persecución','Conservar línea','Mixta','Presionar']
  },
  Formaciones:{
    scrum:['Scrum','Estabilidad','Presión','Salida rápida','Sale el 8','Sale el 9'],
    line:['Lineout','Lectura','Cinco','Siete'],target:['Lanzamiento','Lectura','Adelante','Medio','Atrás'],
    lift:['Levantadores','Lectura','Primera línea','Tercera línea'],maulExit:['Salida del maul','Lectura','Medio scrum','Apertura'],
    jumper:['Saltador','Lectura','4','5','6','7','8'],maul:['Maul','Lectura','Abrir rápido','Empujar','Continuar'],
    contest:['Line rival','Lectura','Saltar','Esperar abajo']
  },
  Pizarra:{
    origin:['Origen','Desactivada','Scrum','Lineout','Penal rápido','Ruck','Recuperación'],
    trigger:['Disparador','Siempre','Pelota rápida','22 rivales','Campo propio'],
    receiver:['Receptor','8','10','11','12','13','14','15'],decoy:['Señuelo','6','7','8','10','11','12','13','14','15'],
    alternative:['Alternativa','Contacto seguro','Pase corto','Segundo lanzador'],
    route:['Trayectoria','Recta','Interior','Exterior','Espalda'],distance:['Ancho desde la base','5 m','10 m','15 m','20 m','25 m'],
    start:['Profundidad inicial','3 m','6 m','9 m','12 m']
  }
};
export const settings=Object.assign({},...Object.values(groups));
export const roles=[
 ['Pilar de scrum','Portador','Móvil'],['Formaciones','Dinámico','Apoyo'],['Lineout','Trabajador','Portador'],
 ['Recuperador','Dinámico','Apoyo ofensivo'],['Potente','Distribuidor','Móvil'],
 ['Organizador','Acelerador','Territorial','Corredor'],['Director','Creativo','Territorial','Corredor'],
 ['Finalizador','Busca juego','Contraatacante'],['Segundo organizador','Portador','Distribuidor'],
 ['Rompelíneas','Distribuidor exterior','Equilibrado'],['Seguro','Contraatacante','Segundo organizador']
];
const positions=[0,1,0,2,2,3,3,4,5,6,7,8,9,7,10];
export const roleNames=i=>roles[positions[i]];
export const personal=['Libertad','Buscar espacio','Rucks','Distribuir','Apoyar','Presionar'];
export const option=(key,i)=>settings[key][i+1];
export const shirt=(p,k)=>Number(option(k,p[k]))||0;
const presets=[{}, {width:4,pace:2,carry:0,passing:2,offload:2,release:2,kicks:0},
 {carry:2,width:1,pace:0,clean:2,passing:0,maul:2,system:1,dispute:2},
 {kicks:2,foot:2,chase:2,width:1,deep:2,offload:0},
 {passing:0,clean:2,offload:0,freedom:0,kicks:0,release:0},
 {depth:2,pace:2,freedom:2,release:2,deep:2,system:2,width:3},
 {scrum:1,maul:3,target:2,foot:3,carry:2,clean:2},{}];
export function preset(style=0){
  const base=Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,v.length===4?1:0]));
  return {...base,style,depth:1,mentality:2,width:2,line:0,lift:0,maulExit:0,contest:0,receiver:1,decoy:5,distance:1,start:1,
    jobs:Array.from({length:15},()=>[0,1,1,1,1,1,1]),...presets[style]};
}
export const book=()=>({v:1,active:0,specialty:0,plans:[preset(),preset(3),preset(1)],rules:contexts.map(()=>0)});
const num=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
const list=(a,n,fn)=>Array.isArray(a)&&a.length===n&&a.every(fn);
export const newSet=()=>({restart:0,penalty:0,calls:[]});
export const lineFields=['line','target','lift','jumper','maul','zone','move','thrower'];
function validSet(s){
  return s&&Object.keys(s).length===3&&num(s.restart,5)&&num(s.penalty,6)&&Array.isArray(s.calls)&&s.calls.length<=5&&
    s.calls.every(c=>list(c,8,(n,i)=>num(n,[3,4,3,6,4,5,5,4][i]))&&!(c[7]===3&&c[3]===5));
}
function validPlan(p){
  return p&&num(p.style,8)&&Object.keys(p).length===Object.keys(settings).length+2+Number(Object.hasOwn(p,'set'))&&
      (!Object.hasOwn(p,'set')||validSet(p.set))&&
      Object.entries(settings).every(([k,v])=>num(p[k],v.length-1))&&
      (!p.origin||shirt(p,'receiver')!==shirt(p,'decoy'))&&
      list(p.jobs,15,(r,i)=>list(r,7,(n,j)=>num(n,j?3:roleNames(i).length)));
}
export function validBook(b){
  return b?.v===1&&(Object.hasOwn(b,'library')?Object.keys(b).length===6&&validLibrary(b.library):Object.keys(b).length===5)&&num(b.specialty,7)&&num(b.active,3)&&list(b.rules,9,n=>num(n,4))&&
    list(b.plans,3,validPlan);
}
// A shout temporarily changes choices for phases starting in the next
// five minutes. The underlying plan, its overrides and training stay intact.
export const shouts=[
  ['¡Al ciego!', 'Lado corto si hay espacio.',{direction:2,passing:0,width:1}],
  ['¡Abran la cancha!', 'Busquen a los wings.',{direction:1,width:4,carry:0,passing:2}],
  ['¡Por el eje!', 'Apoyo corto de forwards.',{direction:4,carry:2,width:0,clean:2}],
  ['¡Pelota rápida!', 'Aceleren la salida del ruck.',{pace:2,release:2,kicks:0}],
  ['¡Aseguren!', 'Bajen el ritmo y limpien.',{pace:0,release:0,clean:2,offload:0,kicks:0}],
  ['¡Al touch!', 'Ganen metros con el pie.',{foot:3,kicks:2,chase:1}],
  ['¡Arriba al 10!', 'Presionen al apertura.',{system:1,rush:2,ten:1}],
  ['¡Cubran atrás!', 'Tres en el fondo.',{deep:2,rush:0,system:3}]
];
export const shoutTicks=1500;
export function activeShout(change,period,tick){
  if(change?.length!==6||change[0]!==period||tick<change[1]||tick-change[1]>=shoutTicks)return null;
  return shouts[change[5]]??null;
}
export function validChanges(changes){
  let last=-1;
  return Array.isArray(changes)&&changes.length<=24&&changes.every(c=>{
    if(!Array.isArray(c))return false;
    const shout=c.length===6&&c[4]===0&&num(c[5],shouts.length)&&(c[3]===null||validPlan(c[3]));
    if(!(shout||c.length===3||c.length===4&&c[3]===null||(c.length===4||c.length===5&&num(c[4],1000000))&&validPlan(c[3]))||!c.slice(0,3).every(Number.isInteger)||c[0]<1||c[0]>2||!num(c[1],100000)||!num(c[2],3))return false;
    const at=c[0]*100000+c[1];
    if(at<=last)return false;
    last=at;return true;
  });
}
export const freshPractice=()=>[0,1,2].map(()=>modules.map(()=>0));
export function trained(previous,b){
  return b.plans.map((p,i)=>{
    const old=previous?.book.plans[i];
    if(!old)return modules.map(()=>0);
    return [groups.Ataque,groups.Defensa,{jobs:1},groups.Pie,{...groups.Formaciones,set:1},groups.Pizarra,{pace:1,depth:1,system:1}].map((fields,j)=>{
      const diff=Object.keys(fields).filter(k=>JSON.stringify(p[k])!==JSON.stringify(old[k])).length;
      return Math.round(previous.practice[i][j]*Math.pow(.7,diff));
    });
  });
}
export function opposition(t,roster,round){
  const b=book();
  const pack=roster.filter(p=>p.position<=8);
  const power=pack.reduce((s,p)=>s+p.attributes.ruck,0)/Math.max(1,pack.length);
  b.plans[0]=preset(t.kickBias>.59?3:t.width>.58?1:t.carryBias>.57?2:power>13?6:t.pace>.55?5:4);
  b.plans[0].system=t.defensivePressure>.53?1:2;
  b.plans[0].jobs[9][0]=t.kickBias>.55?2:1;
  const at=n=>roster.find(p=>p.position===n)?.attributes;
  const eight=at(8),nine=at(9),ten=at(10),full=at(15);
  if(eight)b.plans[0].jobs[7][0]=eight.passing>eight.carry+2?1:eight.ruck>eight.carry?2:0;
  if(nine)b.plans[0].jobs[8][0]=nine.kicking>nine.passing+2?2:nine.carry>nine.passing+2?3:0;
  if(ten){
    b.plans[0].mentality=ten.passing>=14?3:ten.passing<9?1:2;
    if(ten.kicking>ten.passing+2)b.plans[0].jobs[9][0]=2;
    b.plans[1].kicker=(full?.kicking??0)>ten.kicking?4:2;
  }
  if(at(4)&&at(5))b.plans[0].jumper=at(4).ruck>at(5).ruck?1:2;
  b.specialty=b.plans[0].style===3?3:b.plans[0].style===6?4:0;
  b.rules=[2,0,0,3,2,3,3,2,3];
  return {book:b,practice:b.plans.map(()=>modules.map((_,i)=>Math.min(90,30+round*2+(i===b.specialty?10:0)))),changes:[]};
}
// Priority at the next phase: coach override, cards, late score, transition, area.
export function resolve(coach,base,{period,tick,field,margin,left,numbers,source}){
  const {book:b,changes,practice}=coach;
  const latest=changes.findLast(([h,t])=>h<period||h===period&&t<=tick);
  const live=latest?.[3]===null?null:latest;
  const transition=['TURNOVER','HIGH_BALL','INTERCEPTION'].includes(source);
  const zone=field<=22?0:field<43?1:field>=78?3:2;
  const trigger=[numbers<0?7:numbers>0?6:-1,left<600&&margin!==0?(margin>0?4:5):-1,transition?8:-1,zone].find(i=>b.rules[i]);
  const index=live?.[2]??(trigger==null?b.active:b.rules[trigger]-1);
  const chosen=live?.[3]??b.plans[index],call=activeShout(latest,period,tick);
  const p=call?{...chosen,...call[2]}:chosen,risk=p.mentality-2;
  const f=live?.[3]?trained(coach,{plans:[...b.plans.slice(0,index),chosen]})[index]:practice[index];
  const blend=(key,v)=>clamp(base[key]*.25+v*.75,.03,.97);
  return {...p,index,f,reason:call?.[0]??(live?'Banco':contexts[trigger]??'Base'),
    carryBias:blend('carryBias',.5+(p.carry-1)*.41+(p.direction===4?.12:0)),
    width:blend('width',.1+p.width*.2+risk*.035),
    pace:blend('pace',.23+p.pace*.27+risk*.035+(transition?(f[6]-50)*.002:0)),
    kickBias:blend('kickBias',.12+p.kicks*.38-risk*.08),
    defensivePressure:blend('defensivePressure',.5+(p.rush-1)*.21+[0,.26,-.14,-.27][p.system]+(p.discipline-1)*.06+(f[1]-50)*.001)};
}
// Space, support, ruck, distribution, press. These weights change choices only.
const duties=[
 [[0,0,2,0,0],[1,0,0,-2,1],[2,2,-1,1,1]],
 [[0,0,2,0,0],[2,1,0,1,1],[0,2,1,0,0]],
 [[1,1,0,0,0],[0,1,2,0,1],[1,0,0,-2,1]],
 [[0,0,2,0,2],[2,1,0,0,1],[0,2,1,1,0]],
 [[1,0,1,-2,1],[0,1,0,2,0],[2,2,0,0,0]],
 [[0,0,0,2,0],[1,2,0,1,1],[0,0,0,1,0],[2,1,0,-2,1]],
 [[0,0,0,2,0],[2,1,0,2,0],[0,0,0,0,0],[2,1,0,-2,1]],
 [[2,0,-1,-1,0],[0,2,1,0,1],[2,1,0,1,1]],
 [[0,1,0,2,0],[1,0,1,-2,1],[1,1,0,2,0]],
 [[2,0,0,-2,1],[1,1,0,2,0],[1,1,1,0,0]],
 [[0,0,0,0,0],[2,1,0,-1,0],[0,2,0,2,0]]
];
export function duty(t,n){
  const i=n-1,j=t.jobs[i],v=duties[positions[i]][j[0]];
  return {space:v[0]+j[2]-1,support:v[1]+j[5]-1,ruck:v[2]+j[3]-1,
    pass:v[3]+j[4]-1,press:v[4]+j[6]-1,free:j[1]-1,
    territorial:(n===9||n===10)&&j[0]===2,role:roleNames(i)[j[0]]};
}
export function routeCall(t,source,field,speed){
  if(!t.origin)return false;
  const origin=['','SCRUM','LINEOUT','QUICK_TAP','RUCK','TURNOVER'][t.origin];
  return (origin===source||origin==='TURNOVER'&&source==='HIGH_BALL')&&
    [true,speed>0&&speed<=3,field>=78,field<50][t.trigger];
}

// Select only at the throw. Never inspect the defending team's private call.
export function chooseLine(t,field,team,index){
  const zone=field<=22?1:field<43?2:field>=78?4:3;
  const slots=new Set(team.map(p=>p.slot));
  const valid=t.set?.calls.filter(c=>(!c[5]||c[5]===zone)&&(!c[3]||slots.has(3+c[3]))&&(!c[7]||slots.has([2,2,1,8][c[7]])));
  if(!valid?.length)return t;
  const entry=valid[index%valid.length];
  return {...t,...Object.fromEntries(lineFields.map((k,i)=>[k,entry[i]]))};
}
// Public, completed actions only. The lens is frozen for a complete window.
export function observe(state,type,y,threshold){
  if(!['CARRY','KICK','BOX_KICK','PASS'].includes(type))return;
  state.count++;
  if(type==='KICK'||type==='BOX_KICK')state.kicks++;
  if(type==='PASS')state.passes++;
  if(type==='CARRY'&&Math.abs(y-35)>19)state.wide++;
  if(state.count<threshold)return;
  state.read=state.kicks>=threshold*.16?'Fondo':state.wide>=threshold*.18?'Bandas':
    state.passes>=threshold*.38?'Presión al 10':'Interior';
  state.count=state.kicks=state.passes=state.wide=0;
}

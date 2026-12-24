// Fictional club personnel. Money uses the same ARS units as the ledger.
// Competencies and availability are authored independently of affiliation.
export const levels=['M19','M17','M16','M15'];
export const roles={board:'Consejo directivo',cash:'Tesorería',director:'Dirección de rugby',fw:'Forwards',bk:'Backs',def:'Defensa',line:'Lineout',pf:'Preparación física',med:'Medicina',physio:'Kinesiología',food:'Nutrición',video:'Análisis',youth:'Formación juvenil'};
export const jobs={
 week:['Plan semanal','Primera',['fw','bk','pf','director'],'Distribuir la carga antes del partido'],
 fw:['Forwards','1–8',['fw'],'Estabilidad del scrum y limpieza'],
 bk:['Backs','9–15',['bk'],'Recepción, apoyos y profundidad'],
 def:['Defensa','Primera',['def','fw','bk'],'Cerrar espacios y reorganizarse'],
 line:['Formaciones fijas','Pack',['line','fw'],'Coordinar saltos y llamadas'],
 gym:['Gimnasio','Primera',['pf'],'Dosificar según fatiga'],
 video:['Análisis','Primera',['video','bk','fw'],'Revisar rival y último partido'],
 health:['Seguimiento','Plantel',['med','physio'],'Control de bajas y retorno'],
 budget:['Presupuesto','Club',['cash','director'],'Proteger la caja del mes'],
 search:['Búsqueda','Club',['director','cash'],'Cubrir puestos vacantes']
};
export const modes=['Manual','Asistido','Delegado'];
export const terms=['Ad honorem','Mensual','Por sesión'];
export const priorities=['Equilibrio','Scrum','Defensa','Jugadas','Recuperación'];
const pool=[
 ['Comisión directiva','Socios','Club',{board:15},12,0,0,9,13,16,'Sostener el presupuesto'],
 ['Clara Vidal','Socia','Club',{cash:16},10,0,0,8,13,18,'Equilibrar la caja'],
 ['Luis Lagos','Exjugador','Club',{director:16,youth:14,fw:13},16,0,0,15,17,18,'Formar entrenadores'],
 ['Rafael Quiroga','Exjugador','Club',{fw:16,line:14,def:12,youth:14},12,0,0,11,15,18,'Dar continuidad al pack'],
 ['Inés Sáenz','Exjugadora','Club',{bk:16,video:12,def:13,youth:15},11,0,0,8,16,19,'Formar conductores'],
 ['Pablo Solís','Padre','Otro club',{youth:15,def:14,fw:12},9,0,0,10,15,17,'Seguir a su camada'],
 ['Julián Lara','Jugador activo','Club',{youth:10,bk:12},7,0,0,2,12,19,'Aprender con un mentor'],
 ['Eva Cabrera','Externa','Centro deportivo',{pf:17},18,1,8,8,15,19,'Planificar el gimnasio'],
 ['Ana Paz','Externa','Consultorio',{med:18},9,2,2,14,15,19,'Supervisar el regreso'],
 ['Pedro Vilar','Socio','Centro deportivo',{physio:16,pf:12},12,2,1,7,14,18,'Mejorar la recuperación'],
 ['Laura Ferreyra','Externa','Consultorio',{food:16},6,2,1,9,15,18,'Acompañar hábitos'],
 ['Matías Bravo','Socio','Club',{video:15,bk:11},8,0,0,4,12,18,'Leer al rival'],
 ['Camila Rey','Exjugadora','Otro club',{def:17,fw:14,youth:16},12,0,0,9,16,18,'Enseñar defensa'],
 ['Tomás Ruiz','Padre','Otro club',{line:17,fw:13,youth:14},8,0,0,12,14,18,'Seguir a su camada'],
 ['Luz Luna','Externa','Estudio',{cash:18,director:13},18,1,6,13,14,19,'Planificar inversiones'],
 ['Diego Costa','Exjugador','Club',{director:17,youth:17,video:14},22,1,9,15,18,19,'Unir las divisiones'],
 ['Sofía Cano','Socia','Club',{pf:13,youth:11},6,0,0,3,14,18,'Desarrollar juveniles']
];
export function initialStaff(){
 const people=pool.map(([name,bond,origin,skills,hours,term,fee,years,teaching,potential,motive],id)=>({
  id,name,bond,origin,skills:{...skills},hours,term,fee,years,teaching,potential,motive,
  reputation:Math.round((Math.max(...Object.values(skills))+teaching)/2),commitment:76+id%7*3,
  satisfaction:80,experience:0,active:id<=6
 }));
 return {version:1,people,roles:{board:0,cash:1,director:2,fw:3,bk:4,line:3,def:4},
  youth:{M19:[3,4],M17:[5,6],M16:[6,2],M15:[2,5]},requests:[],
  rules:Object.fromEntries(Object.keys(jobs).map(k=>[k,{mode:0,id:-1}])),
  priority:null,templates:[],history:[],log:[],usage:{},week:null};
}
export function month(date){return +date.slice(0,4)*12+Number(date.slice(5,7))-1}
export function available(p,date){return !!p?.active&&(!p.term||p.end>month(date))}
export function paidThisMonth(ledger,date,p){
 return ledger.some(r=>r.month===date.slice(0,7)&&r.action==='STAFF'&&r.label==='Honorarios · '+p.name);
}
export function vacancy(st){
 const key=Object.keys(roles).find(k=>k!=='youth'&&!(st.roles[k]>=0)&&st.people.some(p=>!p.active&&p.skills[k]));
 return key?roles[key]+' · '+st.people.filter(p=>!p.active&&p.skills[key]).sort((a,b)=>b.skills[key]-a.skills[key])[0].name:'Sin vacantes con candidatos';
}
export function capacity(p){return Math.max(60,p.hours*60-(p.satisfaction<50?120:0)-(p.conflict?120:0))}
export function competent(p,key){
 return !!p&&jobs[key][2].some(r=>p.skills[r]);
}
export function staffQuality(p,key,drill,level){
 const skill=drill==='food'?p.skills.food:Math.max(level==='Primera'?0:p.skills.youth??0,...jobs[key][2].map(r=>p.skills[r]??0));
 return (.52*skill+.28*p.teaching+.2*p.commitment/5)/20;
}
export function youthQuality(staff,level){
 if(!staff)return 0;
 const [head,assistant]=staff.youth[level].map(id=>staff.people[id]);
 const q=p=>p?.active?((p.skills.youth??10)+p.teaching+p.commitment/5)/60:0;
 return .72*q(head)+.28*q(assistant);
}
export function log(staff,date,text){
 staff.log.push({date,text});
}
export function check(ok,code='STAFF_INVALID'){if(!ok)throw Error(code)}
export function unassign(staff,id){
 for(const [k,v] of Object.entries(staff.roles))if(v===id)delete staff.roles[k];
 for(const key of levels)staff.youth[key]=staff.youth[key].map(x=>x===id?-1:x);
 for(const rule of Object.values(staff.rules))if(rule.id===id)Object.assign(rule,{id:-1,mode:0});
 if(staff.week)for(const b of staff.week.blocks)if(b.lead===id&&b.day>staff.week.done)b.lead=-1;
 staff.requests=staff.requests.filter(x=>x.id!==id);
}
export function rotateStaff(old,date){
 const s=structuredClone(old);
 s.week=null;s.requests=[];
 for(const p of s.people){
  if(!p.active)continue;
  p.years++;
  if(p.term&&!available(p,date)||p.satisfaction<25&&p.id>2){
   p.active=false;unassign(s,p.id);log(s,date,p.name+' dejó el equipo. Reasigná sus tareas.');continue;
  }
  if(p.experience>=5){
   p.teaching=Math.min(p.potential,p.teaching+1);
   p.reputation=Math.min(20,p.reputation+1);
   for(const k of Object.keys(p.skills))p.skills[k]=Math.min(p.potential,p.skills[k]+1);
   log(s,date,p.name+' completó una temporada de formación.');
  }
  p.experience=0;
  const from=levels.findIndex(k=>s.youth[k].includes(p.id));
  if(p.bond==='Padre'&&from>0)s.requests.push({id:p.id,from:levels[from],to:levels[from-1]});
 }
 return s;
}
export function weeklyReview(s,won,round,date){
 for(const p of s.people){
  if(!p.active)continue;
  const teams=levels.filter(k=>s.youth[k].includes(p.id));
  const effort=(s.usage[p.id]??0)+teams.length*90;
  const mentoring=teams.some(k=>s.youth[k].some(id=>s.people[id]?.years>p.years+4));
  if(effort)p.experience+=mentoring?2:1;
  const overloaded=effort>capacity(p);
  p.satisfaction=Math.min(100,Math.max(0,p.satisfaction+(overloaded?-8:won?2:-1)));
  p.commitment=Math.min(100,Math.max(20,p.commitment+(p.satisfaction>80?1:p.satisfaction<55?-2:0)));
  p.conflict=!p.term&&p.id>1&&(round+p.id)%9===0;
  if(overloaded||p.conflict)log(s,date,p.name+(overloaded?' superó su disponibilidad.':' tendrá dos horas menos la semana próxima.'));
 }
 s.usage={};
}

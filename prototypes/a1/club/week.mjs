import {capacity,available,competent,jobs,levels,check} from './staff.mjs';
export const units={all:'Todo el plantel',fw:'Forwards',bk:'Backs',front:'Primera línea',locks:'Segundas',loose:'Terceras',halves:'Medios',three:'Tres cuartos'};
export const days=['Lunes','Martes','Miércoles','Jueves','Viernes','Partido','Descanso'];
export const shifts=['18:00','19:00','20:00'];
export const drills={
 attack:['Ataque · 1-3-3-1 y apoyos','week',0,['carry','passing'],[3,6,6]],
 width:['Ataque · 2-4-2 y amplitud','week',0,['passing','carry'],[2,7,7]],
 pass:['Pase bilateral y recepción','bk',0,['passing'],[1,5,5]],
 lines:['Carreras, evasión y contraataque','bk',6,['carry','passing'],[2,8,5]],
 kick:['Pie táctico y recepción aérea','bk',3,['kicking'],[1,4,5]],
 posts:['Patadas a los palos','bk',3,['goalKicking'],[0,2,5]],
 scrum:['Scrum · estabilidad','fw',4,['ruck','carry'],[9,4,5]],
 ruck:['Ruck · contacto y limpieza','fw',4,['ruck'],[8,4,5]],
 maul:['Maul y apoyos','fw',4,['carry','ruck'],[7,5,5]],
 line:['Lineout · salto y lanzamiento','line',4,['passing','carry'],[5,4,7]],
 calls:['Lineout · llamadas y salida','line',4,['passing','ruck'],[3,4,8]],
 tackle:['Tackle y presión','def',1,['defense'],[8,5,4]],
 cover:['Comunicación y cobertura','def',1,['defense','ruck'],[2,6,7]],
 strength:['Gimnasio · fuerza y potencia','gym',2,['carry'],[8,3,2]],
 speed:['Velocidad y resistencia','gym',6,['carry'],[2,9,2]],
 mobility:['Movilidad y activación','gym',2,[],[1,3,1]],
 rival:['Video · análisis del rival','video',6,['defense'],[0,0,6]],
 review:['Video · revisión propia','video',2,['passing'],[0,0,4]],
 moves:['Pizarra · jugada guardada','bk',5,['passing'],[1,5,8]],
 plan:['Repaso del plan y roles','week',2,['passing'],[1,2,4]],
 rest:['Recuperación activa','health',null,[],[-4,-4,-3]],
 physio:['Retorno progresivo','health',null,[],[-6,-4,-2]],
 food:['Apoyo nutricional','health',null,[],[-2,-3,-4]]
};
export const eligible=(p,b)=>b.unit===p.playerId||({
 all:true,fw:p.position<=8,bk:p.position>8,front:p.position<=3,locks:[4,5].includes(p.position),
 loose:p.position>=6&&p.position<=8,halves:[9,10].includes(p.position),three:p.position>10
})[b.unit]===true;
export function canLead(p,drill,level){
 if(!p)return false;
 if(drill==='food')return !!p.skills.food;
 if(drill==='physio')return !!(p.skills.physio||p.skills.med);
 return competent(p,drills[drill][1])||level!=='Primera'&&p.skills.youth&&!['gym','health'].includes(drills[drill][1]);
}
export function validBlock(b){
 check(b&&Object.keys(b).length===9&&Object.hasOwn(drills,b.drill)&&['Primera',...levels].includes(b.level)&&
  typeof b.unit==='string'&&b.unit.length<=150&&[b.day,b.slot,b.minutes,b.intensity,b.lead,b.move].every(Number.isSafeInteger)&&
  b.day>=0&&b.day<=4&&b.slot>=0&&b.slot<=2&&b.minutes>=5&&b.minutes<=60&&b.intensity>=1&&b.intensity<=3&&
  b.lead>=-1&&b.move>=0&&(b.drill!=='moves'||b.level==='Primera'&&b.move>0));
}
export const playableMoves=coach=>coach?.book.library?.moves.filter(m=>!m.archived&&m.plans[coach.book.active])??[];
export function proposal(staff,coach,priority=staff.priority){
 const found=playableMoves(coach);
 const move=found.find(m=>m.id===coach?.book.library.focus)??found[0];
 const light=priority===4;
 const blocks=[];
 function add(day,slot,drill,unit,minutes,intensity){
  const rule=staff.rules[drills[drill][1]];
  const id=rule.mode?rule.id:staff.rules.week.mode?staff.rules.week.id:-1;
  blocks.push({day,slot,drill,unit,minutes,intensity,level:'Primera',move:drill==='moves'?move.id:0,
    lead:canLead(staff.people[id],drill,'Primera')?id:-1});
 }
 add(0,0,'rest','all',25,1);
 add(0,1,'review','all',20,1);
 if(!light)add(1,0,'strength','all',30,2);
 add(1,1,light?'mobility':'scrum','fw',light?20:40,light?1:priority===1?3:2);
 add(1,1,light?'kick':'pass','bk',light?20:40,light?1:2);
 add(2,1,'rival','all',20,1);
 add(3,0,priority===1?'scrum':priority===2?'tackle':'line','fw',25,light?1:2);
 add(3,0,move?'moves':'lines','bk',priority===3?45:25,light?1:2);
 add(3,1,priority===3?'plan':'cover','all',priority===2?40:25,light?1:2);
 add(4,1,light?'rest':'posts',light?'all':'halves',15,1);
 return blocks;
}
export function forecast(staff,blocks,env){
 const usage={...staff.usage},slots=new Set(),daily={},rows=[],alerts=[];
 let fees=0;
 for(const b of blocks){
  const [title,task]=drills[b.drill],p=staff.people[b.lead],key=b.day+'/'+b.slot+'/';
  const when=env.dates[b.day],day=env.start+b.day;
  let fallback='';
  if(b.lead!==-1){
   if(!available(p,when)||!canLead(p,b.drill,b.level))fallback='Sin especialista';
   else if(slots.has(key+'staff'+p.id))fallback='Horario del responsable ocupado';
   else if((usage[p.id]??0)+b.minutes>capacity(p))fallback='Sin horas disponibles';
   else if(p.term===2&&fees+p.fee>env.cash)fallback='Sin presupuesto';
  }
  if(fallback)alerts.push(title+' · '+fallback+'. Asumís vos.');
  const lead=fallback?null:p;
  if(lead){
   usage[lead.id]=(usage[lead.id]??0)+b.minutes;
   slots.add(key+'staff'+lead.id);
   if(lead.term===2)fees+=lead.fee;
  }
  const group=env.rosters[b.level].filter(x=>eligible(x,b));
  const people=group.map(x=>{
   const id=x.playerId,k=b.day+'/'+id;
   if(slots.has(key+id))throw Error('STAFF_OVERLAP');
   slots.add(key+id);
   const limit=env.limit(x,day,b.level);
   const mins=Math.min(b.minutes,Math.max(0,limit-(daily[k]??0)));
   daily[k]=(daily[k]??0)+mins;
   return {id,mins};
  });
  const missing=b.drill==='moves'&&!env.moves.some(m=>m.id===b.move);
  if(missing||!group.length)alerts.push(title+' · '+(missing?'Jugada fuera del plan. Se repasarán los roles.':'Grupo sin jugadores.'));
  const total=people.reduce((v,p)=>v+p.mins,0);
  rows.push({b,task,lead,people,total,missing,load:Math.round(total*b.intensity/Math.max(1,group.length)),fallback});
 }
 return {rows,alerts,fees,usage};
}
export function suggested(staff,roster,coach,opponent){
 const injured=roster.filter(p=>p.injury).length;
 const fatigue=roster.reduce((s,p)=>s+p.fatigue.CONTACT+p.fatigue.RUNNING,0)/(2*roster.length);
 const avg=(team,key)=>team.reduce((s,p)=>s+p.attributes[key],0)/Math.max(1,team.length);
 if(injured>1||fatigue>.22)return [4,injured+' bajas · carga media '+Math.round(fatigue*100)+' %'];
 if(opponent.length&&avg(opponent,'ruck')>avg(roster,'ruck')+.5)return [1,'El rival tiene ventaja en el ruck.'];
 if(opponent.length&&avg(opponent,'passing')>avg(roster,'defense'))return [2,'El pase rival supera nuestra defensa.'];
 if(playableMoves(coach).some(m=>(coach.work?.[m.id]?.together??0)<50))return [3,'Hay jugadas del plan por debajo del 50 %.'];
 return [0,'Carga tolerable y sin desventaja marcada.'];
}

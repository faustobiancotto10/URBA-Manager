// Rivalries are real. Every score, streak and position comes from this career.
const short={
 'la-plata':'La Plata','belgrano-athletic':'Belgrano Athletic','hindu-club':'Hindú',
 'regatas-bella-vista':'Regatas','los-tilos':'Los Tilos',newman:'Newman','san-luis-2':'San Luis',
 sic:'SIC','buenos-aires-crc':'BIEI',cuba:'CUBA','san-cirano':'San Cirano',
 'atletico-del-rosario':'Atlético del Rosario',alumni:'Alumni',casi:'CASI'
};
const label=id=>short[id.slice(5,-6)]??id;
export function derby(a,b){
 const pair=[a,b].map(id=>id.slice(5,-6)).sort();
 if(pair.join('/')==='casi/sic')return 'clásico de San Isidro';
 if(pair.every(k=>['la-plata','los-tilos','san-luis-2'].includes(k)))return 'clásico platense';
 return '';
}
function streak(c){
 if(c.streak!=null)return c.streak;
 const result=c.run.at(-1);
 let n=0;
 for(let i=c.run.length-1;i>=0&&c.run[i]===result;i--)n++;
 return (result==='G'?1:result==='P'?-1:0)*n;
}
function context(n,f){
 const l=n.life,a=f.homeTeamId,b=f.awayTeamId,classic=derby(a,b);
 const rank=id=>1+(l.table??[]).findIndex(r=>r.teamId===id);
 const form=id=>streak(l.clubs[id]);
 const qualifies=l.table?.some(r=>r.points>0);
 const prior=l.articles.find(x=>x.score&&x.teams.includes(a)&&x.teams.includes(b))??
   n.history?.at(-1)?.results.findLast(x=>Object.hasOwn(x.score,a)&&Object.hasOwn(x.score,b));
 const history=prior?'En su último cruce en esta partida, '+label(a)+' '+prior.score[a]+' – '+prior.score[b]+' '+label(b)+'.':'';
 const table=qualifies?[a,b].map(id=>label(id)+' ('+rank(id)+'º, '+l.table[rank(id)-1].points+' pts)').join(' · '):'';
 return {classic,rank,form,history,table};
}
export function previews(n,e,own,date){
 const l=n.life;
 for(const f of e.fixtures){
  const {fixtureId,round,homeTeamId:a,awayTeamId:b}=f;
  if(round!==l.round||n.confirmed[fixtureId]||n.rivalResults[fixtureId]||n.closedFixtures[fixtureId])continue;
  const source='previa-'+fixtureId;
  if(l.articles.some(x=>x.source===source))continue;
  const {classic,rank,form,history,table}=context(n,f);
  const key=[a,b].sort((x,y)=>Math.abs(form(y))-Math.abs(form(x)))[0],run=form(key);
  const ownGame=a===own||b===own;
  const title=classic?label(a)+' y '+label(b)+' juegan el '+classic:
    Math.abs(run)>=3?label(key)+(run>0?' defiende su racha ante ':' busca recuperarse ante ')+label(key===a?b:a):
    table&&[a,b].every(id=>rank(id)<=4)?'Duelo en la cima entre '+label(a)+' y '+label(b):
    label(a)+' recibe a '+label(b);
  const streakText=Math.abs(run)>=2?label(key)+' llega con '+Math.abs(run)+(run>0?' triunfos':' derrotas')+' al hilo.':'';
  const medical=ownGame?'Bajas médicas de '+label(own)+' al publicar la previa · '+Object.values(n.players).filter(p=>p.teamId===own&&p.injury).length+'.':'';
  const body=[label(a)+' juega de local ante '+label(b)+' por la fecha '+round+'.',table,streakText,history,medical].filter(Boolean).join(' ');
  l.articles.unshift({articleId:date+'|'+source,date,source,type:'Previa',teams:[a,b],title,
   deck:'Top 14 · Fecha '+round+' · '+f.localDate+' · '+f.localTime,body,player:null,relevance:classic?6:ownGame?4:Math.abs(run)>=3?3:1,read:false});
 }
}
// Called before the result is appended to either club's run.
export function matchStory(n,f,score,own){
 const a=f.homeTeamId,b=f.awayTeamId,w=score[a]>score[b]?a:b,d=w===a?b:a;
 const gap=Math.abs(score[a]-score[b]),{classic,rank,form,history,table}=context(n,f);
 const win=label(w),lost=label(d),away=w===b,where=away?' en cancha de ':' ante ';
 const upset=table&&rank(w)-rank(d)>=5;
 const margin=gap===1?'por un punto':'por '+gap+' puntos';
 const before=form(w),other=form(d);
 let title,importance=1;
 if(!gap){
  title=classic?label(a)+' y '+label(b)+' empataron el '+classic:
   'Empate entre '+label(a)+' y '+label(b);
  importance=classic?8:2;
 }else if(classic){
  title=win+' ganó el '+classic+(away?' de visitante':'');
  importance=9;
 }else if(before<=-3){
  title=win+' cortó una racha de '+(-before)+' derrotas'+where+lost;
  importance=8;
 }else if(other>=3){
  title=win+' frenó a '+lost+' después de '+other+' victorias seguidas';
  importance=7;
 }else if(upset){
  title=win+' dio el golpe'+where+lost;
  importance=7;
 }else if(before>=2){
  title=win+' sumó su '+(before+1)+'ª victoria al hilo'+where+lost;
  importance=5;
 }else if(gap<=3){
  title=win+' le ganó a '+lost+' '+margin;
  importance=4;
 }else if(gap>=25){
  title=win+' se impuso con holgura'+where+lost;
  importance=3;
 }else title=win+(away?' ganó de visitante ante ':' se hizo fuerte en casa ante ')+lost;
 const lines=[gap?win+' ganó '+margin+(away?' como visitante.':' como local.'): 'Los dos equipos sumaron por el empate.'];
 if(gap&&before<=-3)lines.push(win+' venía de perder '+(-before)+' partidos seguidos.');
 if(gap&&other>=3)lines.push(lost+' había ganado sus últimos '+other+' partidos.');
 if(gap&&upset)lines.push('Antes de jugar, '+(rank(w)-rank(d))+' puestos separaban al ganador de su rival.');
 if(table)lines.push('Así llegaban a la fecha '+f.round+' · '+table+'.');
 if(history)lines.push(history);
 for(const id of [a,b]){
  const c=n.life.clubs[id],sign=Math.sign(score[id]-score[id===a?b:a]),old=form(id);
  c.streak=sign*(Math.sign(old)===sign?Math.abs(old)+1:1);
 }
 return {title,body:lines.join(' '),relevance:Math.max(importance,[a,b].includes(own)?6:1)};
}

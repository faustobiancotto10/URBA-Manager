import {choices,defaultCoach,identity,palette,coachColors} from '../club/identity.mjs';
import {clubMedia} from './club-media.mjs';

const cache=new Map();
const cuts=['M15 29Q12 7 32 8Q52 7 49 29L44 19L24 18Z','M15 29Q7 6 36 5Q55 7 49 29L42 15Q31 23 20 19Z',
  'M15 28Q5 22 12 15Q9 8 20 9Q24 0 32 6Q42 0 45 9Q57 10 49 28L43 18Q39 23 31 18Q23 22 20 19Z',
  'M15 27L12 8L20 10L22 4L30 7L41 2L50 12L49 27L43 17L20 18Z','M15 26Q16 8 32 8Q49 8 49 26Q44 13 32 13Q21 13 15 26',''];
export function portrait(id,team,pos=0,coach=null){
  const key=JSON.stringify([id,team,pos,coach]);
  if(cache.has(key))return cache.get(key);
  const d=identity(id,pos,coach),skin=palette.skin[d.skin],hair=palette.hair[d.hair],eye=palette.eyes[d.eyes];
  const [base,trim]=coachColors(d,...(clubMedia[team]?.kits[0]??['#365978','#93cff7']));
  const jaw=['Q32 60 16 39','L42 49L22 49L16 39','L36 51H28L16 39'][d.jaw];
  const beard=d.beard===4?'M23 39Q32 31 41 39L39 41Q32 38 25 41Z':
    'M16 29L22 39Q32 31 42 39L48 29V41L41 '+(d.beard===3?53:48)+'H23L16 41Z';
  const svg=`<svg class="portrait" aria-hidden="true" viewBox="0 0 64 72">
    <rect width="64" height="72" rx="10" fill="#1c3550"/>
    <path fill="${base}" d="M0 72V62Q4 55 25 52H39Q60 55 64 62V72Z"/>
    <path stroke="${trim}" stroke-width="4" fill="none" d="M1 63L22 55L32 62L42 55L63 63"/>
    <path fill="${skin}" d="M24 43H40V54L32 60L24 54Z"/>
    ${d.outfit>=2?' <path fill="'+trim+'" d="M20 60L16 46L31 54H33L48 46L44 60H33V72H31V60Z"/>':d.outfit===0?'<path fill="'+trim+'" d="M21 51L32 60L43 51L46 64L32 60L18 64Z"/>':''}
    <path fill="${skin}" d="M16 27C7 18 10 39 16 36M48 27C57 18 54 39 48 36M16 39Q9 9 32 9Q55 9 48 39${jaw}Z"/>
    <path fill="#481e201f" d="M32 10Q54 9 48 39${jaw}L33 43L31 36H36L32 27Z"/>
    <path fill="${hair}" d="${cuts[d.cut]}"/>
    <path stroke="${hair}" stroke-width="2.2" d="M20 24L28 25M36 25L44 24"/>
    ${[24,40].map(x=>`<ellipse cx="${x}" cy="29" rx="3.9" ry="2.1" fill="#ffead3"/><circle cx="${x}" cy="29" r="2.2" fill="${eye}"/><circle cx="${x-.6}" cy="28.4" r=".6" fill="white"/>`).join('')}
    ${d.beard?`<path d="${beard}" fill="${hair}" opacity="${d.beard===1?.32:.88}"/>`:''}
    <path d="M27 41Q32 43 37 41" stroke="#713e34" stroke-width="1.7"/>
    ${d.headgear==='cap'?'<path fill="#172133" stroke="#96a8ba" d="M12 35Q0 1 32 2Q64 1 52 35H47L44 19H20L17 35ZM19 5L21 17M32 3V18M45 5L43 17"/>':d.headgear?'<path stroke="ivory" stroke-width="5" d="M13 20H51"/>':''}
  </svg>`.replace(/>\s+</g,'><');
  if(cache.size>=256)cache.delete(cache.keys().next().value);
  cache.set(key,svg);
  return svg;
}
export function coachBadge(d=defaultCoach,team,esc){
  return portrait('coach',team,0,d)+'<strong>'+esc((d.first+' '+d.last).trim()||'Head Coach')+'</strong>';
}
export function editorDT(ctx,esc,save=false){
  const d=ctx.directorDraft??ctx.view?.life?.director??defaultCoach;
  return `<details class="dt-editor" ${save?'open':''}><summary>Personalizá tu DT</summary>
    <div class="dt-grid"><div class="dt-preview">${coachBadge(d,ctx.club??ctx.teamChoice,esc)}</div>
    ${['first','last'].map((k,i)=>`<label>${i?'Apellido':'Nombre'}<input maxlength="28" data-dt="${k}" value="${esc(d[k])}"></label>`).join('')}
    ${Object.entries(choices).map(([k,[label,...opts]])=>`<label>${label}<select data-dt="${k}">${opts.map((v,i)=>`<option value="${i}" ${d[k]===i?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}
    ${save?'<button class="primary" data-action="save-dt">Guardar DT</button>':''}</div></details>`;
}
export function previewDT(ctx,input){
  const key=input.dataset.dt;
  const d=ctx.directorDraft={...(ctx.directorDraft??ctx.view?.life?.director??defaultCoach)};
  if(key)d[key]=input.tagName==='SELECT'?Number(input.value):input.value.replace(/[<>\u0000-\u001f]/g,'');
  const box=document.querySelector('.dt-preview');
  if(box){
    box.innerHTML=coachBadge(d,ctx.club??ctx.teamChoice,()=> '');
    box.querySelector('strong').textContent=(d.first+' '+d.last).trim()||'Head Coach';
  }
}

import {clubMedia} from './club-media.mjs';

function teamColors(teams){
  const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
  const colors=teams.map((team,i)=>{
    const color=clubMedia[team.teamId]?.color??(i?'#eea56e':'#7bd0ff');
    const raw=rgb(color);
    const brightness=raw[0]*.213+raw[1]*.715+raw[2]*.072;
    if(brightness>=155)return color;
    const tint=(155-brightness)/(255-brightness);
    return '#'+raw.map(value=>Math.round(value+(255-value)*tint).toString(16).padStart(2,'0')).join('');
  });
  const a=rgb(colors[0]),b=rgb(colors[1]);
  if(Math.hypot(...a.map((value,index)=>value-b[index]))<86)colors[1]='#ef8965';
  return colors;
}

export function pitchMarkup({teams}){
  const stripes=Array.from({length:5},(_,i)=>`<rect class="grass-stripe" x="${i*20}" y="0" width="10" height="70"/>`).join('');
  const lines=[0,22,40,50,60,78,100].map(x=>`<path class="${[0,50,100].includes(x)?'solid-line':'dash-line'}" d="M${x} 0V70"/>`).join('');
  const marks=[22,50,78].map((x,i)=>`<text x="${x}" y="68">${i===1?'50':'22'}</text>`).join('');
  const dots=teams.flatMap((team,i)=>team.starters.map(({position})=>`
    <g class="rugby-dot ${i?'away':'home'}" data-dot="${i}-${position}">
      <circle class="runner-halo" r="2.55"/><ellipse class="runner-body" rx="1.92" ry="1.92"/>
      <text y=".1">${position}</text>
    </g>`)).join('');
  return `<svg class="phase-field" viewBox="-8 -2 116 74" aria-hidden="true">
    <rect class="grass-base" x="-7" y="0" width="114" height="70" rx="1"/>
    ${stripes}<rect class="in-goal" x="-7" y="0" width="7" height="70"/><rect class="in-goal" x="100" y="0" width="7" height="70"/>
    <g class="field-drawing"><rect x="-7" y="0" width="114" height="70"/>${lines}
      <path class="dash-line" d="M0 5H100M0 65H100"/><path class="solid-line" d="M0 32H-3V38H0M100 32H103V38H100"/>
      <circle cx="50" cy="35" r=".6" fill="currentColor"/>${marks}</g>
    <ellipse class="contest-mark" cx="0" cy="0" rx="4.8" ry="3.5" visibility="hidden"/>
    ${dots}
    <ellipse class="ball-shadow" cx="0" cy="0" rx="1.1" ry=".55"/>
    <g id="ball" class="rugby-ball"><ellipse rx="1.55" ry=".88"/><path d="M-.63 0H.6"/></g>
    </svg>`;
}

export function bindPitch(root,teams){
  const pitch=root.querySelector('.phase-field');
  if(!pitch)return null;
  const [home,away]=teamColors(teams);
  pitch.style.setProperty('--home-dot',home);
  pitch.style.setProperty('--away-dot',away);
  const dots=new Map([...pitch.querySelectorAll('[data-dot]')].map(node=>[node.dataset.dot,node]));
  const ball=pitch.querySelector('#ball'),shadow=pitch.querySelector('.ball-shadow'),contest=pitch.querySelector('.contest-mark');
  return sample=>{
    for(const player of sample.dots){
      const dot=dots.get(player.key);
      dot.setAttribute('transform',`translate(${player.x.toFixed(2)} ${player.y.toFixed(2)})`);
      dot.lastElementChild.textContent=player.number;
      dot.classList.toggle('in-play',player.active);
      dot.classList.toggle('beaten',player.beaten);
      dot.classList.toggle('on-ground',player.hold==='down');
      dot.classList.toggle('kick-offside',!!player.offside);
      dot.classList.toggle('in-contact',player.hold==='tackle');
    }
    const {x,y,height}=sample.ball;
    shadow.setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    ball.setAttribute('transform',`translate(${x.toFixed(2)} ${(y-height*.7).toFixed(2)}) rotate(${height>.3?-25:-12})`);
    contest.setAttribute('visibility',sample.contest?'visible':'hidden');
    if(sample.contest){
      contest.setAttribute('cx',sample.contest.x);
      contest.setAttribute('cy',sample.contest.y);
      contest.classList.toggle('lost',sample.contest.lost);
    }
  };
}

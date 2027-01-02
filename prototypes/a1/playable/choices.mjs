// Native pickers live outside the web view and ignore #game-frame's rotation.
// Keep the original select as the source of truth for values, forms and changes.
let opened;
const touch=()=>matchMedia('(any-pointer:coarse), (orientation:portrait)').matches||navigator.maxTouchPoints>0;
const titleOf=select=>{
  const label=select.labels?.[0];
  const text=label&&Array.from(label.childNodes).find(n=>n.nodeType===3&&n.textContent.trim());
  return select.getAttribute('aria-label')||text?.textContent.trim()||'Elegí una opción';
};

function sync(select){
  const wrapper=select.parentElement;
  wrapper.setAttribute('aria-label',titleOf(select)+' · '+(select.selectedOptions[0]?.label??''));
  wrapper.setAttribute('aria-disabled',String(select.disabled));
  wrapper.tabIndex=select.disabled?-1:0;
}
export function choiceTarget(el){
  return el?.closest('urba-choice')??el;
}

export function prepareChoices(root){
  if(opened&&!opened.isConnected)opened.dismiss();
  if(!touch())return;
  for(const select of root.querySelectorAll('select:not([multiple])')){
    if(select.size>1)continue;
    if(select.closest('urba-choice')){sync(select);continue}
    const wrapper=document.createElement('urba-choice');
    wrapper.setAttribute('role','button');
    wrapper.setAttribute('aria-haspopup','dialog');
    wrapper.setAttribute('aria-expanded','false');
    select.replaceWith(wrapper);
    wrapper.append(select);
    select.inert=true;
    sync(select);
  }
}

export function showChoices(select){
  const opener=select?.closest('urba-choice');
  if(!opener||select.disabled||!select.options.length||opener.closest('[inert]'))return false;
  opened?.dismiss();
  const layer=document.createElement('div');
  layer.className='choice-overlay';
  layer.innerHTML='<div class="choice-sheet" role="dialog" aria-modal="true" aria-labelledby="choice-heading"><div class="choice-head"><h2 id="choice-heading"></h2><button type="button" aria-label="Cerrar">×</button></div><div class="choice-options"></div></div>';
  layer.querySelector('h2').textContent=titleOf(select);
  const list=layer.querySelector('.choice-options');
  for(const opt of select.options){
    if(opt.hidden)continue;
    const b=document.createElement('button');
    b.type='button';
    b.dataset.choice=opt.index;
    b.textContent=opt.label;
    b.disabled=opt.matches(':disabled');
    b.setAttribute('aria-pressed',String(opt.selected));
    list.append(b);
  }
  const frame=document.getElementById('game-frame');
  const dismiss=()=>{
    if(opened!==opener)return;
    opened=null;
    layer.remove();
    opener.setAttribute('aria-expanded','false');
    delete opener.dismiss;
    if(opener.isConnected)opener.focus({preventScroll:true});
  };
  opened=opener;
  opener.dismiss=dismiss;
  opener.setAttribute('aria-expanded','true');
  frame.append(layer);
  const close=layer.querySelector('button');
  layer.onclick=e=>{
    const b=e.target.closest('button');
    if(e.target===layer||b===close){dismiss();return}
    if(!b||b.disabled)return;
    const index=Number(b.dataset.choice);
    dismiss();
    if(!select.isConnected||select.disabled||select.selectedIndex===index||
       !select.options[index]||select.options[index].matches(':disabled'))return;
    select.selectedIndex=index;
    sync(select);
    select.dispatchEvent(new Event('input',{bubbles:true}));
    select.dispatchEvent(new Event('change',{bubbles:true}));
  };
  layer.onkeydown=e=>{
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();dismiss();return}
    if(!['Tab','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    const buttons=Array.from(layer.querySelectorAll('button:enabled'));
    const i=buttons.indexOf(document.activeElement);
    const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:i+(e.shiftKey||e.key==='ArrowUp'?-1:1);
    buttons[(next+buttons.length)%buttons.length].focus();
  };
  const current=list.querySelector('[aria-pressed=true]:enabled')??list.querySelector(':enabled')??close;
  current.focus({preventScroll:true});
  list.scrollTop=current.offsetTop-(list.clientHeight-current.offsetHeight)/2;
  return true;
}

export function installChoices(frame){
  frame.addEventListener('click',event=>{
    const el=event.target;
    const select=el.closest('urba-choice')?.querySelector('select')??el.closest('label')?.control;
    if(select?.tagName==='SELECT'&&showChoices(select))event.preventDefault();
  },true);
  frame.addEventListener('keydown',event=>{
    if(event.target.matches('urba-choice')&&['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();
      showChoices(event.target.querySelector('select'));
    }
  });
  matchMedia('(orientation:portrait)').addEventListener('change',()=>prepareChoices(frame));
  window.addEventListener('pagehide',()=>opened?.dismiss());
}

/* The synchronous HTML bootstrap chooses the device layout before content is
   parsed. Do not activate the compact shell simply because a desktop window
   is narrow. The compact CSS still responds to viewport size and rotation. */
export const compactUniverse = document.body.dataset.puLayout === 'compact';
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';

export function setupUniverseScreen({board, intro, rules, header, reports = []}) {
  const title = board.querySelector('.section-heading h2,.game-heading h2');

  // Desktop uses its original inline layout. Do not move any elements,
  // wrap its hand, hide the briefing, or restrict document scrolling.
  if(!compactUniverse){
    return {
      isCompact:false,
      begin(){board.hidden=false;title?.focus({preventScroll:true});board.scrollIntoView({behavior:motion(),block:'start'});},
      enter(){board.hidden=false;},
      exit(){board.hidden=true;},
      setStatus(){},
      report(){return false;}
    };
  }

  const body = document.body;
  const wrapper = board.parentElement.querySelector('.pu-universe-intro');
  const status=document.createElement('p');
  status.className='pu-intro-status';status.setAttribute('role','status');status.hidden=true;
  wrapper.append(status);
  function setStatus(message=''){status.textContent=message;status.hidden=!message;}

  function modal(title,node){
    const dialog=document.createElement('dialog');dialog.className='pu-screen-dialog';
    const head=document.createElement('div');head.className='pu-screen-dialog-head';
    const heading=document.createElement('h2');heading.textContent=title;
    const close=document.createElement('button');close.type='button';close.textContent='Close ×';
    close.addEventListener('click',()=>dialog.close());
    head.append(heading,close);dialog.append(head,node);
    heading.id='pu-dialog-'+title.toLowerCase().replace(/[^a-z]+/g,'-');
    dialog.setAttribute('aria-labelledby',heading.id);body.append(dialog);
    return dialog;
  }

  // The intro was already laid out, and the inline rules were already hidden,
  // by CSS. Moving those rules into a dialog cannot flash the desktop layout.
  const rulesDialog=modal('How to play',rules);
  for(const section of intro)for(const a of section.querySelectorAll('a[href^="#"]')){
    if(a.hash!=='#'+rules.id)continue;
    a.addEventListener('click',e=>{e.preventDefault();if(!rulesDialog.open)rulesDialog.showModal();});
  }
  rulesDialog.addEventListener('click',e=>{if(e.target.closest('[data-start-game]'))rulesDialog.close();},true);
  const toolbar=document.createElement('div');toolbar.className='pu-report-tools';
  const dialogs=new Map();
  for(const {node,title} of reports){
    if(node.tagName==='DETAILS')node.open=true;
    const dialog=modal(title,node);
    const btn=document.createElement('button');btn.type='button';btn.textContent=title;
    btn.addEventListener('click',()=>{if(!dialog.open)dialog.showModal();});
    toolbar.append(btn);dialogs.set(node.id||title,dialog);
  }
  const rulesBtn=document.createElement('button');rulesBtn.type='button';rulesBtn.textContent='Rules';
  rulesBtn.addEventListener('click',()=>{if(!rulesDialog.open)rulesDialog.showModal();});
  toolbar.append(rulesBtn);
  const heading=board.querySelector('.section-heading,.game-heading');
  heading.append(toolbar);
  const leave=board.querySelector('[data-return-brief],#leave-seat');
  if(leave){leave.textContent='Exit match';heading.append(leave);}
  const audio=[...header.querySelectorAll('[aria-label="Universe narration"],[aria-label="Room music"]')];
  if(audio.length){
    const menu=document.createElement('details');menu.className='pu-audio-menu';
    const summary=document.createElement('summary');summary.textContent='Audio';
    const panel=document.createElement('div');panel.className='pu-audio-panel';
    panel.append(...audio);menu.append(summary,panel);header.append(menu);
    document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false;});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false;});
  }

  function enter(){setStatus();wrapper.hidden=true;board.hidden=false;body.classList.add('pu-match-screen');}
  function exit(){
    for(const d of [rulesDialog,...dialogs.values()])if(d.open)d.close();
    board.hidden=true;wrapper.hidden=false;setStatus();body.classList.remove('pu-match-screen');
  }
  return {
    isCompact:true,begin(){},enter,exit,setStatus,
    report(id){const d=dialogs.get(id);if(!d)return false;if(!d.open)d.showModal();return true;}
  };
}

export function setupHandPager(hand){
  if(!compactUniverse)return;
  const strip=document.createElement('div');strip.className='pu-hand-strip';
  const prev=document.createElement('button'),next=document.createElement('button');
  for(const [b,label,text] of [[prev,'Previous cards','‹'],[next,'More cards','›']]){
    b.type='button';b.setAttribute('aria-label',label);b.textContent=text;
  }
  hand.before(strip);strip.append(prev,hand,next);
  const update=()=>{
    const overflow=hand.scrollWidth>hand.clientWidth+2;
    strip.classList.toggle('can-page',overflow);
    prev.disabled=hand.scrollLeft<=2;next.disabled=hand.scrollLeft+hand.clientWidth>=hand.scrollWidth-2;
  };
  prev.onclick=()=>hand.scrollBy({left:-hand.clientWidth*.8,behavior:'auto'});
  next.onclick=()=>hand.scrollBy({left:hand.clientWidth*.8,behavior:'auto'});
  hand.addEventListener('scroll',update,{passive:true});
  const observer=new ResizeObserver(update);observer.observe(hand);
  new MutationObserver(()=>requestAnimationFrame(update)).observe(hand,{childList:true});
  update();
}

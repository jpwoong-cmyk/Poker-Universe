/* The compact universe shell is mobile-only. Desktop keeps the original
   markup, scrolling, inline rules, reports, audio and card hand. */
export const compactUniverse = matchMedia(
  '(max-width: 980px), (max-width: 1200px) and (orientation: landscape) and (max-height: 520px), (pointer: coarse) and (max-width: 1366px)'
);

function anchorFor(node) {
  const anchor = document.createComment('pu original position');
  node.before(anchor);
  return {node, restore(){anchor.after(node);}};
}
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';

export function setupUniverseScreen({board, intro, rules, header, reports = []}) {
  const body = document.body, shell = board.parentElement;
  const heading = board.querySelector('.section-heading,.game-heading');
  const title = heading.querySelector('h2');
  const originalIntro = intro.map(anchorFor);
  const originalRules = anchorFor(rules);
  const originalReports = reports.map(({node,title})=>({...anchorFor(node),title,wasOpen:node.open}));
  const leave = board.querySelector('[data-return-brief],#leave-seat');
  const originalLeave = leave ? anchorFor(leave) : null;
  const leaveContents = leave ? [...leave.childNodes] : [];
  const audio=[...header.querySelectorAll('[aria-label="Universe narration"],[aria-label="Room music"]')].map(anchorFor);
  const wrapper = document.createElement('div');
  wrapper.className = 'pu-universe-intro';
  const status=document.createElement('p');
  status.className='pu-intro-status';status.setAttribute('role','status');status.hidden=true;
  wrapper.append(status);
  let compact=false, requested=false, ready=false;
  function setStatus(message=''){status.textContent=message;status.hidden=!message;}

  function makeModal(title) {
    const dialog = document.createElement('dialog');
    dialog.className = 'pu-screen-dialog';
    const head = document.createElement('div');
    head.className = 'pu-screen-dialog-head';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const close = document.createElement('button');
    close.type='button';close.textContent='Close ×';
    close.addEventListener('click',()=>dialog.close());
    head.append(heading,close);dialog.append(head);
    heading.id='pu-dialog-'+title.toLowerCase().replace(/[^a-z]+/g,'-');
    dialog.setAttribute('aria-labelledby',heading.id);
    return dialog;
  }
  const rulesDialog = makeModal('How to play');
  const toolbar = document.createElement('div');toolbar.className='pu-report-tools';
  const dialogs = new Map();
  for(const report of originalReports){
    const dialog=makeModal(report.title);
    report.dialog=dialog;
    dialogs.set(report.node.id||report.title,dialog);
    const btn=document.createElement('button');btn.type='button';btn.textContent=report.title;
    btn.addEventListener('click',()=>{if(compact&&!dialog.open)dialog.showModal();});
    toolbar.append(btn);
  }
  const rulesBtn=document.createElement('button');rulesBtn.type='button';rulesBtn.textContent='Rules';
  rulesBtn.addEventListener('click',()=>{if(compact&&!rulesDialog.open)rulesDialog.showModal();});
  toolbar.append(rulesBtn);

  for(const section of intro)for(const a of section.querySelectorAll('a[href^="#"]')){
    if(a.hash!=='#'+rules.id)continue;
    a.addEventListener('click',e=>{if(compact){e.preventDefault();if(!rulesDialog.open)rulesDialog.showModal();}});
  }
  rulesDialog.addEventListener('click',e=>{
    if(e.target.closest('[data-start-game]'))rulesDialog.close();
  },true);

  const menu=document.createElement('details');menu.className='pu-audio-menu';
  const summary=document.createElement('summary');summary.textContent='Audio';
  const panel=document.createElement('div');panel.className='pu-audio-panel';
  menu.append(summary,panel);
  if(audio.length){
    document.addEventListener('click',e=>{if(compact&&!menu.contains(e.target))menu.open=false;});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false;});
  }

  function syncVisibility(){
    body.classList.toggle('pu-universe-screen',compact);
    body.classList.toggle('pu-match-screen',compact&&ready);
    wrapper.hidden=ready;
    board.hidden=compact?!ready:!requested;
  }
  function closeDialogs(){
    for(const d of [rulesDialog,...dialogs.values()])if(d.open)d.close();
    menu.open=false;
  }
  function enableCompact(){
    compact=true;
    shell.insertBefore(wrapper,intro[0]);
    wrapper.insertBefore(intro[0],status);
    for(const item of originalIntro.slice(1))wrapper.insertBefore(item.node,status);
    rulesDialog.append(rules);body.append(rulesDialog);
    for(const report of originalReports){
      report.wasOpen=report.node.open;
      if(report.node.tagName==='DETAILS')report.node.open=true;
      report.dialog.append(report.node);body.append(report.dialog);
    }
    heading.append(toolbar);
    if(leave){leave.textContent='Exit match';heading.append(leave);}
    if(audio.length){panel.append(...audio.map(x=>x.node));header.append(menu);}
    syncVisibility();
  }
  function disableCompact(){
    closeDialogs();
    compact=false;
    for(const item of originalIntro)item.restore();
    originalRules.restore();
    for(const report of originalReports){
      report.restore();
      if(report.node.tagName==='DETAILS')report.node.open=report.wasOpen;
      report.dialog.remove();
    }
    rulesDialog.remove();toolbar.remove();
    if(leave){originalLeave.restore();leave.replaceChildren(...leaveContents);}
    for(const item of audio)item.restore();
    menu.remove();wrapper.remove();
    syncVisibility();
    if(requested)board.scrollIntoView({behavior:'auto',block:'start'});
  }
  function syncMode(){
    if(compactUniverse.matches&&!compact)enableCompact();
    else if(!compactUniverse.matches&&compact)disableCompact();
    else syncVisibility();
  }
  compactUniverse.addEventListener('change',syncMode);
  syncMode();

  function begin(){
    requested=true;syncVisibility();
    if(!compact){title?.focus({preventScroll:true});board.scrollIntoView({behavior:motion(),block:'start'});}
  }
  function enter(){
    requested=ready=true;setStatus();syncVisibility();
  }
  function exit(){
    requested=ready=false;closeDialogs();setStatus();syncVisibility();
  }
  return {begin,enter,exit,setStatus,get isCompact(){return compact;},
    report(id){const d=dialogs.get(id);if(!compact||!d)return false;if(!d.open)d.showModal();return true;}
  };
}

export function setupHandPager(hand) {
  const original=anchorFor(hand);
  const strip=document.createElement('div');strip.className='pu-hand-strip';
  const prev=document.createElement('button'),next=document.createElement('button');
  for(const [b,label,text] of [[prev,'Previous cards','‹'],[next,'More cards','›']]){
    b.type='button';b.setAttribute('aria-label',label);b.textContent=text;
  }
  const update=()=>{
    if(!compactUniverse.matches||!strip.isConnected)return;
    const overflow=hand.scrollWidth>hand.clientWidth+2;
    strip.classList.toggle('can-page',overflow);
    prev.disabled=hand.scrollLeft<=2;next.disabled=hand.scrollLeft+hand.clientWidth>=hand.scrollWidth-2;
  };
  function sync(){
    if(compactUniverse.matches){
      if(!strip.isConnected){hand.before(strip);strip.append(prev,hand,next);}
      update();
    }else if(strip.isConnected){
      original.restore();strip.remove();
    }
  }
  prev.onclick=()=>hand.scrollBy({left:-hand.clientWidth*.8,behavior:'auto'});
  next.onclick=()=>hand.scrollBy({left:hand.clientWidth*.8,behavior:'auto'});
  hand.addEventListener('scroll',update,{passive:true});
  const observer=new ResizeObserver(update);observer.observe(hand);
  new MutationObserver(()=>requestAnimationFrame(update)).observe(hand,{childList:true});
  compactUniverse.addEventListener('change',sync);
  sync();
}

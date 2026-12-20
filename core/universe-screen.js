/* A universe has one visible screen at a time. Details use bounded dialogs;
   the game board never needs document scrolling. */
export function setupUniverseScreen({board, intro, rules, header, reports = []}) {
  const body = document.body;
  body.classList.add('pu-universe-screen');
  const shell = board.parentElement;
  const wrapper = document.createElement('div');
  wrapper.className = 'pu-universe-intro';
  shell.insertBefore(wrapper, intro[0]);
  wrapper.append(...intro);
  const status=document.createElement('p');
  status.className='pu-intro-status';status.setAttribute('role','status');status.hidden=true;wrapper.append(status);
  function setStatus(message=''){status.textContent=message;status.hidden=!message;}
  function modal(title, node) {
    const dialog = document.createElement('dialog');
    dialog.className = 'pu-screen-dialog';
    const head = document.createElement('div');
    head.className = 'pu-screen-dialog-head';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const close = document.createElement('button'); close.type='button'; close.textContent='Close ×';
    close.addEventListener('click', () => dialog.close());
    head.append(heading, close); dialog.append(head, node);
    const uid = 'pu-dialog-' + title.toLowerCase().replace(/[^a-z]+/g,'-');
    heading.id = uid; dialog.setAttribute('aria-labelledby',uid);
    body.append(dialog);
    return dialog;
  }
  const rulesDialog = modal('How to play', rules);
  for (const a of wrapper.querySelectorAll('a[href^="#"]')) {
    if (a.hash !== '#' + rules.id) continue;
    a.addEventListener('click', e => { e.preventDefault(); rulesDialog.showModal(); });
  }
  rulesDialog.addEventListener('click', e => {
    if (e.target.closest('[data-start-game]')) rulesDialog.close();
  }, true);
  const toolbar = document.createElement('div'); toolbar.className = 'pu-report-tools';
  const dialogs = new Map();
  for (const {node,title} of reports) {
    if (node.tagName === 'DETAILS') node.open = true;
    const dialog = modal(title,node);
    const btn = document.createElement('button'); btn.type='button'; btn.textContent=title;
    btn.addEventListener('click',()=>{ if(!dialog.open)dialog.showModal(); });
    toolbar.append(btn); dialogs.set(node.id || title,dialog);
  }
  const rulesBtn = document.createElement('button'); rulesBtn.type='button';rulesBtn.textContent='Rules';
  rulesBtn.addEventListener('click',()=>rulesDialog.showModal());
  toolbar.append(rulesBtn);
  const heading = board.querySelector('.section-heading,.game-heading');
  heading.append(toolbar);
  const leave = board.querySelector('[data-return-brief],#leave-seat');
  if(leave) { leave.textContent='Exit match'; heading.append(leave); }
  // Narration and music retain their original controls and audio lifecycle.
  const audio = [...header.querySelectorAll('[aria-label="Universe narration"],[aria-label="Room music"]')];
  if(audio.length) {
    const menu = document.createElement('details'); menu.className='pu-audio-menu';
    const summary = document.createElement('summary');summary.textContent='Audio';
    const panel = document.createElement('div');panel.className='pu-audio-panel';
    panel.append(...audio);menu.append(summary,panel);header.append(menu);
    const closeAudio=e=>{if(!menu.contains(e.target))menu.open=false;};
    document.addEventListener('click',closeAudio);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false;});
  }
  function enter() { setStatus();wrapper.hidden=true; board.hidden=false; body.classList.add('pu-match-screen'); }
  function exit() {
    for(const d of dialogs.values())if(d.open)d.close();
    board.hidden=true; wrapper.hidden=false;setStatus();body.classList.remove('pu-match-screen');
  }
  return {enter,exit,setStatus,report(id){const d=dialogs.get(id);if(d&&!d.open)d.showModal();}};
}
export function setupHandPager(hand) {
  const strip = document.createElement('div'); strip.className='pu-hand-strip';
  const prev = document.createElement('button'),next = document.createElement('button');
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

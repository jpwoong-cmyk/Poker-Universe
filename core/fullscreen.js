// Same-origin game and retreat frames share their outer page's fullscreen session.
const css=document.createElement('link');
css.rel='stylesheet';
css.href=new URL('../css/fullscreen.css?v=1',import.meta.url);
document.head.append(css);
let host=window;
try {
  while(host!==host.parent && host.parent.document.documentElement.hasAttribute('data-pu-screen')) host=host.parent;
} catch { /* A third-party embed may only control its own document. */ }
document.documentElement.setAttribute('data-pu-screen','');
const owner=host.document, root=owner.documentElement;
const native=()=>owner.fullscreenElement||owner.webkitFullscreenElement;
const expanded=()=>root.classList.contains('plaza-expanded');
const icon='<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 7V2H7M13 2H18V7M18 13V18H13M7 18H2V13"/><path d="M2 7H7V2M13 2V7H18M18 13H13V18M7 18V13H2"/></svg>';

function paint(){
  const active=!!native()||expanded();
  const label=active?'Exit fullscreen':'Enter fullscreen';
  document.documentElement.classList.toggle('pu-expanded',expanded());
  for(const button of document.querySelectorAll('[data-fullscreen]')){
    button.title=label;
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed',String(active));
    if(button.hasAttribute('data-screen-label'))button.textContent=label;
    else if(!button.firstElementChild)button.innerHTML=icon;
  }
}
function fallback(enable){
  root.classList.toggle('plaza-expanded',enable);
  owner.dispatchEvent(new Event('pu:expanded'));
  if(!enable)return;
  const note=document.createElement('div');
  note.className='pu-screen-note';note.setAttribute('role','status');
  note.textContent='Expanded view · Your browser may keep its bars visible.';
  (document.querySelector('dialog:modal')||document.body).append(note);
  setTimeout(()=>note.remove(),3200);
}
async function toggle(){
  try {
    if(native())await (owner.exitFullscreen||owner.webkitExitFullscreen).call(owner);
    else if(expanded())fallback(false);
    else if(root.requestFullscreen)await root.requestFullscreen();
    else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen();
    else fallback(true);
  }catch{if(!native()&&!expanded())fallback(true)}
  paint();
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-fullscreen]');
  if(!button)return;
  toggle();
  if(button.closest('#world .controls'))document.getElementById('scene')?.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&expanded()&&!document.querySelector('dialog[open]')&&!owner.querySelector('dialog[open]'))fallback(false);
});
const events=['fullscreenchange','webkitfullscreenchange','pu:expanded'];
function listen(){for(const type of events)owner.addEventListener(type,paint);paint()}
window.addEventListener('pagehide',()=>{for(const type of events)owner.removeEventListener(type,paint)});
window.addEventListener('pageshow',listen);
if(host===window)root.addEventListener('webkitfullscreenerror',()=>{if(!native()&&!expanded())fallback(true)});

// Insert controls in the existing toolbars so they cannot cover cards or the joystick.
function mount(parent,before=null){
  if(!parent||parent.querySelector(':scope > [data-fullscreen]'))return;
  const button=document.createElement('button');
  button.type='button';button.dataset.fullscreen='';button.className='pu-screen-button';
  parent.insertBefore(button,before);
}
function before(selector){
  for(const el of document.querySelectorAll(selector))mount(el.parentNode,el);
}
before('#arrivalOptions,#serviceClose,#play nav #sound,.ph-bar > :last-child,.mode-head > :last-child,.mode-top > :last-child');
for(const el of document.querySelectorAll('body > header:not(.topbar,.preview-header),.universe-topbar,#cover .signature,#settings,#records,#arrivalPrefs footer,#dialog > header,#panel > .eyebrow'))mount(el);
mount(document.querySelector('.preview-header nav'));
if(!document.querySelector('[data-fullscreen]'))mount(document.querySelector('main h1'));
// The compact shell keeps the main header on screen. Desktop matches scroll past it.
if(document.body.dataset.puLayout!=='compact')before('#leave-seat,.live-battle .section-heading > span');
if(window===host)before('.room-waiting-head > #leave');
function dialogButtons(dialog){
  const bar=dialog.querySelector('.pu-connection-top,.pu-screen-dialog-head,.ph-bar');
  if(bar)mount(bar,bar.lastElementChild);
}
// Only observe direct children: the terminal replaces its section at each phase.
function watchDialogs(){
  const nd=document.getElementById('nd');
  if(nd){
    const render=()=>{mount(nd.querySelector('.nd-menu, .nd-game header'));paint()};
    new MutationObserver(render).observe(nd,{childList:true});render();
  }
  document.querySelectorAll('dialog').forEach(dialogButtons);
  new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes){
      if(node.nodeName==='DIALOG'){dialogButtons(node);paint()}
    }
  }).observe(document.body,{childList:true});
  paint();
}
if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',watchDialogs,{once:true});
else watchDialogs();
listen();

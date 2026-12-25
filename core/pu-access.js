// Client-side game gate. Existing server APIs separately authenticate room/chat writes.
import {getSession,signInUrl} from './pu-api.js?v=16';
import {characterRequest} from './pu-character.js';
let pending=false,verified=null,verification=null;
function verify(){const token=getSession();if(!token)return Promise.resolve(null);
 if(verification?.token===token)return verification.promise;
 const promise=characterRequest().then(p=>{if(getSession()===token&&p.appearance)verified={token,until:Date.now()+30000};return p}).finally(()=>{if(verification?.token===token)verification=null});verification={token,promise};return promise
}
if(getSession())verify().catch(()=>{});

function prompt(title,message,href){
 let dialog=document.getElementById('pu-access-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='pu-access-dialog';dialog.style.cssText='max-width:min(92vw,420px);width:420px;padding:24px;border:1px solid #c0a16a;background:#17241e;color:#f2e7cd;font:15px/1.5 system-ui;z-index:9999';document.body.append(dialog)}dialog.replaceChildren();
 const h=document.createElement('h2');h.textContent=title;h.style.cssText='font:32px Georgia;margin:0 0 12px';const p=document.createElement('p');p.textContent=message;
 const a=document.createElement('a');a.href=href;a.textContent='Login / Create account';a.style.cssText='display:block;background:#d8bd7e;color:#14221b;padding:12px;text-align:center;font-weight:700';
 const b=document.createElement('button');b.textContent='Continue reading';b.style.cssText='color:#eee4d0;background:transparent;border:0;margin-top:10px;min-height:44px';b.onclick=()=>dialog.close();dialog.append(h,p,a,b);if(!dialog.open)dialog.showModal();
}
export function attachGameGate(selectors='[data-start-game],#take-seat,[data-mode="single"],[data-mode="multi"]'){
 let allowedTarget=null;
 document.addEventListener('click',async e=>{
  const target=e.target.closest?.(selectors);if(!target)return;if(allowedTarget===target){allowedTarget=null;return}if(verified?.token===getSession()&&Date.now()<verified.until)return
  e.preventDefault();e.stopImmediatePropagation();if(pending)return;
  if(!getSession()){prompt('Become a player.','Guests can explore the plaza and read game rules. Sign in to start a match.',signInUrl());return}
  pending=true;target.setAttribute('aria-busy','true');try{const profile=await verify();if(!profile?.appearance){prompt('Choose your character.','Finish your starter character before playing.',signInUrl());return}
   if(target.isConnected&&!target.disabled){allowedTarget=target;target.click();allowedTarget=null;}
  }catch(err){prompt('Player access',err.message,signInUrl())}finally{pending=false;target.removeAttribute('aria-busy')}
 },true)
}
attachGameGate();

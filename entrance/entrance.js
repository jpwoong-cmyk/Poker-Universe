import {getSession,setSession,request} from '../core/pu-api.js?v=16';
import {characterRequest} from '../core/pu-character.js';
import {makeCorridor} from './corridor.js?v=arrival31';
import {enterPlazaMusic,leavePlazaMusic,silencePlazaMusic} from '../plaza/music.js?v=stairs1';
import {narrationURL,subtitleCues,silentDuration} from './timing.js?v=grand-arrival-1';
const $=id=>document.getElementById(id),entry=$('puEntrance'),view=$('entryView'),shell=document.querySelector('.shell'),plaza=window.PUPlazaIdentity;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let profile=null,lookupError='',lookupPromise,phase='welcome',run=0,busy=false,codes=null,previewFrame=0,filmFrame=0,audio=null,film=null,previousFocus=null,entryAfter=null;
const entryURL=new URL(location.href);
const returnParam=entryURL.searchParams.get('return');
const plazaReturn=entryURL.searchParams.get('plaza')==='return'&&!entryURL.searchParams.has('entry')&&!returnParam;
const returnGame=plazaReturn?entryURL.searchParams.get('game'):null;
const returnFromRoom=entryURL.searchParams.get('from')==='rooms';
const visitKey='poker-universe.plaza-visit.v1';
let returnPending=plazaReturn;
const returnHadSession=plazaReturn&&Boolean(getSession());
function previousGuest(){try{return sessionStorage.getItem(visitKey)==='guest'}catch{return false}}
function rememberVisit(p){try{sessionStorage.setItem(visitKey,p?'player':'guest')}catch{}}
function consumeReturn(){
 try{const u=new URL(location.href);for(const k of ['plaza','game','from'])u.searchParams.delete(k);history.replaceState(history.state,'',u)}catch{}
 returnPending=false;
}
function el(t,txt,cls){const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function btn(txt,fn,cls='entry-secondary'){const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b}
function panel(k,title,description,cls=''){cancelAnimationFrame(previewFrame);view.replaceChildren();const p=el('div',undefined,'entry-auth '+cls);const heading=el('h1',title);heading.tabIndex=-1;p.append(el('div',k,'entry-kicker'),heading);if(description)p.append(el('p',description));view.append(p);heading.focus({preventScroll:true});return p}
function field(parent,label,id,type='text',opts={}){const l=el('label',label),i=el('input');i.id=id;i.type=type;Object.assign(i,opts);l.append(i);parent.append(l);return i}
function form(p){const f=el('form',undefined,'entry-form');p.append(f);return f}
function submit(f,text){const b=el('button',text,'entry-primary');b.type='submit';f.append(b);const status=el('p','','entry-status');status.setAttribute('role','status');f.append(status);return [b,status]}
function lock(b,status,fn){return async e=>{e.preventDefault();if(busy)return;busy=true;b.disabled=true;status.textContent='Please wait…';try{await fn()}catch(err){status.textContent=err.message||'Please try again.'}finally{busy=false;b.disabled=false}}}
function passOK(s){return /^[a-z0-9]{6}$/i.test(s)&&/[a-z]/i.test(s)&&/[0-9]/.test(s)}
let skipTimer=0,guestSkipReady=false;
function updateSkip(){ $('entrySkip').hidden=!(phase==='welcome'&&profile||phase==='film'&&(profile||guestSkipReady)); }
function stopFilm(){$('arrivalDialog').close();clearTimeout(skipTimer);guestSkipReady=false;$('entrySkip').hidden=true;run++;cancelAnimationFrame(filmFrame);if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}$('entrySubtitle').hidden=true;$('entryFilmControls').hidden=true}
async function lookup(){profile=null;lookupError='';if(getSession())try{profile=await characterRequest()}catch(e){if(e.status!==401)lookupError=e.message}
 updateSkip();return profile}
function showEntry(){leavePlazaMusic();if(!entry.hidden&&!entry.classList.contains('leaving'))return;previousFocus=document.activeElement;entry.hidden=false;entry.classList.remove('leaving');document.body.classList.add('pu-entry-active');shell.inert=true}
function showAuth(start='choice'){stopFilm();showEntry();phase='auth';entry.classList.add('auth');$('entrySkip').hidden=true;if(start==='login')showLogin();else if(start==='create')showCreate();else choose()}
function choose(){const p=panel('THE GRAND PLAZA','Your next move.','One familiar deck. A universe of possibilities.');const list=el('div',undefined,'entry-action-list');p.append(list);
 if(profile?.appearance){list.append(btn('Enter as '+profile.username,()=>enter(profile),'entry-primary'),btn('Sign out',logout))}
 else if(profile){list.append(btn('Finish your character',()=>showCreate(true),'entry-primary'),btn('Sign out',logout))}
 else{list.append(btn('Create account',()=>showCreate(),'entry-primary'),btn('Login',()=>showLogin()),btn('Explore as Guest',async()=>{if(getSession()){try{await request('logout')}catch(e){if(e.status!==401){lookupError=e.message;choose();return}}setSession('')}await enter(null)},'entry-link'))}
 if(lookupError){p.append(el('p',lookupError,'entry-status'),btn('Retry account check',async()=>{await lookup();choose()}))}
}
async function enter(p){stopFilm();if(p&&!p.appearance){profile=p;showAuth('create');showCreate(true);return}
 try{await plaza.ready}catch{const out=panel('ARRIVAL','Unable to load character','Reload the page to try again.');out.append(btn('Reload',()=>location.reload(),'entry-primary'));return}
 if(p)plaza.enterPlayer(p);else plaza.enterGuest();
 rememberVisit(p);
 const returnedHost=returnPending&&returnGame?plaza.prepareGameReturn(returnGame):null;
 if(returnPending)consumeReturn();
 phase='plaza';enterPlazaMusic();entry.classList.add('leaving');shell.inert=false;document.body.classList.remove('pu-entry-active');
 setTimeout(()=>{if(phase==='plaza'){entry.hidden=true;document.documentElement.classList.remove('pu-plaza-return');view.replaceChildren();document.getElementById('scene').focus({preventScroll:true});if(returnedHost)plaza.farewellGameHost(returnedHost,!returnFromRoom);if(p&&entryAfter){const fn=entryAfter;entryAfter=null;fn()}else entryAfter=null}},reduced.matches?0:680);
 // A return from a directly linked game resumes that game after authentication.
 if(p&&returnParam){try{const u=new URL(returnParam,location.href),root=new URL('../',import.meta.url);if(u.origin===root.origin&&u.pathname.startsWith(root.pathname)&&u.pathname!==location.pathname&&!u.pathname.startsWith(new URL('account/',root).pathname)){setTimeout(()=>location.assign(u.href),reduced.matches?0:650)}}catch{}}
}
function showLogin(){const p=panel('PLAYER ACCESS','Login','Enter your username and passcode. No email required.');const f=form(p),user=field(f,'Username','entry-user','text',{required:true,maxLength:24,pattern:'[A-Za-z0-9_]{3,24}',autocomplete:'username'}),pass=field(f,'Password / passcode','entry-pass','password',{required:true,maxLength:60,autocomplete:'current-password'});const [b,status]=submit(f,'Enter Poker Universe');f.onsubmit=lock(b,status,async()=>{await request('login',{username:user.value.trim(),passcode:pass.value});pass.value='';profile=await characterRequest();if(profile.appearance)await enter(profile);else showCreate(true)});
 p.append(btn('Forgot password?',()=>showRecovery(user.value),'entry-link'),btn('Back',choose,'entry-link'));
}
function showRecovery(username=''){const p=panel('ACCOUNT RECOVERY','Recover access','Use the recovery code issued when your account was created.');const f=form(p),user=field(f,'Username','recover-user','text',{required:true,maxLength:24,autocomplete:'username',value:username}),code=field(f,'Recovery code','recover-code','password',{required:true,maxLength:60,autocomplete:'off'}),pass=field(f,'Choose new 6-character passcode (optional)','recover-pass','password',{maxLength:6,autocomplete:'new-password'});f.append(el('p','Leave blank to receive a random code. Use letters and numbers.','entry-help'));const [b,status]=submit(f,'Reset passcode');
 f.onsubmit=lock(b,status,async()=>{if(pass.value&&!passOK(pass.value))throw new Error('Use 6 letters/numbers with at least one of each.');const replacement=pass.value;const r=await request('recover',{username:user.value.trim(),recovery:code.value});code.value='';pass.value='';codes={pass:r.passcode,recovery:r.recovery,username:r.username||user.value.trim()};
  await changeChosen(replacement);showCodes(async()=>{profile=await characterRequest();if(profile.appearance)await enter(profile);else showCreate(true)})});p.append(btn('Back to login',showLogin,'entry-link'))
}
async function changeChosen(value){if(!value)return;try{await request('change_passcode',{username:codes.username,current_passcode:codes.pass,new_passcode:value});codes.pass=value.toLowerCase()}catch{codes.notice='Your account issued a random passcode; the chosen passcode could not be confirmed. Save the displayed recovery code — you can recover access if needed.'}}
function showCodes(next){const p=panel('KEEP THESE SAFE','Your access codes.','These codes are shown only now. There is no email recovery.');const box=el('div',undefined,'entry-codes');box.append(el('span','Passcode'),el('code',codes.pass),el('span','Recovery code'),el('code',codes.recovery));if(codes.notice)box.append(el('p',codes.notice));p.append(box);const status=el('p','','entry-status');const b=btn('I have saved both codes',async()=>{if(busy)return;busy=true;b.disabled=true;try{await next();codes=null}catch(e){status.textContent=e.message}finally{busy=false;b.disabled=false}},'entry-primary');p.append(b,status)}
function selectField(parent,label,items,value,changed){const l=el('label',label),s=el('select');for(const item of items){const o=el('option',item.name);o.value=item.id;s.append(o)}s.value=value;s.onchange=()=>changed(s.value);l.append(s);parent.append(l);return s}
function showCreate(existing=false){
 if(existing&&!profile){choose();return}
 const p=panel('CHARACTER CREATION',existing?'Make your character.':'Make it yours.',existing?'Choose your starter appearance for '+profile.username+'.':'Create a player and choose how you appear in the plaza.','entry-character');
 const grid=el('div',undefined,'entry-character-grid'),left=el('div',undefined,'entry-preview'),canvas=el('canvas');canvas.width=230;canvas.height=265;canvas.setAttribute('aria-label','Preview of your in-game character');left.append(canvas);
 const rotate=el('div',undefined,'entry-rotate');left.append(rotate);grid.append(left);p.append(grid);const right=el('div');grid.append(right);const f=form(right);let a=plaza.defaults('broad'),facing=1,walking=false;const dirs=['se','s','sw','w','nw','n','ne','e'];
 rotate.append(btn('↶ Turn',()=>{facing=(facing+7)%8}),btn('Turn ↷',()=>{facing=(facing+1)%8}),btn('Walk',()=>{walking=!walking;rotate.lastChild.textContent=walking?'Idle':'Walk'}));
 function animate(){plaza.preview(canvas,a,dirs[facing],walking);previewFrame=requestAnimationFrame(animate)}plaza.ready.then(()=>{if(canvas.isConnected)animate()}).catch(()=>{});
 let user,pass,confirm;if(!existing){user=field(f,'Username','create-user','text',{required:true,maxLength:24,minLength:3,pattern:'[A-Za-z0-9_]{3,24}',autocomplete:'username'});pass=field(f,'6-character passcode (optional)','create-pass','password',{maxLength:6,autocomplete:'new-password'});confirm=field(f,'Confirm chosen passcode','create-confirm','password',{maxLength:6,autocomplete:'new-password'});f.append(el('div','Use 6 characters, including a letter and number, or leave both blank for a random code.','entry-help'))}
 selectField(f,'Character',[{id:'broad',name:'Kai · Broad'},{id:'slim',name:'Mei · Slim'}],a.build,v=>{a=plaza.defaults(v);fields()});
 const selections=el('div',undefined,'entry-fields');f.append(selections);function fields(){selections.replaceChildren();const opts=plaza.options(a.build);for(const [slot,label] of [['body','Skin tone'],['hair','Hair'],['top','Shirt'],['bottom','Trousers'],['shoes','Shoes']])selectField(selections,label,opts[slot],a[slot],v=>a[slot]=v)}fields();
 const [b,status]=submit(f,existing?'Save character & enter':'Create account');f.onsubmit=lock(b,status,async()=>{
  if(existing){profile=await characterRequest('create',a);await enter(profile);return}
  if((pass.value||confirm.value)&&(!passOK(pass.value)||pass.value.toLowerCase()!==confirm.value.toLowerCase()))throw new Error('Enter matching 6-character passcodes, with a letter and a number.');
  const replacement=pass.value;const r=await request('register',{username:user.value.trim()});pass.value='';confirm.value='';codes={pass:r.passcode,recovery:r.recovery,username:r.username||user.value.trim()};await changeChosen(replacement);
  const selected={...a};showCodes(async()=>{if(!getSession()){await request('login',{username:codes.username,passcode:codes.pass})}profile=await characterRequest('create',selected);await enter(profile)})
 });p.append(btn('Back',choose,'entry-link'));
}
async function logout(){try{sessionStorage.removeItem(visitKey)}catch{};try{if(getSession())await request('logout')}catch(e){if(e.status!==401){showAuth();const p=view.firstElementChild;p.append(el('p',e.message,'entry-status'));return}}setSession('');profile=null;plaza.enterGuest();showAuth()}
function finishFilm(){stopFilm();entry.classList.add('auth');phase='auth';setTimeout(async()=>{if(phase!=='auth')return;await lookupPromise; if(phase!=='auth')return;if(profile?.appearance)await enter(profile);else if(profile)showCreate(true);else if(new URL(location.href).searchParams.get('mode')==='register'||new URL(location.href).searchParams.get('entry')==='create')showCreate();else if(new URL(location.href).searchParams.get('entry')==='login')showLogin();else choose()},reduced.matches?0:950)}
function startFilm(withSound){
 if(phase!=='welcome')return;
 phase='film';view.replaceChildren();
 const subtitle=$('entrySubtitle');subtitle.textContent='';subtitle.hidden=true;
 $('entryFilmControls').hidden=false;$('entryMute').hidden=!withSound;
 const id=++run;
 guestSkipReady=false;updateSkip();
 skipTimer=setTimeout(()=>{if(run===id&&phase==='film'){guestSkipReady=true;updateSkip()}},10000);
 let start=performance.now(),useAudio=false,waiting=withSound,lastProgress=0,lastCue='';
 function fallback(){
  if(run!==id)return;
  const elapsed=useAudio&&audio?audio.currentTime:0;
  useAudio=false;waiting=false;start=performance.now()-elapsed*1000;
  if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}
  $('entryMute').hidden=true;
 }
 if(withSound){
  audio=new Audio(narrationURL);audio.preload='auto';
  const a=audio;
  a.addEventListener('error',()=>{if(audio===a)fallback()},{once:true});
  const activate=()=>{if(run===id&&audio===a&&Number.isFinite(a.duration)&&a.duration>0&&!a.paused){useAudio=true;waiting=false}};
  a.addEventListener('playing',activate);
  a.addEventListener('loadedmetadata',activate);
  a.play().then(activate).catch(()=>{if(audio===a)fallback()});
  setTimeout(()=>{if(run===id&&waiting&&audio===a)fallback()},8000);
  $('entryMute').onclick=()=>{if(!audio)return;audio.muted=!audio.muted;$('entryMute').textContent=audio.muted?'Unmute narration':'Mute narration'};
 }
 function tick(t){
  if(id!==run)return;
  // Do not advance the aisle or captions while the recording is loading.
  const speechTime=waiting?0:useAudio&&audio?audio.currentTime:Math.max(0,(t-start)/1000);
  const duration=useAudio&&audio?audio.duration:silentDuration;
  const p=Math.min(1,Math.max(lastProgress,speechTime/duration));
  lastProgress=p;film.draw(p,t);$('entryProgress').style.width=p*100+'%';
  const cue=subtitleCues.find(c=>speechTime>=c[0]&&speechTime<c[1]);
  const nextCue=cue?.[2]||'';
  if(nextCue!==lastCue){lastCue=nextCue;subtitle.textContent=nextCue}
  subtitle.hidden=!nextCue;
  if(p>=1||(useAudio&&audio?.ended))finishFilm();
  else filmFrame=requestAnimationFrame(tick);
 }
 filmFrame=requestAnimationFrame(tick);
}
window.PUEntrance={openAuth:(start,after)=>{if(busy)return;entryAfter=typeof after==='function'?after:null;profile=null;lookupError='';showAuth(start);},logout};
window.addEventListener('message',async e=>{if(e.origin!==location.origin||e.source!==$('plazaServiceFrame').contentWindow||e.data?.type!=='pu-session-changed')return;await lookup();if(!profile){$('plazaService').close();plaza.enterGuest();showAuth()}else if(!profile.appearance){$('plazaService').close();showEntry();showCreate(true)}});
window.addEventListener('storage',e=>{if(e.key==='poker-universe.session.v1'&&!getSession()&&phase==='plaza'&&plaza.current().mode==='player'){profile=null;plaza.enterGuest();if($('plazaService').open)$('plazaService').close();if($('dialog').open)$('dialog').close();showAuth()}});
$('arrivalOptions').onclick=()=>$('arrivalDialog').showModal();
entry.addEventListener('keydown',e=>{if($('arrivalDialog').open)return;if(e.key!=='Tab')return;const controls=[...entry.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')].filter(n=>n.getClientRects().length);if(!controls.length)return;const a=controls[0],b=controls.at(-1);if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus()}else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus()}});
async function resumePlaza(){
 await lookupPromise;
 if(profile?.appearance){await enter(profile);return}
 if(profile){showAuth('create');showCreate(true);return}
 if(!returnHadSession&&!getSession()&&previousGuest()&&!lookupError){await enter(null);return}
 showAuth(returnHadSession&&!lookupError?'login':'choice');
}
try{lookupPromise=lookup();if(plazaReturn){resumePlaza().catch(e=>{showAuth();console.error(e)});}else{film=makeCorridor($('puCorridor'),plaza.poster,plaza.arrivalPreview);$('entryBootStatus').textContent='';$('entryStart').onclick=()=>startFilm(true);$('entrySilent').onclick=()=>{silencePlazaMusic();startFilm(false)};$('entrySkip').onclick=async()=>{if($('entrySkip').hidden)return;if(phase==='film'){finishFilm();return}if(phase!=='welcome')return;await lookupPromise;if(phase!=='welcome')return;if(profile){if(profile.appearance)await enter(profile);else{showAuth();showCreate(true)}}};$('entryStart').focus({preventScroll:true});}}catch(e){$('entryBootStatus').textContent='Entrance could not load. Please reload.';console.error(e)}


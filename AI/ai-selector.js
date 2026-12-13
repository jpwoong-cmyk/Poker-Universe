import {PROVIDERS,validateConfig,encryptConfig,readConfigFile} from './connection-config.js';
import {getConnection,connectionLabel,connectionInfo,authenticate,disconnect} from './connection.js';
let dialog,anchor,opening=null,challenge='',widget=null,scriptPromise,controller=null,busy=false,info=null;
let prepareGeneration=0, scriptAttempt=0, challengeTimer;
const $=id=>dialog.querySelector('#'+id);
const say=t=>{$('pu-connection-status').textContent=t;};
function update(){const s=getConnection();if(!anchor)return;anchor.querySelector('.pu-connection-dot').classList.toggle('online',!!s);anchor.querySelector('.pu-connection-hint').hidden=!!s;anchor.querySelector('button').title=connectionLabel(s);if(dialog){$('pu-current').textContent=connectionLabel(s);$('pu-disconnect').hidden=!s;}}
function clearSensitive(){for(const id of ['pu-api-key','pu-pass','pu-file'])$(id).value='';}
function sync(){const personal=$('pu-provider').value!=='universe';$('pu-personal').hidden=!personal;$('pu-account-row').hidden=$('pu-provider').value!=='cloudflare';$('pu-model').required=personal;$('pu-api-key').required=personal;$('pu-account').required=$('pu-provider').value==='cloudflare';$('pu-auth').disabled=busy||!challenge||!info?.ready||(!personal&&!info?.hostedReady);$('pu-save').disabled=busy||!personal;$('pu-import').disabled=busy;$('pu-provider').disabled=busy;}
function config(){return validateConfig({provider:$('pu-provider').value,model:$('pu-model').value.trim(),apiKey:$('pu-api-key').value.trim(),accountId:$('pu-provider').value==='cloudflare'?$('pu-account').value.trim():''});}
// Use Turnstile's documented explicit-render onload callback, not ready().
function loadScript(){
  if(scriptPromise)return scriptPromise;
  const callbackName='puTurnstileLoaded'+(++scriptAttempt);
  scriptPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    let finished=false;
    const timer=setTimeout(()=>fail('Security script timed out after 15 seconds. Reopen Connection to retry.'),15000);
    function cleanup(){clearTimeout(timer);delete window[callbackName];script.onerror=null;}
    function fail(message){if(finished)return;finished=true;cleanup();script.remove();reject(Error(message));}
    window[callbackName]=()=>{
      if(finished)return;
      if(typeof window.turnstile?.render!=='function'){fail('Security verification API did not initialize.');return;}
      finished=true;cleanup();resolve();
    };
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload='+callbackName;
    script.async=true;
    script.onerror=()=>fail('Unable to load security verification. Check your network or browser extensions.');
    document.head.append(script);
  }).catch(error=>{scriptPromise=null;throw error;});
  return scriptPromise;
}
function watchChallenge(g){
  clearTimeout(challengeTimer);
  challengeTimer=setTimeout(()=>{
    if(dialog.open&&g===prepareGeneration&&!challenge&&!busy)say('Security verification is taking longer than expected. Reopen Connection to retry if it does not finish.');
  },30000);
}
async function prepare(){
  const g=++prepareGeneration;
  const current=()=>dialog.open&&g===prepareGeneration;
  clearTimeout(challengeTimer);challenge='';info=null;sync();say('1/3 · Checking AI gateway…');
  try{
    const data=await connectionInfo();if(!current())return;
    info=data;if(!data.ready||!data.sitekey)throw Error('AI gateway reached, but connection security is not configured.');
    $('pu-hosted-note').textContent=data.hostedReady?`Shared model: ${data.model}. Subject to the daily allowance.`:'Hosted AI is not configured. Personal AI can still be connected.';
    say('2/3 · Gateway ready. Loading security verification…');
    await loadScript();if(!current())return;
    if(widget!==null)window.turnstile.remove(widget);
    say('3/3 · Security verification in progress…');watchChallenge(g);
    widget=window.turnstile.render($('pu-challenge'),{
      sitekey:data.sitekey,action:'pu_connect',theme:'auto',
      callback:t=>{if(!current())return;clearTimeout(challengeTimer);challenge=t;sync();say('Security verified. Click Authenticate.');},
      'expired-callback':()=>{if(!current())return;challenge='';sync();say('Security verification expired. Renewing verification…');watchChallenge(g);},
      'error-callback':code=>{if(!current())return;clearTimeout(challengeTimer);challenge='';sync();say(`Security verification failed${code?' ('+code+')':''}. Reopen Connection to retry.`);},
      'unsupported-callback':()=>{if(!current())return;clearTimeout(challengeTimer);challenge='';sync();say('This browser does not support security verification. Try a supported browser.');}
    });
    sync();
  }catch(e){if(current()){clearTimeout(challengeTimer);say(e.message);}}
}
function resetChallenge(){challenge='';if(widget!==null)try{window.turnstile.reset(widget);watchChallenge(prepareGeneration);}catch{}sync();}
function makeDialog(){dialog=document.createElement('dialog');dialog.className='pu-connection-dialog';dialog.setAttribute('aria-labelledby','pu-connect-title');dialog.innerHTML=`<div class="pu-connection-top"><span>POKER UNIVERSE / AI</span><button type="button" id="pu-close" aria-label="Close Connection">×</button></div><h2 id="pu-connect-title">Connection</h2><p class="pu-current-line">Current: <strong id="pu-current"></strong></p><form id="pu-connect-form" autocomplete="off"><label for="pu-provider">AI provider</label><select id="pu-provider"><option value="universe">Poker Universe AI (no key required)</option>${Object.entries(PROVIDERS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><p id="pu-hosted-note" class="pu-small">Shared model, subject to availability.</p><div id="pu-personal" hidden><label for="pu-model">Model ID</label><input id="pu-model" maxlength="160" placeholder="Exact chat model ID" spellcheck="false"><div id="pu-account-row" hidden><label for="pu-account">Cloudflare account ID</label><input id="pu-account" maxlength="32" spellcheck="false"></div><label for="pu-api-key">API key / token</label><input id="pu-api-key" type="password" maxlength="2048" autocomplete="off" spellcheck="false"><p class="pu-small">Your key is sent over HTTPS to this site's Worker and the selected provider. It is not saved in plaintext by this app. A test decision may use your provider's credits.</p></div><div id="pu-challenge"></div><button id="pu-auth" type="submit" disabled>Authenticate</button></form><details class="pu-config"><summary>Save or import configuration</summary><p class="pu-small">Personal AI only. Encrypted JSON, maximum 16 KB. Keep the passphrase separately. To save an already connected model, re-enter its credentials.</p><label for="pu-pass">Configuration passphrase (12+ characters)</label><input type="password" id="pu-pass" autocomplete="off" maxlength="256"><button type="button" id="pu-save" disabled>Download encrypted configuration</button><label for="pu-file">Import configuration</label><input id="pu-file" type="file" accept=".json,application/json"><button type="button" id="pu-import">Unlock configuration</button><p class="pu-small">Imported files fill the form; authenticate again after verification. Files are parsed locally, never executed or uploaded.</p></details><p id="pu-connection-status" role="status" aria-live="polite"></p><button type="button" id="pu-disconnect" hidden>Disconnect</button>`;document.body.append(dialog);
 $('pu-close').onclick=()=>dialog.close();$('pu-provider').onchange=()=>{sync();};dialog.addEventListener('close',()=>{prepareGeneration++;clearTimeout(challengeTimer);controller?.abort();controller=null;clearSensitive();challenge='';if(widget!==null){try{window.turnstile.remove(widget);}catch{}widget=null;}opening?.(!!getConnection());opening=null;update();});
 $('pu-connect-form').onsubmit=async e=>{e.preventDefault();if(busy||!challenge)return;let c;try{c=$('pu-provider').value==='universe'?undefined:config();}catch(err){say(err.message);return;}const request=new AbortController();controller=request;busy=true;sync();say('Authenticating…');try{await authenticate({provider:$('pu-provider').value,config:c,challenge,signal:AbortSignal.any([request.signal,AbortSignal.timeout(40000)])});if(dialog.open&&!request.signal.aborted){say('Connected for this session.');clearSensitive();dialog.close();}}catch(err){if(dialog.open&&!request.signal.aborted)say(err.message);}finally{busy=false;if(controller===request)controller=null;if(dialog.open)resetChallenge();}};
 $('pu-save').onclick=async()=>{try{const encrypted=await encryptConfig(config(),$('pu-pass').value);const url=URL.createObjectURL(new Blob([encrypted],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='poker-universe-ai.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('pu-pass').value='';say('Encrypted configuration saved.');}catch(e){say(e.message);}};
 $('pu-import').onclick=async()=>{try{const c=await readConfigFile($('pu-file').files[0],$('pu-pass').value);$('pu-provider').value=c.provider;$('pu-model').value=c.model;$('pu-api-key').value=c.apiKey;$('pu-account').value=c.accountId;$('pu-pass').value='';$('pu-file').value='';sync();say('Configuration unlocked. Complete verification and authenticate.');}catch(e){say(e.message);}};
 $('pu-disconnect').onclick=async()=>{try{await disconnect();say('Disconnected.');}catch{say('Disconnected locally. The server session will expire automatically.');}update();};}
export function mountConnection({helper=false}={}){if(dialog)return;anchor=document.getElementById('pu-connection-anchor');if(!anchor)throw Error('Missing Connection anchor.');anchor.classList.add('pu-connection-anchor');anchor.innerHTML=`<button type="button" class="pu-connection-trigger" aria-haspopup="dialog"><span class="pu-connection-dot" aria-hidden="true"></span>Connection</button><span class="pu-connection-hint" ${helper?'':'hidden'}>Click to authenticate Poker Universe model or use your own model</span>`;if(!helper)anchor.classList.add('pu-no-hint');anchor.querySelector('button').onclick=()=>openConnection();makeDialog();window.addEventListener('pu:connectionchange',update);window.addEventListener('pageshow',update);update();}
export function openConnection(){if(!dialog)mountConnection();if(dialog.open)return Promise.resolve(false);dialog.showModal();update();prepare();return new Promise(resolve=>{opening=resolve;});}

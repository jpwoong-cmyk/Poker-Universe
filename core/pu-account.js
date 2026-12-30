import {request,getSession,setSession,safeReturn,byId,element} from "./pu-api.js?v=16";
const $=byId,status=$("status");let mode="login",busy=false,changing=false,saving=false,currentUsername="";
const plazaEmbedded=window.frameElement?.id==="plazaServiceFrame";
const next=safeReturn();$("continue-link").href=next;
function message(s){status.textContent=s;}
function toggle(m){mode=m;$("auth-title").textContent=m==="register"?"Create account":m==="recover"?"Recover account":"Sign in";$("auth-submit").textContent=$("auth-title").textContent;$("code-wrap").hidden=m==="register";$("code").required=m!=="register";$("code").value="";$("code-label").textContent=m==="recover"?"Recovery code":"Passcode";$("code").placeholder=m==="recover"?"Generated recovery code":"Your 6-character passcode";$("auth-description").textContent=m==="register"?"A random 6-character passcode and a recovery code will be generated. No email required.":m==="recover"?"Recovery generates two new codes and signs out the previous session.":"No email address required.";$("toggle-register").textContent=m==="register"?"Back to sign in":"Create account";$("toggle-recover").textContent=m==="recover"?"Back to sign in":"Recover account";}
function authView(){currentUsername="";$("admin-mobile-preview").hidden=true;$("passcode-form").reset();$("passcode-status").textContent=""; $("auth").hidden=false;$("profile").hidden=true;$("codes").hidden=true;toggle("login");}
async function profile(){const me=await request("me");const collection=await request("collection");$("auth").hidden=true;$("codes").hidden=true;$("profile").hidden=false;$("player-heading").textContent=me.username;currentUsername=me.username;$("admin-mobile-preview").hidden=String(me.username).toLowerCase()!=="jdeamouse"||(window.top!==window.self&&!plazaEmbedded);if(plazaEmbedded)$("admin-mobile-preview").target="_top";$("collection-count").textContent=me.collection_count+" cards owned";for(const k of ["music","speech","effects"]){$(k).value=me.settings?.[k]??75;$(k+"-value").textContent=$(k).value+"%";}
window.PUDeckShop?.mount($("deck-collection"));
$("cards").replaceChildren(...collection.cards.map(c=>{const el=element("div",undefined,"pu-card "+(c.color==="red"?"red":""));el.append(element("b",c.rank+c.symbol),element("small",c.quantity?"Owned":"Locked"));el.title=c.name;return el;}));
$("stats").replaceChildren(...(me.stats.length?me.stats.map(s=>element("p",s.game_id+": "+s.wins+" wins / "+s.matches+" matches")):[element("p","No recorded multiplayer matches yet.")]));message("");if(location.hash==="#collection")$("collection").scrollIntoView();}
$("toggle-register").onclick=()=>toggle(mode==="register"?"login":"register");$("toggle-recover").onclick=()=>toggle(mode==="recover"?"login":"recover");
$("auth-form").onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$("auth-submit").disabled=true;message("Connecting…");try{const username=$("username").value.trim(),code=$("code").value;const result=await request(mode,{username,passcode:code,recovery:code});$("code").value="";if(result.passcode){$("auth").hidden=true;$("codes").hidden=false;$("new-pass").textContent=result.passcode;$("new-recovery").textContent=result.recovery;message("Save these codes before navigating away.");}else if(new URL(location.href).searchParams.has("return"))location.assign(next);else await profile();}catch(e){message(e.message);}finally{busy=false;$("auth-submit").disabled=false;}};
$("codes-done").onclick=async()=>{$("new-pass").textContent="";$("new-recovery").textContent="";if(new URL(location.href).searchParams.has("return"))location.assign(next);else try{await profile();}catch(e){message(e.message);}};
for(const k of ["music","speech","effects"])$(k).oninput=()=>{$(k+"-value").textContent=$(k).value+"%";};
$("settings-form").onsubmit=async e=>{e.preventDefault();if(saving)return;saving=true;try{await request("settings",{settings:Object.fromEntries(["music","speech","effects"].map(k=>[k,Number($(k).value)]))});message("Settings saved.");}catch(e){message(e.message);}finally{saving=false;}};
$("passcode-form").onsubmit=async e=>{
  e.preventDefault();if(changing||!currentUsername)return;
  const note=$("passcode-status"),current=$("current-pass").value,newCode=$("custom-pass").value.trim(),confirmation=$("confirm-pass").value.trim();
  if(!/^[A-Za-z0-9]{6}$/.test(newCode)||!/[A-Za-z]/.test(newCode)||!/[0-9]/.test(newCode)){note.textContent="Use 6 characters with at least one letter and one number.";return;}
  if(newCode.toUpperCase()!==confirmation.toUpperCase()){note.textContent="The new passcodes do not match.";return;}
  changing=true;$("change-passcode").disabled=true;note.textContent="Saving…";
  try{
    await request("change_passcode",{username:currentUsername,current_passcode:current,new_passcode:newCode});
    $("passcode-form").reset();note.textContent="Passcode changed. Your recovery code remains the same.";
  }catch(e){if(e.status===401){authView();message("Your session expired. Please sign in again.");}else note.textContent=e.message;}
  finally{changing=false;$("change-passcode").disabled=false;}
};
$("logout").onclick=async()=>{if(saving)return;saving=true;try{await request("logout");setSession("");authView();message("Signed out.");if(parent!==window)parent.postMessage({type:"pu-session-changed"},location.origin);else location.assign(new URL("../index.html",import.meta.url));}catch(e){if(e.status===401){setSession("");authView();}message(e.message);}finally{saving=false;}};
window.PUPlazaLifecycle={beforeClose:async()=>!busy&&!changing&&!saving&&$("codes").hidden,blockedMessage:()=>!$("codes").hidden?"Save your new passcode and recovery code, then choose I’ve saved both codes.":"Wait for the account operation to finish."};
if(!getSession()&&parent===window){const u=new URL("../index.html",import.meta.url);u.searchParams.set("entry",new URL(location.href).searchParams.get("mode")==="register"?"create":"login");const target=new URL(location.href).searchParams.get("return");if(target)u.searchParams.set("return",safeReturn());location.replace(u.href)}
else if(getSession())profile().catch(e=>{authView();message(e.message);});else{authView();if(new URL(location.href).searchParams.get("mode")==="register")toggle("register");message("");}

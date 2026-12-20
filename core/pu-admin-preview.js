import {request,getSession,signInUrl,byId} from "./pu-api.js";
const $=byId;
const OWNER="jdeamouse";
const root=new URL("../",import.meta.url);
const previewPath=new URL("admin/mobile-preview/",root).pathname;
const frame=$("preview-frame"),stage=$("preview-stage"),device=$("preview-device-frame");
const gate=$("preview-gate"),workspace=$("preview-workspace");
const preset=$("preview-device"),page=$("preview-page"),width=$("preview-width"),height=$("preview-height");
let authorised=false,checking=false,rerun=false,verifiedSession="",w=390,h=844,lastPage="index.html";
let updateSizePending=false,resizeFrame=0;
$("gate-signin").href=signInUrl(location.href);

function safePage(input){
  try{
    const u=new URL(input,root);
    if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname)||u.pathname===previewPath.slice(0,-1)||u.pathname.startsWith(previewPath))return null;
    // Only the same Poker Universe repository may be loaded by the toolbar.
    return u;
  }catch{return null;}
}
function relative(u){return u.pathname.slice(root.pathname.length)+u.search+u.hash||"index.html";}
function status(message=""){$("preview-status").textContent=message;}
function showGate(kind,message){
  authorised=false;verifiedSession="";workspace.hidden=true;gate.hidden=false;
  // Stop the embedded app if the administrator is no longer signed in.
  if(frame.getAttribute("src"))frame.removeAttribute("src");
  $("gate-heading").textContent=kind==="signin"?"Sign in to use mobile preview":kind==="denied"?"Preview unavailable":kind==="error"?"Could not verify account":"Checking your account...";
  $("gate-message").textContent=message;
  $("gate-signin").hidden=kind!=="signin";
  $("gate-profile").hidden=kind!=="denied";
  $("gate-retry").hidden=kind!=="error";
}
function navigate(path){
  if(!authorised)return;
  const u=safePage(path);
  if(!u){status("Choose a Poker Universe page.");return;}
  lastPage=relative(u);
  $("preview-location").textContent=lastPage;
  status("Loading…");
  frame.src=u.href;
}
function currentPage(){
  try{return safePage(frame.contentWindow.location.href);}catch{return null;}
}
function markPage(){
  if(!authorised)return;
  const u=currentPage();
  if(!u){
    status("This page is unavailable inside the preview. Choose another page above.");
    $("preview-desktop").disabled=true;
    return;
  }
  lastPage=relative(u);
  $("preview-location").textContent=lastPage;
  const match=Array.from(page.options).find(opt=>opt.value===lastPage||opt.value===u.pathname.slice(root.pathname.length)+u.search);
  page.value=match?match.value:"";
  $("preview-desktop").disabled=false;
  status("");
}
function resize(){
  if(!authorised)return;
  const sw=Math.max(1,stage.clientWidth-28),sh=Math.max(1,stage.clientHeight-28);
  const scale=$("preview-fit").checked?Math.min(1,sw/w,sh/h):1;
  frame.style.width=w+"px";frame.style.height=h+"px";
  frame.style.transform="scale("+scale+")";
  device.style.width=(w*scale)+"px";device.style.height=(h*scale)+"px";
  $("preview-measure").textContent=w+" × "+h+" CSS px · "+Math.round(scale*100)+"% display";
}
function queueResize(){
  if(updateSizePending)return;
  updateSizePending=true;
  resizeFrame=requestAnimationFrame(()=>{updateSizePending=false;resize();});
}
function setSize(a,b,selected="custom"){
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<240||a>1920||b<240||b>2160)return false;
  w=a;h=b;width.value=String(w);height.value=String(h);preset.value=selected;
  resize();return true;
}
async function verify(){
  if(checking){rerun=true;return;}
  checking=true;
  try{
    const session=getSession();
    if(!session){showGate("signin","Use your Poker Universe account to continue.");return;}
    if(authorised&&session===verifiedSession)return;
    if(!authorised)showGate("checking","Verifying the signed-in player.");
    const me=await request("me");
    if(getSession()!==session){rerun=true;return;}
    if(String(me.username).toLowerCase()!==OWNER){
      showGate("denied","This troubleshooting workspace is available to the project owner only.");return;
    }
    const wasAuthorised=authorised;
    authorised=true;verifiedSession=session;gate.hidden=true;workspace.hidden=false;
    if(!wasAuthorised){navigate(lastPage);resize();}
  }catch(e){
    if(e.status===401||!getSession())showGate("signin","Your session expired. Sign in again.");
    else showGate("error",e.message||"Could not verify your account.");
  }finally{
    checking=false;
    if(rerun){rerun=false;void verify();}
  }
}
$("gate-retry").addEventListener("click",verify);
page.addEventListener("change",()=>{if(page.value)navigate(page.value);});
preset.addEventListener("change",()=>{
  if(preset.value==="custom"){width.focus();return;}
  const [a,b]=preset.value.split("x").map(Number);
  setSize(a,b,preset.value);
});
$("preview-size").addEventListener("submit",e=>{
  e.preventDefault();
  if(!setSize(Number(width.value),Number(height.value)))status("Enter valid viewport dimensions.");
  else status("");
});
$("preview-rotate").addEventListener("click",()=>{
  if(!setSize(h,w))status("The rotated dimensions exceed the custom viewport limits.");
});
$("preview-fit").addEventListener("change",resize);
$("preview-reload").addEventListener("click",()=>{
  if(!authorised)return;
  try{
    const u=currentPage();if(!u){navigate(lastPage);return;}
    status("Reloading…");frame.contentWindow.location.reload();
  }catch{navigate(lastPage);}
});
$("preview-desktop").addEventListener("click",()=>{
  if(!authorised)return;
  const u=currentPage();
  if(u)location.assign(u.href);
});
frame.addEventListener("load",()=>{
  if(!authorised)return;
  if(getSession()!==verifiedSession){void verify();return;}
  markPage();
});
// Same-origin iframe shares sessionStorage with this tab. Refuse access after sign-out.
window.addEventListener("storage",()=>{if(getSession()!==verifiedSession)void verify();});
window.addEventListener("pageshow",()=>{if(getSession()!==verifiedSession)void verify();});
window.addEventListener("focus",()=>{if(getSession()!==verifiedSession)void verify();});
if(typeof ResizeObserver!=="undefined")new ResizeObserver(queueResize).observe(stage);
else window.addEventListener("resize",queueResize);
if(window.top!==window.self)showGate("denied","Open this tool in your main browser tab.");
else void verify();

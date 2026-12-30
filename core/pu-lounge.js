import {request,getSession,setSession,signInUrl,roomUrl,byId,element,button,poll} from "./pu-api.js?v=16";
const $=byId;
let stop=()=>{}, leaving=false, busy=false, serial=0, lastRendered=0, latestIds="", member=false, syncing=null;
$("sign-in").href=signInUrl();
const registerUrl=new URL(signInUrl());registerUrl.searchParams.set("mode","register");
$("register").href=registerUrl.href;
const status=s=>$("status").textContent=s;

function setMode(signedIn){
  member=signedIn;
  $("gate").hidden=signedIn;
  $("online").hidden=false;
  $("logout").hidden=!signedIn;
  $("create-room").hidden=!signedIn;
  $("guest-create").hidden=signedIn;
  $("message").disabled=!signedIn;
  $("message").placeholder=signedIn?"Type a message…":"Sign in to participate…";
  $("send").disabled=!signedIn||busy;
}
async function leave(url,logout=false){
  if(leaving)return false;if(busy){status("Please wait for your message to finish sending.");return false;}leaving=true;stop();
  if(syncing)await syncing.catch(()=>{});
  try{
    if(getSession())await request(logout?"logout":"lounge_leave",{}, {keepalive:true});
    if(logout)setSession("");
    if(url)location.assign(url);return true;
  }catch(e){
    if(e.status===401){setSession("");if(url)location.assign(url);return true;}
    leaving=false;status("Couldn't confirm exit: "+e.message);start();return false;
  }
}
document.querySelectorAll("[data-exit]").forEach(a=>a.addEventListener("click",e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();leave(a.href);
}));
$("logout").onclick=()=>leave(location.href,true);
function render(snapshot,seq,signedIn){
  if(leaving||seq<lastRendered)return;lastRendered=seq;setMode(signedIn);
  $("connection").textContent=snapshot.online+" online · "+(signedIn?snapshot.username:"Guest · read only");
  $("room-count").textContent=snapshot.rooms.length+" open rooms";
  const rooms=snapshot.rooms;
  const roomElements=rooms.map(r=>{
    const box=element("div",undefined,"pu-room"),text=element("div"),title=element("strong",r.name+" / "+r.game);
    text.append(title,element("p",r.players+"/"+r.capacity+" players","pu-muted"));
    const join=button(r.players>=r.capacity?"Full":signedIn?"Join":"Sign in to join",()=>leave(roomUrl({room:r.id})));
    join.disabled=!signedIn||r.players>=r.capacity;box.append(text,join);return box;
  });
  $("rooms").replaceChildren(...(roomElements.length?roomElements:[element("p",signedIn?"No active rooms. Create one to get started.":"No active rooms.","pu-muted")]));
  const list=$("messages");
  const signature=JSON.stringify([signedIn,snapshot.messages.map(m=>[m.id,rooms.find(r=>r.id===m.room_id)?.players])]);
  if(signature===latestIds&&list.childNodes.length)return;latestIds=signature;
  const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<50,first=list.childNodes.length===0,oldScroll=list.scrollTop;
  const nodes=snapshot.messages.map(m=>{
    const item=element("article",undefined,"pu-message"),meta=element("div",undefined,"pu-message-meta");
    const author=signedIn?button(m.username,()=>window.PUPhone.profile({username:m.username}),"ph-name"):element("strong",m.username);
    meta.append(author,element("time",new Intl.DateTimeFormat("en-SG",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Singapore"}).format(new Date(m.created_at))));
    item.append(meta);const room=rooms.find(r=>r.id===m.room_id);
    if(room){
      item.append(element("div",room.name+" / "+room.game,"pu-message-content"));
      const link=button((signedIn?"Join game":"Sign in to join")+" · "+room.players+"/"+room.capacity,()=>leave(roomUrl({room:room.id})));
      link.disabled=!signedIn||room.players>=room.capacity;item.append(link);
    }else if(!m.room_id)item.append(element("div",m.body,"pu-message-content"));
    return item;
  });
  list.replaceChildren(...(nodes.length?nodes:[element("p",signedIn?"No messages yet. Say hello!":"No conversations yet.","pu-muted")]));
  list.scrollTop=atBottom||first?list.scrollHeight:Math.min(oldScroll,list.scrollHeight);
}
function fail(e,attemptedMember=member){
  if(leaving)return;
  if(e.status===401&&attemptedMember){setSession("");setMode(false);status("Your session expired. You can still browse as a guest.");start();return;}
  $("connection").textContent="Reconnecting…";status(e.message);
}
function start(){
  stop();
  const signedIn=Boolean(getSession());
  if(!signedIn)setMode(false);
  stop=poll(async()=>{
    if(busy||leaving)return;
    const seq=++serial;
    const pending=request(signedIn?"lounge_sync":"lounge_guest");syncing=pending;
    try{const data=await pending;render(data,seq,signedIn);if(!leaving)status("");}finally{if(syncing===pending)syncing=null;}
  },e=>fail(e,signedIn),signedIn?8000:15000);
}
$("composer").onsubmit=async e=>{
  e.preventDefault();if(!member||!getSession()||busy||leaving)return;
  const body=$("message").value.trim();if(!body)return;busy=true;$("send").disabled=true;
  try{
    const seq=++serial,data=await request("lounge_send",{body});render(data,seq,true);$("message").value="";status("");
  }catch(e){fail(e);}finally{busy=false;$("send").disabled=!member;}
};
window.PUPlazaLifecycle={beforeClose:()=>leave(null),confirmation:()=>""};
setMode(false);start();
addEventListener("pagehide",()=>stop());
addEventListener("pageshow",e=>{if(e.persisted){leaving=false;start();}});

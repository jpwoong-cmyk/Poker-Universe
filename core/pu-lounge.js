import {request,getSession,setSession,signInUrl,roomUrl,byId,element,button,poll} from "./pu-api.js";
const $=byId;let stop=()=>{},leaving=false,busy=false,serial=0,lastRendered=0,latestIds="";
$("sign-in").href=signInUrl();
const status=s=>$("status").textContent=s;
function gate(){stop();$("online").hidden=true;$("gate").hidden=false;$("logout").hidden=true;}
function enter(){ $("gate").hidden=true;$("online").hidden=false;$("logout").hidden=false;}
async function leave(url,logout=false){if(leaving)return;leaving=true;stop();try{if(getSession())await request(logout?"logout":"lounge_leave",{}, {keepalive:true});if(logout)setSession("");location.assign(url);}catch(e){if(e.status===401){setSession("");location.assign(url);return;}leaving=false;status("Couldn't confirm exit: "+e.message);if(getSession())start();}}
document.querySelectorAll("[data-exit]").forEach(a=>a.addEventListener("click",e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();leave(a.href);}));
$("logout").onclick=()=>leave(signInUrl(),true);
function render(snapshot,seq){if(leaving||seq<lastRendered)return;lastRendered=seq;enter();$("connection").textContent=snapshot.online+" online · "+snapshot.username;$("room-count").textContent=snapshot.rooms.length+" open rooms";
const rooms=snapshot.rooms;const roomElements=rooms.map(r=>{const box=element("div",undefined,"pu-room"),text=element("div"),title=element("strong",r.name+" / "+r.game);text.append(title,element("p",r.players+"/"+r.capacity+" players","pu-muted"));const join=button(r.players>=r.capacity?"Full":"Join",()=>leave(roomUrl({room:r.id})));join.disabled=r.players>=r.capacity;box.append(text,join);return box;});
$("rooms").replaceChildren(...(roomElements.length?roomElements:[element("p","No active rooms. Create one to get started.","pu-muted")]));
const list=$("messages");const signature=JSON.stringify(snapshot.messages.map(m=>[m.id,rooms.find(r=>r.id===m.room_id)?.players]));if(signature===latestIds&&list.childNodes.length)return;latestIds=signature;
const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<50, first=list.childNodes.length===0;const oldScroll=list.scrollTop;
const nodes=snapshot.messages.map(m=>{const item=element("article",undefined,"pu-message"),meta=element("div",undefined,"pu-message-meta");meta.append(element("strong",m.username),element("time",new Intl.DateTimeFormat("en-SG",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Singapore"}).format(new Date(m.created_at))));item.append(meta);const room=rooms.find(r=>r.id===m.room_id);
if(room){item.append(element("div",room.name+" / "+room.game,"pu-message-content"));const link=button("Join game · "+room.players+"/"+room.capacity,()=>leave(roomUrl({room:room.id})));link.disabled=room.players>=room.capacity;item.append(link);}else if(!m.room_id)item.append(element("div",m.body,"pu-message-content"));return item;});
list.replaceChildren(...(nodes.length?nodes:[element("p","No messages yet. Say hello!","pu-muted")]));list.scrollTop=atBottom||first?list.scrollHeight:Math.min(oldScroll,list.scrollHeight);
}
function fail(e){if(leaving)return;if(e.status===401){gate();status("Please sign in again.");}else{$("connection").textContent="Reconnecting…";status(e.message);}}
function start(){stop=poll(async()=>{if(busy||leaving)return;const seq=++serial;const data=await request("lounge_sync");render(data,seq);status("");},fail,8000);}
$("composer").onsubmit=async e=>{e.preventDefault();if(busy||leaving)return;const body=$("message").value.trim();if(!body)return;busy=true;$("send").disabled=true;try{const seq=++serial;const data=await request("lounge_send",{body});render(data,seq);$("message").value="";status("");}catch(e){fail(e);}finally{busy=false;$("send").disabled=false;}};
if(getSession())start();else gate();
addEventListener("pagehide",()=>stop());
addEventListener("pageshow",e=>{if(e.persisted&&getSession()){leaving=false;start();}});

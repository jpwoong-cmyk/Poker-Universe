import {request,getSession,signInUrl,roomUrl,byId,element,button,poll} from "./pu-api.js";
import {multiplayer} from "./multiplayer.js";
const $=byId,params=new URL(location.href).searchParams;let gameFilter=params.get("game"),roomId=params.get("room"),active=null,games=[],stop=()=>{},busy=false,leaving=false;
$("sign-in").href=signInUrl();
const status=s=>$("status").textContent=s;
function gate(){stop();$("gate").hidden=false;$("browser").hidden=true;$("waiting").hidden=true;}
function fail(e){status(e.message);if(e.status===401)gate();if(e.status===404&&active){stop();active=null;roomId=null;history.replaceState(null,"",roomUrl({game:gameFilter}));browse();}}
function selectSeats(){const g=games.find(x=>x.id===$("game").value);if(!g)return;$("capacity").replaceChildren(...Array.from({length:g.max_seats-g.min_seats+1},(_,i)=>{const n=g.min_seats+i;const o=element("option",String(n));o.value=n;return o;}));$("capacity").value=g.default_seats;}
$("game").onchange=()=>{gameFilter=$("game").value;selectSeats();refreshList();};
async function refreshList(){const data=await request("rooms");if(!games.length){games=data.games;$("game").replaceChildren(...games.map(g=>{const o=element("option",g.name);o.value=g.id;return o;}));if(games.some(g=>g.id===gameFilter))$("game").value=gameFilter;selectSeats();}const rooms=gameFilter?data.rooms.filter(r=>r.game_id===gameFilter):data.rooms;
$("rooms").replaceChildren(...(rooms.length?rooms.map(r=>{const div=element("div",undefined,"pu-room");const text=element("div");text.append(element("strong",r.name+" / "+r.game),element("p",r.players+"/"+r.capacity+" players","pu-muted"));const b=button(r.players>=r.capacity?"Full":"Join",()=>join(r.id));b.disabled=r.players>=r.capacity;div.append(text,b);return div;}):[element("p","No waiting rooms for this selection.","pu-muted")]));}
function browse(){stop();$("waiting").hidden=true;$("browser").hidden=false;$("gate").hidden=true;$("page-title").textContent="Game rooms.";stop=poll(async()=>{if(!busy&&!leaving)await refreshList();},fail,8000);}
function render(r){active=r;roomId=r.id;gameFilter=r.game_id;$("browser").hidden=true;$("waiting").hidden=false;$("gate").hidden=true;$("page-title").textContent="Waiting room.";$("room-title").textContent=r.name+" / "+r.game;$("seat-count").textContent=r.players.length+"/"+r.capacity+" players · "+r.players.filter(p=>p.ready).length+" ready";$("room-code").textContent="Room ID: "+r.id;
const me=r.players.find(p=>p.me);$("ready").textContent=me?.ready?"Not ready":"Ready";$("invite").hidden=!r.is_host;$("leave").textContent=r.is_host?"Close room":"Leave room";
const players=r.players.map(p=>{const el=element("div",undefined,"pu-seat pu-row");el.append(element("strong",p.username+(p.host?" · Host":"")+(p.me?" (you)":"")),element("span",p.ready?"Ready":"Waiting",p.ready?"ready":"pu-muted"));return el;});
for(let i=r.players.length;i<r.capacity;i++)players.push(element("div","Open seat","pu-seat pu-muted"));$("players").replaceChildren(...players);}
function watch(r){stop();render(r);history.replaceState(null,"",roomUrl({room:r.id}));stop=poll(async()=>{if(!busy&&!leaving&&active)render(await multiplayer.room(r.id));},fail,8000);}
async function join(id){if(busy)return;busy=true;status("Joining…");try{watch(await multiplayer.joinRoom(id));status("");}catch(e){fail(e);if(!active)browse();}finally{busy=false;}}
$("create").onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$("create-button").disabled=true;try{watch(await multiplayer.createRoom($("game").value,{name:$("room-name").value.trim(),capacity:Number($("capacity").value)}));status("");}catch(e){fail(e);}finally{busy=false;$("create-button").disabled=false;}};
$("ready").onclick=async()=>{if(!active||busy)return;busy=true;try{render(await multiplayer.ready(active.id,!active.players.find(p=>p.me)?.ready));status("");}catch(e){fail(e);}finally{busy=false;}};
$("invite").onclick=async()=>{if(!active||busy)return;busy=true;try{render(await multiplayer.invite(active.id));status("Invitation shared to the Lounge for two minutes. The room stays listed while open.");}catch(e){fail(e);}finally{busy=false;}};
$("copy").onclick=async()=>{if(!active)return;try{await navigator.clipboard.writeText(roomUrl({room:active.id}));status("Room link copied.");}catch{status("Copy this page's address to share the room.");}};
async function leave(url){if(leaving)return;leaving=true;stop();try{if(active)await multiplayer.leaveRoom(active.id);active=null;if(url)location.assign(url);else{roomId=null;history.replaceState(null,"",roomUrl({game:gameFilter}));leaving=false;browse();status("Room left.");}}catch(e){leaving=false;fail(e);if(active)watch(active);}}
$("leave").onclick=()=>leave();
document.querySelectorAll("[data-leave]").forEach(a=>a.onclick=e=>{if(!active||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();leave(a.href);});
if(!getSession()){gate();status("");}else if(roomId)join(roomId);else {browse();status("");}
addEventListener("pagehide",()=>stop());
addEventListener("pageshow",e=>{if(e.persisted&&getSession()){leaving=false;if(active)watch(active);else browse();}});

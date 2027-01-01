import * as duel from './duel-room.js?v=30';
import * as classic from './classic-match.js?v=28';
import {request,getSession,signInUrl,roomUrl,byId,element,button,poll} from "./pu-api.js?v=16";
import {multiplayer} from "./multiplayer.js?v=classic-tables-1";
import {mountPatio} from "./classics-patio.js?v=classic-tables-1";

const $=byId,params=new URL(location.href).searchParams;
const themes={
  war:{name:"WAR",kicker:"FIELD COMMAND / MULTIPLAYER",list:"Open deployments",empty:"No WAR rooms are open.",description:"Find an opponent or create a deployment room for two players.",placeholder:"Operation name",back:"../games/war/index.html",backLabel:"← WAR briefing"},
  "black-or-red":{name:"Black or Red",kicker:"THE PRIVATE TABLE / MULTIPLAYER",list:"Available tables",empty:"No Black or Red tables are open.",description:"Find an open table or reserve one for a rival.",placeholder:"Table name",back:"../games/black-or-red/index.html",backLabel:"← Black or Red"},
  "big-two":{name:"Dai Di",kicker:"BIG TWO / 大老二 / MULTIPLAYER",list:"Open matches",empty:"No Dai Di matches are open.",description:"Four players. Thirteen cards each. Find your next table.",placeholder:"Match name"},
  "ban-luck":{name:"Ban Luck",kicker:"二十一点 / MULTIPLAYER",list:"Open tables",empty:"No Ban Luck tables are open.",description:"Gather your friends and challenge the banker.",placeholder:"Table name"},
  "in-between":{name:"In-Between",kicker:"射龙门 / MULTIPLAYER",list:"Open tables",empty:"No In-Between tables are open.",description:"Two boundaries. One draw. Find a table and test your luck.",placeholder:"Table name"}
};
const directory={name:"Game rooms.",kicker:"FIFTY 2 / MULTIPLAYER",list:"Waiting rooms",empty:"No waiting rooms for this selection.",description:"Find a room in any game, or create one to gather your players.",placeholder:"Your room name"};
// A game in the URL is an immutable browse scope. Only the Lounge's neutral
// directory has a game selector and an independently controlled list filter.
const requested=params.get("game"),scope=Object.hasOwn(themes,requested)?requested:null;
let filter="",requestedRoom=params.get("room"),active=null,games=[],rooms=[],loaded=false;
const compactRooms=matchMedia('(max-width:760px)');
let stop=()=>{},busy=false,leaving=false,syncing=null,epoch=0,createOpen=!scope&&!compactRooms.matches,patio=null;
const tableGame=id=>id==="big-two"||id==="in-between";
const classicGame=id=>tableGame(id)||id==="ban-luck";
function bankerLabel(value){
  if(value===0)return "Same banker for the whole match";
  if(value===1)return "Rotate every round";
  return "Rotate every "+value+" rounds";
}
function seatPosition(el,i,count){
  const angle=2*Math.PI*i/count;
  el.style.setProperty("--seat-x",(50+41*Math.sin(angle)).toFixed(2)+"%");
  el.style.setProperty("--seat-y",(50+38*Math.cos(angle)).toFixed(2)+"%");
}
function browseChairs(id){
  const count=id==="big-two"?4:8,root=$("classic-browse-seats");
  if(root.dataset.count===String(count))return;
  root.dataset.count=String(count);
  root.replaceChildren(...Array.from({length:count},(_,i)=>{const chair=element("span",undefined,"classic-chair");seatPosition(chair,i,count);return chair;}));
}
function showPatioSeats(n){
  if(!patio)return;
  const seats=Math.max(3,Math.min(8,Number(n)||6));
  $("patio-seat-label").textContent=seats+" seats";
  patio.setSeats(seats);
}
function setClassicView(id,waiting){
  const isTable=tableGame(id),isPatio=id==="ban-luck";
  $("classic-browse-table").hidden=!isTable||waiting;
  $("classic-wait-stage").hidden=!isTable||!waiting;
  const stage=$("classic-wait-stage"),players=$("players");
  if(isTable&&waiting){if(players.parentNode!==stage)stage.append(players);}
  else if(players.parentNode===stage)stage.after(players);
  if(isTable&&!waiting)browseChairs(id);
  $("patio-view").hidden=!isPatio;
  if(isPatio&&!patio)patio=mountPatio($("patio-canvas"),$("patio-reset"),$("patio-left"),$("patio-right"));
  if(isPatio)patio.draw();
  $("engine-note").textContent=classicGame(id)?classic.rules[id]+" Free entry. Table points expire and cannot convert to PU.":id?"Free entry · Both players ready up, then the host starts. "+(id==="war"?"15 PU win / 5 finish":"20 PU win / 10 finish")+". One duel payout per minute. Leaving or five minutes without a move cancels the match.":"Free entry · Fill the table and mark Ready to play.";
}
$("sign-in").href=signInUrl();
const status=s=>$("status").textContent=s;
const themeFor=id=>themes[id]||directory;
const browseUrl=()=>roomUrl(scope?{game:scope}:{});
const activeUrl=r=>roomUrl({game:scope||undefined,room:r.id});
function displayName(id,fallback){return themes[id]?.name||fallback||id;}
function applyTheme(id,waiting=false){
  const t=themeFor(id);
  document.body.dataset.roomTheme=themes[id]?id:"directory";
  document.title=(themes[id]?t.name+" Multiplayer":"Game Rooms")+" | Fifty 2";
  $("page-title").textContent=t.name;
  $("room-kicker").textContent=t.kicker;
  $("room-description").textContent=waiting?"Gather your players and mark yourself ready.":t.description;
  $("list-heading").textContent=t.list;
  $("room-name").placeholder=t.placeholder;
  setClassicView(id,waiting);
  // A standalone games room returns to its game host; embedded rooms
  // continue to use the plaza service close lifecycle.
  for(const link of document.querySelectorAll('header a[data-leave][href]')){
    const u=new URL(link.href, location.href);
    if(u.searchParams.get('plaza')!=='return')continue;
    if(Object.hasOwn(themes,id))u.searchParams.set('game',id);
    else u.searchParams.delete('game');
    link.href=u.href;
  }
  const back=$("back-game");
  back.hidden=!t.back;
  if(t.back){back.href=t.back;back.textContent=t.backLabel;}
}
function endWatch(){duel.disconnect();classic.disconnect();stop();epoch++;}
function showCreate(open,focus=false){
  const toggleable=Boolean(scope)||compactRooms.matches;
  createOpen=toggleable?open:true;
  $("create-panel").hidden=!createOpen;
  $("create-toggle").hidden=!toggleable;
  $("create-toggle").setAttribute("aria-expanded",String(createOpen));
  $("create-toggle").textContent=createOpen?"Hide create form":"+ Create room";
  $("close-create").hidden=!toggleable;
  $("browser").classList.toggle("has-create",createOpen);
  if(focus&&createOpen)$("room-name").focus();
}
function gate(){
  endWatch();active=null;
  $("sign-in").href=signInUrl();
  $("gate").hidden=false;$("browser").hidden=true;$("waiting").hidden=true;
}
function fail(e){
  status(e.message);
  if(e.status===401){gate();return;}
  if(e.status===404&&active){active=null;requestedRoom=null;history.replaceState(null,"",browseUrl());browse();}
}
function option(value,label){const o=element("option",label);o.value=value;return o;}
function selectSeats(){
  const g=games.find(x=>x.id===$("game").value),cap=$("capacity");
  const isBanLuck=g?.id==="ban-luck";
  $("banker-wrap").hidden=!isBanLuck;
  $("banker-rounds").disabled=!isBanLuck;
  cap.replaceChildren();
  if(!g){cap.disabled=true;$("create-button").disabled=true;return;}
  cap.replaceChildren(...Array.from({length:g.max_seats-g.min_seats+1},(_,i)=>{const n=g.min_seats+i;return option(String(n),String(n));}));
  cap.value=String(g.default_seats);cap.disabled=false;$("create-button").disabled=busy;
  if(scope==="ban-luck"&&!active)showPatioSeats(g.default_seats);
}
function setupGames(data){
  const previouslySelected=$("game").value;
  games=data;
  const available=scope?games.filter(g=>g.id===scope):games;
  $("game").replaceChildren(...(!scope?[option("","Select a game")]:[]),...available.map(g=>option(g.id,displayName(g.id,g.name))));
  $("game").value=scope|| (games.some(g=>g.id===previouslySelected)?previouslySelected:"");
  $("game").disabled=Boolean(scope)||!games.length;
  $("directory-filter").replaceChildren(option("","All games"),...games.map(g=>option(g.id,displayName(g.id,g.name))));
  if(!games.some(g=>g.id===filter))filter="";
  $("directory-filter").value=filter;
  selectSeats();
}
function renderList(){
  const current=scope||filter,shown=current?rooms.filter(r=>r.game_id===current):rooms;
  $("room-count").textContent=loaded?shown.length+" "+(shown.length===1?"room":"rooms"):"Loading rooms…";
  const nodes=shown.map(r=>{
    const div=element("div",undefined,"pu-room room-list-item");
    const text=element("div",undefined,"room-list-text");
    text.append(element("strong",r.name));
    const meta=element("p",undefined,"pu-muted");
    meta.textContent=(scope?"":displayName(r.game_id,r.game)+" · ")+r.players+"/"+r.capacity+" players";
    text.append(meta);
    if(r.game_id==="ban-luck"&&Number.isInteger(r.banker_rounds))text.append(element("p",bankerLabel(r.banker_rounds),"pu-muted banker-list-label"));
    const seats=element("div",undefined,"room-seat-meter");
    seats.setAttribute("aria-hidden","true");
    for(let i=0;i<r.capacity;i++)seats.append(element("span",undefined,i<r.players?"occupied":""));
    text.append(seats);
    const b=button(r.players>=r.capacity?"Full":"Join",()=>join(r.id));
    b.disabled=r.players>=r.capacity;div.append(text,b);return div;
  });
  if(!nodes.length){
    const empty=element("div",undefined,"room-empty");
    empty.append(element("p",loaded?themeFor(scope).empty:"Loading available rooms…","pu-muted"));
    if(loaded&&(scope||compactRooms.matches)){
      const create=button("Create a room",()=>showCreate(true,true),"pu-button secondary");
      empty.append(create);
    }
    nodes.push(empty);
  }
  $("rooms").replaceChildren(...nodes);
}
async function refreshList(view){
  const data=await request("rooms");
  if(view!==epoch||active||leaving)return;
  if(!loaded||JSON.stringify(games)!==JSON.stringify(data.games))setupGames(data.games);
  rooms=data.rooms;loaded=true;renderList();
}
function browse(){
  endWatch();active=null;applyTheme(scope);
  if(scope==="ban-luck")showPatioSeats($("capacity").value||games.find(g=>g.id===scope)?.default_seats||6);
  $("gate").hidden=true;$("waiting").hidden=true;$("browser").hidden=false;
  $("browser").classList.toggle("is-scoped",Boolean(scope));
  $("filter-wrap").hidden=Boolean(scope);$("game-wrap").hidden=Boolean(scope);
  showCreate(createOpen);
  renderList();
  if(scope&&loaded&&!games.some(g=>g.id===scope))status("Room creation is unavailable for this game.");
  const view=epoch;
  stop=poll(async()=>{if(!busy&&!leaving)await refreshList(view);},e=>{if(view===epoch)fail(e);},8000);
}
function renderRoom(r){
  active=r;requestedRoom=r.id;
  applyTheme(r.game_id,true);
  $("gate").hidden=true;$("browser").hidden=true;$("waiting").hidden=false;
  $("room-title").textContent=r.name;
  $("seat-count").textContent=r.players.length+"/"+r.capacity+" players · "+r.players.filter(p=>p.ready).length+" ready";
  $("room-code").textContent="Room ID: "+r.id;
  $("banker-rule").hidden=r.game_id!=="ban-luck";
  if(r.game_id==="ban-luck"){
    const host=r.players.find(p=>p.host);
    $("banker-rule").textContent="First banker: "+(host?.username||"Host")+" · "+bankerLabel(r.banker_rounds??1);
    showPatioSeats(r.capacity);
  }
  const me=r.players.find(p=>p.me);
  $("ready").textContent=me?.ready?"Not ready":"Ready";
  $("ready").disabled=!me;
  $("invite").hidden=!r.is_host;
  $("invite-friends").hidden=!r.is_host||r.players.length>=r.capacity;
  $("leave").textContent=r.is_host?"Close room":"Leave room";
  const players=r.players.map((p,i)=>{
    const el=element("div",undefined,"room-player");
    const label=element("span",String(i+1).padStart(2,"0"),"room-seat-number");
    const info=element("div",undefined,"room-player-info");
    const playerName=p.me?element("strong",p.username+" (you)"):
      button(p.username,()=>window.PUPhone.profile({username:p.username}),"ph-name");
    playerName.title=playerName.textContent;
    info.append(playerName,element("span",p.host?(r.game_id==="ban-luck"?"Host · first banker":"Host"):"Player","pu-muted"));
    const ready=element("span",p.ready?"Ready":"Waiting",p.ready?"room-ready ready":"room-ready");
    el.append(label,info,ready);return el;
  });
  for(let i=r.players.length;i<r.capacity;i++){
    const el=element("div",undefined,"room-player room-player-open");
    el.append(element("span",String(i+1).padStart(2,"0"),"room-seat-number"),element("span","Open seat","pu-muted"));
    players.push(el);
  }
  if(tableGame(r.game_id)){
    const mine=Math.max(0,r.players.findIndex(p=>p.me));
    players.forEach((el,i)=>seatPosition(el,(i-mine+r.capacity)%r.capacity,r.capacity));
  }
  $("players").replaceChildren(...players);
  duel.attach(r);classic.attach(r);
}
function watch(r,focus=true){
  endWatch();renderRoom(r);history.replaceState(null,"",activeUrl(r));
  if(focus)$("room-title").focus({preventScroll:true});
  const view=epoch;
  stop=poll(async()=>{
    if(busy||leaving||!active)return;
    const previous=active,pending=multiplayer.room(r.id);syncing=pending;
    try{const next=await pending;if(view===epoch&&active===previous&&!busy&&!leaving)renderRoom(next);}finally{if(syncing===pending)syncing=null;}
  },e=>{if(view===epoch)fail(e);},8000);
}
async function join(id){
  if(busy)return;busy=true;status("Joining…");
  let returnToBrowse=false;
  try{watch(await multiplayer.joinRoom(id));status("");}
  catch(e){
    fail(e);
    returnToBrowse=!active&&Boolean(getSession());
  }finally{
    busy=false;
    if(returnToBrowse){requestedRoom=null;history.replaceState(null,"",browseUrl());browse();}
    if(!active&&getSession())selectSeats();
  }
}
$("game").onchange=selectSeats;
$("capacity").onchange=()=>{if(scope==="ban-luck")showPatioSeats($("capacity").value);};
$("directory-filter").onchange=()=>{filter=$("directory-filter").value;renderList();};
$("create-toggle").onclick=()=>showCreate(!createOpen,!createOpen);
$("close-create").onclick=()=>{showCreate(false);$("create-toggle").focus();};
compactRooms.addEventListener("change",()=>{if(!scope&&!active){showCreate(!compactRooms.matches);renderList();}});
$("create").onsubmit=async e=>{
  e.preventDefault();
  if(busy||!getSession())return;
  const gameId=scope||$("game").value;
  if(!games.some(g=>g.id===gameId))return;
  busy=true;$("create-button").disabled=true;status("Creating room…");
  try{
    const options={name:$("room-name").value.trim(),capacity:Number($("capacity").value)};
    if(gameId==="ban-luck")options.bankerRounds=Number($("banker-rounds").value);
    watch(await multiplayer.createRoom(gameId,options));
    $("room-name").value="";createOpen=!scope&&!compactRooms.matches;status("");
  }catch(e){fail(e);}
  finally{busy=false;selectSeats();}
};
$("ready").onclick=async()=>{
  if(!active||busy)return;busy=true;
  try{renderRoom(await multiplayer.ready(active.id,!active.players.find(p=>p.me)?.ready));status("");}
  catch(e){fail(e);}finally{busy=false;}
};
$("invite-friends").onclick=()=>{if(active?.is_host)window.PUPhone.invite(active)};
$("invite").onclick=async()=>{
  if(!active||busy)return;busy=true;
  try{renderRoom(await multiplayer.invite(active.id));status("Invitation shared to the Lounge for two minutes. The room stays listed while open.");}
  catch(e){fail(e);}finally{busy=false;}
};
$("copy").onclick=async()=>{
  if(!active)return;
  try{await navigator.clipboard.writeText(roomUrl({room:active.id}));status("Room link copied.");}
  catch{status("Copy this page's address to share the room.");}
};
async function leave(url,closeOnly=false){
  if(leaving||busy)return false;
  leaving=true;endWatch();
  const previous=active;
  try{
    if(syncing)await syncing.catch(()=>{});
    if(previous)await multiplayer.leaveRoom(previous.id);
    active=null;requestedRoom=null;
    if(url){location.assign(url);return true;}
    if(closeOnly)return true;
    history.replaceState(null,"",browseUrl());leaving=false;browse();status("Room left.");return true;
  }catch(e){leaving=false;fail(e);if(active)watch(active,false);return false;}
}
window.PUPlazaLifecycle={
  beforeClose:()=>leave(null,true),
  confirmation:()=>duel.playing()||classic.playing()?"Leave and end the match for everyone without a payout?":active?(active.is_host?"Close the room for everyone and return to the plaza?":"Leave this waiting room and return to the plaza?"):""
};
const acceptLeave=()=>!classic.playing()||confirm("Leave and end the match for everyone without a payout?");
$("leave").onclick=()=>{if(acceptLeave())leave()};
document.querySelectorAll("[data-leave]").forEach(a=>a.addEventListener("click",e=>{
  if(!active||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();if(acceptLeave())leave(a.href);
}));
applyTheme(scope);
if(!getSession()){gate();status("");}
else if(requestedRoom)join(requestedRoom);
else{browse();status("");}
addEventListener("pagehide",endWatch);
addEventListener("pageshow",e=>{
  if(!e.persisted)return;
  leaving=false;if(!getSession()){gate();return;}
  if(active)watch(active,false);else if(requestedRoom)join(requestedRoom);else browse();
});


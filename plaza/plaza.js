'use strict';
const $=s=>document.querySelector(s), canvas=$('#scene'), world=$('#world'), dlg=$('#dialog');
const W=64,H=32, OX=1610, OY=145, WORLD_W=3750,WORLD_H=2030;
const project=(x,y,z=0)=>[OX+(x-y)*W/2,OY+(x+y)*H/2-z];
const unproject=(sx,sy)=>[(sx-OX)/W+(sy-OY)/H,(sy-OY)/H-(sx-OX)/W];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), key=(x,y)=>x+','+y;
let vw=0,vh=0,dpr=1,fitScale=1,zoom=1,camX=0,camY=0,follow=false,first=true,last=performance.now(),marker=null,route=[],arrival=null,now=0;
let hits=[],objects=[],blocked=new Set(),tiles=new Map(),toastTimer,player={x:12.5,y:12.5,facing:'sw',walk:false,sit:null,speech:'',speechUntil:0};
const gameBase=new URL('./',document.baseURI);
const npcs=[
 {id:'welcome',name:'Elias',title:'Arrival attendant',subtitle:'New here? Start here',symbol:'♦',x:15.5,y:11.5,facing:'w',dialog:'Welcome to Fifty 2. Let me show you around.'},
 {id:'war',name:'Commander Hale',title:'WAR',subtitle:'Military strategy',symbol:'♠',x:24.5,y:42.5,facing:'ne',skin:'#c18e72',hair:'#40483b',coat:'#53603b',accent:'#bfa76d',hat:'cap',dialog:'Recruit, every card is a decision. Conceal your strength, read the enemy and survive the reveal.',game:'war',ai:'games/war/index.html'},
 {id:'bor',name:'Madame Vale',title:'Black or Red',subtitle:'Territory & economy',symbol:'♥',x:34.5,y:42.5,facing:'ne',skin:'#e1b38f',hair:'#3c222d',coat:'#6f283e',accent:'#e2a89a',style:'long',dialog:'Welcome, strategist. Claim territory, manage your resources and outlast your rival. Nothing is quite as simple as black or red.',game:'black-or-red',ai:'games/black-or-red/index.html'},
 {id:'big-two',name:'Master Lin',title:'Dai Di',subtitle:'Big Two · 4 players',symbol:'♣',x:25.5,y:5.5,facing:'sw',skin:'#b98362',hair:'#a9aaa0',coat:'#294c58',accent:'#dabe81',dialog:'Thirteen cards, four players, one winner. Play stronger combinations and be the first to empty your hand.',game:'big-two'},
 {id:'ban-luck',name:'Auntie Mei',title:'Ban Luck',subtitle:'21 Dian · Garden table',symbol:'♥',x:39.5,y:5.5,facing:'sw',skin:'#e0b28a',hair:'#49322c',coat:'#a44f38',accent:'#ead2a4',style:'bun',dialog:'Come, sit down! Try to reach twenty-one without going over. The host can keep the banker or rotate after a chosen number of rounds.',game:'ban-luck'},
 {id:'in-between',name:'Ace',title:'In-Between',subtitle:'Play the odds',symbol:'♦',x:53.5,y:5.5,facing:'sw',skin:'#90664e',hair:'#2d292c',coat:'#a86e32',accent:'#f2c16e',dialog:'Two cards set the boundaries. Will the next card land between them? Take your chance — this is about wins and losses, never cash wagers.',game:'in-between'},
 {id:'capitalism',name:'Director Chen',title:'Capitalism',subtitle:'Coming soon',symbol:'♣',x:44.5,y:42.5,facing:'ne',skin:'#d7a682',hair:'#32312f',coat:'#354b42',accent:'#d5bd81',dialog:'Build a company, recruit talent and survive the competition. The simulation is still in development.',coming:true},
 {id:'gifts',name:'Mira',title:'Gift Retailer',subtitle:'General Shop · Mira',symbol:'✦',x:54.5,y:42.5,facing:'ne',skin:'#c68b66',hair:'#543932',coat:'#5e8675',accent:'#e3be79',style:'long',dialog:'Welcome to the General Shop. Find something thoughtful to carry, wear or give to a friend.'},
 {id:'clothes',name:'Teddy',title:'Clothing Retailer',subtitle:'General Shop · Teddy',symbol:'♣',x:59.5,y:42.5,facing:'ne',dialog:'Everyday essentials, without the capsule. Choose a comfortable outfit.'},
 {id:'community',name:'Community desk',title:'Admin office',subtitle:'Suggestions & feedback',symbol:'✎',x:13.5,y:42.5,facing:'ne',dialog:'Have an idea to improve Fifty 2? Tell us what you would like to see.'}
];
// Blender v0.19 sheets from the separate character source archive: 26 frames x 8 directions, one PNG per layer.
const SPRITE_DIR=new URL('../assets/sprites/',document.currentScript.src);
const SPRITE_FILES={broad:'body-light body-deep hair-short hair-spiky hair-auburn hair-ash top-blue top-teal top-wine top-gold top-violet top-olive top-white npc-suit guest-white-top bottom-denim bottom-shorts bottom-pants guest-white-bottom shoes-red shoes-teal shoes-normal shoes-slippers guest-white-shoes head-cap head-gold head-navy held-deck held-teddy held-flowers held-present held-tote bag-satchel bag-backpack face-glasses face-shades wrist-watch wrist-silver'.split(' '),slim:'body-light body-brown hair-short hair-pony hair-copper hair-brunette top-white top-teal top-wine top-indigo top-rose top-singlet bottom-black bottom-denim shoes-brown shoes-normal shoes-slippers accessory-apron accessory-emerald held-cup held-deck held-teddy held-flowers held-present held-tote bag-satchel bag-backpack face-glasses face-shades wrist-watch wrist-silver'.split(' ')};
SPRITE_FILES.broad.push('bottom-shorts-tone','shoes-slippers-tone');
SPRITE_FILES.slim.push('top-singlet-tone','shoes-slippers-tone');
const SPRITE_TEXTURES=Object.fromEntries(Object.entries(SPRITE_FILES).flatMap(([b,list])=>list.map(n=>[b+'/'+n,new URL(b+'/'+n+'.png?v=pu19c',SPRITE_DIR).href])));
// Window each sheet cell covers inside the 64-unit character space (feet at 32,46), stored at 2x.
const CELL={x:14,y:0,w:36,h:50,res:2};
const SPRITE_ITEMS=[{"build":"broad","slot":"body","id":"body-light","name":"Light skin","asset":"broad/body-light"},{"build":"broad","slot":"body","id":"body-deep","name":"Deep skin","asset":"broad/body-deep"},{"build":"broad","slot":"hair","id":"hair-short","name":"Chestnut Sweep","asset":"broad/hair-short"},{"build":"broad","slot":"hair","id":"hair-spiky","name":"Onyx Spikes","asset":"broad/hair-spiky"},{"build":"broad","slot":"hair","id":"hair-auburn","name":"Auburn Quiff","asset":"broad/hair-auburn"},{"build":"broad","slot":"hair","id":"hair-ash","name":"Ash Curtains","asset":"broad/hair-ash"},{"build":"broad","slot":"top","id":"top-blue","name":"Blue tee","asset":"broad/top-blue"},{"build":"broad","slot":"top","id":"top-teal","name":"Teal tee","asset":"broad/top-teal"},{"build":"broad","slot":"top","id":"top-wine","name":"Burgundy tee","asset":"broad/top-wine"},{"build":"broad","slot":"top","id":"top-gold","name":"Mustard tank","asset":"broad/top-gold"},{"build":"broad","slot":"top","id":"top-violet","name":"Violet tee","asset":"broad/top-violet"},{"build":"broad","slot":"top","id":"top-olive","name":"Olive tank","asset":"broad/top-olive"},{"build":"broad","slot":"bottom","id":"bottom-denim","name":"Denim trousers","asset":"broad/bottom-denim"},{"build":"broad","slot":"bottom","id":"bottom-shorts","name":"Black shorts","asset":"broad/bottom-shorts"},{"build":"broad","slot":"shoes","id":"shoes-red","name":"Red sneakers","asset":"broad/shoes-red"},{"build":"broad","slot":"shoes","id":"shoes-teal","name":"Teal sneakers","asset":"broad/shoes-teal"},{"build":"broad","slot":"headwear","id":"head-cap","name":"Crimson cap","asset":"broad/head-cap"},{"build":"broad","slot":"headwear","id":"head-gold","name":"Golden cap","asset":"broad/head-gold"},{"build":"broad","slot":"headwear","id":"head-navy","name":"Navy cap","asset":"broad/head-navy"},{"build":"slim","slot":"body","id":"body-light","name":"Light skin","asset":"slim/body-light"},{"build":"slim","slot":"body","id":"body-brown","name":"Brown skin","asset":"slim/body-brown"},{"build":"slim","slot":"hair","id":"hair-short","name":"Raven Bob","asset":"slim/hair-short"},{"build":"slim","slot":"hair","id":"hair-pony","name":"Honey Pony","asset":"slim/hair-pony"},{"build":"slim","slot":"hair","id":"hair-copper","name":"Copper Cascade","asset":"slim/hair-copper"},{"build":"slim","slot":"hair","id":"hair-brunette","name":"Mocha Pony","asset":"slim/hair-brunette"},{"build":"slim","slot":"top","id":"top-white","name":"Ivory tee","asset":"slim/top-white"},{"build":"slim","slot":"top","id":"top-teal","name":"Teal tee","asset":"slim/top-teal"},{"build":"slim","slot":"top","id":"top-wine","name":"Burgundy tee","asset":"slim/top-wine"},{"build":"slim","slot":"top","id":"top-indigo","name":"Indigo tee","asset":"slim/top-indigo"},{"build":"slim","slot":"top","id":"top-rose","name":"Rose tee","asset":"slim/top-rose"},{"build":"slim","slot":"bottom","id":"bottom-black","name":"Black trousers","asset":"slim/bottom-black"},{"build":"slim","slot":"shoes","id":"shoes-brown","name":"Brown shoes","asset":"slim/shoes-brown"},{"build":"slim","slot":"accessory","id":"accessory-apron","name":"Barista apron","asset":"slim/accessory-apron"},{"build":"slim","slot":"accessory","id":"accessory-emerald","name":"Emerald apron","asset":"slim/accessory-emerald"},{"build":"slim","slot":"held","id":"held-cup","name":"Coffee cup","asset":"slim/held-cup"},{"build":"broad","slot":"bottom","id":"bottom-pants","name":"Charcoal pants","asset":"broad/bottom-pants"},{"build":"slim","slot":"bottom","id":"bottom-denim","name":"Blue jeans","asset":"slim/bottom-denim"},{"build":"broad","slot":"shoes","id":"shoes-normal","name":"Everyday shoes","asset":"broad/shoes-normal"},{"build":"slim","slot":"shoes","id":"shoes-normal","name":"Everyday shoes","asset":"slim/shoes-normal"},{"build":"broad","slot":"shoes","id":"shoes-slippers","name":"Slippers","asset":"broad/shoes-slippers"},{"build":"slim","slot":"shoes","id":"shoes-slippers","name":"Slippers","asset":"slim/shoes-slippers"},{"build":"slim","slot":"top","id":"top-singlet","name":"Ivory singlet","asset":"slim/top-singlet"},{"build":"broad","slot":"top","id":"top-white","name":"Ivory shirt","asset":"broad/top-white"}];
// Account character, inventory and equipment have distinct server-owned lifecycles.
const CATALOG=window.PUCosmeticCatalog;
const defaults={broad:{body:'body-light',hair:'hair-short',top:'top-blue',bottom:'bottom-denim',shoes:'shoes-red',headwear:'',bag:'',face:'',wrist:'',aura:'',held:'held-deck',headset:'',necklace:'',outfit:'',helmet:'',gloves:''},slim:{body:'body-light',hair:'hair-pony',top:'top-white',bottom:'bottom-black',shoes:'shoes-brown',headwear:'',accessory:'',bag:'',face:'',wrist:'',aura:'',held:'held-deck',headset:'',necklace:'',outfit:'',helmet:'',gloves:''}};
const starterChoices={broad:{top:['top-blue','top-white'],bottom:['bottom-denim','bottom-pants'],shoes:['shoes-normal']},slim:{top:['top-white','top-singlet'],bottom:['bottom-denim','bottom-black'],shoes:['shoes-normal']}};
const forBuild=b=>CATALOG.filter(i=>i.build===b||i.build==='all');
const newState=()=>({build:'broad',looks:{broad:{...defaults.broad},slim:{...defaults.slim}},inventory:[],ready:false,error:''});
let state=newState();
let identity={mode:"pending",username:"Guest",user_id:null};
const isPlayerAccount=()=>identity.mode==="player";
const accountKey=key=>key+":"+identity.user_id;
const itemByKey=new Map(CATALOG.map(i=>[i.key,i]));
let inventoryRequest=null;
async function refreshInventory(force=false){
 if(!isPlayerAccount())return;
 const owner=identity;
 if(inventoryRequest){const old=inventoryRequest;await old;if(!force||identity!==owner)return; if(inventoryRequest)return inventoryRequest;}
 const task=(async()=>{try{
  const data=await window.PUCosmetics.request('get');
  if(identity!==owner)return;
  if(data.user_id!==owner.user_id||!Array.isArray(data.inventory)||data.look?.build!==owner.appearance.build)throw new Error('Inventory account mismatch.');
  state.build=data.look.build;state.looks[state.build]={...defaults[state.build],...data.look};
  state.serverOffset=Date.parse(data.server_time)-Date.now()||0;
  state.inventory=data.inventory.filter(i=>['all',state.build].includes(itemByKey.get(i.key)?.build));state.ready=true;state.error='';
 }catch(e){if(identity===owner){state.error=e.message;state.ready=false}}})();
 inventoryRequest=task;
 try{await task}finally{if(inventoryRequest===task)inventoryRequest=null}
}
async function cosmeticMutation(action,args){
 const owner=identity;const result=await window.PUCosmetics.request(action,args);
 if(identity!==owner)throw new Error('Account changed.');
 await refreshInventory(true);await refreshWallet();return result;
}

// Wallet is an independent server-only value, never copied into state or localStorage.
let wallet={status:'idle',balance:null,activity:[],error:''}, walletRequest=null;
const formatCredits=n=>Number.isSafeInteger(n)?n.toLocaleString('en-SG'):'—';
const walletBalanceText=()=>wallet.status==='ready'?formatCredits(wallet.balance)+' PU Credits':wallet.status==='loading'?'Loading PU Credits…':'PU Credits unavailable';
function paintWallet(){
 const button=$('#walletBtn'), amount=$('#credits');
 button.hidden=!isPlayerAccount();
 amount.textContent=wallet.status==='ready'?formatCredits(wallet.balance):'—';
 button.title=wallet.status==='ready'?'View PU Credits and recent transactions':wallet.status==='error'?wallet.error:'Loading your wallet';
 button.setAttribute('aria-label',wallet.status==='ready'?walletBalanceText()+'. View wallet':walletBalanceText()+'. View wallet');
}
function refreshWallet(){
 if(!isPlayerAccount())return Promise.resolve();
 if(walletRequest)return walletRequest;
 const current=identity;
 wallet={status:'loading',balance:null,activity:[],error:''};paintWallet();
 const task=(async()=>{
  try{
   const data=await window.PUWallet.read();
   if(identity!==current)return;
   if(data.user_id!==current.user_id)throw new Error('Wallet account mismatch. Sign in again.');
   wallet={status:'ready',balance:data.balance,activity:data.activity,error:''};
  }catch(e){if(identity!==current)return;wallet={status:'error',balance:null,activity:[],error:e.message||'Wallet unavailable. Try again.'}}
  finally{if(identity===current){walletRequest=null;paintWallet();if(dlg.open&&$('#dialogTitle').textContent==='PU Credits')renderWalletBody();}}
 })();
 walletRequest=task;
 return task;
}
function renderWalletBody(){
 const body=$('#dialogBody');body.replaceChildren();
 body.append(el('div',walletBalanceText(),'room-note'));
 if(wallet.status==='error')body.append(el('p',wallet.error));
 if(wallet.status==='ready'){
  body.append(el('h3','Recent transactions'));
  if(!wallet.activity.length)body.append(el('p','No transactions yet.'));
  else for(const entry of wallet.activity){
   const sign=entry.delta>0?'+':'';
   const date=new Date(entry.created_at).toLocaleString('en-SG',{timeZone:'Asia/Singapore'});
   body.append(el('div',sign+formatCredits(entry.delta)+' PU Credits · '+entry.reason+' · '+date,'lookLine'));
  }
 }
 body.append(el('p','PU Credits have no cash value. Entry is free. Nine Down pays 1 PU per 10 clears, up to 5. Dai Di pays 8 / 5 / 3 / 2 by rank. Complete Ban Luck for 5 or In-Between for 3. One Classics payout per minute.'));
 body.append(el('small','LLM & multiplayer · WAR 15 / 5 · Black or Red 20 / 10 (win / other finish). One duel payout per minute. Capitalism is coming soon.'));
 const refresh=action(body,'Refresh balance',refreshWallet,'primary');refresh.disabled=wallet.status==='loading';
}
function openWallet(){if(!isPlayerAccount())return;openDialog('PU Credits','Player wallet',null);renderWalletBody();refreshWallet()}
const npcStyle={
 welcome:{build:'broad',look:{...defaults.broad,top:'npc-suit',bottom:'bottom-pants',shoes:'shoes-normal',hair:'hair-short',held:'',headwear:''}},
 war:{build:'broad',look:{...defaults.broad,body:'body-deep',hair:'hair-spiky',top:'hale-uniform',headwear:'hale-camo',bottom:'bottom-pants',shoes:'shoes-normal',held:''}},
 bor:{build:'slim',look:{...defaults.slim,top:'top-wine',hair:'hair-pony',held:''}},
 'big-two':{build:'broad',look:{...defaults.broad,top:'top-blue',hair:'hair-short',shoes:'shoes-teal',held:''}},
 'ban-luck':{build:'slim',look:{...defaults.slim,body:'body-brown',top:'top-wine',accessory:'accessory-emerald',held:''}},
 'in-between':{build:'broad',look:{...defaults.broad,body:'body-deep',top:'top-gold',bottom:'bottom-shorts',hair:'hair-spiky',headwear:'head-gold',held:''}},
 capitalism:{build:'broad',look:{...defaults.broad,top:'top-teal',hair:'hair-short',held:''}},
 gifts:{build:'slim',look:{...defaults.slim,top:'top-teal',accessory:'accessory-apron',held:'held-present'}},
 community:{build:'broad',look:{...defaults.broad,top:'npc-suit',bottom:'bottom-pants',shoes:'shoes-normal',held:''}},
 clothes:{build:'broad',look:{...defaults.broad,body:'body-deep',hair:'hair-short',top:'top-white',bottom:'bottom-pants',shoes:'shoes-normal',held:''}}
};

// Separate showcase data; the prototype does not mint real match trophies.
const TROPHIES=[
 {id:'founder',name:'Plaza Founders Cup',shape:'cup',color:'#d4ad61',description:'Demo collectible · Grand Plaza'},
 {id:'war',name:'WAR Campaign Medal',shape:'shield',color:'#cfaf6e',description:'Demo collectible · WAR'},
 {id:'classic',name:'Classics Laurel',shape:'star',color:'#88baa6',description:'Demo collectible · Classics'},
 {id:'bor',name:'Black or Red Crown',shape:'crown',color:'#c58b83',description:'Demo collectible · Black or Red'},
 {id:'dai',name:'Dai Di Masters Trophy',shape:'cup',color:'#8db5bd',description:'Demo collectible · Dai Di'},
 {id:'ban',name:'Ban Luck Golden Star',shape:'star',color:'#dfb46d',description:'Demo collectible · Ban Luck'}
];
const HONOR_LOCATIONS=[[2.4,23.3],[2.4,26.8],[2.4,30.3],[60.3,18.3],[60.3,23.3],[60.3,28.3]];
const honorStorage='pu-plaza-honor-v05';let honorState={};
function loadHonor(){try{let val=JSON.parse(localStorage.getItem(accountKey(honorStorage))||'{}');let used=new Set();for(let i=0;i<HONOR_LOCATIONS.length;i++){let id=val['honor-'+(i+1)];if(TROPHIES.some(t=>t.id===id)&&!used.has(id)){honorState['honor-'+(i+1)]=id;used.add(id)}}}catch{}}
function saveHonor(){if(isPlayerAccount())try{localStorage.setItem(accountKey(honorStorage),JSON.stringify(honorState))}catch{}}
function shownTrophy(o){return TROPHIES.find(t=>t.id===honorState[o.id])}
function displayTrophy(o,t){if(!isPlayerAccount()||!o||o.type!=='honor'||!TROPHIES.some(v=>v.id===t?.id))return false;for(let [slot,id] of Object.entries(honorState))if(id===t.id)delete honorState[slot];honorState[o.id]=t.id;saveHonor();return true}
function clearTrophy(o){if(!isPlayerAccount())return;delete honorState[o.id];saveHonor()}
function trophyOwner(){return identity.username}
function trophyArt(c,t,sx,sy,scale=1){c.save();c.translate(sx,sy);c.scale(scale,scale);const metallic=t.color,edge='#4f4532',light='#f2dfa2';let g=c.createLinearGradient(-15,0,15,0);g.addColorStop(0,'#746045');g.addColorStop(.30,metallic);g.addColorStop(.58,light);g.addColorStop(1,metallic);
 // plinth and foot are common across trophy models.
 poly(c,[[-10,-2],[10,-2],[13,3],[-13,3]],'#8b7754',edge);f(c,-13,3,26,4,'#403b2c');f(c,-8,-6,16,5,metallic);f(c,-3,-13,6,8,metallic);
 switch(t.shape){case 'cup':
 c.strokeStyle=metallic;c.lineWidth=3;c.beginPath();c.ellipse(-10,-25,7,8,0,-Math.PI*.15,Math.PI*1.45);c.stroke();c.beginPath();c.ellipse(10,-25,7,8,0,-Math.PI*.45,Math.PI*1.15);c.stroke();
 poly(c,[[-12,-34],[12,-34],[10,-23],[5,-15],[-5,-15],[-10,-23]],g,edge,1);ellipse(c,0,-34,12,3,'#644f2c',light);line(c,[-8,-30],[-6,-22],light,1.4);break;
 case 'shield':poly(c,[[-14,-35],[14,-35],[12,-19],[0,-11],[-12,-19]],g,edge,1);poly(c,[[-10,-32],[10,-32],[8,-20],[0,-15],[-8,-20]],'#3f594b',light,1);text(c,'♠',0,-24,13,light);break;
 case 'star':{let points=[];for(let i=0;i<10;i++){let r=i%2?7:15,a=-Math.PI/2+i*Math.PI/5;points.push([Math.cos(a)*r,-25+Math.sin(a)*r])}poly(c,points,g,edge,1);text(c,'♣',0,-25,11,'#254b40');break}
 case 'crown':poly(c,[[-15,-30],[-10,-17],[10,-17],[15,-30],[8,-25],[0,-36],[-8,-25]],g,edge,1);rectCrownGems(c);break}
 c.restore()}
function rectCrownGems(c){for(let i=-1;i<=1;i++){ellipse(c,i*7,-21,2,2,'#963b42','#f4d78a')}}
function drawHonor(c,o){let {x,y,w,d}=o,[sx,sy]=project(x+w/2,y+d/2),t=shownTrophy(o);shadow(c,x,y,w,d);box(c,x,y,w,d,0,5,'#beaa7d','#6d684f','#978864');box(c,x+.08,y+.08,w-.16,d-.16,5,21,'#375348','#243e35','#40594b');box(c,x-.015,y-.015,w+.03,d+.03,26,3,'#d0b779','#7c6944','#ada06e');
 let p=project(x+w/2,y+d/2,29);ellipse(c,p[0],p[1],13,7,'#152921','#d8ba7b');let a=project(x+.12,y+d+.01,9),b=project(x+w-.12,y+d+.01,9),aa=project(x+.12,y+d+.01,17),bb=project(x+w-.12,y+d+.01,17);poly(c,[aa,bb,b,a],'#cdb376','#5f5235',.7);
 if(t){trophyArt(c,t,p[0],p[1]-2,.85);if(Math.hypot(player.x-(x+w/2),player.y-(y+d/2))<5.0){label(c,trophyOwner()+' · Demo trophy',p[0],p[1]-43,true)}}
 else{text(c,'+',p[0],p[1]-2,14,'#ddbf84');if(Math.hypot(player.x-(x+w/2),player.y-(y+d/2))<2.3)label(c,'Display available',p[0],p[1]-23,false)}
 hits.push({id:o.id,honor:o,x:sx-23,y:sy-72,w:46,h:78})
}
function goHonor(o){$('#places').hidden=true;walkTo(o.x+o.w/2,o.y+o.d/2,()=>openHonor(o),true)}
function goBillboard(o=objects.find(o=>o.type==='billboard')){$('#places').hidden=true;walkTo(o.x+o.w/2,o.y+o.d/2,()=>openBillboard(o),true)}
const plazaTagline=['One familiar deck.', 'A universe of possibilities.'];
function openBillboard(){openDialog('Fifty 2',plazaTagline.join(' '),null);let body=$('#dialogBody');let poster=document.createElement('canvas');poster.width=760;poster.height=342;poster.className='billboardPreview';updateBanner(now);poster.getContext('2d').drawImage(billboardArt,0,0);body.append(poster);link(body,'Open game directory','gateway.html#universes')}
function openHonor(o){if(!isPlayerAccount()){guestPrompt("Sign in to use this player feature.");return}openDialog('Honour display '+o.number,'Grand Plaza · Trophy collection',null);let body=$('#dialogBody'),t=shownTrophy(o);body.append(el('div',t?t.name+' · '+trophyOwner():'This display is available.','room-note'),el('p','Choose a trophy to showcase. These are demonstration collectibles, not match achievements.'));let list=el('div','','items shopItems');
 for(let tr of TROPHIES){let place=Object.entries(honorState).find(([id,v])=>v===tr.id)?.[0],card=el('div','','item stockItem');let icon=document.createElement('canvas');icon.width=106;icon.height=88;icon.className='lookPreview';trophyArt(icon.getContext('2d'),tr,53,70,1.45);card.append(icon,el('b',tr.name),el('small',tr.description));let b=action(card,place===o.id?'Displayed here':place?'Move to this display':'Display trophy',()=>{if(displayTrophy(o,tr)){notify('Trophy placed on display.');openHonor(o)}},place===o.id?'':'primary');b.disabled=place===o.id;list.append(card)}
 body.append(list);if(t)action(body,'Remove from display',()=>{clearTrophy(o);notify('Trophy returned to the demonstration collection.');openHonor(o)},'');body.append(el('small','Showcases are saved in this browser only. Actual account trophies and shared plaza occupancy will be connected later.'))}

// 64 x 48 district. Walkable areas are unions, not isolated game rooms.
const DIST_W=64,DIST_H=48;
const zones=[
 {id:'social',name:'Grand Plaza · Main hall',x:1,y:10,w:62,h:27,color:'#4d8b72',floor:['#46594e','#546659','#4b5e53','#5a6b5e']},
 {id:'retreat',name:'The Retreat',x:1,y:13,w:5,h:6,color:'#b79462',floor:['#354d46','#43554f','#435a53','#394d47']},
 {id:'arrival',name:'Arrival · Welcome entrance',x:10,y:10,w:7,h:7,color:'#a89567',floor:['#647063','#738072','#6b7869','#7c8875']},
 {id:'dai',name:'Dai Di · Card club',x:17,y:1,w:14,h:9,color:'#177654',floor:['#593925', '#604330', '#74513d', '#634331']},
 {id:'garden',name:'Ban Luck · Garden table',x:31,y:1,w:14,h:9,color:'#bb3330',floor:['#922622', '#9d2b25', '#b1352d', '#a93227']},
 {id:'between',name:'In-Between · Risk gallery',x:45,y:1,w:18,h:9,color:'#38353a',floor:['#303036', '#39393e', '#3f4046', '#323237']},
 {id:'community',name:'Admin office · Community suggestions',x:7,y:37,w:13,h:10,color:'#7e9b81',floor:['#60766b','#6c8176','#687c72','#77897b']},
 {id:'war',name:'WAR · Field station',x:20,y:37,w:10,h:10,color:'#647052',floor:['#676b51','#797e60','#707358','#888a68']},
 {id:'bor',name:'Black or Red · Private club',x:30,y:37,w:10,h:10,color:'#a4172d',floor:['#745959','#876465','#7c5d60','#967272']},
 {id:'capitalism',name:'Capitalism · Exchange',x:40,y:37,w:10,h:10,color:'#607688',floor:['#586877','#637483','#748694','#81919c']},
 {id:'boutique',name:'General Shop · Mira & Teddy',x:50,y:37,w:13,h:10,color:'#60917e',floor:['#607465','#738573','#657968','#7c8d74']}
];
const zoneById=Object.fromEntries(zones.map(z=>[z.id,z]));
function paintArea(x,y,w,d,id,replace=true){for(let yy=y;yy<y+d;yy++)for(let xx=x;xx<x+w;xx++)if(xx>=0&&xx<DIST_W&&yy>=0&&yy<DIST_H&&(replace||!tiles.has(key(xx,yy))))tiles.set(key(xx,yy),id)}
for(const z of zones)paintArea(z.x,z.y,z.w,z.h,z.id);
// Clip the southwest corner, matching the shape of the supplied spatial reference.
for(let y=31;y<37;y++)for(let x=1;x<Math.min(7,y-29);x++)tiles.delete(key(x,y));
// A vestibule outside the entrance; the rest of the northern notch stays open.
paintArea(11,7,4,3,'arrival');
function valid(x,y){return tiles.has(key(x,y))&&!blocked.has(key(x,y))}
function add(type,x,y,w=1,d=1,opt={}){const o={type,x,y,w,d,...opt};objects.push(o);if(opt.block!==false)for(let yy=Math.floor(y);yy<Math.ceil(y+d-.01);yy++)for(let xx=Math.floor(x);xx<Math.ceil(x+w-.01);xx++)blocked.add(key(xx,yy));return o}
const stations=[
 {id:'big-two',x:22.4,y:1.23,w:6,d:1.6,title:'DAI DI',theme:['#573521','#321c15','#ba905c'],symbol:'♣'},
 {id:'ban-luck',x:36.4,y:1.23,w:6,d:1.6,title:'BAN LUCK',theme:['#a41e1c','#591414','#efbd57'],symbol:'♥'},
 {id:'in-between',x:50.4,y:1.23,w:6,d:1.6,title:'IN-BETWEEN',theme:['#343437','#17171c','#f39c29'],symbol:'♦'},
 {id:'war',x:21.5,y:44.95,w:7,d:1.8,back:'yMax',title:'WAR',theme:['#555d42','#323b29','#827d57'],symbol:'♠',kind:'war'},
 {id:'bor',x:31.5,y:44.95,w:7,d:1.8,back:'yMax',title:'BLACK OR RED',theme:['#38101a','#150d13','#c69f65'],symbol:'♥'},
 {id:'capitalism',x:41.5,y:44.95,w:7,d:1.8,back:'yMax',title:'CAPITALISM',theme:['#32475a','#1b2a39','#b8c8cf'],symbol:'♣'}
];
for(const st of stations)add('booth',st.x,st.y,st.w,st.d,st);
// Six solid tiles at the Exchange, with two open lanes on either side.
add('exchangeRail',42,38.34,6,.32);
add('sharedShop',51.2,44.95,10.6,1.8,{title:'GENERAL SHOP',back:'yMax'});
add('officeDesk',10.2,44.95,6.6,1.8,{title:'ADMIN OFFICE',back:'yMax'});
// Central lounge: separate islands of seating and two capsule machines.
const seats=[];
const seatFacing={yMin:{face:'sw',dx:0,dy:1},yMax:{face:'ne',dx:0,dy:-1},xMin:{face:'se',dx:1,dy:0},xMax:{face:'nw',dx:-1,dy:0}};
function addSeat(o,fraction=.5){let back=o.back||'yMin',dir=seatFacing[back],x=o.x+o.w*fraction,y=o.y+o.d*fraction;if(back==='yMin'||back==='yMax')y=back==='yMin'?o.y+o.d-.12:o.y+.12;else x=back==='xMin'?o.x+o.w-.12:o.x+.12;x-=dir.dx*.105;y-=dir.dy*.105;seats.push({x,y,z:7,face:dir.face,dx:dir.dx,dy:dir.dy,owner:o,id:'seat-'+seats.length,depth:o.x+o.y+(o.w+o.d)*.5+.015})}
function loungeGroup(x,y,color='#246353'){
 let sofa=add('sofa',x,y,2.9,.9,{color,accent:'#d2ba7d',back:'yMin'});for(let p of [.20,.50,.80])addSeat(sofa,p);
 let a=add('chair',x-.95,y+1.45,.85,.9,{color,back:'xMin'}),b=add('chair',x+3.05,y+1.45,.85,.9,{color,back:'xMax'});addSeat(a);addSeat(b);
 add('coffee',x+.65,y+1.90,1.55,.85);
}

// Seating clusters, laid out around a wide, uninterrupted central promenade.
for(const [x,y,c] of [[15.5,18.5,'#315f52'],[28,15,'#32665a'],[43,15,'#315f52'],[28,27,'#2c544b'],[43,27,'#32665a'],[10,29,'#315f52']])loungeGroup(x,y,c);
add('billboard',10.8,24.5,8.8,.55,{id:'billboard',title:'Fifty 2',block:false});
add('companySign',3.4,10.2,8.5,.20,{block:false});
const retreat=add('retreat',1.15,13.1,4.7,5.9,{doorX:3.5,doorY:19.5});
const nineCabinets=['mint','violet'].map((machine,i)=>add('nine',i?48.1:21.1,i?26.1:18.1,1.8,.8,{
 machine,frontY:machine==='violet'?-1:1,id:'nine-'+machine,name:i?'Nine Down · Violet':'Nine Down · Mint',light:i?'#da9bff':'#71ffe2'
}));
add('capsule',18.5,27.5,.8,.8,{id:'capsule',name:'Capsule machine · Arrival side'});
add('capsule',51.5,19.5,.8,.8,{id:'capsule-east',name:'Capsule machine · Classics side'});
add('capsule',38.2,26.2,1.55,1.55,{id:'robot-gacha',robot:true,name:'PETS'});
add('fountain',39.7,22.3,1.5,1.5);
add('display',56,32.4,1.5,.65);
// Ban Luck's garden-inspired waiting nook: lantern-coloured seating and greenery.
function patioGroup(x,y){add('gardenTable',x,y,1.1,1.1);let a=add('gardenChair',x-1,y+.15,.75,.85,{back:'xMin'}),b=add('gardenChair',x+1.35,y+.15,.75,.85,{back:'xMax'}),c=add('gardenChair',x+.12,y+1.3,.8,.8,{back:'yMax'});addSeat(a);addSeat(b);addSeat(c)}
patioGroup(34.2,7);patioGroup(42.1,7);
for(const [x,y] of [[31.3,1.4],[43.8,1.4],[31.3,8.5],[44,8.5]])add('flower',x,y,.85,.9);
for(const [x,y] of [[17.4,1.3],[30.0,1.3],[45.4,1.3],[61.5,1.3],[1.15,19.12],[5.03,19.12],[6.2,34],[7.4,38.4],[18.6,46.0],[20.4,45.5],[49.1,45.5],[61.5,38.5],[61.5,33.5],[17.5,14]])add('plant',x,y,.74,.74);
HONOR_LOCATIONS.forEach(([x,y],i)=>add('honor',x,y,.74,.74,{id:'honor-'+(i+1),number:i+1}));
for(const [x,y,back] of [[8,14,'yMin'],[5.5,31,'xMin'],[58.2,12,'xMax'],[58.2,35,'xMax'],[17.2,40,'xMax'],[21.0,10.6,'yMin'],[49.5,10.6,'yMin'],[7.8,44.4,'xMin'],[51.0,38.8,'yMin']]){
 let xside=back[0]==='x',bench=add('bench',x,y,xside?.82:1.9,xside?1.9:.82,{back});addSeat(bench,.30);addSeat(bench,.70)
}
for(const [x,y] of [[12.3,10.4],[15.5,10.4],[5.5,26],[20.2,14],[20.2,25],[37.6,15],[37.6,27],[53.7,14],[53.7,25],[22.5,35.2],[39.5,35.2],[55.5,35.2]])add('lamp',x,y,.35,.35,{block:false});
// Office and shop enclosures are cut away on the camera-facing side. Doorways
// are three tiles wide and remain open for players and simulated visitors.
function partitionX(x,y,d){add('partitionX',x,y,.22,d)}
function partitionY(x,y,w){add('partitionY',x,y,w,.22)}
partitionY(7,37,4);partitionY(15,37,5);partitionX(19.76,37,10);
partitionY(50,37,3);partitionY(57,37,6);partitionX(50,37,10);
for(const n of npcs)blocked.add(key(Math.floor(n.x),Math.floor(n.y)));

function poly(c,p,fill,stroke,lw=1){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}}
function rect(c,x,y,w,d,z,color,stroke){poly(c,[project(x,y,z),project(x+w,y,z),project(x+w,y+d,z),project(x,y+d,z)],color,stroke,.6)}
function shade(hex,k){let n=parseInt(hex.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>clamp(Math.round(v*k),0,255).toString(16).padStart(2,'0')).join('')}
// Lit materials: each face is graded from the key light (upper left) down to ambient occlusion at the floor.
function lit(c,fill,x1,y1,x2,y2,hi,lo){if(!/^#[0-9a-f]{6}$/i.test(fill))return fill;const g=c.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,shade(fill,hi));g.addColorStop(.45,fill);g.addColorStop(1,shade(fill,lo));return g}
function box(c,x,y,w,d,z,h,top,side=shade(top,.72),front=shade(top,.85),stroke='#17251e'){let a=project(x,y,z),b=project(x+w,y,z),cc=project(x+w,y+d,z),e=project(x,y+d,z),A=project(x,y,z+h),B=project(x+w,y,z+h),C=project(x+w,y+d,z+h),E=project(x,y+d,z+h);
 const tall=h>4,grade=h>=9&&w+d>=.9;poly(c,[b,cc,C,B],grade?lit(c,side,0,C[1]-h*.2,0,cc[1],1.12,.74):side);poly(c,[e,cc,C,E],grade?lit(c,front,0,C[1]-h*.2,0,cc[1],1.16,.76):front);poly(c,[A,B,C,E],w+d>=1.6?lit(c,top,E[0],A[1],B[0],C[1],1.16,.9):top);
 const alpha=c.globalAlpha;c.globalAlpha=alpha*.38;c.beginPath();for(const face of [[b,cc,C,B],[e,cc,C,E],[A,B,C,E]]){face.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.closePath()}c.strokeStyle=stroke;c.lineWidth=.6;c.stroke();
 if(tall){c.globalAlpha=alpha*.3;c.beginPath();c.moveTo(...E);c.lineTo(...C);c.lineTo(...B);c.strokeStyle='#fff4d6';c.lineWidth=.7;c.stroke()}c.globalAlpha=alpha}
function line(c,a,b,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
function ellipse(c,x,y,rx,ry,color,stroke){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(color){c.fillStyle=color;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}}
function f(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
function text(c,t,x,y,size=12,color='#f0dfb3',align='center',font='600'){c.font=font+' '+size+'px system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(t,x,y)}
function rand(x,y){return ((Math.sin(x*127.1+y*311.7)*43758.5453)%1+1)%1}
const blob=document.createElement('canvas');blob.width=blob.height=64;{const c=blob.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(7,14,11,1)');g.addColorStop(.55,'rgba(7,14,11,.7)');g.addColorStop(1,'rgba(7,14,11,0)');c.fillStyle=g;c.fillRect(0,0,64,64)}
function softBlob(c,x,y,rx,ry,alpha){const before=c.globalAlpha;c.globalAlpha=before*alpha;c.drawImage(blob,x-rx,y-ry,rx*2,ry*2);c.globalAlpha=before}
function shadow(c,x,y,w=1,d=1){let p=project(x+w/2,y+d/2);softBlob(c,p[0]+6,p[1]+6,Math.max(14,(w+d)*17),Math.max(7,(w+d)*8),.6)}
// Physical billboard: a scoped canvas recreation of the user's live gateway hero.
const billboardArt=document.createElement('canvas');billboardArt.width=760;billboardArt.height=342;
const bannerCtx=billboardArt.getContext('2d'),bannerStatic=document.createElement('canvas');bannerStatic.width=760;bannerStatic.height=342;
const titleFont=88,titleSpacing=-5.2,titleX=30,titleY1=131,titleY2=206;
let bannerGeom=null,boardLastFrame=-1,ballClock={start:null,last:0,x:0,y:0,vx:0,vy:0,stage:0,elapsed:0,doneAt:0};
function spacedTitle(c,str,x,y,paint=true){c.font='normal '+titleFont+'px Georgia, serif';let edges=[];for(let i=0;i<str.length;i++){let ch=str[i],w=c.measureText(ch).width;edges.push({left:x,right:x+w});if(paint)c.fillText(ch,x,y);x+=w+titleSpacing}return {right:x-titleSpacing,edges}}
function buildBannerStatic(){
 let c=bannerStatic.getContext('2d');c.fillStyle='#111210';c.fillRect(0,0,760,342);
 c.strokeStyle='#565040';c.lineWidth=1;c.strokeRect(10.5,10.5,739,321);c.fillStyle='#c4a66c';c.font='15px monospace';c.textAlign='left';c.textBaseline='alphabetic';c.fillText('THE STRATEGY ANTHOLOGY / VOL. 01',titleX,39);
 c.fillStyle='#eee8d9';const a=spacedTitle(c,'FIFTY',titleX,titleY1);
 const digitWidth=c.measureText('2').width;
 const b=spacedTitle(c,'2',a.right-digitWidth*.2,titleY2);
 const r=titleFont*.065,dot=b.right+Math.max(r*1.6,titleSpacing+c.measureText('.').width*.5);
 const upper=titleY1-(c.measureText('E').actualBoundingBoxAscent||64)-r;
 const lower=titleY2-(c.measureText('2').actualBoundingBoxAscent||64)-r;
 // Aim for the crown of the single digit before bouncing into the full stop.
 const landingSpeed=(b.edges[0].left+digitWidth*.52-a.right)/Math.sqrt(2*(lower-upper)/(850*titleFont/140));
 bannerGeom={radius:r,start:a.edges[0].left+r,upper,firstEdge:a.right,lower,landingSpeed,secondEdge:b.right,endX:dot,endY:titleY2-r};
 c.fillStyle='#c4a66c';c.font='italic 26px Georgia, serif';plazaTagline.forEach((line,i)=>c.fillText(line,titleX,243+i*29,450));
 c.fillStyle='#aaa79c';c.font='15px Arial,sans-serif';c.fillText('Strategy, not gambling.',titleX,304);
 c.strokeStyle='#c4a66c';c.beginPath();c.moveTo(titleX,317);c.lineTo(729,317);c.stroke();
}
function resetBall(t){let g=bannerGeom,scale=titleFont/140;ballClock={start:t,last:t,x:g.start,y:g.upper,vx:140*scale,vy:0,stage:0,elapsed:0,doneAt:0}}
function advanceBall(t){const g=bannerGeom,b=ballClock,scale=titleFont/140,G=850*scale,REST=.51;if(b.start===null){resetBall(t);return}if(b.stage===4){if(t-b.doneAt>6200)resetBall(t);return}
 // Same rolling, ballistic fall and damped second landing as core/gateway.js.
 let dt=Math.min(Math.max(0,(t-b.last)/1000),.10);b.last=t;while(dt>0&&b.stage!==4){let h=Math.min(dt,1/240);dt-=h;b.elapsed+=h;
 if(b.stage===0){b.x+=b.vx*h;if(b.x>=g.firstEdge){b.x=g.firstEdge;b.vx=g.landingSpeed;b.stage=1}}
 else if(b.stage===1||b.stage===2){b.x+=b.vx*h;if(b.vy!==0||b.y<g.lower||b.stage===1){b.vy+=G*h;b.y+=b.vy*h}if(b.y>=g.lower&&b.vy>=0){b.y=g.lower;b.vy=-b.vy*REST;b.vx=Math.max(g.landingSpeed*.55,b.vx*.85);b.stage=2;if(Math.abs(b.vy)<18*scale)b.vy=0}if(b.stage===2&&b.x>=g.secondEdge)b.stage=3}
 else if(b.stage===3){b.x=Math.min(g.endX,b.x+b.vx*h);b.vy+=G*h;b.y+=b.vy*h;if(b.y>=g.endY&&b.vy>=0){b.y=g.endY;b.vy=-b.vy*REST;b.vx*=.65;if(Math.abs(b.vy)<18*scale){b.vy=0;b.stage=4}}}
 if(b.elapsed>12)b.stage=4;
 }if(b.stage===4){b.x=g.endX;b.y=g.endY;b.doneAt=t}}
// Use the same transparent logo mask as the standard Fire back on the Plaza sign.
const fireMark=document.createElement('canvas'),markImage=new Image();
markImage.onload=()=>{
 fireMark.width=256;fireMark.height=234;
 const ink=fireMark.getContext('2d');ink.drawImage(markImage,0,0,256,234);
 ink.globalCompositeOperation='source-in';ink.fillStyle='#000';ink.fillRect(0,0,256,234);
 boardLastFrame=-1; // Redraw once if reduced motion froze the sign before the logo loaded.
};
markImage.src=new URL('j.brand.png',document.baseURI).href;
function drawHeroCard(c,x,y,rotation,front){const w=130,h=184;c.save();c.translate(x,y);c.rotate(rotation*Math.PI/180);c.shadowColor='#0008';c.shadowBlur=12;c.shadowOffsetY=9;c.fillStyle=front?'#e7dfcc':'#dd513b';c.strokeStyle=front?'#9c875c':'#000';c.lineWidth=1.6;c.beginPath();c.roundRect(-w/2,-h/2,w,h,6);c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.stroke();if(!front){c.strokeRect(-w/2+9,-h/2+9,w-18,h-18);c.drawImage(fireMark,-51,-46.5,102,93)}else{c.fillStyle='#181916';c.font='17px Georgia,serif';c.textAlign='left';c.textBaseline='top';c.fillText('A ♠',-w/2+10,-h/2+11);c.font='78px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText('♠',0,0);c.save();c.rotate(Math.PI);c.font='17px Georgia,serif';c.textAlign='left';c.textBaseline='top';c.fillText('A ♠',-w/2+10,-h/2+11);c.restore()}c.restore()}
function updateBanner(t){if(!bannerGeom)buildBannerStatic();let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduced&&boardLastFrame>=0)return;let tick=Math.floor(t/33);if(tick===boardLastFrame)return;boardLastFrame=tick;if(!reduced)advanceBall(t);
 let c=bannerCtx,g=bannerGeom,b=reduced?{x:g.endX,y:g.endY}:ballClock;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,760,342);c.drawImage(bannerStatic,0,0);
 let phase=reduced?0:Math.cos(t/6000*Math.PI*2),angle=-20*phase*Math.PI/180,tilt=(4*phase)*Math.PI/180;
 c.save();c.translate(623,159);c.transform(Math.cos(angle),Math.sin(tilt)*.25,Math.sin(angle)*.11,Math.cos(tilt),0,0);drawHeroCard(c,31,0,17,false);drawHeroCard(c,-24,0,-12,true);c.restore();
 let gr=c.createRadialGradient(b.x-g.radius*.42,b.y-g.radius*.48,.5,b.x,b.y,g.radius);gr.addColorStop(0,'#ffb4ac');gr.addColorStop(.2,'#ed7770');gr.addColorStop(.55,'#b83b40');gr.addColorStop(1,'#641b24');c.fillStyle=gr;c.shadowColor='#0009';c.shadowBlur=2;c.shadowOffsetY=1.5;c.beginPath();c.arc(b.x,b.y,g.radius,0,Math.PI*2);c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
}
function blackRed(c,left,right){
 const g=c.createLinearGradient(left,0,right,0);
 ['#08090e','#150e16','#5f0b1b','#b70e24','#ee2633'].forEach((col,i)=>g.addColorStop(i/4,col));
 return g;
}


// Mounted poster panels: picture plane shares the same isometric projection as the counter.
const posterCache=new Map();
const WAR_MINI='JygjKSkjKSkkJygiKysmLy8oMzIqLzAoKislLS0nMzMsOzoxOjoyNzYuMjIsMDAqMDAqLy8pLy8oLS4oLS4oLzAqLzApLy8pLzAqMTErMjIrMzQtMzQtMzQsMzQsNTUtNDUuODgwPDszPDwyPT0zQEA1QkA0QD80R0M5RkU4TUo+U00/WFFCVFBBVlJCV1FCU1BCVFBCV1JDXFZGXlZGfWxVWVJETUk+RUQ6Q0M5Q0M6REI4SEQ6TUg7Uks/T0g8T0k+TUg7TUg8S0c7UEk9UEo8Vk0+VUs8cFpDaVhDYlVDaVhFc2FLgGdPfmdPe2VOfWdReWVRdmVReWhSfGhTg2xWh3BYkHZcn39knX9goH9hu5FtpYRmn35hlXldlHZclnldmHpeooBin39ioX9jnHxhpIFkmXheoH5jnHtgmXhfcVpGZ1NCbFdFdFtHeV5JKSkjKSokKiolKiokLCwmKislKiwmKislLCwmLS0mLC0mLy8oNDMtPDsxNDQtNTYuLzApLCwnKismKSolKismLCwnLC0nLS0nLy8oLi4oLy8pMTEqMzMqMzQsNTUuODctODgvOTkwOzsyPT0yPz4yPz0zQD8zPz4yQD80QUA1QEA2QUE1RkM4RUQ3R0U4Skc6T0s+UE0/V1FDV1JDVFBCVVFDV1JESEY6SUY7Q0I4QkE3Q0E3REE2SkU6SUU5TEY5T0g8TUc6Tkc7Tkg7Tkc7UUo8U0w+X1E/Y1RBZ1dEd2BIc19HgmVLhmlMlXJSj25RfWZQd2RPfmlThWtViW9WinBXjnNZkHVbknZcmHtfmnpemHlcmnpemnpem3xeo4FitYtnxJZtwJJsrodmooBjjm9XfGJMhGdRknNalHNadVxHY08+W0o7VEY4Wko6aFRCJiciJiYhJyciJiYhJSYhJichJyciKSkjKy0mLS0nLy8pNTQsLS4nKywmKywmLS4nLCwmLS0nLS0nKywmKywmKiskKyskLCwmLS0nLC0nLS8nLy8pMDApMjMqMzQsNzctOTguOjovPTswQDwxQD0yPDwwPD0yPT0zPDwyPDsyOzwzPTwzPz81Pz80Q0E2QkE2SEY4Tko8VFBAVlJDVVFCREQ4QkM3Q0I3QkE1QkI3QUA2Q0A2RkM1S0U5Tkg7UEk7UUo6UEk8UUk7Uko7T0g6U0s9Uko6Ukk5WU49YVFAeV9FkWtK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nWxHnmxGpm1GpW9MmGxJUT8vQTYqRDovQDYrPjQpQDQqQjYrWEQzWkUzcFM7n25NlGhKnm9Ol3FUo3dYnnVXnndYl3RWmHVam3dbnnxgVUIzl3VaJychJyYgJiUfJiUfJicgKCchKSkiKikjKiojKigjKSchKSgiKSgjKSoiKykjKikjLCslLSwlLCslLSwkLSwmLSslLS0mLSslLS0mLCslLCslKyskKiokKyskKyojKyokKiojLy4nMTAnMTAoMzMrNjQrODcsOzgtPDovPzsvQj0xQjwxQz8yQz8yRkM0SkQ3TUc4RUI0SEQ1V0w7TUY2VEs6X1E/cl1HblxFalpHaVpHZ1pHaVtIaFtIa1xJalxKY1dGSEI3RkA0RT8zQj0xTEQ2YVNBZFVDV0s6ZFNAWEo5aldDdV9Hh2dLimlPkm1Ok21PlmtMl2xLl21Ln3BNpXJOp3ROq3NNrXpSX0o2SDsuRTgsRDcrTj0uTj0vVEIyaU02h2FHcFI8kGxQiWhPjWxSmXVZlnRaknJXmHdblHJWnHldnnpdLiUcl3VZm3lfKSgiKCggKCghKCchKCciKSkjKiojKiojKyokKyojKSgjKCgiKSgiKikjKiojLCslLSwlLS0mLi0lLywmLiwnLi4mLiwlLi0nLiwmLi0lLCwjLCskLS0lLCslLCslLCskLi4mMDAnMzIpNTMqNTQqOjcsPzovPjsvQTwwQz8yQz8yRkAzREE0RkI1SkY3TUc4Tkg5PzswPDswQD4xRkI0TEY4UUo6WU8+W1FAaVpFbFxIcV9Jbl9LbV9LcmJMcV9KYFVDR0M4REEzSkM2UEg6WE08cmBLcl9Mc2JOfWZQgWhRgGdPi21Ti21TjXBTjW5SlHFTlHFSlXBQnHRTnnRTonZRc1U9kmhFZEo3W0UyUT4vUz0tV0AxcE84bFA6b1I6n3VUk21PoHpal3NUl3VYon1eo39gn3tdmXhbjHJXaVdGim5UiG1VIh4WoX1dnXtfKCcgJyYgJyYhKSghKCghKikiKiojKikiKyoiKSgiKikiKikjKykkKyojKyskLi0lLi0lLSskLS0lLi0lLy0lLi0lLi0mLywlLy0lLy0kMS8nLy0lLy4mMC8mMjAoMTEoMzIpNjMqODYqOTYsOzcsPjouQTwxQDwwQz4xQz4xRT8zRkE0RUE0R0M2R0M2Qj4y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HBgPGxgQHhsSHhsTHhoRIR0VHxoRHxoSIR0UIBsTHxwUHhsUIBsUHRkSHhoQHBkRHxoRHxsSHhsRJSAXKCIYKyQZLCQZMiccJyEXLSQZFxQPKiEVKiIYKSEWMCgbLyUaLCUZJyQaKiQbOjEkMSoeMiofLiccNy8jNCshLikeKSYdPTMoMCogKSUdPjcpMishJiMaJyIYLSYdLCUaJh4VHBgRKCEYIRwWOCshSTwvJyEZODAlJx8YHRoTclY7glUzMyUZIx4VJSAYNy8iJB8ZMyofHBgRHhsUIR4WIh4XIR0XIx4XMi4mMCsiOzIpRT01KyceIx4VIx4XGRcPMSYbFBMNGhgPGBYPGhYOExELHxkONiobQDMmYU88NSkiKyAaGxgQGhYPGBUOHxwUHhoRHxoSHhoSHhsTIR0VIRwUIh0UIh4VIBsSHRoQHhkRIRsTHRkQHRoRHhkQIRwUHBgPHhsUIBsTHhkRHRgQIRwSJSAWHRkRIRwTGBUOIBkQIRsSIx0TJiAWJiAWKCAVLCIXLiUaJx8UIBsSEhAMHBoRLSUbJiEWKSMYJyIYOSwfKyQbKyUcNSwiMCoeTEEzMyshKyMbOS8jHBoSQDUpQDElFRQNDw4INCofIBsTIBsUKiMaHBoRIx0WIxwUHBkSHRgROC4jMCUeSjsuNiohMywhHhwTQzYqIhwUIBoSJSAYJiAZNCsdKiAXQjQnPzMnHRoSKiQaGRcRIh0WIh4XIiAZJSEaKiQeMy0mJB8YKyUcIh0XJCAYJiEXJiAWHhkRIRwUIBkQOCseNykdHBgOFREMGxcOHBcPLCMbV0c4KB8XJB0UHBgRGxcQHBgQHhsSIB0VHhsTHxsSHBgPHhoSIRsSHxoQGBQNGBQMFxMMFhIKHRkRFxQMFhMMFRMNFhMMGxcRHBgRHBcQGxcRJB8XIBoRIBsSHRkQGRQNHhkQIx0SIhsQHhgPJR4UHxoRIBkRJB4TJyAWJR8VHxsSOCoaKCMZMyoeOTAlKSQcOTEnOTImPDMnKCMaMCogJh4VSzwsQDUmQTUoPzQkKCEbFxQNDg0IERAMGxkRIBsTIhwVLCQZSTorJyMZKyQdFxQOFxQNJyIZJR0WKyQcOC0lNiogMyMZGBYOFhIMOzQnHxsTFBEKHRkSIh4VLiMXPC8hOS4iKyUaHRgRJiEYJCAXJyIcJyMcWlRLLCcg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';
function miniatureCard(c,x,y,w,h,suit,rank,angle=0){c.save();c.translate(x,y);c.rotate(angle);f(c,-w/2+2,-h/2+3,w,h,'#090d0d88');f(c,-w/2,-h/2,w,h,'#f0e4c8');c.strokeStyle='#b4a47c';c.lineWidth=1;c.strokeRect(-w/2+.5,-h/2+.5,w-1,h-1);let color=suit==='♥'||suit==='♦'?'#94333b':'#212b28';text(c,rank,-w/2+5,-h/2+8,11,color,'left');text(c,suit,0,1,Math.floor(w*.67),color);c.restore()}
function posterArt(title){if(posterCache.has(title))return posterCache.get(title);let art=document.createElement('canvas');art.width=224;art.height=108;let c=art.getContext('2d'),a='#d9bd82',ink='#e9dfc5';c.imageSmoothingEnabled=false;
let gradient=(one,two)=>{let g=c.createLinearGradient(0,0,224,108);g.addColorStop(0,one);g.addColorStop(1,two);c.fillStyle=g;c.fillRect(0,0,224,108)};
function titleText(t,x,y,size,color=ink,font='900',family='Georgia,serif'){c.font=font+' '+size+'px '+family;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#0b1210c9';const limit=2*Math.min(x-11,213-x);c.fillText(t,x+2,y+3,limit);c.fillStyle=color;c.fillText(t,x,y,limit)}
function bar(y,color=a){line(c,[12,y],[212,y],color,1.6)}
if(title==='WAR'){let pic=document.createElement('canvas');pic.width=112;pic.height=48;let p=pic.getContext('2d'),data=p.createImageData(112,48),bytes=atob(WAR_MINI);for(let i=0,j=0;i<data.data.length;i+=4){data.data[i]=bytes.charCodeAt(j++);data.data[i+1]=bytes.charCodeAt(j++);data.data[i+2]=bytes.charCodeAt(j++);data.data[i+3]=255}p.putImageData(data,0,0);c.drawImage(pic,0,0,224,108);f(c,0,0,224,108,'#191a1280');let glyphs=[[[0,0],[15,0],[20,38],[27,15],[37,15],[44,38],[49,0],[64,0],[53,61],[39,61],[32,37],[25,61],[11,61]],[[0,61],[14,0],[36,0],[50,61],[34,61],[31,48],[18,48],[15,61]],[[0,0],[36,0],[47,8],[47,27],[35,35],[49,61],[32,61],[20,39],[16,39],[16,61],[0,61]]];for(let [i,xx] of [25,91,145].entries()){let pts=glyphs[i].map(([gx,gy])=>[gx+xx,gy+13]);pixelPoly(c,pts.map(([gx,gy])=>[gx+2,gy+3]),'#1d1c16');pixelPoly(c,pts,'#e4d4aa')}pixelPoly(c,[[112,32],[117,46],[107,46]],'#38342a');f(c,161,24,16,13,'#38342a');f(c,35,31,7,5,'#38342a');ellipse(c,73,52,4,4,'#38342a');text(c,'TACTICAL WARFARE',112,88,14,'#efe3c2');bar(99,'#b9aa80');for(let i=0;i<4;i++)ellipse(c,17+i*9,12,1.2,1.2,'#d0ba83')}
else if(title==='BLACK OR RED'){f(c,0,0,224,108,blackRed(c,0,224));miniatureCard(c,34,56,37,58,'♠','A',-.20);miniatureCard(c,190,56,37,58,'♥','A',.20);titleText('BLACK',112,29,29,'#f3e3bf','800');titleText('OR',112,54,15,'#d8a86d','700');titleText('RED',112,78,33,'#fff0d0','800');bar(100)}
else if(title==='DAI DI'){gradient('#063927','#12825c');for(let i=0;i<4;i++)miniatureCard(c,30+i*12,59-i*2,27,40,['♦','♣','♥','♠'][i],['3','4','5','6'][i],-.32+i*.16);titleText('BIG TWO',147,38,23,'#d7f1dc','900','Arial,sans-serif');titleText('Dai Di',147,71,21,'#dfc385');bar(96,'#bb8754')}
else if(title==='BAN LUCK'){gradient('#80100f','#d13022');for(let i=0;i<3;i++){let cx=12+i*8;line(c,[cx,0],[cx,15],'#e2be75');ellipse(c,cx,15,4,6,'#d44d40','#f6d69a');line(c,[cx,20],[cx,23],'#f5c66e',2)}miniatureCard(c,31,69,30,44,'♥','A',-.25);miniatureCard(c,193,69,30,44,'♦','K',.25);titleText('CHINESE BLACKJACK',112,30,14,'#f9dda1');titleText('Ban Luck (21)',112,64,14,'#fff0ce','900','Arial,sans-serif');bar(101)}
else if(title==='IN-BETWEEN'){gradient('#121216','#3b3431');miniatureCard(c,30,62,33,46,'♣','3',-.06);miniatureCard(c,194,62,33,46,'♥','K',.06);titleText('ACEY-DEUCEY',112,24,19,'#ffe1a4');poly(c,[[112,39],[131,54],[112,69],[93,54]],'#bc2a22','#ffb632',2);text(c,'?',112,54,20,'#ffe1a4');titleText('In-Between',112,84,18,'#ffd58a','900','Arial Narrow,Arial,sans-serif');bar(99,'#fb9f1f')}
else if(title==='CAPITALISM'){gradient('#102031','#456278');for(let i=0;i<7;i++){let x=12+i*29,h=20+((i*17)%24);f(c,x,68-h,23,h,i%2?'#244a50':'#162e36');for(let yy=70-h;yy<62;yy+=9)for(let xx=x+4;xx<x+20;xx+=6)f(c,xx,yy,2,4,'#d7bc72')}line(c,[8,63],[213,63],'#c5a866',1);titleText('CAPITALISM',112,84,26,'#e9d9a9','800','Arial Narrow,Arial,sans-serif');text(c,'THE EXCHANGE',112,16,10,'#d4e0ea')}
else if(title==='GENERAL SHOP'){gradient('#1d3e34','#487764');f(c,94,14,36,29,'#bf6460');f(c,90,12,44,8,'#d68a79');f(c,110,13,5,31,'#eed196');titleText('GENERAL SHOP',112,62,23,'#f4db9e');text(c,'MIRA · GIFTS   /   TEDDY · CLOTHING',112,88,10,'#f1d7a2')}else if(title==='CLOTHING'){gradient('#1d3e34','#487764');pixelPoly(c,[[94,14],[104,9],[112,14],[120,9],[130,14],[145,28],[136,37],[127,29],[127,47],[97,47],[97,29],[88,37],[79,28]],'#d1bf94');titleText('CLOTHING',112,65,26,'#f4db9e');text(c,'TEDDY · ESSENTIALS',112,88,13,'#f1d7a2')}else{gradient('#1d3e34','#487764');titleText(title,112,54,25,'#f4db9e')}
c.strokeStyle='#e8c78f';c.lineWidth=3;c.strokeRect(3,3,218,102);c.strokeStyle='#c39f5a';c.lineWidth=.8;c.strokeRect(8,7,208,94);posterCache.set(title,art);return art}
function pGift(c,x,y){poly(c,[[x,y],[x-17,y-11],[x-23,y-4],[x-10,y+4]],'#edce84','#9b7240');poly(c,[[x,y],[x+17,y-11],[x+23,y-4],[x+10,y+4]],'#edce84','#9b7240')}
const flight={count:9,rise:10,run:.53};



// Pixel helper used for miniature game signage.

function pixelPoly(c,pts,col){c.fillStyle=col;let lo=Math.floor(Math.min(...pts.map(p=>p[1]))),hi=Math.ceil(Math.max(...pts.map(p=>p[1])));for(let yy=lo;yy<hi;yy++){let yy2=yy+.5,xs=[];for(let i=0,j=pts.length-1;i<pts.length;j=i++){let a=pts[i],b=pts[j];if((a[1]>yy2)!==(b[1]>yy2))xs.push(a[0]+(yy2-a[1])*(b[0]-a[0])/(b[1]-a[1]))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){let left=Math.ceil(xs[i]-.5),right=Math.floor(xs[i+1]-.5);if(right>=left)c.fillRect(left,yy,right-left+1,1)}}}

function label(c,t,sx,sy,active=false){c.font='600 10px system-ui';let w=c.measureText(t).width+14;f(c,sx-w/2,sy-8,w,16,active?'#1c473b':'#192720e8');c.strokeStyle=active?'#d9bd7b':'#7a886b';c.lineWidth=.7;c.strokeRect(sx-w/2,sy-8,w,16);text(c,t,sx,sy,10,active?'#f0dbab':'#e3e5d4');return w}
// Image-based rendering. Each game texture is a cropped and integrated animation strip,
// not a distributed source asset pack. The same slot IDs can later address licensed full-pack textures.
const spriteImages=new Map();let spritesReady=false;
// Eight angles per row. Both builds share the same head centre after pose correction.
SPRITE_TEXTURES.headwearAtlas=new URL('headwear.png?v=201',document.currentScript.src).href;
SPRITE_TEXTURES.jewelry=new URL('accessories.png?v=202',document.currentScript.src).href;
for(const build of ['broad','slim'])SPRITE_TEXTURES[build+'/bag-harvest']=new URL('harvest-'+build+'.png?v=202',document.currentScript.src).href;
const glasses=['face-classic','face-silver','face-aviator','face-midnight','face-cyber','face-monocle'];
const hatRows=['cap-black','cap-white','cap-red','cap-navy','hat-army'];
function drawHeadgear(c,look,build,row,hx,hy){
 const atlas=spriteImages.get(look.headwear==='hale-camo'?'hale-hat':'headwearAtlas');
 if(!atlas)return;
 const y=hy-(build==='slim'?23:22);
 const hat=look.headwear==='hale-camo'?4:hatRows.indexOf(look.headwear);
 const layer=i=>c.drawImage(atlas,row*72,i*72,72,72,hx-18,y,36,36);
 if(hat>=0)layer(hat);
 if(look.headset==='headset')layer(5);
}
// Replace only the four seated frames before shop variants are generated.
const seatLayers={"broad": ["bag-backpack", "bag-satchel", "body-deep", "body-light", "bottom-denim", "bottom-pants", "bottom-shorts-tone", "bottom-shorts", "face-glasses", "face-shades", "guest-white-bottom", "guest-white-shoes", "guest-white-top", "hair-ash", "hair-auburn", "hair-short", "hair-spiky", "head-cap", "head-gold", "head-navy", "held-deck", "held-flowers", "held-present", "held-teddy", "held-tote", "npc-suit", "shoes-normal", "shoes-red", "shoes-slippers-tone", "shoes-slippers", "shoes-teal", "top-blue", "top-gold", "top-olive", "top-teal", "top-violet", "top-white", "top-wine", "wrist-silver", "wrist-watch", "bag-harvest"], "slim": ["accessory-apron", "accessory-emerald", "bag-backpack", "bag-satchel", "body-brown", "body-light", "bottom-black", "bottom-denim", "face-glasses", "face-shades", "hair-brunette", "hair-copper", "hair-pony", "hair-short", "held-cup", "held-deck", "held-flowers", "held-present", "held-teddy", "held-tote", "shoes-brown", "shoes-normal", "shoes-slippers-tone", "shoes-slippers", "top-indigo", "top-rose", "top-singlet-tone", "top-singlet", "top-teal", "top-white", "top-wine", "wrist-silver", "wrist-watch", "bag-harvest"]};
for(const build of Object.keys(seatLayers)){
 const url=new URL('sit-'+build+'.png?v=1',document.currentScript.src);
 SPRITE_TEXTURES['sit-'+build]=url.href;
}
const seatSprites=new Map();
function applySeatFrames(){
 for(const [build,layers] of Object.entries(seatLayers)){
  const atlas=spriteImages.get('sit-'+build);
  if(!atlas)continue;
  layers.forEach((name,i)=>{
   seatSprites.set(build+'/'+name,{img:atlas,x:i%10*288,y:Math.floor(i/10)*800});
  });
  for(const row of OVERLAY_ANCHORS[build]){
   for(let f=12;f<16;f++)row[f][1]-=3;
  }
 }
}
function seatedSheet(key){
 const tile=seatSprites.get(key);
 if(!tile)return null;
 if(!tile.sheet){
  const sheet=document.createElement('canvas');
  sheet.width=288;sheet.height=800;
  sheet.getContext('2d').drawImage(tile.img,tile.x,tile.y,288,800,0,0,288,800);
  tile.sheet=sheet;
 }
 return tile.sheet;
}
async function initSprites(){
 await Promise.all(Object.entries(SPRITE_TEXTURES).map(([k,src])=>new Promise((res,rej)=>{
  const im=new Image();
  im.onload=()=>{spriteImages.set(k,im);res()};
  im.onerror=()=>k.startsWith('sit-')?res():rej(new Error('Unable to load sprite '+k));
  im.src=src;
 })));
 applySeatFrames();
 spriteImages.set('broad/hale-uniform',await window.PUAvatarCosmetics.variant('broad','hale-uniform',k=>spriteImages.get(k),OVERLAY_ANCHORS));
 spriteImages.set('hale-hat',window.PUAvatarCosmetics.camoHat(spriteImages.get('headwearAtlas')));
 await Promise.all(CATALOG.filter(i=>i.art?.kind==='sheet').flatMap(i=>['broad','slim'].map(async build=>{
  const key=build+'/'+i.id;
  const im=await window.PUAvatarCosmetics.variant(build,i.id,k=>spriteImages.get(k),OVERLAY_ANCHORS);
  if(im)spriteImages.set(key,im);
  if(spriteImages.has('sit-'+build)){
   const alt=await window.PUAvatarCosmetics.variant(build,i.id,seatedSheet,OVERLAY_ANCHORS,true);
   if(alt)seatSprites.set(key,{img:alt,x:0,y:0});
  }
 })));
 spritesReady=true;
}
const spriteClips={idle:{offset:0,frames:4,fps:6},walk:{offset:4,frames:8,fps:10},sit:{offset:12,frames:4,fps:5},talk:{offset:16,frames:4,fps:6},wave:{offset:20,frames:6,fps:10}};
const spriteRows={s:0,sw:1,w:2,nw:3,n:4,ne:5,e:6,se:7};
function visibleHeld(look,defaultDeck=false){const held=look.held||(defaultDeck?'held-deck':'');return held==='held-deck'&&look.bag?'':held}
function playerArt(){return identity.mode!=='player'?{build:'broad',look:{...defaults.broad,top:'guest-white-top',bottom:'guest-white-bottom',shoes:'guest-white-shoes',held:''}}:{build:state.build,look:{...state.looks[state.build],held:state.looks[state.build].held||'held-deck'}}}
function guestPrompt(message){openDialog('Join Fifty 2','Player access',playerArt());const body=$('#dialogBody');body.append(el('p',message),el('small','Guests can explore, sit and speak with attendants. An account is needed to play and personalise your character.'));action(body,'Sign in / Create account',()=>{dlg.close();window.PUEntrance?.openAuth()},'primary')}

function artFor(n){return n.art||npcStyle[n.id]||playerArt()}
const OVERLAY_ANCHORS={"hand":[[[26,36],[26,35.5],[26,35],[26,35.5],[26.5,34],[26,34.5],[25.5,35.5],[26.5,36.5],[26.5,37.5],[26.5,36.5],[25.5,35.5],[26,34.5],[29.5,44.5],[29,44.5],[29,44.5],[29,44.5],[28.5,34.5],[27,33.5],[28,34],[28.5,35.5],[22.5,20],[21,21],[21,21],[22.5,19.5],[24.5,21],[24.5,20]],[[27,34],[27,33.5],[27,33.5],[27,33.5],null,[27.5,32],[26.5,34],[25.5,34],[25,34.5],[25.5,34],[26.5,34],[27.5,32],[26.5,43.5],[26,43.5],[26,43.5],[26,43.5],[25.5,33.5],[24,31],[25,32.5],[26,33.5],[24.5,16.5],[23.5,16],[23.5,16],[25,16],[26,17.5],[26,18]],[null,null,null,null,[34,32.5],null,null,[27.5,32],[27.5,32.5],[27.5,32],null,null,[26,40.5],[26,40.5],[26,40.5],[26,40.5],[25.5,30.5],[24.5,28],[25,29],[26,30.5],[30.5,14.5],[30.5,14],[30.5,14],[31,14.5],[31,15.5],[30.5,15.5]],[null,null,[35.5,33],null,[37,34],[37,34.5],[36,34],null,null,null,[36,34],[37,34.5],null,null,null,null,null,[28.5,26],null,null,[37,16],[38,16.5],[38.5,15.5],[37.5,16],[36.5,17.5],[36.5,17]],[[37,36.5],[37,35.5],[37,35.5],null,[36.5,36.5],[37,36.5],[37.5,35],[37,34.5],[36,34.5],[37,34.5],[37.5,35],[37,36.5],null,null,[35.5,41],null,null,null,null,null,[40.5,19],[42,20],[42,20],[40.5,19.5],[38.5,19.5],[38.5,20]],[[36,37.5],[36,37.5],[36,36.5],[36,37.5],[34,38.5],[34.5,37.5],[36.5,38.5],[38,35.5],[38.5,35],[38,35.5],[36.5,38.5],[35,37.5],[37.5,40],null,[37,43],null,[38.5,29.5],[39.5,29],[38.5,30.5],[38.5,32],[38.5,22.5],[39.5,24],[39.5,24],[38.5,23],[37,23],[37,22.5]],[[32,38],[32,37.5],[32.5,37.5],[32,37.5],[30,37.5],[29.5,37.5],[32,38],[34.5,37.5],[36,37.5],[34.5,37.5],[33,37.5],[30,37.5],[37,43],[36.5,44],[37,44],[37,43.5],[37.5,33.5],[38.5,32],[38,33],[37,34],[33,24.5],[32.5,25.5],[32.5,25.5],[32,24],[32,23],[32.5,23.5]],[[28,37.5],[28,37.5],[28,36.5],[28,37],[26.5,36.5],[26.5,36.5],[27.5,37.5],[30,37.5],[31,38.5],[30,37.5],[27.5,37.5],[26.5,36.5],[33.5,45],[34,44.5],[33.5,44.5],[34,44.5],[34,35],[34,33.5],[34,34.5],[34,35],[26,23],[25,24.5],[24.5,24.5],[25.5,22.5],[27,22],[27,22]]],"broad":[[[32,22],[32,22],[32,21],[32,22],[32,23],[32,23],[32,22],[32,23],[32,23],[32,23],[32,22],[32,23],[32,32],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22]],[[32,22],[32,22],[32,21],[32,22],[32,23],[32,22],[32,22],[32,22],[32,23],[32,22],[32,22],[32,22],[32,32],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22]],[[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,22],[32,22],[32,23],[32,22],[32,22],[32,22],[32,32],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,21],[32,20],[32,20],[32,21],[32,22],[32,22]],[[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,21],[32,22],[32,31],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,21],[32,21],[32,22],[32,22],[32,22],[32,22]],[[32,22],[32,21],[32,21],[32,22],[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,21],[32,22],[32,31],[32,31],[32,30],[32,31],[32,22],[32,22],[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,22],[32,22]],[[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,21],[32,22],[32,22],[32,22],[32,21],[32,22],[32,31],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,21],[32,21],[32,21],[32,22],[32,22],[32,21]],[[32,22],[32,22],[32,21],[32,22],[32,23],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,22],[32,32],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,21],[32,21],[32,21],[32,22],[32,22],[32,21]],[[32,22],[32,22],[32,21],[32,22],[32,23],[32,22],[32,22],[32,22],[32,23],[32,22],[32,22],[32,22],[32,32],[32,31],[32,31],[32,31],[32,22],[32,22],[32,22],[32,22],[32,21],[32,21],[32,22],[32,22],[32,22],[32,22]]],"slim":[[[32,23],[32,23],[32,22],[32,23],[32,24],[32,23],[32,23],[32,23],[32,24],[32,23],[32,23],[32,23],[32,32],[32,32],[32,32],[32,32],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23]],[[32,23],[32,23],[32,22],[32,23],[32,24],[32,23],[32,23],[32,23],[32,24],[32,23],[32,23],[32,23],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23]],[[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,22],[32,21],[32,21],[32,21],[32,23],[32,23]],[[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,22],[32,23],[32,23],[32,23],[32,22],[32,23],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,23]],[[32,23],[32,22],[32,22],[32,23],[32,23],[32,22],[32,22],[32,22],[32,23],[32,22],[32,22],[32,22],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,22]],[[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,22],[32,23],[32,23],[32,23],[32,22],[32,23],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,22],[32,22],[32,22],[32,23],[32,23],[32,22]],[[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,23],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,22],[32,22],[32,22],[32,23],[32,23],[32,22]],[[32,23],[32,23],[32,22],[32,23],[32,24],[32,23],[32,23],[32,23],[32,24],[32,23],[32,23],[32,23],[32,32],[32,32],[32,31],[32,32],[32,23],[32,23],[32,23],[32,23],[32,22],[32,22],[32,23],[32,23],[32,23],[32,23]]]};
function auraFX(c,id,x,y,scale=1){if(!id)return;if(window.PUAvatarCosmetics.aura(c,id,x,y,scale,now,matchMedia('(prefers-reduced-motion: reduce)').matches))return;const gold=id==='aura-gold',col=gold?'#f3d58b':'#80e5c8';let time=matchMedia('(prefers-reduced-motion: reduce)').matches?0:now*.001;c.save();c.translate(x,y);c.strokeStyle=col;c.globalAlpha=.7;c.lineWidth=1.5*scale;ellipse(c,0,1,20*scale,9*scale,null,col);c.globalAlpha=.25;ellipse(c,0,0,26*scale,12*scale,null,col);for(let i=0;i<5;i++){let a=time*.7+i*Math.PI*2/5;c.globalAlpha=.7;let xx=Math.cos(a)*22*scale,yy=Math.sin(a)*10*scale-((i%2)*14+3)*scale;c.fillStyle=col;c.fillRect(Math.round(xx),Math.round(yy),2*scale,2*scale)}c.restore()}
function avatar(c,sx,sy,art,walking=false,sitting=false,facing='se',scale=1.9,phase=0,act='idle'){
 if(!spritesReady)return;let anim=sitting?'sit':walking?'walk':act;let clip=spriteClips[anim]||spriteClips.idle,frame=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.floor((now+phase)*clip.fps/1000)%clip.frames;
 let build=art.build||'broad',look=art.look||defaults[build],row=spriteRows[facing]??7,fr=clip.offset+frame;
 if(look.aura&&!sitting)auraFX(c,look.aura,sx,sy,scale/1.88);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';let x=sx-32*scale,y=sy-46*scale;
 c.translate(x,y);c.scale(scale,scale);
 const sw=CELL.w*CELL.res,sh=CELL.h*CELL.res;
 const [hx,hy]=OVERLAY_ANCHORS[build][row][fr];
 const face=view3?.portrait(build,look,row,art.creator);
 for(let slot of ['body','shoes','bottom','top','accessory','bag','hair','headwear','face','wrist','held']){let id=slot==='held'?visibleHeld(look):look[slot];if(!id)continue;if(look.body && look.body!=='body-light' && spriteImages.has(build+'/'+id+'-tone'))id+='-tone';const tile=sitting&&seatSprites.get(build+'/'+id);
  if(face&&slot==='hair'){c.drawImage(face,hx-16,hy-19,32,32);continue}
  if(face&&slot==='body'){
   const cut=hy+4,offset=(cut-CELL.y)*CELL.res;
   c.drawImage(tile?tile.img:spriteImages.get(build+'/'+id),tile?tile.x+frame*sw:fr*sw,(tile?tile.y:0)+row*sh+offset,sw,sh-offset,CELL.x,cut,CELL.w,CELL.h-offset/CELL.res);
   continue
  }
  if(tile){c.drawImage(tile.img,tile.x+frame*sw,tile.y+row*sh,sw,sh,CELL.x,CELL.y,CELL.w,CELL.h);continue}
  let im=spriteImages.get(build+'/'+id);if(im)c.drawImage(im,fr*sw,row*sh,sw,sh,CELL.x,CELL.y,CELL.w,CELL.h)}
 const layer=i=>c.drawImage(spriteImages.get('jewelry'),72*row,72*i,72,72,hx-18,hy-(build==='slim'?23:22),36,36);
 if(look.necklace==='chain-necklace')layer(6);
 const style=glasses.indexOf(look.face);
 if(style>=0&&[0,1,2,6,7].includes(row))layer(style);
 drawHeadgear(c,look,build,row,hx,hy);
 c.restore()
}
function openWelcome(n){
 openDialog(n.name,'Welcome to Fifty 2',n);playerDialogNPC=n;let body=$('#dialogBody');
 body.append(el('p','Welcome! Fifty 2 is a collection of card games and strategy worlds — familiar cards, unfamiliar ways to play. You do not need to know poker to begin.'));
 let guide=el('div','','room-note');guide.append(el('b','Strategy, not gambling.'),el('p','There is no real-money wagering here. Play for the challenge, wins, losses and the experience of learning different games.'));body.append(guide);
 body.append(el('h3','Find your first game'),el('p','I can take you to a game host or to Nine Down, the mint or violet arcade terminal. You have one minute to clear the panels.'));
 let list=el('div','','welcomeGames');
 for(let [id,desc] of [['war','Read, bluff and outthink your opponent.'],['bor','Control territory and manage resources.'],['big-two','Classic Big Two: empty your hand first.'],['ban-luck','Approach 21 without going over.'],['in-between','Predict the next card between two others.'],['capitalism','Company strategy · Coming soon']]){
  let host=npcs.find(x=>x.id===id),btn=el('button','','welcomeGame');btn.type='button';btn.append(el('strong',host.title),el('small',desc));btn.onclick=()=>{dlg.close();goNPC(host)};list.append(btn)
 }
 for(const o of [...nineCabinets].reverse()){
  const quick=el('button','','welcomeGame');quick.type='button';
  quick.append(el('strong',o.name),el('small','60 seconds · Stand on the lit spot to play or queue.'));
  quick.onclick=()=>{dlg.close();goNine(o)};list.prepend(quick);
 }
 body.append(list,el('h3','Make the plaza your own'),el('p','Find Mira and Teddy at their shared General Shop, try on outfits, and showcase demo trophies along the hall. Visit the Community office to prepare feedback. Visitors and plaza speech are simulated locally. Your PU Credits wallet is linked to your account. Tap a visitor to see where to buy their outfit. To meet real players, open the live Lounge or a game room.'));
 let actions=el('div','','actions');body.append(actions);action(actions,'Walk to The Retreat',()=>{dlg.close();goRetreat()});action(actions,'Explore the plaza',()=>dlg.close(),'primary');link(actions,'Enter live Lounge','lounge/index.html');link(actions,'Open game directory','gateway.html#universes');
}

// Rendering receives the established model. No duplicate account or presence loop.
let view3,lastDraw3=-Infinity
const held3=new Set()
function resize(){vw=world.clientWidth;vh=world.clientHeight;view3?.resize()}
function fitMap(){view3?.overview(!view3.map)}
function centerPlayer(){
 follow=true
 const zone=tiles.get(key(Math.floor(player.x),Math.floor(player.y)))
 view3?.focus(zone==="arrival"?Math.PI+.19:player.y>35?Math.PI+.54:player.y<9?-.54:0)
}
function changeZoom(ratio){view3?.scale(ratio)}
function clearMotion(){held3.clear();releaseStick()}
function controlsBusy(){return !!(stairWalk||document.hidden||document.body.classList.contains('pu-entry-active')||document.querySelector('dialog[open]')||window.NineDown?.active)}
const controls3={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]}
document.addEventListener('keydown',e=>{
 if(controlsBusy()||e.altKey||e.ctrlKey||e.metaKey||['INPUT','TEXTAREA','SELECT','IFRAME'].includes(e.target.tagName)||e.target.isContentEditable)return
 const k=e.key.toLowerCase()
 if(k==='e'){e.preventDefault();if(!e.repeat){clearMotion();interact()}return}
 if(!Object.hasOwn(controls3,k))return
 e.preventDefault();if(view3.map)view3.overview(false)
 held3.add(k);route=[];marker=null;arrival=null
 if(seatMotion)seatMotion.after=null
})
document.addEventListener('keyup',e=>held3.delete(e.key.toLowerCase()))
for(const ev of ['blur','pagehide'])window.addEventListener(ev,clearMotion)
document.addEventListener('visibilitychange',clearMotion)
document.addEventListener('focusin',e=>{if(e.target.closest('input,textarea,select,dialog,iframe'))clearMotion()})
function actor3(n,me=false,bot=false,pet=null){
 const time=me?now:simClock
 const localBot=!me&&!bot&&!n.remote&&!npcs.includes(n)
 const pose=n.id==='welcome'?bowAmount():bowPose(n.farewellStart,simClock)
 const sit=me?(seatMotion?(seatVisual(n).sit?seatMotion.seat:null):player.sit):n.sit
 return {n,bot,me,pet,sit,pose,art:bot?null:me?playerArt():artFor(n),
  name:me?identity.username:n.id==='welcome'?'Elias · Welcome':n.name,
  speaking:n.speech&&time<n.speechUntil?n.speech:'',
  smile:n.producer&&simClock<n.smileUntil,
  visible:!localBot||n.producer||visitorOpacity(n)>.18,
  elevation:((me?stairWalk?.z:n.stairZ)||0)/32,
  activate:me||bot?null:n.remote?()=>window.PUPhone.profile({peer_id:n.id}):localBot?()=>inspectBot(n):()=>goNPC(n)}
}
function frame3(dt,t){
 const pet=updatePet(stairWalk?{x:retreat.doorX,y:retreat.doorY,facing:'ne',walk:false}:player,currentPet(),dt,t)
 liveScene(dt,t)
 const people=[actor3(player,true,false,pet)]
 for(const n of npcs)people.push(actor3(n))
 for(const n of bots){
  const id=n.art?.look.pet
  people.push(actor3(n,false,false,id?visitorPet(n,id,dt,t):null))
 }
 if(producer)people.push(actor3(producer,false,false,visitorPet(producer,producer.art.look.pet,dt,t)))
 for(const n of livePlayers.values())people.push(actor3(n,false,false,n.pet3))
 for(const n of sweepBots)people.push(actor3(n,false,true))
 return {people,marker,stairs:!!stairWalk}
}
function render(t){
 now=t;const rawDt=(t-last)/1000,dt=Math.min(rawDt,.065);last=t
 if(!document.hidden&&!$('#retreat')?.open&&!window.NineDown?.active&&!document.body.classList.contains("pu-entry-active")){
  update(dt)
  if(rawDt>0 && !document.querySelector('dialog[open]'))frameRate=lastDraw3<0?0:frameRate===0?1/rawDt:.94*frameRate+.06/rawDt
  const model=frame3(dt,t)
  if(stairWalk || !document.querySelector('dialog[open]') || t-lastDraw3>350){
   try{view3.draw(model,dt,t,rawDt);lastDraw3=t}catch(error){clearMotion();window.plazaRecovery.show('render');console.error(error);return}
  }
  if(t-lastHUD>210){
   lastHUD=t;drawMiniMap()
   $('#crowdStatus').textContent=bots.length+' simulated · '+(frameRate?Math.round(frameRate)+' FPS':'Loading')
   $('#visibleStatus').textContent=livePlayers.size+(livePlayers.size===1?' other player online':' other players online')
  }
 }
 requestAnimationFrame(render)
}
function points3(){
 const points=[]
 for(const seat of seats)points.push({x:seat.x,z:seat.y,width:.82,depth:.86,height:1.32,activate:()=>goSeat(seat)})
 for(const o of objects){
  const activate=({retreat:goRetreat,sharedShop:goShop,officeDesk:()=>goNPC(npcs.find(n=>n.id==='community')),billboard:()=>goBillboard(o),capsule:()=>goCapsule(o),honor:()=>goHonor(o),nine:()=>goNine(o),booth:()=>goNPC(npcs.find(n=>n.id===o.id))})[o.type]
  if(!activate)continue
  const height=({retreat:4.8,billboard:4,honor:1.8,capsule:2.7,nine:2.6})[o.type]||5.3
  points.push({x:o.x+o.w/2,z:o.y+o.d/2,width:o.w,depth:o.d,height,base:o.type==='billboard'?2.6:0,activate})
 }
 return points
}
let lastHUD=0,frameRate=0;
const petPaths={valid,findPath,facingToward,project,rows:spriteRows};
const updatePet=window.PURobots.follower(petPaths);
function visitorPet(n,id,dt,t){
 if(!id){n.petFollow=null;return null}
 n.petFollow??=window.PURobots.follower(petPaths);
 return n.petFollow(n,id,dt,t)
}
function currentPet(){
 const pet=state.looks[state.build].pet;
 if(!pet||!isPlayerAccount())return null;
 const owned=state.inventory.find(i=>i.equipped==='pet'&&itemByKey.get(i.key)?.id===pet);
 if(owned&&Date.parse(owned.expires_at)>Date.now()+state.serverOffset)return pet;
 return null;
}
// Integer tile BFS, using typed arrays and a single traversal per route search.
const DIRS=[[1,0,'se'],[-1,0,'nw'],[0,1,'sw'],[0,-1,'ne']];
function searchFrom(sx,sy,targets){let start=sy*DIST_W+sx,queue=new Int32Array(DIST_W*DIST_H),prev=new Int32Array(DIST_W*DIST_H),depth=new Int16Array(DIST_W*DIST_H);prev.fill(-2);prev[start]=-1;queue[0]=start;let count=1,best=null,bestScore=Infinity;
 for(let i=0;i<count;i++){let id=queue[i],x=id%DIST_W,y=Math.floor(id/DIST_W),t=targets.get(id);if(t){let score=t.dist+depth[id]*.018;if(score<bestScore){best={...t,id};bestScore=score}if(targets.size===1)break}for(const [dx,dy] of DIRS){let nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=DIST_W||ny>=DIST_H||!valid(nx,ny))continue;let n=ny*DIST_W+nx;if(prev[n]===-2){prev[n]=id;depth[n]=depth[id]+1;queue[count++]=n}}}
 if(!best)return null;let path=[],id=best.id;while(prev[id]!==-1){path.push({x:id%DIST_W+.5,y:Math.floor(id/DIST_W)+.5});id=prev[id]}best.path=path.reverse();return best}
function findPath(tx,ty,source=player){tx=Math.floor(tx);ty=Math.floor(ty);let sx=Math.floor(source.x),sy=Math.floor(source.y);if(!valid(tx,ty)&&!(tx===sx&&ty===sy))return null;let result=searchFrom(sx,sy,new Map([[ty*DIST_W+tx,{xx:tx,yy:ty,dist:0}]]));return result?.path??null}
function nearestPath(x,y,r=2.4){let targets=new Map();for(let yy=Math.floor(y-r);yy<=Math.ceil(y+r);yy++)for(let xx=Math.floor(x-r);xx<=Math.ceil(x+r);xx++){let d=Math.hypot(xx+.5-x,yy+.5-y);if(d<=r&&valid(xx,yy))targets.set(yy*DIST_W+xx,{xx,yy,dist:d})}if(!targets.size)return null;return searchFrom(Math.floor(player.x),Math.floor(player.y),targets)}
// Approach seats from their open fronts; transition between the floor and the seat anchor.
let seatMotion=null;
function seatApproach(seat){
 // Fine-grained local routing threads through gaps between the coffee table and the couch,
 // while the district route uses its ordinary walkable grid.
 const step=.125,N=65,ox=Math.floor(seat.x)-4,oy=Math.floor(seat.y)-4,idx=(x,y)=>y*N+x;
 const near=objects.filter(o=>o.block!==false&&o.x<ox+8.2&&o.x+o.w>ox&&o.y<oy+8.2&&o.y+o.d>oy);
 const pvalid=(x,y)=>tiles.has(key(Math.floor(x),Math.floor(y)))&&!near.some(o=>x>o.x-.012&&x<o.x+o.w+.012&&y>o.y-.012&&y<o.y+o.d+.012)&&!npcs.some(n=>Math.hypot(n.x-x,n.y-y)<.28);
 const from=new Int32Array(N*N),dep=new Int16Array(N*N),q=new Int32Array(N*N);from.fill(-2);let count=0;
 for(let d of [.16,.20,.25,.30,.36,.44,.52])for(let lateral of [0,-.06,.06,-.12,.12]){let fx=seat.x+seat.dx*d+seat.dy*lateral,fy=seat.y+seat.dy*d+seat.dx*lateral,gx=Math.round((fx-ox)/step),gy=Math.round((fy-oy)/step),x=ox+gx*step,y=oy+gy*step,id=idx(gx,gy);if(pvalid(x,y)&&from[id]===-2&&Math.hypot(x-seat.x,y-seat.y)<.63){from[id]=-1;q[count++]=id}}
 if(!count)return null;let targets=new Map();
 for(let i=0;i<count;i++){let id=q[i],gx=id%N,gy=Math.floor(id/N),x=ox+gx*step,y=oy+gy*step;if(gx%8===4&&gy%8===4&&valid(Math.floor(x),Math.floor(y)))targets.set(Math.floor(y)*DIST_W+Math.floor(x),{xx:Math.floor(x),yy:Math.floor(y),dist:dep[id]*step+.12*Math.hypot(x-seat.x,y-seat.y),micro:id});
 if(dep[id]>37)continue;for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let nx=gx+dx,ny=gy+dy;if(nx<0||ny<0||nx>=N||ny>=N)continue;let k=idx(nx,ny);if(from[k]!==-2||!pvalid(ox+nx*step,oy+ny*step))continue;from[k]=id;dep[k]=dep[id]+1;q[count++]=k}}
 if(!targets.size)return null;let best=searchFrom(Math.floor(player.x),Math.floor(player.y),targets);if(!best)return null;let micro=[],id=best.micro;while(from[id]!==-1){id=from[id];micro.push({x:ox+(id%N)*step,y:oy+Math.floor(id/N)*step})}best.front=micro.length?micro[micro.length-1]:{x:best.xx+.5,y:best.yy+.5};best.exitPath=[{x:best.xx+.5,y:best.yy+.5},...micro.slice(0,-1)].reverse();if(!micro.length)best.exitPath=[];best.path.push(...micro);return best;
}
function stand(after=null){if(seatMotion){if(after){if(seatMotion.kind==='stand')seatMotion.after=after;else seatMotion.after=()=>stand(after)};return false}if(!player.sit){after?.();return true}let seat=player.sit;seatMotion={kind:'stand',seat,from:{x:player.x,y:player.y,z:seat.z-3},to:{...seat.front,z:0},t:0,duration:.38,after};player.sit=null;route=[];arrival=null;marker=null;player.facing=seat.face;return false}
function beginSit(seat,best){let exit={x:best.xx+.5,y:best.yy+.5};let finalSeat={...seat,exit,front:best.front,exitPath:best.exitPath};seatMotion={kind:'sit',seat:finalSeat,from:{x:player.x,y:player.y,z:0},to:{x:seat.x,y:seat.y,z:seat.z-3},t:0,duration:.38};player.facing=seat.face;player.walk=false}
function animateSeat(dt){if(!seatMotion)return false;let m=seatMotion;m.t=Math.min(1,m.t+Math.max(0,dt)/m.duration);let e=m.t*m.t*(3-2*m.t);player.x=m.from.x+(m.to.x-m.from.x)*e;player.y=m.from.y+(m.to.y-m.from.y)*e;player.walk=false;player.facing=m.seat.face;
 if(m.t>=1){seatMotion=null;if(m.kind==='sit'){player.sit=m.seat;notify('You are seated. Tap another spot to stand.');m.after?.()}else{player.sit=null;startRoute([...m.seat.exitPath],()=>{notify('You stood up.');m.after?.()})}}return true}
function seatVisual(n){
 const z=n===player?stairWalk?.z:n.remote?n.stairZ:undefined;
 if(z!=null)return{sit:false,z,depth:retreat.x+retreat.y+(retreat.w+retreat.d)*.5+.01+n.y*.001};
 if(n.remote&&n.sit)return{z:n.sit.z,sit:true,seat:n.sit,depth:n.sit.depth};if(n!==player)return{z:0,sit:!!n.sit};if(seatMotion){let m=seatMotion,e=m.t*m.t*(3-2*m.t),sit=m.kind==='sit'?m.t>.48:m.t<.52,base=m.from.z+(m.to.z-m.from.z)*e;return{z:base+(sit?3:0),sit,seat:m.seat,depth:m.kind==='sit'&&m.t>.34||m.kind==='stand'&&m.t<.66?m.seat.depth:null}}return n.sit?{z:n.sit.z,sit:true,seat:n.sit,depth:n.sit.depth}:{z:0,sit:false}}
function startRoute(path,cb){if(view3?.map)view3.overview(false);route=path;arrival=cb;marker=path.length?path[path.length-1]:null;if(path.length){if(view3?.map)view3.overview(false);else follow=true}else{arrival=null;cb?.()}}
function walkTo(x,y,cb=null,near=false){held3.clear();if(view3?.map)view3.overview(false);if(stairWalk)return false;releaseStick();if(seatMotion||player.sit){stand(()=>walkTo(x,y,cb,near));return true}let path=near?nearestPath(x,y)?.path:findPath(x,y);if(path===null||path===undefined){notify('That spot is blocked. Try an open walkway.');return false}startRoute(path,cb);return true}
function goNPC(n){$('#places').hidden=true;if(view3?.map)view3.overview(false);if(Math.hypot(player.x-n.x,player.y-n.y)<1.8&&!player.sit&&!seatMotion){route=[];marker=null;arrival=null;openNPC(n)}else walkTo(n.x,n.y,()=>openNPC(n),true)}
const landing=$('#retreatLanding');
let stairWalk=null;
function goRetreat(){
 if(stairWalk)return;
 $('#places').hidden=true;
 canvas.focus({preventScroll:true});
 walkTo(retreat.doorX,retreat.doorY,()=>{
  releaseStick();follow=true;
  stairWalk={step:0,dir:1,z:0,fromX:player.x,fromY:player.y};
  player.facing='ne';
  document.body.classList.add('on-stairs');
  $('.shell').inert=true;
 });
}
// Derive the same tread height for local and remote avatars without extra network messages.
function stairHeight(step){
 const i=Math.floor(step),p=step-i;
 const lift=clamp((p-.14)/.64,0,1);
 return Math.min(flight.count,i+lift*lift*(3-2*lift))*flight.rise;
}
function onFlight(x,y){
 return Math.abs(x-retreat.doorX)<.001 && y<retreat.doorY &&
        y>=retreat.y+retreat.d-(flight.count+.5)*flight.run-.01;
}
function heightAtY(y){
 const first=retreat.y+retreat.d-flight.run*.5;
 return stairHeight(y>first?(retreat.doorY-y)/(retreat.doorY-first):1+(first-y)/flight.run)
}
// Rise near each riser, then transfer weight as the foot lands on the tread.
function climb(dt){
 const a=stairWalk,lastStep=flight.count+1;
 if(!a.dir){
  if(a.pause>0 && (a.pause-=dt)<=0)landing.showModal();
  return
 }
 const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
 a.step=clamp(a.step+a.dir*dt*(quiet?18:4.25),0,lastStep);
 a.z=stairHeight(a.step);
 const y=retreat.y+retreat.d-(a.step-.5)*flight.run;
 player.x=retreat.doorX+(a.fromX-retreat.doorX)*Math.max(0,1-a.step);
 player.y=a.step<1?a.fromY+(retreat.y+retreat.d-flight.run*.5-a.fromY)*a.step:y;
 player.walk=true;player.facing=a.dir>0?'ne':'sw';
 document.body.style.setProperty('--ascent',a.step/lastStep);
 if(a.step===lastStep){
  player.walk=false;a.dir=0;a.pause=quiet ? .001 : .32;
 }else if(a.step===0){
  finishStairs();canvas.focus({preventScroll:true});
 }
}
function finishStairs(){
 if(!stairWalk)return;
 player.x=retreat.doorX;player.y=retreat.doorY;player.walk=false;
 stairWalk=null;document.body.classList.remove('on-stairs');
 document.body.style.removeProperty('--ascent');
 $('.shell').inert=document.body.classList.contains('pu-entry-active');
}
function descend(){
 if(!stairWalk||stairWalk.dir)return;
 stairWalk.dir=-1;player.facing='sw';follow=true;
}
landing.addEventListener('close',()=>{if(!$('#retreat').open)descend()});
$('#retreat').addEventListener('close',descend);
landing.querySelector('[data-return]').onclick=()=>landing.close();
landing.querySelectorAll('[data-destination]').forEach(b=>b.onclick=()=>{
 if(!window.PURetreat){landing.querySelector('small').textContent='Unable to load. Please refresh the Plaza.';return}
 landing.close();
 window.PURetreat.open(b.dataset.destination);
});
let nineSpot=null,nineHold=0;
function takeTerminal(o){
 nineSpot=o;nineHold=0;
 if(!isPlayerAccount())return guestPrompt('Sign in to play Nine Down at the arcade terminal.');
 releaseStick();player.facing=o.frontY>0?'ne':'sw';player.walk=false;window.NineDown.open(refreshWallet,o.machine);
}
function atNineFront(o){
 const distance=(player.y-o.y-o.d/2)*o.frontY;
 return Math.abs(player.x-o.x-o.w/2)<o.w/2 && distance>=.75 && distance<2.46;
}
function goNine(o){
 $('#places').hidden=true;
 if(!player.sit&&!seatMotion&&!stairWalk&&atNineFront(o)){
  clearMotion();route=[];marker=null;arrival=null;takeTerminal(o);return;
 }
 // Route to a tile in front of the display, two tiles from the cabinet centre.
 walkTo(o.x+o.w/2-.5,o.y+o.d/2+2*o.frontY,()=>takeTerminal(o));
}
function checkTerminal(dt){
 const spot=nineCabinets.find(atNineFront);
 if(!spot){nineSpot=null;nineHold=0;return}
 if(nineSpot===spot||player.walk||route.length||player.sit||seatMotion||!isPlayerAccount()||document.querySelector('dialog[open]')){nineHold=0;return}
 nineHold+=dt;if(nineHold>.45)takeTerminal(spot);
}
function goCapsule(o=objects.find(o=>o.type==='capsule')){if(o?.type!=='capsule')return;$('#places').hidden=true;walkTo(o.x+o.w/2,o.y+o.d/2,()=>openCapsule(o.robot?'robot':'eyewear'),true)}
function goSeat(seat){if(seatMotion)return;if(player.sit?.id===seat.id){stand();return}if(player.sit){stand(()=>goSeat(seat));return}let best=seatApproach(seat);if(!best){notify('This seat has no open approach. Choose another seat.');return}startRoute(best.path,()=>beginSit(seat,best))}

const validCells=[...tiles.keys()].map(k=>k.split(',').map(Number)).filter(([x,y])=>valid(x,y));
// Local crowd behaviour. Each visitor has a destination, a conversation state,
// and a lifetime; the only entry/exit is the arrival walkway.
const entryPoints=[{x:11.5,y:7.5},{x:12.5,y:7.5},{x:13.5,y:7.5}];
const welcomeNPC=npcs.find(n=>n.id==='welcome');
let bots=[],simClock=0,nextVisitor=0,wanderCursor=0,conversationSet=new Set(),playerDialogNPC=null,playerDialogBot=null;
const crowdStats={arrivals:0,departures:0,hostChats:0,peerChats:0,bows:0};
const greetState={near:new Set(),pending:null,start:-Infinity,until:-Infinity,next:0};
const randBetween=(a,b)=>a+Math.random()*(b-a),choose=xs=>xs[Math.floor(Math.random()*xs.length)];
function facingToward(a,b){let angle=Math.atan2(b.y-a.y,b.x-a.x),idx=(Math.round(angle/(Math.PI/4))+8)%8;return ['se','s','sw','w','nw','n','ne','e'][idx]}
function faceEach(a,b){a.facing=facingToward(a,b);b.facing=facingToward(b,a)}
function randomArt(i){
 const build=i%2?'slim':'broad', look={...defaults[build]};
 const outfits=[
 'tee-logo-black jeans-black sneakers cap-red chain-necklace',
 'tee-logo-white pants-khaki shoes-casual cap-navy bag-satchel',
 'tee-army pants-black shoes-casual hat-army bag-harvest',
 'tee-logo-black jeans-blue sneakers headset held-flowers',
 'tee-logo-white jeans-black sneakers cap-black chain-necklace',
 'tee-army pants-khaki slippers cap-white held-teddy',
 'tee-logo-black pants-khaki shoes-casual headset bag-satchel',
 'tee-logo-white jeans-blue sneakers cap-red held-teddy',
 'tee-army jeans-black sneakers cap-navy chain-necklace',
 'tee-logo-black pants-black shoes-casual cap-white bag-harvest'];
 for(const slot of ['body','hair']){
 const choices=SPRITE_ITEMS.filter(it=>it.build===build&&it.slot===slot);
 look[slot]=choices[Math.floor(i/2)%choices.length].id}
 if(i%10===1)look.pet='robot-bear';
 if(i%10===6)look.pet='robot-parrot';
 for(const id of outfits[i%10].split(' ')){const item=itemByKey.get('shared/'+id);look[item.slot]=id}
 return {build,look}
}
function makeVisitor(x,y,enter=false){let i=++nextVisitor;return{id:'sim-'+i,name:'Visitor '+String(i).padStart(2,'0'),x,y,facing:enter?'sw':['s','sw','w','nw','n','ne','e','se'][(i-1)%8],art:randomArt(i-1),route:[],phase:i*143,speed:randBetween(2.1,3.5),next:simClock+randBetween(250,2200),walk:false,mode:'idle',born:simClock,enteredAt:enter?simClock:-Infinity,speech:'',speechUntil:0,talkUntil:0,host:null,partner:null,conversation:null,exitAt:0}}
function resetNPC(n){n.reservedBy=null;n.conversation=null;n.speech='';n.speechUntil=0;n.talkUntil=0;n.farewellStart=null;n.farewellUntil=0}
function initVisitors(){const n=10;bots=[];conversationSet.clear();nextVisitor=0;wanderCursor=0;npcs.forEach(resetNPC);Object.keys(crowdStats).forEach(k=>crowdStats[k]=0);greetState.near.clear();greetState.pending=null;greetState.until=-Infinity;greetState.next=simClock;
 const social=validCells.filter(([x,y])=>tiles.get(key(x,y))==='social'),welcome=validCells.filter(([x,y])=>tiles.get(key(x,y))==='arrival'&&y>=10&&y<=16),used=new Set();
 for(let i=0;i<n-(n>=10?1:0);i++){let set=i<Math.min(4,Math.ceil(n*.18))?welcome:i<Math.ceil(n*.38)?social:validCells;let options=set.filter(c=>!used.has(key(...c)));let cell=choose(options.length?options:set);used.add(key(...cell));let b=makeVisitor(cell[0]+.5,cell[1]+.5);bots.push(b)}
 if(n>=10){spawnVisitor();planExit(bots[0])}
 $('#crowdCount').textContent=n;$('#crowdStatus').textContent=n+' simulated';
}
function advance(entity,path,dt,speed){if(!path.length){entity.walk=false;return false}let target=path[0],dx=target.x-entity.x,dy=target.y-entity.y,dist=Math.hypot(dx,dy),step=dt*speed;entity.walk=true;entity.facing=Math.abs(dx)>=Math.abs(dy)?dx>=0?'se':'nw':dy>=0?'sw':'ne';if(dist<=step){entity.x=target.x;entity.y=target.y;path.shift();if(!path.length){entity.walk=false;return true}}else{entity.x+=dx/dist*step;entity.y+=dy/dist*step}return false}
function visitorIdle(b,delay=randBetween(1300,4500)){if(!b||(b!==producer&&!bots.includes(b)))return;b.route=[];b.goal=null;b.mode='idle';b.walk=false;b.next=simClock+delay;b.host=null;b.partner=null;b.conversation=null;b.speech='';b.speechUntil=0;b.talkUntil=0}
function occupantAt(x,y,exclude){return bots.some(b=>b!==exclude&&b.mode!=='exiting'&&Math.floor(b.x)===x&&Math.floor(b.y)===y)||Math.floor(player.x)===x&&Math.floor(player.y)===y||bots.some(b=>b!==exclude&&b.goal&&b.goal.x===x&&b.goal.y===y&&['toHost','toPeer'].includes(b.mode))}
function socialPath(source,target){let targets=new Map();for(let yy=Math.floor(target.y-2);yy<=Math.floor(target.y+2);yy++)for(let xx=Math.floor(target.x-2);xx<=Math.floor(target.x+2);xx++){let d=Math.hypot(xx+.5-target.x,yy+.5-target.y);if(d<.82||d>1.67||!valid(xx,yy)||occupantAt(xx,yy,source))continue;targets.set(yy*DIST_W+xx,{xx,yy,dist:d})}if(!targets.size)return null;return searchFrom(Math.floor(source.x),Math.floor(source.y),targets)}
function walkVisitor(b,path,mode){if(!path)return false;b.route=path;b.mode=mode;b.walk=path.length>0;if(!path.length)visitorReached(b);return true}
function releaseHost(b){if(b.host?.reservedBy===b.id)b.host.reservedBy=null;b.host=null}
function cancelPlan(b){releaseHost(b);let p=b.partner;if(p&&p.partner===b&&p.mode==='waiting')visitorIdle(p);b.partner=null;visitorIdle(b,900)}
function planHost(b,preferred=null){const choices=npcs.filter(n=>!n.reservedBy&&!n.conversation&&!(n.farewellUntil>simClock)&&!(dlg.open&&playerDialogNPC===n));if(!choices.length)return false;let nearby=choices.filter(n=>Math.hypot(n.x-b.x,n.y-b.y)<22);let host=preferred&&choices.includes(preferred)?preferred:choose(nearby.length&&Math.random()<.78?nearby:choices);if(!host)return false;let best=socialPath(b,host);if(!best)return false;
 host.reservedBy=b.id;b.host=host;b.goal={x:best.xx,y:best.yy};return walkVisitor(b,best.path,'toHost');
}
function planPeer(b){let choices=bots.filter(p=>p!==b&&p.mode==='idle'&&!(dlg.open&&playerDialogBot===p)&&Math.hypot(p.x-b.x,p.y-b.y)<10);if(!choices.length)return false;let p=choose(choices),best=socialPath(b,p);if(!best)return false;
 p.mode='waiting';p.partner=b;p.next=Infinity;b.partner=p;b.goal={x:best.xx,y:best.yy};return walkVisitor(b,best.path,'toPeer');
}
function planExit(b){let gate=choose(entryPoints),path=findPath(gate.x,gate.y,b);if(!path)return false;return walkVisitor(b,path,'departing')}
function planWander(b){let tx=Math.floor(b.x)+Math.floor(randBetween(-8,9)),ty=Math.floor(b.y)+Math.floor(randBetween(-8,9));if(Math.random()<.13){let cell=choose(validCells);[tx,ty]=cell}if(!valid(tx,ty))return false;let path=findPath(tx,ty,b);return path?.length?walkVisitor(b,path,'walking'):false}
const HOST_LINES={
 war:[['How do I win WAR?','Read the opponent. Bluff wisely, then reveal.','Sounds like a mind game!'],['Do I see their cards?','Their strength is hidden until the reveal.','I will watch their tells.']],
 bor:[['What is Black or Red?','Claim territory and manage resources.','Strategy over luck. Got it.'],['Can I play against AI?','The existing game has an AI mode.','Let me try a match.']],
 'big-two':[['Is Dai Di Big Two?','Yes. Be first to empty your hand.','I need to learn combinations.']],
 'ban-luck':[['How does 21 Dian work?','Aim for twenty-one without going over.','I will find a table.']],
 'in-between':[['How do I play In-Between?','Guess if the next card falls between two cards.','Risk without real-money bets.']],
 capitalism:[['What is Capitalism?','A company strategy world. Still in development.','I will come back for it.']],
 community:[['Where can I share an idea?','Visit the community desk to prepare your suggestion.','I will write it down.']],
 gifts:[['Can I give a friend a gift?','Of course. Flowers, teddy bears and bags.','That is a lovely idea.'],['What do you sell?','Browse gifts you can carry or give.','I will take a look.']],
 clothes:[['Any new outfits?','Shirts, trousers and shoes. Make it your own.','Thanks, Teddy!']],
 welcome:[['I am new here. What is this place?','Fifty 2 turns cards into different strategy worlds.','I will meet the game attendants.'],['Do I have to gamble?','No. We play for strategy, wins and losses.','That is exactly what I wanted.'],['Where can I start?','Ask an attendant about a game, or explore the plaza.','Thank you!']]
};
const PEER_LINES=[['Hey, are you new here?','Yes! I am exploring the games.','See you at a table!'],['Which game do you like?','WAR looks interesting. What about you?','I might try Dai Di.'],['Nice outfit!','Thanks! I found it at the shop.','I should check it out.'],['Want to try a card game?','Sure! Let us find a game attendant.','Meet you there.'],['Have you seen the trophy gallery?','Yes, those displays are neat.','I want to earn one someday.']];
function startConversation(a,b,host=false){if(!a||!b)return false;let lines=choose(host?HOST_LINES[b.id]||HOST_LINES.welcome:PEER_LINES);let conv={a,b,host,lines,index:0,next:simClock,done:false};a.mode='chat';a.conversation=conv;a.walk=false;a.route=[];b.conversation=conv;if(!host){b.mode='chat';b.walk=false;b.route=[]}faceEach(a,b);conversationSet.add(conv);crowdStats[host?'hostChats':'peerChats']++;stepConversation(conv);return true}
function clearSpeech(n){n.speech='';n.speechUntil=0;n.talkUntil=0}
function stepConversation(c){if(c.index>=c.lines.length){endConversation(c);return}let speaker=c.index%2?c.b:c.a,listener=speaker===c.a?c.b:c.a,line=c.lines[c.index++],duration=clamp(1400+line.length*42,2100,4400);clearSpeech(listener);speaker.speech=line;speaker.speechUntil=simClock+duration;speaker.talkUntil=simClock+Math.min(duration,2600);c.next=simClock+duration+350;faceEach(c.a,c.b)}
function endConversation(c){if(!c||!conversationSet.has(c))return;conversationSet.delete(c);clearSpeech(c.a);clearSpeech(c.b);c.a.conversation=null;c.b.conversation=null;if(c.host){c.b.reservedBy=null;releaseHost(c.a);visitorIdle(c.a)}else{visitorIdle(c.a);visitorIdle(c.b)}}
function visitorReached(b){b.goal=null;
 if(b.mode==='toHost'){let n=b.host;if(n&&n.reservedBy===b.id&&!n.conversation&&!(n.farewellUntil>simClock)&&!(dlg.open&&playerDialogNPC===n)&&Math.hypot(n.x-b.x,n.y-b.y)<1.9){startConversation(b,n,true);return}cancelPlan(b);return}
 if(b.mode==='toPeer'){let p=b.partner;if(p&&bots.includes(p)&&p.mode==='waiting'&&p.partner===b&&Math.hypot(p.x-b.x,p.y-b.y)<1.9){startConversation(b,p,false);return}cancelPlan(b);return}
 if(b.mode==='departing'){b.walk=false;b.mode='exiting';b.exitAt=simClock;return}
 if(b.mode==='arriving'){if(Math.random()<.65&&planHost(b,welcomeNPC))return;visitorIdle(b,500);return}visitorIdle(b);
}
function spawnVisitor(outfit){let gate=choose(entryPoints),b=makeVisitor(gate.x,gate.y,true);if(outfit)b.art=outfit;bots.push(b);crowdStats.arrivals++;let tx=choose([11,12,13]),ty=15;let path=findPath(tx,ty,b);if(path)walkVisitor(b,path,'arriving');else visitorIdle(b,400)}
function chooseVisitorAction(b){b.next=simClock+randBetween(1100,2500);const roll=Math.random(),age=simClock-b.born;
 // Guests remain for a while, then occasionally leave through the same arrival lane.
 if(age>18000&&(roll<.095||age>150000&&roll<.45)&&planExit(b))return;
 if(roll<.44&&planHost(b))return;
 if(roll<.78&&planPeer(b))return;
 if(roll<.94&&planWander(b))return;
 if(Math.random()<.50&&planHost(b))return;
}
function updateGreeting(){
 let nearby=[player,...bots].filter(p=>p.mode!=='exiting'&&Math.hypot(p.x-welcomeNPC.x,p.y-welcomeNPC.y)<2.85);
 let ids=new Set(nearby.map(p=>p===player?'player':p.id));
 let fresh=nearby.filter(p=>!greetState.near.has(p===player?'player':p.id));if(fresh.length)greetState.pending=fresh.includes(player)?player:choose(fresh);greetState.near=ids;
 if(greetState.pending&&simClock>=greetState.next&&simClock>=greetState.until&&!welcomeNPC.conversation&&!(dlg.open&&playerDialogNPC===welcomeNPC)){
  let p=greetState.pending;greetState.pending=null;if(Math.hypot(p.x-welcomeNPC.x,p.y-welcomeNPC.y)<3.3){welcomeNPC.facing=facingToward(welcomeNPC,p);greetState.start=simClock;greetState.until=simClock+1250;greetState.next=simClock+1400;crowdStats.bows++;welcomeNPC.speech=p.mode==='departing'?'Thank you for visiting!':'Welcome to Fifty 2.';welcomeNPC.speechUntil=simClock+1900;welcomeNPC.talkUntil=0}
 }
}
function bowPose(start,clock){if(start==null||clock<start||clock>=start+1250)return 0;let p=clamp((clock-start)/1250,0,1);if(p<.35)return Math.sin(p/.35*Math.PI/2);if(p<.60)return 1;return Math.cos((p-.60)/.40*Math.PI/2)}
 function bowAmount(){return bowPose(greetState.start,simClock)}
function visitorOpacity(b){if(b.mode==='exiting')return clamp(1-(simClock-b.exitAt)/800,0,1);return clamp((simClock-b.enteredAt)/650,0,1)}
function updateCrowd(dt){simClock+=Math.max(0,dt)*1000;
 for(const c of [...conversationSet])if(simClock>=c.next)stepConversation(c);
 for(let i=bots.length-1;i>=0;i--){let b=bots[i];if(b.mode==='exiting'){if(simClock-b.exitAt>=800&&!(dlg.open&&playerDialogBot===b)){bots.splice(i,1);crowdStats.departures++;spawnVisitor(b.art)}continue}
  if(b.route.length&&advance(b,b.route,dt,b.speed))visitorReached(b);
 }

 // Budget route searches. Waiting and talking guests never start a second activity.
 for(let planned=0,seen=0;planned<3&&seen<bots.length;seen++){let b=bots[wanderCursor++%bots.length];if(!b||b.mode!=='idle'||b.next>simClock||dlg.open&&playerDialogBot===b)continue;chooseVisitorAction(b);planned++}
 updateProducer(dt);
 updateGreeting();
}
// Sweep and Clean patrol the hall independently of visitors and never block players.
// Only two new entities; no AI calls, inventory or server traffic.
const sweepBots=[
 {id:'robot-sweep',name:'Sweep',x:18.5,y:13.5,route:[],next:0,way:0,speed:1.7,color:'#367e70',speech:'',speechUntil:0,lastGreeting:-Infinity,lastPlayerGreeting:-Infinity,nearGuests:new Set(),patrol:[[18,13],[25,20],[36,24],[48,18],[55,30],[42,33],[24,34],[12,25]]},
 {id:'robot-clean',name:'Clean',x:46.5,y:34.5,route:[],next:800,way:0,speed:1.45,color:'#416d79',speech:'',speechUntil:0,lastGreeting:-Infinity,lastPlayerGreeting:-Infinity,nearGuests:new Set(),patrol:[[46,34],[57,34],[56,16],[45,12],[33,13],[23,17],[18,30],[36,34]]}
];
function botWaypoint(bot){for(let i=0;i<bot.patrol.length;i++){let [x,y]=bot.patrol[bot.way++%bot.patrol.length];if(!valid(x,y))continue;let path=findPath(x,y,bot);if(path?.length){bot.route=path;return true}}return false}
function updateSweepBots(dt){
 for(const b of sweepBots){
  const distance=Math.hypot(player.x-b.x,player.y-b.y);
  // A visitor crossing their path gets an automatic greeting. A cooldown
  // prevents duplicate bubbles when you stand beside the same bot.
  const nearby=new Set(bots.filter(v=>Math.hypot(v.x-b.x,v.y-b.y)<1.45).map(v=>v.id));
  if(distance<2.05)nearby.add('player');
  const playerEncounter=nearby.has('player')&&!b.nearGuests.has('player')&&simClock-b.lastPlayerGreeting>=12000;
  const visitorEncounter=[...nearby].some(id=>id!=='player'&&!b.nearGuests.has(id))&&simClock-b.lastGreeting>=12000;
  if(playerEncounter||visitorEncounter){b.speech='Hope you enjoy your day in jDeaMouse';b.speechUntil=simClock+4300;b.lastGreeting=simClock;if(playerEncounter)b.lastPlayerGreeting=simClock}
  b.nearGuests=nearby;
  if(b.route.length){if(advance(b,b.route,dt,b.speed)){b.next=simClock+1100}}
  else if(simClock>=b.next){if(!botWaypoint(b))b.next=simClock+2500}
  if(simClock>b.speechUntil)b.speech='';
 }
}
// Screen-relative analog travel. Tile coordinates are only used for collision checks.
const pad=$('#movePad'),thumb=pad.firstElementChild,actionPad=$('#touchInteract');
const stick={id:null,x:0,y:0};
function releaseStick(e){
 if(e?.pointerId!=null&&e.pointerId!==stick.id)return;
 const id=stick.id;
 stick.id=null;stick.x=stick.y=0;thumb.style.transform='';
 if(id!==null&&pad.hasPointerCapture(id))pad.releasePointerCapture(id);
}
function aimStick(e){
 if(e.pointerId!==stick.id)return;
 const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
 const distance=Math.hypot(dx,dy),radius=r.width*.31;
 const gain=clamp((distance/radius-.1)/.9,0,1)/(distance||1);
 stick.x=dx*gain;stick.y=dy*gain;
 thumb.style.transform='translate('+stick.x*radius+'px,'+stick.y*radius+'px)';
}
pad.onpointerdown=e=>{
 if(stick.id!==null||e.button!==0)return;
 e.preventDefault();pad.setPointerCapture(e.pointerId);stick.id=e.pointerId;
 route=[];arrival=null;marker=null;follow=true;
 if(view3?.map)view3.overview(false);
 if(seatMotion)seatMotion.after=null;
 if(player.sit)stand();
 aimStick(e);
};
pad.onpointermove=aimStick;
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=releaseStick;
window.addEventListener('blur',releaseStick);
window.addEventListener('pagehide',releaseStick);
window.addEventListener('resize',releaseStick);
document.addEventListener('visibilitychange',releaseStick);
actionPad.onclick=()=>{releaseStick();interact()};
function driveStick(dt){
 if(stick.id===null&&!held3.size)return false;
 if(player.sit){stand();return true}
 let {x,y}=stick;if(stick.id===null){for(const k of held3){x+=controls3[k][0];y+=controls3[k][1]}}const force=Math.min(1,Math.hypot(x,y));
 player.walk=false;
 if(!force)return true;
 const a=x*Math.cos(view3.yaw)+y*Math.sin(view3.yaw),b=y*Math.cos(view3.yaw)-x*Math.sin(view3.yaw),step=5*force*Math.min(dt,.065)/Math.hypot(a,b);
 const x0=player.x,y0=player.y;
 const canMove=(x,y)=>valid(Math.floor(x),Math.floor(y));
 // Short axis-separated steps keep diagonal movement sliding along obstacles.
 const count=Math.ceil(step*Math.hypot(a,b)/.06)||1;
 for(let i=0;i<count;i++){
  const nx=player.x+a*step/count,ny=player.y+b*step/count;
  if(canMove(nx,player.y))player.x=nx;
  if(canMove(player.x,ny))player.y=ny;
 }
 player.walk=Math.hypot(player.x-x0,player.y-y0)>.00001;
 player.facing=facingToward(player,player.walk?{x:2*player.x-x0,y:2*player.y-y0}:{x:player.x+a,y:player.y+b});
 return true;
}

function update(dt){if(identity.mode==="pending"||document.body.classList.contains("pu-entry-active"))return;if(stairWalk)climb(dt);else if(document.querySelector("dialog[open]")){if(stick.id!==null)releaseStick();player.walk=false}else if(animateSeat(dt)||driveStick(dt)){}else if(route.length&&advance(player,route,dt,5.0)){marker=null;const cb=arrival;arrival=null;if(cb)player.facing='se';cb?.()}else if(!route.length)player.walk=false;
 world.classList.toggle('near-stairs',follow&&player.x<6.5&&player.y<22&&player.y>12);

 checkTerminal(dt);updateCrowd(dt);updateSweepBots(dt);
 let t=tiles.get(key(Math.floor(player.x),Math.floor(player.y)))||'path',loc=zoneById[t]?.name||'Connecting avenue';const caption=loc+(livePlayers.size?' · '+livePlayers.size+(livePlayers.size===1?' other player online':' other players online'):' · Simulated visitors');if($('#where').textContent!==caption)$('#where').textContent=caption;
}

const map=$('#miniMap'),mc=map.getContext('2d');
function drawMiniMap(){let ww=map.width,hh=map.height,s=Math.min((ww-12)/DIST_W,(hh-12)/DIST_H),ox=(ww-DIST_W*s)/2,oy=(hh-DIST_H*s)/2;mc.clearRect(0,0,ww,hh);mc.fillStyle='#131f19';mc.fillRect(0,0,ww,hh);for(const [k,v] of tiles){let [x,y]=k.split(',').map(Number);mc.fillStyle=zoneById[v]?.color||'#697266';mc.fillRect(ox+x*s,oy+y*s,s+.15,s+.15)}const stairPoint=[ox+retreat.doorX*s,oy+16*s];
 ellipse(mc,...stairPoint,3.2,3.2,'#fff0bb');
 ellipse(mc,stairPoint[0]+1.4,stairPoint[1]-1,2.8,2.8,'#795e3a');
 for(const bot of bots){mc.fillStyle='#e6ddc9a8';mc.fillRect(ox+bot.x*s-1,oy+bot.y*s-1,2,2)}for(const n of npcs){mc.fillStyle='#efcf83';mc.fillRect(ox+n.x*s-2,oy+n.y*s-2,4,4)}ellipse(mc,ox+player.x*s,oy+player.y*s,3.2,3.2,'#fef3c9','#152719');map._map={s,ox,oy}}
map.onclick=e=>{let r=map.getBoundingClientRect(),p=map._map;if(!p)return;let x=((e.clientX-r.left)*map.width/r.width-p.ox)/p.s,y=((e.clientY-r.top)*map.height/r.height-p.oy)/p.s;if(x>=1&&x<6&&y>=13&&y<19)goRetreat();else walkTo(x,y,null,!valid(Math.floor(x),Math.floor(y)))};

function pointInPolygon(x,y,p){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function notify(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),3200)}
function interact(){let choices=[{d:Math.hypot(retreat.doorX-player.x,retreat.doorY-player.y),f:goRetreat},...nineCabinets.map(o=>({d:Math.hypot(o.x+.9-player.x,o.y+.4-player.y),f:()=>goNine(o)})),...npcs.map(n=>({d:Math.hypot(n.x-player.x,n.y-player.y),f:()=>goNPC(n)})),...objects.filter(o=>o.type==='capsule').map(o=>({d:Math.hypot(o.x+o.w/2-player.x,o.y+o.d/2-player.y),f:()=>goCapsule(o)})),...seats.map(s=>({d:Math.hypot(s.x-player.x,s.y-player.y),f:()=>goSeat(s)})),...objects.filter(o=>o.type==='honor'||o.type==='billboard').map(o=>({d:Math.hypot(o.x+o.w/2-player.x,o.y+o.d/2-player.y),f:()=>o.type==='honor'?goHonor(o):goBillboard(o)}))].sort((a,b)=>a.d-b.d);if(choices[0].d<=2.2)choices[0].f();else notify('Walk near an attendant, seat, display or arcade machine first.')}

$('#minus').onclick=()=>changeZoom(1/1.22);$('#plus').onclick=()=>changeZoom(1.22);$('#fit').onclick=fitMap;$('#center').onclick=()=>centerPlayer(true);
$('#sitBtn').onclick=()=>{if(seatMotion)return;if(player.sit){stand()}else{let best=seats.map(s=>({s,d:Math.hypot(s.x-player.x,s.y-player.y)})).sort((a,b)=>a.d-b.d)[0];goSeat(best.s)}};
$('#interactBtn').onclick=interact;
$('#chatForm').onsubmit=e=>{e.preventDefault();if(!isPlayerAccount())return;let m=$('#chat').value.trim();if(!m)return;player.speech=m;player.speechUntil=now+6500;$('#chat').value='';canvas.focus({preventScroll:true})};
function openDialog(title,tag,art){delete $('#dialogBody').dataset.cosmeticView;playerDialogNPC=null;playerDialogBot=null;$('#dialogTitle').textContent=title;$('#dialogTag').textContent=tag;let p=$('#portrait').getContext('2d');p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,136,172);p.setTransform(2,0,0,2,0,0);if(title==='PETS'){p.fillStyle='#102221';p.fillRect(0,0,68,86);window.PURobots.draw(p,'robot-cat',34,72,73,7)}else if(art)avatar(p,34,107,art.build?art:artFor(art),false,false,'s',2.5);else{p.fillStyle='#263e34';p.fillRect(0,0,68,78);text(p,'✦',34,39,35,'#dbbc7e')};$('#dialogBody').classList.remove('wardrobeBody');$('#dialogBody').replaceChildren();let switching=dlg.open;if(!switching)dlg.showModal();else window.PUPlazaServices?.animateContent($('#dialogBody'))}
function el(tag,textContent,className){let e=document.createElement(tag);if(textContent)e.textContent=textContent;if(className)e.className=className;return e}
function action(parent,t,fn,cls){let b=el('button',t,cls);b.type='button';b.onclick=fn;parent.append(b);return b}
function link(parent,t,url){
 let a=el('a',t);a.href=new URL(url,gameBase).href;parent.append(a);
 a.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const u=new URL(a.href);
  if(!isPlayerAccount()&&(u.pathname.startsWith(new URL('account/',gameBase).pathname)||u.searchParams.get('connection')==='1')){e.preventDefault();dlg.close();window.PUEntrance?.openAuth();return}
  if(u.pathname===new URL('gateway.html',gameBase).pathname){
   if(u.hash==='#universes'){e.preventDefault();openGameDirectory();return}
   if(u.hash==='#achievements'){e.preventDefault();openAchievements();return}
   if(u.searchParams.get('connection')==='1'&&window.PUPlazaServices){e.preventDefault();dlg.close();window.PUPlazaServices.openAI(openMainMenu);return}
  }
  const originNPC=playerDialogNPC;
  if(window.PUPlazaServices?.accepts(u)){
   e.preventDefault();dlg.close();
   window.PUPlazaServices.open(u,originNPC?()=>openNPC(originNPC):openMainMenu);
  }
 });
 return a
}
function openNPC(n){
 if(n.conversation)endConversation(n.conversation);
 if(n.farewellUntil>simClock){n.farewellStart=null;n.farewellUntil=0;clearSpeech(n)}
 n.facing=facingToward(n,player);
 if(n.id==='welcome'){openWelcome(n);return}
 openDialog(n.name,n.title.toUpperCase(),n);playerDialogNPC=n;
 let body=$('#dialogBody');body.append(el('p',n.dialog));
 if(n.id==='community'){if(!isPlayerAccount()){guestPrompt('Sign in to send suggestions to the Community Office.');return}communityBody(body);return}
  if(n.id==='gifts'){if(!isPlayerAccount()){guestPrompt('Mira sells gifts, bags and decks. Sign in to browse and collect them.');return}giftBody(body);return}
 if(n.id==='clothes'){if(!isPlayerAccount()){guestPrompt('Teddy sells everyday clothes. Sign in to personalise your outfit.');return}clothesBody(body);return}
 if(n.coming){body.append(el('div','Capitalism is coming soon. No rooms or gameplay are connected yet.','room-note'));return}
 const rooms='rooms/index.html?game='+encodeURIComponent(n.game);
 let actions=el('div','','actions');body.append(actions);
 if(n.ai){
   link(actions,'Enter game · Rules & LLM',n.ai).classList.add('primary');
   link(actions,'Multiplayer · view or create rooms',rooms);
   body.append(el('small','Play against your connected LLM or another player. Both modes earn PU Credits.'));
 }else{
   link(actions,'View or create '+n.title+' rooms',rooms).classList.add('primary');
   body.append(el('div','Free entry · 100 table points. Fill the seats and mark Ready to play.','room-note'));
 }
}
function goShop(){let host=npcs.find(n=>n.id==='gifts');$('#places').hidden=true;walkTo(host.x,host.y,openShop,true)}
function openShop(){openDialog('General Shop','Gifts, decks & clothing',null);let body=$('#dialogBody');body.append(el('p','Two retailers, one shop. Choose who to visit.'));let actions=el('div','','actions');body.append(actions);action(actions,'Mira · Gifts, bags & decks',()=>{dlg.close();goNPC(npcs.find(n=>n.id==='gifts'))},'primary');action(actions,'Teddy · Clothing',()=>{dlg.close();goNPC(npcs.find(n=>n.id==='clothes'))})}
function communityBody(body){
 if(!window.PUCommunity){body.append(el('p','Community office could not load. Refresh the plaza.','room-note'));return}
 window.PUCommunity.open(body,actions=>link(actions,'Sign in / Create account','account/index.html').classList.add('primary'));
}
let wardrobeSlot='top';
const slotNames={pet:'Robot pets',headset:'Headsets',necklace:'Necklaces',body:'Skin',hair:'Hair',top:'Tops',bottom:'Bottoms',shoes:'Shoes',headwear:'Hats',accessory:'Accessories',held:'Handheld',bag:'Bags',face:'Eyewear',wrist:'Wrist',aura:'Aura'};
const sourceNames={starter:'Starter',mira:'Mira · gifts',teddy:'Teddy · clothing',gacha:'Exclusive capsule',aura:'Luxury aura capsule',npc:'Staff item'};
function drawLookPreview(art,size=106){let c=document.createElement('canvas');c.width=size;c.height=size;c.className='lookPreview';avatar(c.getContext('2d'),size/2,size-12,art,false,false,'s',size/62,0);return c}
function showLook(build,look){return {build,look}}
function itemPreview(i,size=105){
 if(i.slot==='pet')return window.PURobots.preview(i,size);
 if(i.slot==='aura'){
  const canvas=el('canvas','','lookPreview auraPreview');canvas.width=canvas.height=2*size;
  const c=canvas.getContext('2d');
  const paint=()=>{c.clearRect(0,0,2*size,2*size);auraFX(c,i.id,size,size*1.05,size/33)};
  paint();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const timer=setInterval(()=>{if(!canvas.isConnected||!dlg.open){clearInterval(timer);return}if(!document.hidden)paint()},80)
  }
  return canvas;
 }
 let b=i.build==='all'?state.build:i.build;return drawLookPreview(showLook(b,{...state.looks[b],[i.slot]:i.id}),size)}
const storeUI=window.PUCosmeticUI.create({el,action,openDialog,body:()=>$('#dialogBody'),state:()=>state,identity:()=>identity,guestPrompt,playerArt,drawLookPreview,itemPreview,slotNames,catalog:CATALOG,byKey:itemByKey,refreshInventory,mutate:cosmeticMutation,notify,wallet:()=>wallet,refreshWallet});
function openWardrobe(){return storeUI.wardrobe()}
function giftBody(body){return storeUI.shop('mira')}
function clothesBody(body){return storeUI.shop('teddy')}
function openCapsule(tier='eyewear'){return storeUI.capsule(tier)}

function inspectBot(b){
 openDialog(b.name,b.producer?'Grand Plaza':'Visitor outfit',b.art);playerDialogBot=b;
 const root=$('#dialogBody');
 if(b.producer){root.append(el('p','Welcome to my universe. 😊'));if(isPlayerAccount())action(root,'View profile',()=>{dlg.close();window.PUPhone.profile({username:'jdeamouse'})});return}
 for(const [slot,id] of Object.entries(b.art.look)){
 const item=itemByKey.get('shared/'+id);
 if(item?.price&&item.slot===slot)root.append(el('p',item.name+' · '+item.price+' PU · '+(item.source==='mira'?'Mira':'Teddy')))}
 action(root,'Visit General Shop',()=>{dlg.close();goShop()})
}
let producer=null, producerTimer, producerEpoch=0;
function removeProducer(){
 const b=producer;
 if(!b)return;
 if(b.conversation)endConversation(b.conversation);
 cancelPlan(b);
 if(playerDialogBot===b&&dlg.open)dlg.close();
 producer=null;
}
function setProducerLook(look){
 if(!producer){
  const [x,y]=validCells.find(([x,y])=>x===33&&y===24)||validCells.find(([x,y])=>tiles.get(key(x,y))==='social');
  producer={id:'producer',name:'jDeaMouse',producer:true,x:x+.5,y:y+.5,facing:'s',enteredAt:simClock-1000,phase:0,speed:2.35,near:false,greetAfter:0,smileUntil:0};
  visitorIdle(producer,600);
 }
 producer.art={build:look.build,look:{...defaults[look.build],...look,held:look.held||'held-deck'}};
}
function updateProducer(dt){
 const b=producer;
 if(!b||playerDialogBot===b&&dlg.open)return;
 const distance=Math.hypot(player.x-b.x,player.y-b.y);
 if(distance>4)b.near=false;
 if(b.mode==='greeting'){
  if(simClock<b.speechUntil)return;
  clearSpeech(b);
  b.mode=b.route.length?'walking':'idle';
  b.next=simClock+200;
 }
 // One chance per encounter. Leave existing conversations and reservations intact.
 if(!b.near&&distance<3&&!dlg.open&&['idle','walking'].includes(b.mode)){
  b.near=true;
  if(simClock>=b.greetAfter&&Math.random()<.65){
   b.facing=facingToward(b,player);b.mode='greeting';b.walk=false;
   b.smileUntil=simClock+2400;b.greetAfter=simClock+90000;
   b.speech='Welcome to my universe.';b.speechUntil=simClock+3400;b.talkUntil=simClock+2200;
   return;
  }
 }
 if(b.route.length&&advance(b,b.route,dt,b.speed))visitorReached(b);
 if(b.mode!=='idle'||simClock<b.next)return;
 b.next=simClock+1100;
 const roll=Math.random();
 if(roll<.3&&planPeer(b))return;
 if(roll<.55&&planHost(b))return;
 planWander(b);
}
// Live accounts are distinct from the ten local visitors. Interpolate between
// server samples over walkable tiles instead of snapping to each new position.
let livePlayers=new Map(),lastPulse=0;
function updateLivePlayers(rows){
 const next=new Map();
 for(const {id,username,x,y,facing,appearance} of rows){
  if(!defaults[appearance?.build]||!Number.isFinite(x)||!Number.isFinite(y))continue;
  const seat=seats.find(s=>Math.hypot(s.x-x,s.y-y)<.06);
  const upstairs=onFlight(x,y);
  if(!upstairs&&!seat&&!valid(Math.floor(x),Math.floor(y)))continue;
  const n=livePlayers.get(id)||{id,name:username,remote:true,x,y,facing,route:[],followPet:window.PURobots.follower({valid,findPath,facingToward,project,rows:spriteRows})};
  n.art=publicArt(appearance);n.destinationFacing=facing;
  if(n.tx!==x||n.ty!==y){
   const fromStairs=onFlight(n.x,n.y);
   const foot={x:retreat.doorX,y:retreat.doorY};
   const target=upstairs?foot:{x,y};
   const path=seat||n.sit?null:findPath(target.x,target.y,fromStairs?foot:n);
   if(!path||path.length>18){n.x=x;n.y=y;n.route=[]}
   else{
    if(path.length)path.pop();
    if(fromStairs!==upstairs){
     if(fromStairs)path.unshift(foot);
     else path.push(foot);
    }
    if(Math.hypot(n.x-x,n.y-y)>.025)path.push({x,y});
    n.route=path;const distance=path.reduce((sum,p,i)=>{const prev=path[i-1]||n;return sum+Math.hypot(p.x-prev.x,p.y-prev.y)},0);
    n.speed=Math.max(3,distance/.48);
   }
   n.tx=x;n.ty=y;n.sit=seat;
  }
  if(username.toLowerCase()==='jdeamouse')removeProducer();
  next.set(id,n);
 }
 livePlayers=next;lastPulse=Date.now();
}
function liveScene(dt,t){

 if(livePlayers.size&&Date.now()-lastPulse>22000){livePlayers.clear();window.PUPhone.sync(undefined,[])}
 for(const n of livePlayers.values()){
  advance(n,n.route,dt,n.speed);
  if(!n.walk)n.facing=n.destinationFacing;
  const climbing=onFlight(n.x,n.y);
  n.stairZ=climbing?heightAtY(n.y):undefined;
  const pet=n.followPet(climbing?{x:retreat.doorX,y:retreat.doorY,facing:"ne",walk:false}:n,n.art.look.pet,dt,t);
  n.pet3=pet;

 }

}
let presenceTimer;
function syncProducer(){
 const epoch=++producerEpoch;clearTimeout(producerTimer);clearTimeout(presenceTimer);removeProducer();livePlayers.clear();
 let busyUntil=0;
 async function presence(){
  const started=performance.now();let delay=3000;
  if(epoch!==producerEpoch||!isPlayerAccount())return;
  if(!document.hidden){
   try{
    const data=await window.PUCosmetics.request('presence',{x:stairWalk?retreat.doorX:player.x,y:player.y,facing:player.facing,walking:!!player.walk});
    if(epoch!==producerEpoch)return;
    const moving=player.walk||data.players.some(p=>{const n=livePlayers.get(p.id);return p.walking||!n||n.tx!==p.x||n.ty!==p.y});
    updateLivePlayers(data.players);window.PUPhone.sync(data.counts,data.players);
    if(data.players.length){
     if(moving)busyUntil=performance.now()+2500;
     delay=performance.now()<busyUntil?550:1000;
    }
   }catch{/* Keep the last sample for at most the server's presence window. */}
  }
  if(epoch===producerEpoch)presenceTimer=setTimeout(presence,delay===3000?delay:Math.max(100,delay-(performance.now()-started)));
 }
 presence();
 if(identity.username.toLowerCase()==='jdeamouse')return;
 async function pulse(){
 if(epoch!==producerEpoch)return;
 try{
 const res=await fetch('https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-cosmetics?view=producer',{cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error();
 const {look,present}=await res.json();
 if(epoch!==producerEpoch)return;
 if(present||!look||!defaults[look.build]||[...livePlayers.values()].some(n=>n.name.toLowerCase()==='jdeamouse'))removeProducer();
 else setProducerLook(look);
 }catch{if(epoch===producerEpoch)removeProducer()}
 if(epoch===producerEpoch)producerTimer=setTimeout(pulse,15000)
 }
 pulse()
}
window.addEventListener('pagehide',()=>{producerEpoch++;clearTimeout(producerTimer);clearTimeout(presenceTimer);window.PUPhone.reset();if(isPlayerAccount())window.PUCosmetics.leave()});
window.addEventListener('pageshow',e=>{if(e.persisted)syncProducer()});
function openCrowd(){openDialog('Plaza visitors','10 simulated visitors',null);$('#dialogBody').append(el('p','Tap a visitor to find out where to buy their outfit. Staff and jDeaMouse are counted separately.'))}

function openHelp(){openDialog('Explore the plaza','Controls',playerArt());const body=$('#dialogBody');body.append(el('p','Click or tap an open floor tile to walk. Meet Elias at Arrival for guidance. For a quiet break, tap the stairs by Arrival or choose The Retreat in Places. Tap an attendant or game poster to approach it. Tap a seat to sit.'),el('p','Tap a player for their profile or open Phone → Players to find them by username. Tap a visitor to see their outfit and shop prices. You might meet jDeaMouse wandering around.'),el('p','Drag to look around, scroll or pinch to zoom. Use WASD or arrow keys to move; E interacts. Your wardrobe and inventory are saved to your account. Find PETS by the central fountain. Equip one pet from your wardrobe to follow you.'));}

function openGameDirectory(){
 openDialog('Game directory','Choose your world',null);
 const body=$('#dialogBody');
 body.append(el('h3','Arcade'));
 for(const o of nineCabinets)action(body,o.name,()=>{dlg.close();goNine(o)},'destination');
 for(const [group,ids] of [['Universes',['war','bor','capitalism']],['Classics',['big-two','ban-luck','in-between']]]){
  body.append(el('h3',group));
  const entries=el('div','','directory');
  for(const id of ids){
   const n=npcs.find(n=>n.id===id),b=el('button','','destination'),info=el('span');
   info.append(el('strong',n.title),el('small',n.coming?'Coming soon':n.ai?'LLM · Multiplayer':'Play Classics · free entry'));
   b.type='button';b.append(el('span',n.symbol,'sym'),info,el('span','›'));
   b.onclick=()=>{dlg.close();goNPC(n)};entries.append(b);
  }
  body.append(entries)
 }
 const actions=el('div','','actions');body.append(actions);action(actions,'Back to Phone',openMainMenu);
}
function openAchievements(){
 openDialog('Achievements','Player progression',null);
 const body=$('#dialogBody');
 body.append(el('p','Achievement unlocks and Deck Points will become available when game progression is connected.'));
 const actions=el('div','','actions');body.append(actions);
 link(actions,'View your actual card collection & game statistics','account/index.html#collection');
 action(actions,'Back to Phone',openMainMenu);
}
function openMainMenu(){dlg.close();window.PUPhone.home()}
function publicArt(look){
 return {build:look.build,look:{...defaults[look.build],...look,held:look.held||'held-deck'}};
}
function phoneApps(){
 const panel=url=>()=>window.PUPlazaServices.open(new URL(url,gameBase),openMainMenu);
 const auth=()=>window.PUEntrance.openAuth();
 return [
  ['lounge','Lounge',panel('lounge/index.html')],
  ['rooms','Rooms',panel('rooms/index.html')],
  ['games','Games',openGameDirectory],
  ['wardrobe','Wardrobe',openWardrobe],
  ['wallet','PU Credits',openWallet],
  ['collection','Collection',panel('account/index.html#collection')],
  ['awards','Achievements',openAchievements],
  ['ai','AI connection',()=>window.PUPlazaServices.openAI(openMainMenu)],
  ['office','Office',()=>goNPC(npcs.find(n=>n.id==='community'))],
  ['visitors','Visitors',openCrowd],
  ['places','Places',()=>{$('#places').hidden=false;$('#closePlaces').focus()}],
  ['help','How to play',openHelp],
  ['account',isPlayerAccount()?'Account':'Sign in',panel('account/index.html')],
  ...(isPlayerAccount()?[['logout','Sign out',()=>window.PUEntrance.logout()]]:[])
 ].map(([id,name,fn])=>[id,name,window.PUPhone.launch(!isPlayerAccount()&&['wardrobe','wallet','collection','account','ai'].includes(id)?auth:fn)]);
}
window.PUPhone.configure({
 user:()=>isPlayerAccount()?identity:null,auth:()=>window.PUEntrance.openAuth(),
 apps:phoneApps,mutate:cosmeticMutation,avatar:look=>drawLookPreview(publicArt(look),210),
 join:invite=>{
  const url=new URL('rooms/index.html',gameBase);
  url.searchParams.set('game',invite.game_id);url.searchParams.set('room',invite.room_id);
  window.PUPlazaServices.open(url,window.PUPhone.inbox);
 }
});
$('#menuBtn').onclick=openMainMenu;
$('#walletBtn').onclick=openWallet;
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data==='pu-classic-finished'&&isPlayerAccount())refreshWallet()});
window.addEventListener('focus',()=>{if(isPlayerAccount())refreshWallet()});
$('#dialogClose').onclick=()=>dlg.close();dlg.addEventListener('click',e=>{if(e.target===dlg){let r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});dlg.addEventListener('close',()=>{if(dlg.open)return;playerDialogNPC=null;playerDialogBot=null;if(!document.querySelector('dialog[open]'))canvas.focus({preventScroll:true})});
$('#wardrobeBtn').onclick=openWardrobe;$('#crowdBtn').onclick=openCrowd;$('#helpBtn').onclick=openHelp;$('#placesBtn').onclick=()=>$('#places').hidden=!$('#places').hidden;$('#closePlaces').onclick=()=>$('#places').hidden=true;
const restStop=el('button','','destination'),restInfo=el('span');
restStop.type='button';
restInfo.append(el('strong','The Retreat'),el('small','After Rain · Forest Walk · MerryGo@Round'));
restStop.append(el('span','☾','sym'),restInfo,el('span','›'));
restStop.onclick=goRetreat;
for(let n of npcs){let b=el('button','','destination'),sym=el('span',n.symbol,'sym'),info=el('span'),arrow=el('span','›');info.append(el('strong',n.title),el('small',n.subtitle));b.append(sym,info,arrow);b.onclick=()=>goNPC(n);$('#destinations').append(b);if(n.id==='welcome')$('#destinations').append(restStop)}
for(let [title,sub,symbol,fn] of [...nineCabinets.map(o=>[o.name,'One-minute arcade terminal','9',()=>goNine(o)]),...objects.filter(o=>o.type==='capsule').map(o=>[o.name,o.robot?'Seven pets · 30 days · 1,000 PU':'Spectacles & Aura',o.robot?'⚙':'✦',()=>goCapsule(o)]),['Social seating','Relax in the central lounge','▤',()=>{$('#places').hidden=true;goSeat(seats[0])}],['Fifty 2 floating banner','View the animated gateway flag','♦',()=>goBillboard()],['Honour gallery','Showcase your demo trophies','✦',()=>goHonor(objects.find(o=>o.type==='honor'))]]){let b=el('button','','destination'),info=el('span');info.append(el('strong',title),el('small',sub));b.append(el('span',symbol,'sym'),info,el('span','›'));b.onclick=fn;$('#destinations').append(b)}
const plazaPositionKey='pu-plaza-position-v2';
function restorePlazaPosition(){
 try{
  const p=JSON.parse(sessionStorage.getItem(accountKey(plazaPositionKey))||'null');
  if(p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<DIST_W&&p.y>=0&&p.y<DIST_H&&valid(p.x,p.y)){
   player.x=p.x+.5;player.y=p.y+.5;
   if(['se','nw','sw','ne'].includes(p.facing))player.facing=p.facing;
  }
 }catch{}
}
function savePlazaPosition(){
 if(!isPlayerAccount())return;
 try{
  let x=Math.floor(stairWalk?retreat.doorX:player.x),y=Math.floor(stairWalk?retreat.doorY:player.y);
  // A sitting animation may occupy furniture. Save a walkable position instead.
  if(!valid(x,y)){
   const p=nearestPath(player.x,player.y,3);
   if(!p)return;x=p.xx;y=p.yy;
  }
  sessionStorage.setItem(accountKey(plazaPositionKey),JSON.stringify({x,y,facing:player.facing}));
 }catch{}
}
window.addEventListener('pagehide',savePlazaPosition);
function handleGatewayHash(){
 // Existing game Back links use #universes. Give them the plaza's destination list.
 if(location.hash==='#universes')$('#places').hidden=false;
}
handleGatewayHash();
window.addEventListener('hashchange',handleGatewayHash);
view3=window.mountPlaza({objects,tiles,stations,zoneById,plazaTagline,CATALOG,points:points3(),trophy:shownTrophy,notice:notify,walk:(x,y)=>walkTo(x,y,null,!valid(Math.floor(x),Math.floor(y)))})
new ResizeObserver(resize).observe(world);resize()
const spriteReadyPromise=Promise.all([initSprites(),view3.ready])
spriteReadyPromise.then(()=>{
 initVisitors();last=performance.now();drawMiniMap();requestAnimationFrame(render);window.plazaRecovery.ready()
}).catch(e=>{window.plazaRecovery.show('load');console.error(e)})

 // Returns use the same collision grid and existing game host sprites.
 function prepareGameReturn(game){
  const host=npcs.find(n=>n.game===game||(n.id==='capitalism'&&game==='capitalism'));
  if(!host)return null;
  const station=stations.find(s=>s.id===host.id);
  if(!station)return null;
  const front=station.back==='yMax'?-1:1;
  const candidates=[];
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   if(!dx&&!dy)continue;
   const x=Math.floor(host.x)+dx,y=Math.floor(host.y)+dy;
   const distance=Math.hypot(dx,dy);
   if(distance>2.6||!valid(x,y))continue;
   // Prefer the natural customer side of the counter.
   candidates.push({x,y,score:distance+(dy*front<=0?5:0)});
  }
  candidates.sort((a,b)=>a.score-b.score);
  const cell=candidates.find(c=>!occupantAt(c.x,c.y,null))||candidates[0];
  if(!cell)return null;
  route=[];arrival=null;marker=null;seatMotion=null;player.sit=null;player.walk=false;
  player.x=cell.x+.5;player.y=cell.y+.5;faceEach(host,player);
  $('#places').hidden=true;centerPlayer(true);drawMiniMap();
  return host.id;
 }
 function farewellGameHost(id,played=true){
  const host=npcs.find(n=>n.id===id&&(n.game||n.id==='capitalism'));
  if(!host)return;
  if(host.conversation)endConversation(host.conversation);
  const reserved=producer?.id===host.reservedBy?producer:bots.find(b=>b.id===host.reservedBy);
  if(reserved)cancelPlan(reserved);
  host.reservedBy=null;host.facing=facingToward(host,player);
  host.farewellStart=simClock;host.farewellUntil=simClock+4000;
  host.speech=played?'Thank you for playing. You may try other games in our plaza.':'Thank you for visiting. You may try other games in our plaza.';
  host.speechUntil=host.farewellUntil;host.talkUntil=0;
  crowdStats.bows++;
 }
// Entry flow shares the exact renderer and sprite catalog with the live plaza.
function applyIdentity(profile){
 clearMotion();
 if(stairWalk){landing.close();finishStairs()}
 if(window.NineDown?.active)window.NineDown.close();nineSpot=null;
 releaseStick();
 if(isPlayerAccount())savePlazaPosition();
 identity=profile?{mode:'player',username:profile.username,user_id:profile.user_id,appearance:profile.appearance}:{mode:'guest',username:'Guest',user_id:null};
 window.PUDecks.reset();if(profile)window.PUDecks.sync();
 state=newState();honorState={};wallet={status:'idle',balance:null,activity:[],error:''};walletRequest=null;
 if(profile){const a=profile.appearance;state.build=a.build;state.looks[a.build]={...defaults[a.build],...a};loadHonor();refreshInventory(true)}
 window.PUPhone.reset();
 route=[];arrival=null;seatMotion=null;player.x=12.5;player.y=12.5;player.sit=null;player.walk=false;player.speech='';player.facing='sw';if(profile)restorePlazaPosition();centerPlayer(true);
 syncProducer();
 $('#chat').disabled=!profile;$('#chatForm').querySelector('button').disabled=!profile;$('#chat').placeholder=profile?'Say something… (local only)':'Sign in to chat';drawMiniMap();paintWallet();if(profile)refreshWallet();
}
// Show the same 3D entrance through the cinematic doors without private labels.
function arrivalPreview(){
 if(!view3?.loaded)return null
 return view3.capture(npcs.map(n=>actor3(n)))
}

const newCuts={
 broad:[['curtain','Curtain Fringe'],['texture','Textured Crop'],['curls','Curls']],
 slim:[['wolf','Wolf Cut'],['buns','Twin Buns'],['braid','Side Braid']]
};
function starterOptions(build){
 const options=Object.fromEntries(['body','hair','top','bottom','shoes'].map(slot=>[slot,SPRITE_ITEMS.filter(i=>i.build===build&&i.slot===slot).map(i=>({id:i.id,name:i.name}))]));
 options.hair.push(...newCuts[build].map(([id,name])=>({id:'hair-'+id,name})));
 options.eyes=['Classic','Sleepy','Fierce','Watery','Droopy','Cheerful','Curious','Unimpressed'].map(name=>({id:name.toLowerCase(),name}));
 return options
}
window.PUPlazaIdentity={
 arrivalPreview,
 ready:spriteReadyPromise,
 seated(canvas,appearance,facing='s'){
  const a=appearance?.build==='slim'||appearance?.build==='broad'?appearance:{build:'broad'};
  const c=canvas.getContext('2d');
  c.clearRect(0,0,canvas.width,canvas.height);
  avatar(c,canvas.width/2,canvas.height*.92,publicArt(a),false,true,facing,canvas.height/50);
 },
 options:starterOptions,
 defaults:build=>({build,eyes:'classic',...Object.fromEntries(['body','hair','top','bottom','shoes'].map(k=>[k,defaults[build][k]]))}),
 preview:(canvas,a,facing='se',walking=false,closeUp=false)=>{const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);const scale=closeUp?Math.min(canvas.width/30,canvas.height/34):Math.min(canvas.width/46,canvas.height/60);avatar(c,canvas.width/2,closeUp?canvas.height/2+scale*27:canvas.height*.78,{creator:true,build:a.build,look:{...a,held:'held-deck'}},walking,false,facing,scale)},
 poster:posterArt,
  prepareGameReturn,
  farewellGameHost,
  enterGuest:()=>applyIdentity(null),
 enterPlayer:profile=>applyIdentity(profile),
 current:()=>({...identity})
};
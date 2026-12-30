'use strict';
const $=s=>document.querySelector(s), canvas=$('#scene'), world=$('#world'), ctx=canvas.getContext('2d'), dlg=$('#dialog');
const W=64,H=32, OX=1610, OY=145, WORLD_W=3750,WORLD_H=2030;
const project=(x,y,z=0)=>[OX+(x-y)*W/2,OY+(x+y)*H/2-z];
const unproject=(sx,sy)=>[(sx-OX)/W+(sy-OY)/H,(sy-OY)/H-(sx-OX)/W];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), key=(x,y)=>x+','+y;
let vw=0,vh=0,dpr=1,fitScale=1,zoom=1,camX=0,camY=0,follow=false,first=true,last=performance.now(),marker=null,route=[],arrival=null,now=0;
let hits=[],objects=[],blocked=new Set(),tiles=new Map(),toastTimer,player={x:12.5,y:12.5,facing:'sw',walk:false,sit:null,speech:'',speechUntil:0};
const gameBase=new URL('./',document.baseURI);
const npcs=[
 {id:'welcome',name:'Elias',title:'Arrival attendant',subtitle:'New here? Start here',symbol:'♦',x:15.5,y:11.5,facing:'w',dialog:'Welcome to Poker Universe. Let me show you around.'},
 {id:'war',name:'Commander Hale',title:'WAR',subtitle:'Military strategy',symbol:'♠',x:24.5,y:42.5,facing:'ne',skin:'#c18e72',hair:'#40483b',coat:'#53603b',accent:'#bfa76d',hat:'cap',dialog:'Recruit, every card is a decision. Conceal your strength, read the enemy and survive the reveal.',game:'war',ai:'games/war/index.html'},
 {id:'bor',name:'Madame Vale',title:'Black or Red',subtitle:'Territory & economy',symbol:'♥',x:34.5,y:42.5,facing:'ne',skin:'#e1b38f',hair:'#3c222d',coat:'#6f283e',accent:'#e2a89a',style:'long',dialog:'Welcome, strategist. Claim territory, manage your resources and outlast your rival. Nothing is quite as simple as black or red.',game:'black-or-red',ai:'games/black-or-red/index.html'},
 {id:'big-two',name:'Master Lin',title:'Dai Di',subtitle:'Big Two · 4 players',symbol:'♣',x:25.5,y:5.5,facing:'sw',skin:'#b98362',hair:'#a9aaa0',coat:'#294c58',accent:'#dabe81',dialog:'Thirteen cards, four players, one winner. Play stronger combinations and be the first to empty your hand.',game:'big-two'},
 {id:'ban-luck',name:'Auntie Mei',title:'Ban Luck',subtitle:'21 Dian · Garden table',symbol:'♥',x:39.5,y:5.5,facing:'sw',skin:'#e0b28a',hair:'#49322c',coat:'#a44f38',accent:'#ead2a4',style:'bun',dialog:'Come, sit down! Try to reach twenty-one without going over. The host can keep the banker or rotate after a chosen number of rounds.',game:'ban-luck'},
 {id:'in-between',name:'Ace',title:'In-Between',subtitle:'Play the odds',symbol:'♦',x:53.5,y:5.5,facing:'sw',skin:'#90664e',hair:'#2d292c',coat:'#a86e32',accent:'#f2c16e',dialog:'Two cards set the boundaries. Will the next card land between them? Take your chance — this is about wins and losses, never cash wagers.',game:'in-between'},
 {id:'capitalism',name:'Director Chen',title:'Capitalism',subtitle:'Coming soon',symbol:'♣',x:44.5,y:42.5,facing:'ne',skin:'#d7a682',hair:'#32312f',coat:'#354b42',accent:'#d5bd81',dialog:'Build a company, recruit talent and survive the competition. The simulation is still in development.',coming:true},
 {id:'gifts',name:'Mira',title:'Gift Retailer',subtitle:'General Shop · Mira',symbol:'✦',x:54.5,y:42.5,facing:'ne',skin:'#c68b66',hair:'#543932',coat:'#5e8675',accent:'#e3be79',style:'long',dialog:'Welcome to the General Shop. Find something thoughtful to carry, wear or give to a friend.'},
 {id:'clothes',name:'Teddy',title:'Clothing Retailer',subtitle:'General Shop · Teddy',symbol:'♣',x:59.5,y:42.5,facing:'ne',dialog:'Everyday essentials, without the capsule. Choose a comfortable outfit.'},
 {id:'community',name:'Community desk',title:'Admin office',subtitle:'Suggestions & feedback',symbol:'✎',x:13.5,y:42.5,facing:'ne',dialog:'Have an idea to improve Poker Universe? Tell us what you would like to see.'}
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
function openBillboard(){openDialog('Poker Universe','Not What You Think It Is.',null);let body=$('#dialogBody');let poster=document.createElement('canvas');poster.width=760;poster.height=342;poster.className='billboardPreview';updateBanner(now);poster.getContext('2d').drawImage(billboardArt,0,0);body.append(poster,el('p','One deck. Familiar tables. Unfamiliar worlds.'));link(body,'Open game directory','gateway.html#universes')}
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
add('billboard',10.8,24.5,8.8,.55,{id:'billboard',title:'Poker Universe',block:false});
add('companySign',3.4,10.2,8.5,.20,{block:false});
const retreat=add('retreat',1.15,13.1,4.7,5.9,{doorX:3.5,doorY:19.5});
const nineCabinets=['mint','violet'].map((machine,i)=>add('nine',i?48.1:21.1,i?26.1:18.1,1.8,.8,{
 machine,id:'nine-'+machine,name:i?'Nine Down · Violet':'Nine Down · Mint',light:i?'#da9bff':'#71ffe2'
}));
add('capsule',18.5,27.5,.8,.8,{id:'capsule',name:'Capsule machine · Arrival side'});
add('capsule',51.5,19.5,.8,.8,{id:'capsule-east',name:'Capsule machine · Classics side'});
add('capsule',38.2,26.2,1.55,1.55,{id:'robot-gacha',robot:true,name:'Robot Gacha'});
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
const backdrop=document.createElement('canvas');backdrop.width=WORLD_W;backdrop.height=WORLD_H;
const bg=backdrop.getContext('2d');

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
 c.fillStyle='#eee8d9';let a=spacedTitle(c,'POKER',titleX,titleY1),b=spacedTitle(c,'UNIVERSE',titleX,titleY2),dot=b.right+titleSpacing+c.measureText('.').width*.5,cap=(c.measureText('E').actualBoundingBoxAscent||64),r=titleFont*.065;
 bannerGeom={radius:r,start:a.edges[0].left+r,upper:titleY1-cap-r,firstEdge:a.edges[4].right,lower:titleY2-cap-r,secondEdge:b.edges[7].right,endX:dot,endY:titleY2-r};
 c.fillStyle='#c4a66c';c.font='italic 26px Georgia, serif';c.fillText('Not What You Think It Is.',titleX,255);
 c.fillStyle='#aaa79c';c.font='15px Arial,sans-serif';c.fillText('One deck. Familiar tables. Unfamiliar worlds.',titleX,282);c.fillText('Strategy, not gambling.',titleX,304);
 c.strokeStyle='#c4a66c';c.beginPath();c.moveTo(titleX,317);c.lineTo(729,317);c.stroke();
}
function resetBall(t){let g=bannerGeom,scale=titleFont/140;ballClock={start:t,last:t,x:g.start,y:g.upper,vx:140*scale,vy:0,stage:0,elapsed:0,doneAt:0}}
function advanceBall(t){const g=bannerGeom,b=ballClock,scale=titleFont/140,G=850*scale,SPEED=140*scale,REST=.51;if(b.start===null){resetBall(t);return}if(b.stage===4){if(t-b.doneAt>6200)resetBall(t);return}
 // Same rolling, ballistic fall and damped second landing as core/gateway.js.
 let dt=Math.min(Math.max(0,(t-b.last)/1000),.10);b.last=t;while(dt>0&&b.stage!==4){let h=Math.min(dt,1/240);dt-=h;b.elapsed+=h;
 if(b.stage===0){b.x+=b.vx*h;if(b.x>=g.firstEdge){b.x=g.firstEdge;b.stage=1}}
 else if(b.stage===1||b.stage===2){b.x+=b.vx*h;if(b.vy!==0||b.y<g.lower||b.stage===1){b.vy+=G*h;b.y+=b.vy*h}if(b.y>=g.lower&&b.vy>=0){b.y=g.lower;b.vy=-b.vy*REST;b.vx=Math.max(SPEED*.45,b.vx*.85);b.stage=2;if(Math.abs(b.vy)<18*scale)b.vy=0}if(b.x>=g.secondEdge)b.stage=3}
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
// Floating fabric: height, shape and lighting change continuously, no posts or rigid frame.
function flagGeometry(o,t,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches){
 const N=30,rows=[],phase=t/950,hover=reduced?0:Math.sin(t/1500)*4.5;
 for(let i=0;i<=N;i++){let u=i/N,a=reduced?0:Math.sin(u*Math.PI*2.45-phase)*(.36+.21*u),z=reduced?0:Math.sin(u*Math.PI*2.2-phase+.8)*6.5;
  let x=o.x+o.w*u,y=o.y+o.d*.5+a,lower=54+hover+z,upper=lower+112;
  rows.push({u,top:project(x,y,upper),bottom:project(x,y,lower)});
 }return rows;
}
function drawBillboard(c,o){
 const points=flagGeometry(o,now),top=points.map(p=>p.top),bottom=points.map(p=>p.bottom);
 let [sx,sy]=project(o.x+o.w/2,o.y+o.d*.5);
 // Soft ground shadow only, so players may walk below the flag.
 c.save();c.globalAlpha=.34;ellipse(c,sx+8,sy+10,o.w*13,17,'#15231e80');c.restore();
 updateBanner(now);
 for(let i=0;i<points.length-1;i++){
  let a=points[i],b=points[i+1],sw=(b.u-a.u)*billboardArt.width,sh=billboardArt.height,sourceX=a.u*billboardArt.width;
  c.save();
  c.transform((b.top[0]-a.top[0])/sw,(b.top[1]-a.top[1])/sw,(a.bottom[0]-a.top[0])/sh,(a.bottom[1]-a.top[1])/sh,a.top[0],a.top[1]);
  // Tiny overlap avoids visible cracks between projected strips.
  c.drawImage(billboardArt,sourceX,0,sw,sh,0,0,sw+(i===points.length-2?0:1.25),sh);
  let slope=(b.top[1]-a.top[1])/(b.top[0]-a.top[0])-.5;let light=Math.min(.12,Math.abs(slope)*.26);
  c.fillStyle=slope>0?'rgba(230,208,160,'+light+')':'rgba(0,0,0,'+light+')';c.fillRect(0,0,sw,sh);c.restore();
 }
 c.beginPath();top.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle='#c4a66c';c.lineWidth=1.2;c.stroke();
 c.beginPath();bottom.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle='#907749';c.lineWidth=1.1;c.stroke();
 let outline=top.concat(bottom.reverse()),xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
 hits.push({id:'billboard',billboard:o,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),polygon:outline});
}
// Illuminated flush-floor medallion. The branding stays behind walking avatars.
const floorMark={x:34.5,y:23.5,rx:115,ry:70};
function floorMarkPlane(c){let p=project(floorMark.x,floorMark.y,.08);c.translate(...p);c.transform(1,.5,-1,.5,0,0)}
function drawFloorBase(c){c.save();floorMarkPlane(c);let {rx,ry}=floorMark;ellipse(c,0,0,rx+3,ry+3,'#bba783','#918362');ellipse(c,0,0,rx,ry,'#253e38','#c2a467');ellipse(c,0,0,rx-5,ry-5,'#203530','#a58d60');ellipse(c,0,0,rx-11,ry-11,null,'#786847');
 c.strokeStyle='#a38a52';c.lineWidth=.8;for(let i=0;i<4;i++){let a=Math.PI/2*i;let xx=Math.cos(a)*(rx-7),yy=Math.sin(a)*(ry-7);c.save();c.translate(xx,yy);c.rotate(a);poly(c,[[0,-3],[4,0],[0,3],[-4,0]],'#b39b62');c.restore()}
 c.restore()}
function drawFloorGlow(c,t,force=false){if(!force&&!visible(floorMark.x,floorMark.y,6,5))return;let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let pulse=reduced?.78:.70+.16*Math.sin(t/1700);c.save();floorMarkPlane(c);c.globalAlpha=pulse;c.shadowColor='#e4c578';c.shadowBlur=22;ellipse(c,0,0,floorMark.rx-6,floorMark.ry-6,null,'#e5ca8e');c.shadowBlur=0;c.globalAlpha=1;
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e9d3a0';c.font='normal 28px Georgia,serif';c.shadowColor='#f4d688';c.shadowBlur=17*pulse;c.fillText('POKER',0,-18);c.font='normal 27px Georgia,serif';c.fillText('UNIVERSE',0,12);c.shadowBlur=0;c.fillStyle='#ae3d41';c.beginPath();c.arc(c.measureText('UNIVERSE').width/2+5,19,3.3,0,Math.PI*2);c.fill();
 c.font='9px monospace';c.fillStyle='#cfb88b';c.fillText('NOT WHAT YOU THINK IT IS.',0,38);c.restore()}

// Cached digital woodland inlay, projected onto the floor and counter planes.
let woodlandTile;
function fieldPattern(c,x,y,w,d,z,opacity){
 if(!woodlandTile){
  woodlandTile=document.createElement('canvas');woodlandTile.width=96;woodlandTile.height=96;
  const g=woodlandTile.getContext('2d');g.fillStyle='#56613e';g.fillRect(0,0,96,96);
  for(let i=0;i<230;i++){
   const X=Math.floor(rand(i,3)*96),Y=Math.floor(rand(i,4)*96);
   g.fillStyle=['#202e25','#887552','#a8a278','#36492e','#6b7346'][i%5];
   for(let j=0;j<7;j++)g.fillRect(X+Math.floor(rand(i,j+6)*10),Y+Math.floor(rand(j+8,i)*7),2+Math.floor(rand(i,j)*6),3);
  }
 }
 c.save();c.globalAlpha*=opacity;c.translate(...project(x,y,z));c.transform(32,16,-32,16,0,0);
 c.imageSmoothingEnabled=false;c.drawImage(woodlandTile,0,0,96,96*d/w,0,0,w,d);c.restore();
}
// Share the same black-to-red stops between the sign and the floor.
function blackRed(c,left,right){
 const g=c.createLinearGradient(left,0,right,0);
 ['#08090e','#150e16','#5f0b1b','#b70e24','#ee2633'].forEach((col,i)=>g.addColorStop(i/4,col));
 return g;
}
function exchangeFloor(){
 const {x,y,w,h}=zoneById.capitalism;
 for(let i=0;i<3;i++){
  const inset=.25+i*.12;
  rect(bg,x+inset,y+inset,w-2*inset,h-2*inset,0,'transparent',i===1?'#eef5f9':'#1c3346');
 }
 // Brushed steel strips set into the slate lobby.
 for(const dx of [1,8.75])rect(bg,x+dx,y+.5,.22,h-1,0,'#243749','#ccd7db');
 for(let j=0;j<5;j++)rect(bg,43.4+j*.62,43.45-(j+1)*.39,.44,(j+1)*.39,0,'#cedee44d','#c2d7e38a');
}
function classicMat(st){
 const x=st.x-.85,y=1.1,w=st.w+1.7,d=5.9;
 bg.save();bg.translate(...project(x,y));bg.transform(32,16,-32,16,0,0);
 const panel=(u,v,width,height,fill,edge,lineWidth=.045)=>{
  bg.fillStyle=fill;bg.fillRect(u,v,width,height);
  if(edge){bg.strokeStyle=edge;bg.lineWidth=lineWidth;bg.strokeRect(u,v,width,height)}
 };
 if(st.id==='big-two'){
  panel(0,0,w,d,'#472a1b','#c89154',.12);
  panel(.18,.18,w-.36,d-.36,'#11543b','#91603c',.16);
  const felt=bg.createRadialGradient(w/2,d/2,0,w/2,d/2,4);
  felt.addColorStop(0,'#148058');felt.addColorStop(1,'#064834');
  panel(.36,.36,w-.72,d-.72,felt,'#d9ba77',.026);
  for(let i=0;i<1600;i++)panel(rand(i,7)*(w-.8)+.4,rand(4,i)*(d-.8)+.4,.034,.025,'#d7eac61c');
  for(let i=1;i<8;i++)for(let v of [.12,d-.12])panel(i*w/8,v,.07,.07,'#e6c680');
 }else if(st.id==='ban-luck'){
  panel(0,0,w,d,'#711216','#ffc866',.08);
  panel(.2,.2,w-.4,d-.4,'#ba211b','#f7ba44');
  for(const u of [0,w])for(const v of [0,d]){
   bg.save();bg.translate(u,v);bg.scale(u?-1:1,v?-1:1);
   bg.strokeStyle='#ffd474';bg.lineWidth=.065;bg.beginPath();bg.moveTo(.45,1.65);
   for(const pt of [[.45,.45],[1.65,.45],[1.65,.85],[.85,.85],[.85,1.65],[.45,1.65]])bg.lineTo(...pt);
   bg.stroke();bg.restore();
  }
  for(let r of [1.55,1.43]){bg.beginPath();bg.arc(w/2,d/2,r,0,Math.PI*2);bg.strokeStyle='#ffcc605e';bg.lineWidth=.055;bg.stroke()}
 }else{
  panel(0,0,w,d,'#14151b','#ffad2b',.1);
  panel(.22,.22,w-.44,d-.44,'#25242a','#d83729',.07);
  for(const u of [.53,w-.53]){
   for(let i=0;i<11;i++)panel(u-.09,.55+i*.45,.18,.23,i===5?'#ff3b26':'#eaa137');
  }
  for(const u of [1.55,3.85,6.15]){
   const middle=u===3.85;
   panel(u-.74,2.52,1.48,2.15,middle?'#4d2224':'#322c24',middle?'#f4452a':'#eca33a',.055);
  }
 }
 bg.restore();
}
function floor(){let ts=[...tiles].map(([k,v])=>[...k.split(',').map(Number),v]).sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
for(const [x,y,t] of ts){let p=[project(x,y),project(x+1,y),project(x+1,y+1),project(x,y+1)],outdoor=t==='garden'||t==='path';if(!tiles.has(key(x+1,y)))poly(bg,[p[1],p[2],[p[2][0],p[2][1]+13],[p[1][0],p[1][1]+13]],'#344039','#17251f');if(!tiles.has(key(x,y+1)))poly(bg,[p[3],p[2],[p[2][0],p[2][1]+13],[p[3][0],p[3][1]+13]],'#4b5240','#273227');let colors=zoneById[t]?.floor||['#979b8c','#a3a697','#a2a28f','#b2b3a0'];let v=(x+y)%2?Math.floor(rand(x,y)*2):2+Math.floor(rand(x,y)*2);let polished=bg.createLinearGradient(p[0][0],p[0][1],p[2][0],p[2][1]+.1);polished.addColorStop(0,shade(colors[v],1.08));polished.addColorStop(.55,colors[v]);polished.addColorStop(1,shade(colors[v],.88));poly(bg,p,polished,outdoor?'#67231d':'#455349',.65);stoneDetail(x,y,p,outdoor);if(t==='path'){if((x+y)%4===0)rect(bg,x+.06,y+.06,.88,.88,0,'#9da491','#8a8e79');}else if(t==='garden'){if((x+y)%4===0)rect(bg,x+.10,y+.10,.8,.8,0,'#ac3125','#e9b95577');}else{let r=rand(x+21,y);line(bg,project(x+.08,y+.25),project(x+.77,y+.65),r>.5?'#d7d4aa28':'#223b342f',.8);if(x%2===0&&y%2===0)rect(bg,x+.04,y+.04,.12,.12,0,'#b29a53')}}
const redFloor=blackRed(bg,project(30,45)[0],project(40,39)[0]);
 bg.save();bg.globalAlpha=.86;rect(bg,30,37,10,10,0,redFloor,'#b38a5a');bg.restore();
 exchangeFloor();
 fieldPattern(bg,20,37,10,10,0,.56);
// Cached soft lighting on polished marble. The shape follows the isometric floor.
 function stoneDetail(x,y,p,outdoor){bg.save();bg.beginPath();p.forEach((q,i)=>i?bg.lineTo(...q):bg.moveTo(...q));bg.closePath();bg.clip();const at=(u,v)=>project(x+u,y+v);
  for(let i=0;i<14;i++){const [sx,sy]=at(rand(x+i*3,y),rand(x,y+i*5));bg.fillStyle=rand(x+i,y+i)>.5?'rgba(255,255,240,.13)':'rgba(10,22,16,.13)';bg.fillRect(sx,sy,outdoor?2:1.3,1)}
  if(!outdoor){for(let i=0;i<2;i++){if(rand(x+i*11,y+i*7)<.68)continue;const a=at(rand(x+i,y+9),0),m=at(rand(x+3,y+i),rand(x+i,y+1)),b=at(rand(x+7,y+i),1);bg.strokeStyle=i?'rgba(20,40,30,.09)':'rgba(255,250,225,.1)';bg.lineWidth=.6+rand(y,x+i)*.7;bg.beginPath();bg.moveTo(...a);bg.quadraticCurveTo(...m,...b);bg.stroke()}}
  bg.restore()}
 function lightAt(x,y,rx,ry,strength=.3){const [sx,sy]=project(x,y);bg.save();bg.translate(sx,sy);bg.scale(rx,ry);const g=bg.createRadialGradient(0,0,.03,0,0,1);g.addColorStop(0,'rgba(247,205,123,'+strength+')');g.addColorStop(.36,'rgba(241,201,117,'+(strength*.47)+')');g.addColorStop(1,'rgba(241,201,117,0)');bg.fillStyle=g;bg.fillRect(-1,-1,2,2);bg.restore()}
 for(const o of objects.filter(o=>o.type==='lamp'))lightAt(o.x+.2,o.y+.2,85,38,.38);
 for(const st of stations)lightAt(st.x+st.w/2,st.y+st.d/2,150,64,.25);
 lightAt(11.9,23.7,180,73,.20);lightAt(floorMark.x,floorMark.y,183,80,.20);
 function rug(x,y,w,d,col){rect(bg,x,y,w,d,0,shade(col,.82),'#bea66d');rect(bg,x+.12,y+.12,w-.24,d-.24,0,col,'#c6aa70');rect(bg,x+.26,y+.26,w-.52,d-.52,0,shade(col,.95),'#d4b77a');for(let xx=x+.45;xx<x+w-.34;xx+=.75)for(let yy=y+.45;yy<y+d-.34;yy+=.75)if((Math.floor(xx*10)+Math.floor(yy*10))%2===0)rect(bg,xx,yy,.14,.14,0,'#c8b08067')}
 for(const [x,y] of [[15.5,18.5],[28,15],[43,15],[28,27],[43,27],[10,29]])rug(x-1.05,y-.45,5.9,4.1,'#305c4f');
 for(const st of stations){if(!st.back){classicMat(st);continue}if(st.id==='capitalism')continue;let south=st.back==='yMax';rug(st.x-.85,south?40.6:1.1,st.w+1.7,south?6.2:5.9,st.theme[0])}
 rect(bg,30.94,40.89,8.12,5.62,0,redFloor,'#f1cd86');
 fieldPattern(bg,20.96,40.91,8.08,5.58,0,.82);
 rug(51.2,40.1,10.6,6.65,'#3d6153');rug(8.1,40.1,10.6,6.65,'#38564b');
 // Flush brass inlays around the main hall; the centre remains walkable.
 for(let x=18;x<62;x+=1.4)rect(bg,x,11.9,.34,.34,0,'#ab925d');
 for(let x=7;x<61;x+=1.4)rect(bg,x,36.0,.34,.34,0,'#ab925d');
 rect(bg,11.1,7,3.8,8.5,0,'#2d5445','#ac955e');rect(bg,11.24,7.14,3.52,8.2,0,'#356050','#d1b475');
 for(let y=7.6;y<15;y+=1.1)rect(bg,12.78,y,.45,.45,0,'#a48e5a');
 // Warm luminous brass strips, set into the stone rather than raised.
 function inlay(x1,y1,x2,y2){const a=project(x1,y1),b=project(x2,y2);bg.save();bg.shadowColor='#f3c76c';bg.shadowBlur=12;line(bg,a,b,'#cc9d48bb',5);bg.shadowBlur=4;line(bg,a,b,'#f7d98a',1.8);bg.restore()}
 inlay(17.2,11.52,61.7,11.52);inlay(7.4,36.38,61.7,36.38);
 inlay(3.5,12,3.5,14);inlay(3.5,17,3.5,30.4);
 rect(bg,2.17,16.9,2.3,1.06,0,'#213c37','#b3915b');
 rect(bg,2.29,17.02,2.06,.82,0,'#25483f','#9d804c');
 lightAt(3.25,17.2,80,31,.55);
 inlay(61.2,12,61.2,35.8);
 // Entrances get a softly glowing threshold.
 inlay(11.15,10.15,14.85,10.15);
 drawFloorBase(bg);
 function floorLabel(x,y,t){let p=project(x,y,0);bg.save();bg.translate(...p);bg.transform(1,.5,-1,.5,0,0);text(bg,t,0,0,14,'#e3cc94b0','center','700');bg.restore()}
 floorLabel(13,7.4,'ARRIVAL / EXIT');floorLabel(39,10.7,'CLASSICAL GAMES');floorLabel(35,39.25,'UNIVERSES');
 floorLabel(13.5,39.45,'COMMUNITY OFFICE');floorLabel(56.5,39.45,'GENERAL SHOP');

}

function wallY(x,y,w,c=bg,offset=0){box(c,x,y,w,.15,0,86,'#305145','#203f35','#305448','#1b3027');box(c,x,y,w,.18,0,22,'#3b4d41','#23372e','#263b31');box(c,x,y+.02,w,.2,21,3,'#b99b60','#74623d','#99834e');box(c,x,y,w,.23,83,5,'#c2a068','#857040','#a58a53');for(let i=0;i<w-.15;i+=1){let ww=Math.min(.84,w-i-.1);if(ww<.25)continue;poly(c,[project(x+i+.07,y+.16,31),project(x+i+.07+ww,y+.16,31),project(x+i+.07+ww,y+.16,76),project(x+i+.07,y+.16,76)],'#244b40','#9d8855',.9);if((i+offset)%3===1){let [sx,sy]=project(x+i+.47,y+.22,55);ellipse(c,sx,sy,13,13,'#c3aa5c25');f(c,sx-2,sy-8,4,13,'#d4b975');f(c,sx-5,sy-11,10,6,'#f0d69e')}}}
function wallX(x,y,d){box(bg,x,y,.15,d,0,82,'#25463a','#2d4e42','#254035','#1b3027');box(bg,x,y,.18,d,0,22,'#344b3b','#243d31','#253b30');box(bg,x+.02,y,.2,d,21,3,'#a88f57','#857040','#a58a53');box(bg,x,y,.21,d,80,5,'#b99b60','#857040','#a58a53');for(let i=0;i<d-.6;i++){poly(bg,[project(x+.16,y+i+.1,31),project(x+.16,y+i+.9,31),project(x+.16,y+i+.9,71),project(x+.16,y+i+.1,71)],'#24483b','#a48d59',.8);if(i%3===2){let [sx,sy]=project(x+.2,y+i+.5,51);f(bg,sx-4,sy-10,8,7,'#eacb82');f(bg,sx-1,sy-3,2,8,'#b59b64')}}}
floor();
// Tall panelled walls on the far edges, shallow cutaway rails on south/east
// edges to keep the front row of counters readable and accessible.
wallY(1,10,10);wallY(15,10,2);wallX(17,1,9);wallY(17,1,46);wallX(1,10,21);
function cutaway(x,y,w,d){box(bg,x,y,w,d,0,17,'#305145','#203f35','#305448');box(bg,x,y,w,d,17,3,'#c2a068','#857040','#a58a53')}
cutaway(62.78,1,.22,46);cutaway(7,46.78,56,.22);cutaway(7,37,.22,10);
for(let y=31;y<37;y++){let x=Math.min(7,y-29);cutaway(x,y,.18,1)}
// Entrance threshold and brass posts; no collision across the doorway.
for(const x of [10.83,15.02])box(bg,x,9.85,.22,.32,0,49,'#b99b60','#786441','#a68d58');
// Mounted poster panels: picture plane shares the same isometric projection as the counter.
const posterCache=new Map();
const WAR_MINI='JygjKSkjKSkkJygiKysmLy8oMzIqLzAoKislLS0nMzMsOzoxOjoyNzYuMjIsMDAqMDAqLy8pLy8oLS4oLS4oLzAqLzApLy8pLzAqMTErMjIrMzQtMzQtMzQsMzQsNTUtNDUuODgwPDszPDwyPT0zQEA1QkA0QD80R0M5RkU4TUo+U00/WFFCVFBBVlJCV1FCU1BCVFBCV1JDXFZGXlZGfWxVWVJETUk+RUQ6Q0M5Q0M6REI4SEQ6TUg7Uks/T0g8T0k+TUg7TUg8S0c7UEk9UEo8Vk0+VUs8cFpDaVhDYlVDaVhFc2FLgGdPfmdPe2VOfWdReWVRdmVReWhSfGhTg2xWh3BYkHZcn39knX9goH9hu5FtpYRmn35hlXldlHZclnldmHpeooBin39ioX9jnHxhpIFkmXheoH5jnHtgmXhfcVpGZ1NCbFdFdFtHeV5JKSkjKSokKiolKiokLCwmKislKiwmKislLCwmLS0mLC0mLy8oNDMtPDsxNDQtNTYuLzApLCwnKismKSolKismLCwnLC0nLS0nLy8oLi4oLy8pMTEqMzMqMzQsNTUuODctODgvOTkwOzsyPT0yPz4yPz0zQD8zPz4yQD80QUA1QEA2QUE1RkM4RUQ3R0U4Skc6T0s+UE0/V1FDV1JDVFBCVVFDV1JESEY6SUY7Q0I4QkE3Q0E3REE2SkU6SUU5TEY5T0g8TUc6Tkc7Tkg7Tkc7UUo8U0w+X1E/Y1RBZ1dEd2BIc19HgmVLhmlMlXJSj25RfWZQd2RPfmlThWtViW9WinBXjnNZkHVbknZcmHtfmnpemHlcmnpemnpem3xeo4FitYtnxJZtwJJsrodmooBjjm9XfGJMhGdRknNalHNadVxHY08+W0o7VEY4Wko6aFRCJiciJiYhJyciJiYhJSYhJichJyciKSkjKy0mLS0nLy8pNTQsLS4nKywmKywmLS4nLCwmLS0nLS0nKywmKywmKiskKyskLCwmLS0nLC0nLS8nLy8pMDApMjMqMzQsNzctOTguOjovPTswQDwxQD0yPDwwPD0yPT0zPDwyPDsyOzwzPTwzPz81Pz80Q0E2QkE2SEY4Tko8VFBAVlJDVVFCREQ4QkM3Q0I3QkE1QkI3QUA2Q0A2RkM1S0U5Tkg7UEk7UUo6UEk8UUk7Uko7T0g6U0s9Uko6Ukk5WU49YVFAeV9FkWtKlG5Nn3RQsHxQr39Yg2hNtX9S0pBav4dWoXpVi3FXsIVglXdalndc3J1pknVZk3VYl3hbmXlcmXlcmHldl3lcnHxegGJKZlE+on9ik3NYbFdEZ1I+Y1A9clpGZlNAclpFVUY3T0M4TkI3VUU6IyQfJCUfJCQfJCUfIyMfJCQfJSYgJSYhKCgiKiokLCwmLCwmLS0nLi4nLCwmKywmKiokKywlKywmLS0nLCwmKiskKislKiojKislLCwmLi4nLi8oLi8nLy8oMTIpNDQsNjYtNzcuOTgvOjkvOjkwOjowOjowOTkwODkxODgwOzsxPTwyPDwyPT0zPj01Pz4zQ0I2SUc5S0g6T0s9REM4QUE3Pj41Pj01Pz40QUA1QkA1REE1R0M4S0U4S0U4UEg7UEo6Ukk6VUs7U0o7U0s7U0s7XlA/XVE/X1JAaVZEeWBIo3hSonhUr4JYuYRX05Nf4J1ig25Vg21ViHBXlXZX0ppp2Z9pmnlZjnJWiW9Vim9WjHBWi3BWjHBWk3Vak3ZblnZZV0Y2ST4zWkk4WUk6cVdBZVE/Xkw8VEY2b1ZDclhDWEc4UUQ2Sj8zRz0yTT81ISIdIiIdISIcIiIdISMdIyQeJCUfJCQfJCQgJiYiJygiKCkjKSokLCwlKywlJygjJigiKCgjKSokKSkkKSolKiskKyslKislKSokKSokLCwmLC0mLS4nLzAnMTAoMzMpNTUrNjYsOzkuNjctNjctODcuNzcvNzgvNzYuNzguOTgvPDswPDwxPTwyPj4zPj4zQkE2SEY5QkM2QEA2PTw0PDwzPT00PT0zQEA1Q0E2RUI2RkI2SUQ4S0U4Tkc6TEY5Tkc6UEk6VUw7UUk7Uko7WEw7aFdCU0s9VUw9W1JBbFpFZFVDq3tSj3RWm3xdiHFXiHFYiXFYjXBUlXZYon1clXRXjm9Sj29SjG9Uim5Uim5TiW1TjG9UjXBVkXNXZ1A7f2FJRjwwRDowPjYtPzctQjowRj0xV0Y2VkY3aVI/VEU2VEQ2TUA1Rj0yRjwxSTwxIiMdIiIdISIdIyMdIyMdIiMeISIdIyMdIyQeJCQfJCUfJyciJiYgJygjKCkkJygiJSUgJSUgKCkjKSokKiojKyslKSskKiskLC0lLS0lLC4lLCwkLy8nLy8mMTAnMzMqNDQqNTUrODctNjYsOTgtNzYtNjcvNjYtNzgvNTUtODkvQz8zOjowQ0A0RkM2OjowODgvNzgvODkwOjowPz40Tko8RUI3QUA0Q0E1RUI1RkM2SEQ4SkQ4TEY6SUQ3SkQ4S0U4TUY5T0k6Tkc5T0g4VUs7TkY6UEc6Ukk7U0o8V0w+X1E/a1dDeWJJhmtQhm1Rim1Sjm9TlHFRnXZVpXtWqHtVqX5Yp3xXoXhVnXhXnHdYmXZXmXZWmnZXj2pLU0IzST0xRDkvPTQqOTEmOjMqPjYsRz0yclhBV0c3aVE+a1E9TD8zSz4zST0yST0xSz4xJiYgJSYgJSYgJiYgJCQeIyQeIiQeJCUfJCQfIyQeJCUgJCUgJSUgJSYgJSYhJCUgJCYgJCUfJykjJygiKSkjKiskKiokKiskKysjKisiKywkLCwmLS0mLC0lLi4mLzAnMjEoMTIpMzQrNDQrNTUrNTUsNDUsNTUsNjYtNzgtOzswPTsvQz8yPj0yQD8yPz4zPD0yOzowOTkwOjkwPDwxPz4yPz81Q0A1REE1RUI2R0M3SUQ4SkU5SEQ4SkU4SUQ3SkM3SkY5SkQ4S0Q3TkY3TUY4TUU4T0Y2U0g5Vkk5WUw8YVA/alVAhGJDgWJDbFQ+gGBDj2xNlG5Ol3BPoXZSmnJRnnZUm3VTp3tVqn5XrYFbsIReu4pgv41ifVg7TDwuUUAyPDIoOTEnODAnNzAmODEpQDgtST4zTkI1TkE1Wkc4Sj0xSDsyTEA0TEAyU0Q1KCkhJychJyghJSYfJichJicgJycgJicgJichJicgJSYfJCUgJSYgJCUgJCQeIyMdJCQfIyUfIyUfJCYgJiciJSchKCgiKSojKiokKiojKiojKiokLCwlKyskLCwnLC4nLi4oMDAoMDEpMTEpMzQrNjUsNzYtNzctOTkwODkuOjkuPzwxPDwxPDwwOzsxPTwyOzsxOjsyOzoxQkA0Qj8zREE1SUQ3RkM2RkM2R0M2SEQ3SkY4TUc6S0U4TEY5SkQ3TEY4S0Q3TUY4TkY5Ukg4VEk6Vkg4WUs6W0w6YE88ZVI9cFg/blY+cFY9hWFDpnBHrXNGkWlHqHRMlWxLkGtKk2xLk21Nk25NlG1MmnFOmnNRoHhWo3tWpXtYpHZQV0EvTTstRDYqNy4lNC0kNS4lNjEnPDQsPjcuRTwyQDctRTowTT8yQzowSj8zVkY1bFQ+KSghKCggJyghJiYfJiYfJicfJycgJSYfJichJyggJicfJiYfJicgJyYgJicgJCUfJCUfJCcfJichJSYgJSchJichJyciKCkiKSojKSojKisiKiojKisjLCwkLS4kMC8mMTAoMzIpNDMpNzYrNjYsOTguOzkuOTguOjkvOjkvPDsvPDsvPTwyOzsxPDwxOTkwODkwOjoxOzsyPD0yQUA0Q0A1SUU3TEc4UEo6UUo7Uko6UUo5UUg6UEg4Ukk5UUg5UUg4UEc4UUc4U0k5Wkw6ZVM9aFI9alI7aFI+cFc+cVg/eV1CimZGjGdHh2RFiWRFlmxIo3FJnW1ImWxGoHBKonJKo3NNnnFNnnFMpHZQp3dPqHhRqnxVrH5XmmlDck80f1U3RzkqPDEnNy4kPDMpNjEpOjIpOzUsPjcuPjYtQDctQDguRjswTj8yZ1E/f19HJyYfKCghKikiKCggKSkiKCghJyghJiYfJSYfJSYgJichJScgJiYfJicgJyggJycfKCkhKCghKCkhKSkhKCkhJichJigiKCghJychJighKSkjKiokKisjLCwkLS0mLy8nMDAoMDAoMzIpNDQqNzYsODcsODgtOTkuOjgtOzkvPTswPTovOjowOzowOzwxPDswPDsxPDwyPTwyPTwxPj0yQ0A0Q0E1R0Q3UEg4Ukg4WE08YFE+XlA+YFE9XlE9W048Wk06blY8e1w/gF9BXE88a1Q8pHBGr3hLkWZDlWlFw4BKuXlGqnRHm29JnG1Gnm5In25GrnVHqHBDr3VHtXlLuX1Nu39PwoNQyYlU2JNZ4pte5Z1f3ppf1ZZg0ZRh05VhaEs0QzUpPjMnOC8lNzAmPjUrMi0lNzIqOzMsOTIpOjMqPTUqSDwwVkU2cFZCsIJeIyQdJCYfJSUfJycgJycfKCghKSkiKSgiJyggJycgJyghJycfJycgJycgJSYfJyggJycfJicfJicgKCghKCggKCkiKSkiKCghJyghJykhKCkhKioiKisiLCwkLC0kLSwlLS4nLS0mLi4oLi8oMTEoMzMqNjUtNjYsOTgtODcsPDovOTkvPTswPTwvPjwxPDsxPjwxPj0xPj0yPz0yQUAzQkA0RkI1SUU4SkU3Ukk3V0s6Z1M8dVpAalhAZVU/bVU9hWJCel5BdFk/fl0/s3pKjWZEoHJKuX1NsX9TpnpQr4BUt4RUxIlVxYlV0o9Y5ZhY4JJR0oZN/LVu9q9p86BX+rp1/NKR/bx3/bhz/bp1+7Jv5Z9g3Ztg1pdf2ptjsnhLcE40Tz0tQjUqST4yPTUrLysjMi0mNTAoOzMqOjInPTMqRTkuU0IxXUo4pnhXoXZWIiMeJCUeJSUfJCQeJSUfJiYfJyghJycgJyggJicfJicfJicgJyggJiYfJicfJicfJSUfJSYfJicfJSYfJicgJychJyggJiYgJichKCgiKSkhKCgiKiojLCwkLS4lLi4mLi8nLy8nMDEoMDApMDAqMTIqMjIqMjIrMjMqNjYtNjYtNjYtODgvODguOzovPDswPj0xQD4yQD8yREEzREI0RkM3R0M2S0U3Tkg3UUk5Vks6YFE8ZFM8blpCdV9GcV5GcF5FdF9EeWBFfmNGhmdIjGpHlHBMn3VNr4BStYNTvYVUvYNSwYVSw4ZR2JBU5JhX7Z1Z7JlU7ZhT+Kdf+7Bn/bJp/bBo/K9n+7Bp+61o+7Jv/bp0/r59+bJx+bN2+bFxw4ZXkF89RjksQDcsOjQsNTAoMi0lOTIqPTQqVEAwWEIxYUo3blI9iWVIh2VLtoReISIbIiMcIyQdIyQdJCQeJCUeJCUeIyQdJSYfJiYfJiYfJSUeJicfJiYfJyYgJicfJicfJiYfJiYgJiYgJiYgJicgJychJiciJichJychJyghJygiKiojKyojLSwlLy4mMDAoMTAnMjIpMzMpNTMrNDQqNjYrNTUrNjYsOTgtODcuODctODguODctOjkvOjovPj0xPz4xQT8yQkAzQ0E0RkI1SEM1SUQ2TEc3UEk4VUs6ZFI8ZVM9clxBdV1DeWBFemJGemJGfGNGf2RHh2pLkW5Ns35QxohUzYxU3JZd8aRe2pJb0YhQwH1Lo29C3o1O5ZNQ+sqO/uWx+8N+/cyG/dGP/tKQ/tOR/s+L/caC/sWB+65p8aNf5ZhbrHRMj2NCcVA5ST0wPTQqOzQrNDAnMi0mOTIpODAmRzouaUw2dFU9i2RIclQ8fFxDoHRUrH5aISEbIiIcIyMcIyQdJCUeIyUeJCUeJSYfJSYeJSYeJiYfJyceJycfJiYeJicfJiYfJycfJyYeJicgJyghJychJygiJighKCghKiojKiojKSojLColKyokKyojLS4mMC8oMTEnMjAnMC8pMDAoNDMpNDMpOTYsPTktPDktPDouOzkuPTkuPDotPjsvPzwwQj4xRUEzREI0REEzQj8yQ0AySEM2S0U2VEs5YFA8bVY/XlE+X1NAc19FcFxEbFpEa1pEdV9FfWFFcFlCbVhAaldAcFlAcFg/hWNDwn1GpHVMoHJKoHBIpHJIu3tJ1IhM0YdM345N6pdQ9pxP/qtc/bdo/suC/ciA/q9i959X7pdR6JZUoGhCZk03clE3q3FFXEY0UEI0QjgtOjUsMy4nMy8mNS4kOjEnPDEnTT0wclE5pHNQimNHiGNIqXxXsoJdt4ReIiIbISIbIiQeIyUdJCUeJCUeJCUdJSUeJycfJiYfJiYfKCcfKCghJiYfJicgJycgJycgKSgiLCwlKyokKyokKyskKyokLCslLCwkLS0mLS0mLSslLCwkLCwmLS0mMDAnLy4mMC8nMjIoNDMqNDMpNjQqOjgsPTkuOzgtOTctOTcsOjgvPjswPzwvQj4wRT8yTUU1UEc2Ukk3Vkw6V006WE89WU8+YVI9YFI/bllBbllCZVZBZFZCYlVAYFNAYlRBZVZCZVZBaVlEclxFd11EgWFErHhMrndKlmpGhWNDhGJDgV9Ce11AfF1BgGBCjGRDk2ZBoWpCuHNB2IBA+5FG941E4IA91IFEzYBK+qZa45FSWUMySDouT0AzTUAzUkEzQzkvPDYsNzIpMi4lOjEnQDQpWkMvV0IxXEYyak84mGxOkWhKqHVTvYJZu4Rcn3dYISIcISIcIiQcIyQdIyUdJCQdJiUeJSYeJycgJyYgKCchKSghKiojKikiKyojKyojLSwkLi0lMS4mLS0mLS0mLSwlLSskLi0lLi4mLi0mLSwlLSslLCwlKyskLi0lLy0mMC8oMjAoNjMpODUsOjcsPTktRD4xQT0xPzwvPTovPjwuPzwvQz4xRkEySkM0TEQ2UUk3U0o4Vko5VEs5VEw6V007WE08W089W1A+WlE/XFJAX1NBYVVDZVdEZlZDaVdBbVtEb1tDc11Fc15FdF1DdlxCe2BFhWVHk2dFmGlEr3JF1ohMmWhDlWhF3oZJm2lDxntF/r5t/cB0/cl++fbx/uvE/cV4/LNi/aha+ZxSck40Tj0uQDYrOjMpQTguQzoxPzgvODIrOTEoOzMpSTkrVEAwdlQ6mmZEeVY7clI8oG1Ml21On3NTiGpQhGhRgWZRISEbIiIcIyMdIyQdIyQeJSUeJiUeJiYeKCghJyYfKSchKCcgKikjKiojLSwkLSwjLi0lLSwkLSwlKyslLCwmLCslLCwjLSwlLSwlLi0mLi0mLSwmLSwnLCwkLS0lLi4nLi8mMTAnMjEoNjUqOTYtPDktPDgsPDktPjouPzwvQTwwRT8zR0E0R0EzTUU1UUc3UUc3Ukk4VEs4VEo4VEs7WU07X1JAXFA+XlA+ZlM+b1pBeF5EfGBEhGNFiWVGi2ZFkGpIk2tJmm9Li2VGYk46UkU0WEc2jmNBXko4cVQ7pGtCil8/rG1Cu3VEyHtE0n5C44VC9IlA+phG+rVg/ffe+qda645ItXFFoWtElmdHYkcxSTksQTguOTMqODIqOjQtNzInPDMpQTYrTj0tTTwsbU42g2BEhGBFc1dBgGFIi2hOkGxRhmpTgmdRgmdRgmdRIiIcIiIbIiMdJCQdJCUeJiUeJicfJygfKCghKCchKCchKCchKikiLCskLC0lLS0kLCwkKyolLCwlKyokLCokKiojKikjKikkKikjKSkjKiokKikjKSgjKikjKiokLCslKysjLSsmMDAoMjEpNjMqNjMqNjUrOTcsPDgsPjovPjwvPzwwQDwvQj0wRUEzRkE0TEQ1UEc2UUg3UUk4W1A8YFI+aVY/bVdBaFZAaVY/aFZAbVpDd2BIcFxGa1pFb1xHblxIbVtGbltFYFE+SkI0RD0xRz4wTkIyUUQ0YU04Yk46YE47alQ9e1tBgWFFhWJEj2VCrXFE5YVD85FG/adR85lVwnNCsnRIn2xJnmxInGtGSzwvPTUqOTEnNzEoOTEoQzcsTDwuY0gzfFY7b1A7f1pAmWlJk2pMp3RRnHJTlHFVl3NVm3RYn3NUIx4WknBWIiIcJCQdJCQeJSUeJiUeJiYfJichKikiKSghKCgiKCgiJyYgKSghKyokKikiLCskLCskLCskLCslLSwmLSslKyokKyslLCslKyokKikjKikjKSgiKCgiJychKCkiKiojKSojKyslMC8oMjAoMzIpNDMqNjQrODYsOjgtODgtOjkvPDouQD0wQD0vREEzS0Q1Tkc2VEo5V0w7XVA9YFI8ZlZBbVlBc15GdF5GcV1GcF5IcF1HblxHbV1IcF5Kc19Kb15JVk0+WU4+U0o8Qj0wPTguRT8ySD8xU0U2S0IzWUs7V0o6bFhDa1dCemFJgGJIg2RIiGdIkWlHl2tInWxHnmxGpm1GpW9MmGxJUT8vQTYqRDovQDYrPjQpQDQqQjYrWEQzWkUzcFM7n25NlGhKnm9Ol3FUo3dYnnVXnndYl3RWmHVam3dbnnxgVUIzl3VaJychJyYgJiUfJiUfJicgKCchKSkiKikjKiojKigjKSchKSgiKSgjKSoiKykjKikjLCslLSwlLCslLSwkLSwmLSslLS0mLSslLS0mLCslLCslKyskKiokKyskKyojKyokKiojLy4nMTAnMTAoMzMrNjQrODcsOzgtPDovPzsvQj0xQjwxQz8yQz8yRkM0SkQ3TUc4RUI0SEQ1V0w7TUY2VEs6X1E/cl1HblxFalpHaVpHZ1pHaVtIaFtIa1xJalxKY1dGSEI3RkA0RT8zQj0xTEQ2YVNBZFVDV0s6ZFNAWEo5aldDdV9Hh2dLimlPkm1Ok21PlmtMl2xLl21Ln3BNpXJOp3ROq3NNrXpSX0o2SDsuRTgsRDcrTj0uTj0vVEIyaU02h2FHcFI8kGxQiWhPjWxSmXVZlnRaknJXmHdblHJWnHldnnpdLiUcl3VZm3lfKSgiKCggKCghKCchKCciKSkjKiojKiojKyokKyojKSgjKCgiKSgiKikjKiojLCslLSwlLS0mLi0lLywmLiwnLi4mLiwlLi0nLiwmLi0lLCwjLCskLS0lLCslLCslLCskLi4mMDAnMzIpNTMqNTQqOjcsPzovPjsvQTwwQz8yQz8yRkAzREE0RkI1SkY3TUc4Tkg5PzswPDswQD4xRkI0TEY4UUo6WU8+W1FAaVpFbFxIcV9Jbl9LbV9LcmJMcV9KYFVDR0M4REEzSkM2UEg6WE08cmBLcl9Mc2JOfWZQgWhRgGdPi21Ti21TjXBTjW5SlHFTlHFSlXBQnHRTnnRTonZRc1U9kmhFZEo3W0UyUT4vUz0tV0AxcE84bFA6b1I6n3VUk21PoHpal3NUl3VYon1eo39gn3tdmXhbjHJXaVdGim5UiG1VIh4WoX1dnXtfKCcgJyYgJyYhKSghKCghKikiKiojKikiKyoiKSgiKikiKikjKykkKyojKyskLi0lLi0lLSskLS0lLi0lLy0lLi0lLi0mLywlLy0lLy0kMS8nLy0lLy4mMC8mMjAoMTEoMzIpNjMqODYqOTYsOzcsPjouQTwxQDwwQz4xQz4xRT8zRkE0RUE0R0M2R0M2Qj4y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HBgPGxgQHhsSHhsTHhoRIR0VHxoRHxoSIR0UIBsTHxwUHhsUIBsUHRkSHhoQHBkRHxoRHxsSHhsRJSAXKCIYKyQZLCQZMiccJyEXLSQZFxQPKiEVKiIYKSEWMCgbLyUaLCUZJyQaKiQbOjEkMSoeMiofLiccNy8jNCshLikeKSYdPTMoMCogKSUdPjcpMishJiMaJyIYLSYdLCUaJh4VHBgRKCEYIRwWOCshSTwvJyEZODAlJx8YHRoTclY7glUzMyUZIx4VJSAYNy8iJB8ZMyofHBgRHhsUIR4WIh4XIR0XIx4XMi4mMCsiOzIpRT01KyceIx4VIx4XGRcPMSYbFBMNGhgPGBYPGhYOExELHxkONiobQDMmYU88NSkiKyAaGxgQGhYPGBUOHxwUHhoRHxoSHhoSHhsTIR0VIRwUIh0UIh4VIBsSHRoQHhkRIRsTHRkQHRoRHhkQIRwUHBgPHhsUIBsTHhkRHRgQIRwSJSAWHRkRIRwTGBUOIBkQIRsSIx0TJiAWJiAWKCAVLCIXLiUaJx8UIBsSEhAMHBoRLSUbJiEWKSMYJyIYOSwfKyQbKyUcNSwiMCoeTEEzMyshKyMbOS8jHBoSQDUpQDElFRQNDw4INCofIBsTIBsUKiMaHBoRIx0WIxwUHBkSHRgROC4jMCUeSjsuNiohMywhHhwTQzYqIhwUIBoSJSAYJiAZNCsdKiAXQjQnPzMnHRoSKiQaGRcRIh0WIh4XIiAZJSEaKiQeMy0mJB8YKyUcIh0XJCAYJiEXJiAWHhkRIRwUIBkQOCseNykdHBgOFREMGxcOHBcPLCMbV0c4KB8XJB0UHBgRGxcQHBgQHhsSIB0VHhsTHxsSHBgPHhoSIRsSHxoQGBQNGBQMFxMMFhIKHRkRFxQMFhMMFRMNFhMMGxcRHBgRHBcQGxcRJB8XIBoRIBsSHRkQGRQNHhkQIx0SIhsQHhgPJR4UHxoRIBkRJB4TJyAWJR8VHxsSOCoaKCMZMyoeOTAlKSQcOTEnOTImPDMnKCMaMCogJh4VSzwsQDUmQTUoPzQkKCEbFxQNDg0IERAMGxkRIBsTIhwVLCQZSTorJyMZKyQdFxQOFxQNJyIZJR0WKyQcOC0lNiogMyMZGBYOFhIMOzQnHxsTFBEKHRkSIh4VLiMXPC8hOS4iKyUaHRgRJiEYJCAXJyIcJyMcWlRLLCcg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';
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
function physicalBoard(c,o,bottom=69,height=47){let {x,y,w,d,title}=o,ww=o.type==='sharedShop'?7.4:Math.max(2.35,w+.16),bx=x+(w-ww)/2,by=o.back==='yMax'?y+d-.35:y+.15;let frame='#c0a46c',dark='#6b5938';let postLeft=bx+.16,postRight=bx+ww-.24;for(let px of [postLeft,postRight]){box(c,px,by,.15,.17,27,bottom-25,frame,dark,'#aa8c53');box(c,px-.05,by-.05,.25,.27,28,3,'#e2c991');box(c,px-.04,by-.04,.23,.24,bottom-4,4,'#d3b274')}
box(c,bx,by,ww,.20,bottom,height,'#d9bd82','#79623d','#b69a60','#3f3829');let a=project(bx+.07,by+.207,bottom+height-3),b=project(bx+ww-.07,by+.207,bottom+height-3),d0=project(bx+.07,by+.207,bottom+3);let art=posterArt(title);c.save();c.transform((b[0]-a[0])/art.width,(b[1]-a[1])/art.width,(d0[0]-a[0])/art.height,(d0[1]-a[1])/art.height,a[0],a[1]);c.imageSmoothingEnabled=true;c.drawImage(art,0,0);c.restore();let u=project(bx,by+.22,bottom+height),v=project(bx+ww,by+.22,bottom+height);line(c,u,v,'#f4d79a',1.2);
// Brass attachment bolts at both board ends.
for(let k of [bx+.035,bx+ww-.035]){let [sx,sy]=project(k,by+.225,bottom+height-3);ellipse(c,sx,sy,1.5,1.5,'#f3d99b','#6b5533')}
let n=npcs.find(n=>n.title.toUpperCase()===title||title==='CLOTHING'&&n.id==='clothes');let pt=project(bx,by+.225,bottom+height),end=project(bx+ww,by+.225,bottom);if(title==='GENERAL SHOP')hits.push({id:'shared-shop',shop:true,x:pt[0],y:pt[1],w:end[0]-pt[0],h:end[1]-pt[1]});else if(n)hits.push({id:n.id,npc:n,x:pt[0],y:pt[1],w:end[0]-pt[0],h:end[1]-pt[1]})
}
// Side-wall booth: counter front and sign are orientated along the x wall.
function drawSideBooth(c,o){
 const {x,y,w,d,back,title}=o,[a,b,g]=o.theme,near=back==='xMin',edge=near?x+w:x,boardX=near?x+.13:x+w-.35;
 shadow(c,x,y,w,d);box(c,x,y,w,d,0,24,a,b,shade(a,.83));box(c,x-.04,y-.04,w+.08,d+.08,24,5,g,shade(g,.7),shade(g,.84));box(c,x+.10,y+.10,w-.20,d-.20,29,2,'#d0bc92');
 // Cabinet panel on the visible side; service position is the inward side.
 for(let i=.14;i<d-.35;i+=.61){box(c,x+w-.04,y+i,.06,.48,3,17,shade(a,1.18),b,shade(a,.96),'#a09067');box(c,x+w+.02,y+i+.05,.025,.38,6,1,g)}
 box(c,near?x+.55:x+.39,y+.45,.34,.42,31,2,'#e5dfc7');box(c,near?x+.54:x+.42,y+.95,.33,.27,31,4,'#364c40');
 let by=y-.08,ww=d+.16,bottom=61,height=50;
 for(let py of [y+.12,y+d-.24]){box(c,boardX,py,.17,.15,27,bottom-25,'#c0a46c','#6b5938','#aa8c53');box(c,boardX-.035,py-.04,.24,.23,28,3,'#e2c991')}
 box(c,boardX,by,.20,ww,bottom,height,'#d9bd82','#79623d','#b69a60','#3f3829');
 // Left-to-right readable artwork on the visible side, including the rear-facing outdoor counter.
 let xp=boardX+.207,A=project(xp,by+ww-.07,bottom+height-3),B=project(xp,by+.07,bottom+height-3),D=project(xp,by+ww-.07,bottom+3),art=posterArt(title);
 c.save();c.transform((B[0]-A[0])/art.width,(B[1]-A[1])/art.width,(D[0]-A[0])/art.height,(D[1]-A[1])/art.height,A[0],A[1]);c.drawImage(art,0,0);c.restore();
 let p1=project(xp,by+ww,bottom+height),p2=project(xp,by,bottom+height),p3=project(xp,by,bottom),p4=project(xp,by+ww,bottom);line(c,p1,p2,'#f4d79a',1.2);
 let n=npcs.find(n=>n.id===o.id);if(n)hits.push({id:n.id,npc:n,polygon:[p1,p2,p3,p4]});
}
function leaf(c,x,y,angle,len,wid,col){c.save();c.translate(x,y);c.rotate(angle);c.fillStyle=col;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.45,-wid*1.5,len,0);c.quadraticCurveTo(len*.45,wid*1.5,0,0);c.fill();c.fillStyle=shade(col,1.3);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.45,-wid*1.5,len,0);c.fill();c.restore()}
function plant(c,x,y,w,d,flowers=false){shadow(c,x,y,w,d);box(c,x+.08,y+.08,w-.15,d-.15,0,11,'#b0775a','#7d4e39','#9d654a');rect(c,x+.14,y+.14,w-.27,d-.27,11,'#3b2c20');let [sx,sy]=project(x+w/2,y+d/2,12);
 for(let i=0;i<30;i++){let angle=i*2.399,r=4+(i%5)*2.3,h=7+(i*7%23);let xx=sx+Math.cos(angle)*r,yy=sy-h+Math.sin(angle)*4;line(c,[sx,sy],[xx,yy],'#35512f',.7);let col=['#315c42','#4a7c52','#659464','#2a4a35','#557f49'][i%5];leaf(c,xx,yy,Math.atan2(yy-sy+h*.55,xx-sx)+(i%3-1)*.35,8+i%4,2.6,col);
  if(flowers&&i%6===0){let flower=['#e8c28b','#efa889','#d58f92','#edd9b2'][(i/6)%4];for(let k=0;k<5;k++){let a=k*Math.PI*2/5;ellipse(c,xx+Math.cos(a)*2.2,yy-3+Math.sin(a)*1.6,1.8,1.4,flower)}ellipse(c,xx,yy-3,1.1,.9,'#c98f2e')}}}
function cushion(c,x,y,w,d,z,col){box(c,x,y,w,d,z,5,shade(col,1.23),shade(col,.72),shade(col,.98),'#162e24');rect(c,x+.06,y+.06,Math.max(.02,w-.12),Math.max(.02,d-.12),z+5,shade(col,1.12));for(let k=.18;k<w-.08;k+=.24){let [a,b]=project(x+k,y+d*.48,z+5.3);ellipse(c,a,b,1.4,.8,shade(col,.61));line(c,[a-1,b-1],[a+1,b-1],shade(col,1.47),.7)}}
const creatorSignArt=document.createElement('canvas');creatorSignArt.width=720;creatorSignArt.height=190;
let creatorSignKey=null;
function drawCompanySign(c,o){
 const art=creatorSignArt,ac=art.getContext('2d'),logo=document.querySelector('.brand-logo'),ready=!!(logo&&logo.complete&&logo.naturalWidth);
 if(creatorSignKey!==ready){creatorSignKey=ready;ac.fillStyle='#172a24';ac.fillRect(0,0,720,190);ac.strokeStyle='#d2b476';ac.lineWidth=3;ac.strokeRect(7,7,706,176);ac.strokeStyle='#9f8a53';ac.lineWidth=1;ac.strokeRect(14,14,692,162);
  if(ready){ac.save();ac.filter='invert(1)';let h=128,w=h*logo.naturalWidth/logo.naturalHeight;ac.drawImage(logo,24+(142-w)/2,31,w,h);ac.restore()}else{text(ac,'jDeaMouse',92,78,20,'#dfc58d')}
  ac.fillStyle='#f0e4c9';ac.font='38px Georgia,serif';ac.textAlign='left';ac.textBaseline='middle';ac.fillText('The Mouse Has Ideas.',184,59);
  ac.font='19px monospace';ac.fillStyle='#d8bd85';ac.fillText('IMAGINATION IN CREATION',184,105);
  ac.font='15px system-ui,sans-serif';ac.fillStyle='#c3c2ab';ac.fillText('© 2026 jDeaMouse. All rights reserved.',184,145);
 }
 const {x,y,w}=o,z=35,h=64;box(c,x,y,w,.20,z,h,'#d2b476','#796941','#ac935f');
 const a=project(x+.08,y+.21,z+h-3),b=project(x+w-.08,y+.21,z+h-3),d=project(x+.08,y+.21,z+3);
 c.save();c.transform((b[0]-a[0])/art.width,(b[1]-a[1])/art.width,(d[0]-a[0])/art.height,(d[1]-a[1])/art.height,a[0],a[1]);c.drawImage(art,0,0);c.restore();
}
// One projection for the treads, walking path and tap target.
const flight={count:9,rise:10,run:.53};
let staircaseArt;
function drawRetreat(c,o){
 const {x,y,w,d}=o,right=x+w,foot=y+d,top=foot-flight.count*flight.run;
 const height=flight.count*flight.rise;
 const [u,v]=project(x,foot);
 if(!staircaseArt){
  const art=staircaseArt=document.createElement('canvas');
  art.width=860;art.height=990;
  const g=art.getContext('2d');
  g.scale(2,2);g.translate(44-u,378-v);
  shadow(g,x,y,w,d);
  const brass='#d4b370',jade='#144238';
  function beam(a,b,width){
   g.lineCap='round';
   line(g,a,b,'#523e2a',width+1.7);line(g,a,b,brass,width);
   line(g,[a[0],a[1]-1],[b[0],b[1]-1],'#fff1bf',.8);
  }
  function glow(a,b,r){
   const light=g.createRadialGradient(a,b,0,a,b,r);
   light.addColorStop(0,'#ffdd944d');light.addColorStop(1,'#ffc36a00');
   ellipse(g,a,b,r,r,light)
  }
  // Raised landing, recessed timber arch and an illuminated transom.
  box(g,x,y,w,top-y,0,height,'#deceac','#615842','#aa9570');
  rect(g,x+.88,y+.04,w-1.76,top-y,height,jade,brass);
  const h=146,L=w*32;
  box(g,x,y,w,.22,height,h,'#665138','#694c33','#493122');
  g.save();g.translate(...project(x,y+.22,height+h));g.transform(1,.5,0,1,0,0);
  for(let i=0;i<L-2;i+=4)f(g,i,0,2,h,'#ac7749');
  const glass=g.createLinearGradient(0,42,0,h);
  for(const [t,col] of [[0,'#09241f'],[.45,'#21443c'],[.85,'#806e47'],[1,'#ffdf97']])glass.addColorStop(t,col);
  function arch(k,colour){
   g.beginPath();g.moveTo(k,h);g.lineTo(k,78);g.bezierCurveTo(k,24,L-k,24,L-k,78);g.lineTo(L-k,h);
   if(colour){g.fillStyle=colour;g.fill()}
   g.strokeStyle=brass;g.lineWidth=1.5;g.stroke()
  }
  arch(14,glass);arch(19);
  for(const a of [6,L-9]){
   g.shadowColor='#ffc97a';g.shadowBlur=12;f(g,a,55,3,81,'#ffe6a9');g.shadowBlur=0
  }
  f(g,-4,1,L+8,32,'#102d28');g.strokeStyle=brass;g.strokeRect(-4,1,L+8,32);
  g.lineWidth=.6;g.strokeRect(-1,4,L+2,26);
  g.shadowColor='#f9d291';g.shadowBlur=6;
  g.font='bold 16px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffeabb';
  g.fillText('THE RETREAT',L/2,18,L-15);g.restore();
  box(g,x-.12,y-.06,w+.24,.39,height+h,4,'#efcf8b','#967543',brass);
  // Stone nosings, under-step lighting and a continuous woven runner.
  for(let i=flight.count;i>0;i--){
   const z=i*flight.rise,a=foot-i*flight.run,b=a+flight.run;
   box(g,x,a,w,flight.run,0,z,'#e3d5b7','#8d816b','#95866f');
   box(g,x-.02,a,w+.04,flight.run+.015,z-2,2,'#e9dcc0','#ae986e','#d2bf94');
   g.save();g.shadowColor='#ffbb50';g.shadowBlur=7;
   line(g,project(x+.035,b,z-3),project(right-.035,b,z-3),'#ffe5a0',1.7);g.restore();
   const l=x+.88,r=right-.88;
   rect(g,l,a,r-l,flight.run+.02,z+.4,i%2?'#195447':'#174f43');
   poly(g,[project(l,b,z),project(r,b,z),project(r,b,z-10),project(l,b,z-10)],'#103b34');
   for(const k of [l+.05,l+.14,r-.14,r-.05]){
    line(g,project(k,a,z+.5),project(k,b,z+.5),brass,.85);
    line(g,project(k,b,z),project(k,b,z-10),'#b1965c',.85)
   }
  }
  for(const side of [x+.19,right-.19]){
   for(let i=0;i<=flight.count;i++){
    const a=foot-i*flight.run,z=i*flight.rise;
    beam(project(side,a,z),project(side,a,z+36),2.4);
    ellipse(g,...project(side,a,z+7),2.8,1.7,brass);
   }
   beam(project(side,foot,36),project(side,top,height+36),4.4);
   beam(project(side,top,height+36),project(side,y+.22,height+36),4.4);
   box(g,side-.22,foot-.24,.44,.44,0,31,'#bda46d','#16392e','#204c40');
   box(g,side-.24,foot-.26,.48,.48,31,3,'#ead39a','#a18b59',brass);
   const [sx,sy]=project(side,foot,44);
   glow(sx,sy,34);
   box(g,side-.13,foot-.13,.26,.26,34,17,'#e5c481','#ffd98b','#fff3be');
   box(g,side-.17,foot-.17,.34,.34,51,2,'#e9d29b','#907944',brass);
   ellipse(g,sx,sy-12,2.5,3,brass);
  }
 }
 c.drawImage(staircaseArt,u-44,v-378,430,495);
 hits.push({object:o,polygon:[project(x,y,height+150),project(right,y,height+150),project(right,y),project(right,foot),project(x,foot),project(x,foot,52),project(x,y,height)]});
}
function furniture(c,o){let {type,x,y,w,d}=o;let [sx,sy]=project(x+w/2,y+d/2);switch(type){
case 'retreat':drawRetreat(c,o);break;
case 'billboard':drawBillboard(c,o);break;
 case 'companySign':drawCompanySign(c,o);break;
case 'honor':drawHonor(c,o);break;
case 'shopWall':wallY(x,y,w,c,o.panel);break;
 case 'partitionX':case 'partitionY':box(c,x,y,w,d,0,24,'#34564a','#213f34','#345348');box(c,x,y,w,d,24,3,'#c2a068','#857040','#a58a53');break;
 case 'sharedShop':case 'officeDesk':{
  shadow(c,x,y,w,d);box(c,x,y,w,d,0,24,'#365b4d','#263b32','#3e5e50');box(c,x-.04,y-.04,w+.08,d+.08,24,5,'#b79d68');box(c,x+.10,y+.10,w-.20,d-.20,29,2,'#d0bc92');
  if(type==='sharedShop'){
   for(let i=0;i<5;i++){let col=['#a94f58','#416b5d','#b79960','#c97768','#456b80'][i];box(c,x+.35+i*.85,y+.35,.65,.65,31,9+i%3*3,col);box(c,x+.62+i*.85,y+.35,.12,.65,40+i%3*3,1,'#dec891')}
   for(let i=0;i<5;i++){let col=['#dfd5bb','#536e8b','#7b5348','#3e776a','#87545e'][i];for(let j=0;j<3;j++)box(c,x+w-4.65+i*.8,y+.35,.55,.58,31+j*3,3,col,shade(col,.7),shade(col,.85))}
   box(c,x+w/2-.08,y+.1,.16,d-.2,31,6,'#b79d68');
  }else{box(c,x+w*.5-.6,y+.4,1.2,.6,31,2,'#eee4cb');box(c,x+w*.5+1.4,y+.3,.8,.6,31,4,'#314b40');box(c,x+.4,y+.4,.55,.68,31,8,'#a88b54')}
  physicalBoard(c,o,61,50);break}

case 'exchangeRail':{
 const [u,v]=project(x+.2,y+.16,35),length=(w-.4)*32;
 c.save();c.translate(u,v);c.transform(1,.5,0,1,0,0);
 const chrome=c.createLinearGradient(0,0,0,5);
 ['#697983','#fafdfd','#93a6af','#354858'].forEach((col,i)=>chrome.addColorStop(i/3,col));
 f(c,0,0,length,5,chrome);
 f(c,16,3,length-32,25,'#101c2a');c.strokeStyle='#d8bd83';c.lineWidth=1;c.strokeRect(17,4,length-34,23);
 c.textAlign='center';c.textBaseline='middle';c.font='bold 14px Arial,sans-serif';c.fillStyle='#ffdf9c';c.fillText('COMING SOON',length/2,16,length-44);c.restore();
 for(const dx of [.2,w-.2]){
  const [a,b]=project(x+dx,y+.16);softBlob(c,a+3,b,16,6,.65);
  ellipse(c,a,b,10,5,'#263845');ellipse(c,a,b-2,10,4,'#bdc9cc','#253846');
  const metal=c.createLinearGradient(a-3,0,a+3,0);
  ['#344554','#f7ffff','#8296a1','#36444f'].forEach((col,i)=>metal.addColorStop(i/3,col));
  f(c,a-3,b-38,6,36,metal);ellipse(c,a,b-37,5,4,'#dbb77b','#69532d');ellipse(c,a-1,b-39,2,1,'#fff8d3');
 }break}
case 'edgeRail':box(c,x,y,w,d,0,26,'#305145','#203f35','#305448');box(c,x-.025,y,w+.05,d,26,3,'#c2a068','#857040','#a58a53');break;
case 'booth':{if(o.back==='xMin'||o.back==='xMax'){drawSideBooth(c,o);break}let [a,b,g]=o.theme;shadow(c,x,y,w,d);box(c,x,y,w,d,0,24,a,b,shade(a,.83));box(c,x-.04,y-.04,w+.08,d+.08,24,5,g,shade(g,.7),shade(g,.84));box(c,x+.10,y+.1,w-.2,d-.2,29,2,({'big-two':'#875333','in-between':'#444045','ban-luck':'#ce8e3f',capitalism:'#bcc6cc',bor:'#28171b'})[o.id]||'#d0bc92');if(o.kind==='war')fieldPattern(c,x+.12,y+.12,w-.24,d-.24,31,.92);for(let i=.14;i<w-.35;i+=.61){box(c,x+i,y+d-.04,.48,.06,3,17,shade(a,1.18),b,shade(a,.96),'#a09067');box(c,x+i+.05,y+d+.03,.38,.025,6,1,g)}box(c,x+.45,y+.55,.42,.34,31,2,'#e5dfc7');box(c,x+.95,y+.5,.27,.33,31,4,'#364c40');if(o.kind==='war'){box(c,x+2.1,y+.35,.42,.35,31,8,'#514d32');line(c,project(x+2.1,y+.52,39),project(x+2.52,y+.52,39),'#b4ad72',1)}
physicalBoard(c,o,61,50);break}
case 'gift':shadow(c,x,y,w,d);box(c,x,y,w,d,0,24,'#5d6d56','#344f41','#3b5b49');box(c,x-.04,y-.04,w+.08,d+.08,24,4,'#c4a66a');box(c,x+.2,y+.17,.48,.42,28,12,'#963b42');box(c,x+.4,y+.17,.06,.42,40,1,'#e2bf73');box(c,x+.88,y+.18,.42,.4,28,9,'#35695a');box(c,x+1.55,y+.27,.43,.35,28,14,'#bf9c59');physicalBoard(c,o,57,43);break;
case 'clothes':shadow(c,x,y,w,d);box(c,x,y,w,d,0,24,'#5d6d56','#344f41','#3b5b49');box(c,x-.04,y-.04,w+.08,d+.08,24,4,'#c4a66a');for(let i=0;i<4;i++){let col=['#dfd5bb','#536e8b','#7b5348','#3e776a'][i];for(let j=0;j<3;j++)box(c,x+.27+i*.8,y+.35,.55,.58,28+j*3,3,col,shade(col,.7),shade(col,.85))}physicalBoard(c,o,57,43);break;
case 'sofa':case 'chair':case 'gardenChair':case 'bench':{
 let color=o.color||(type==='gardenChair'?'#9f8d65':'#5c7461'),back=o.back||'yMin',alongX=back[0]==='y';shadow(c,x,y,w,d);
 box(c,x+.08,y+.08,w-.16,d-.16,0,6,'#493c2e');box(c,x,y,w,d,6,10,color,shade(color,.7),shade(color,.85));
 if(alongX&&w>1.6){let count=type==='sofa'?3:2;for(let i=0;i<count;i++){let step=(w-.16)/count;cushion(c,x+.08+i*step,y+.07,step-.04,d-.15,16,color)}}else cushion(c,x+.08,y+.08,w-.16,d-.16,16,color);
 let bx=x,by=y,bw=w,bd=.21;if(back==='yMax')by=y+d-.21;if(back==='xMin'){bw=.21;bd=d}if(back==='xMax'){bx=x+w-.21;bw=.21;bd=d}
 box(c,bx,by,bw,bd,14,21,shade(color,1.2),shade(color,.7),shade(color,.8));box(c,bx+.025,by+.025,bw-.05,bd-.05,34,2,'#b89e6b');
 if(type==='sofa'||type==='chair'){if(alongX){box(c,x,y+.18,.15,d-.22,14,10,shade(color,1.2));box(c,x+w-.15,y+.18,.15,d-.22,14,10,shade(color,1.2))}else{let edgeX=x+(back==='xMax'?.04:.18);box(c,edgeX,y,w-.22,.13,14,10,shade(color,1.2));box(c,edgeX,y+d-.13,w-.22,.13,14,10,shade(color,1.2))}}
 break}

case 'coffee':shadow(c,x,y,w,d);box(c,x+.15,y+.15,w-.3,d-.3,0,9,'#5a4430');box(c,x,y,w,d,9,5,'#a48655','#5d4930','#826c47');box(c,x+.08,y+.08,w-.16,d-.16,14,1,'#d1c4a4');box(c,x+.25,y+.22,.34,.42,15,1,'#f0e7cb');box(c,x+.75,y+.26,.22,.22,15,4,'#455e4d');break;
case 'nine':{
 const violet=o.machine==='violet';
 rect(c,x-.05,y+1.95,.9,.9,.2,violet?'#7526b677':'#06765e80',o.light);
 shadow(c,x,y,w,d);
 box(c,x,y,w,d,0,8,'#586472','#121e2c','#253347');
 box(c,x+.06,y+.03,w-.12,d-.1,8,33,violet?'#604382':'#293747',violet?'#281536':'#101b29',violet?'#38234b':'#172738');
 box(c,x,y-.06,w,d+.2,41,6,'#38495a','#0c1422','#9c804d');
 box(c,x,y,w,.43,47,75,'#667782','#172336','#101823');
 const [a,b]=project(x,y+.44,119);
 c.save();c.translate(a,b);c.transform(1,.5,0,1,0,0);
 f(c,1,0,55,70,violet?'#230f37':'#091421');c.strokeStyle='#c8a56d';c.strokeRect(1,0,55,70);
 c.shadowColor=o.light;c.shadowBlur=5;
 for(let i=0;i<9;i++){
  const u=10+(i%3)*13,v=18+Math.floor(i/3)*15;
  f(c,u,v,10,12,i===4?'#f9d182':o.light);f(c,u+1,v+1,8,10,'#112638');
  text(c,'A38K925J6'[i],u+5,v+6,7,i===4?'#ffd78c':o.light);
 }
 c.shadowBlur=0;text(c,'NINE DOWN',29,9,8,'#ffe0a0','center','900');
 f(c,8,65,41,1,o.light);c.restore();
 box(c,x+.6,y+.55,.62,.34,47,2,o.light);
 hits.push({object:o,x:a-12,y:b-10,w:78,h:155});break}
case 'capsule':{if(o.robot){
 window.PURobots.machine(c,sx,sy,now||0);
 hits.push({id:o.id,x:sx-37,y:sy-103,w:74,h:118,object:o});break
}shadow(c,x,y,w,d);box(c,x,y,w,d,0,22,'#b18c4c','#685533','#92723f');box(c,x+.09,y+.09,w-.18,d-.18,22,3,'#d2b66f');let [a,b]=project(x+w/2,y+d/2,36);ellipse(c,a,b,15,17,'#9dbebc','#dac795');ellipse(c,a-2,b+2,13,13,'#577a72');for(let i=0;i<8;i++){let xx=a-8+(i%3)*7,yy=b-5+Math.floor(i/3)*7;ellipse(c,xx,yy,3.5,3.5,['#dca36f','#b998c2','#e6c584','#70b6a4'][i%4],'#e8d3a0')}ellipse(c,a-5,b-8,4,2,'#e9ffffaa');box(c,x-.03,y-.03,w+.06,d+.06,51,3,'#ccb276');let p=project(x+w*.5,y+d,12);f(c,p[0]-4,p[1]-3,8,6,'#382d20');f(c,p[0]-2,p[1]-7,4,4,'#f5da9c');hits.push({id:o.id,x:a-25,y:b-30,w:50,h:65,object:o});break}
case 'plant':plant(c,x,y,w,d);break;
case 'flower':{box(c,x,y,w,d,0,7,'#a59b78','#6e694d','#897f60');let count=Math.max(1,Math.floor(Math.max(w,d)*2.1));for(let i=0;i<count;i++){let px=x+(w>d?i*w/count:0),py=y+(w>d?0:i*d/count);plant(c,px,py,w>d?w/count:d>.7?w:.7,w>d?d:d/count,true)}break}
case 'lamp':{let [a,b]=project(x+.16,y+.16);softBlob(c,a+2,b+1,14,7,.6);const brass=c.createLinearGradient(a-3,0,a+3,0);brass.addColorStop(0,'#5d4a2a');brass.addColorStop(.35,'#e0c27c');brass.addColorStop(1,'#4a3a22');
 ellipse(c,a,b,8,4,'#3c3220');ellipse(c,a,b-1.5,6,3,brass);c.fillStyle=brass;c.fillRect(a-1.5,b-47,3,45);ellipse(c,a,b-47,3.5,2,brass);
 const halo=c.createRadialGradient(a,b-54,2,a,b-54,27);halo.addColorStop(0,'rgba(255,222,150,.45)');halo.addColorStop(1,'rgba(255,222,150,0)');ellipse(c,a,b-54,27,27,halo);
 const glass=c.createLinearGradient(a-8,0,a+8,0);glass.addColorStop(0,'#d9bd7c');glass.addColorStop(.4,'#fff4cf');glass.addColorStop(1,'#c6a45f');poly(c,[[a-7,b-60],[a+7,b-60],[a+9,b-48],[a-9,b-48]],glass,'#8a713f',.6);ellipse(c,a,b-60,7,2.2,'#7a6238');ellipse(c,a,b-48,9,2.6,'#fbe7ac');break}
case 'display':shadow(c,x,y,w,d);box(c,x,y,w,d,0,19,'#4b604b');box(c,x,y,w,d,19,3,'#baa36e');box(c,x+.04,y+.04,w-.08,d-.08,22,24,'#607f72','#2f5149','#4a6b5e','#bca56f');box(c,x,y,w,d,46,3,'#b99b60');for(let i=0;i<3;i++){let p=project(x+.24+i*.43,y+d,34);f(c,p[0]-4,p[1]-7,8,11,'#eee3c9');text(c,['♠','♦','♣'][i],p[0],p[1]-2,7,'#374b3e')}break;
case 'gardenTable':{shadow(c,x,y,w,d);box(c,x+.35,y+.35,w-.7,d-.7,0,19,'#635237');let p=project(x+w/2,y+d/2,20);ellipse(c,p[0],p[1]+3,34,18,'#5f5338','#423f2b');ellipse(c,p[0],p[1],34,17,'#b7aa7d','#e3cfa0');ellipse(c,p[0],p[1],27,13,'#44735d','#d0b67a');for(let i=0;i<3;i++){f(c,p[0]-8+i*6,p[1]-4,6,9,'#e6ddc0');f(c,p[0]-7+i*6,p[1]-3,4,7,'#a14c44')}break}
case 'gardenBooth':{box(c,x,y,w,d,0,21,'#8d784b');box(c,x,y,w,d,21,4,'#cbbb8a');physicalBoard(c,{...o,title:'BAN LUCK'},54,49);break}
case 'fountain':{shadow(c,x,y,w,d);ellipse(c,sx,sy,38,20,'#8d947f','#514f40');ellipse(c,sx,sy-2,31,16,'#557f7a','#d0c8a5');ellipse(c,sx,sy-2,24,11,'#7bada3');box(c,x+.52,y+.52,.36,.36,0,19,'#bcb393');ellipse(c,sx,sy-20,13,5,'#d4c7a0','#807a60');let phase=now/750;for(let i=0;i<5;i++){let a=phase+i*1.3;ellipse(c,sx+Math.sin(a)*10,sy-11+Math.cos(a)*4,1.5,1,'#d2f2dc')}break}
}}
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
function guestPrompt(message){openDialog('Join Poker Universe','Player access',playerArt());const body=$('#dialogBody');body.append(el('p',message),el('small','Guests can explore, sit and speak with attendants. An account is needed to play and personalise your character.'));action(body,'Sign in / Create account',()=>{dlg.close();window.PUEntrance?.openAuth()},'primary')}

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
 for(let slot of ['body','shoes','bottom','top','accessory','bag','hair','headwear','face','wrist','held']){let id=slot==='held'?visibleHeld(look):look[slot];if(!id)continue;if(look.body && look.body!=='body-light' && spriteImages.has(build+'/'+id+'-tone'))id+='-tone';const tile=sitting&&seatSprites.get(build+'/'+id);
  if(tile){c.drawImage(tile.img,tile.x+frame*sw,tile.y+row*sh,sw,sh,CELL.x,CELL.y,CELL.w,CELL.h);continue}
  let im=spriteImages.get(build+'/'+id);if(im)c.drawImage(im,fr*sw,row*sh,sw,sh,CELL.x,CELL.y,CELL.w,CELL.h)}
 const [hx,hy]=OVERLAY_ANCHORS[build][row][fr];
 const layer=i=>c.drawImage(spriteImages.get('jewelry'),72*row,72*i,72,72,hx-18,hy-(build==='slim'?23:22),36,36);
 if(look.necklace==='chain-necklace')layer(6);
 const style=glasses.indexOf(look.face);
 if(style>=0&&[0,1,2,6,7].includes(row))layer(style);
 drawHeadgear(c,look,build,row,hx,hy);
 c.restore()
}

const bowBuffer=document.createElement('canvas');bowBuffer.width=192;bowBuffer.height=204;const bowCtx=bowBuffer.getContext('2d');
function drawBowing(c,x,y,art,face,pose){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||pose<=.001){avatar(c,x,y,art,false,false,face,1.88,0,'idle');return}
 // The buffer holds the 64x68 character space at 3x so the bow stays as sharp as other poses.
 const k=3;bowCtx.clearRect(0,0,192,204);avatar(bowCtx,32*k,46*k,art,false,false,face,k,0,'idle');
 let lean=['sw','w','nw'].includes(face)?-1:['ne','e','se'].includes(face)?1:0;const hip=26,scale=1.88;
 c.save();c.imageSmoothingEnabled=true;c.translate(x-32*scale,y-46*scale);c.scale(scale,scale);
 // Fixed lower body. The upper body hinges from the hips rather than bobbing as a whole.
 c.drawImage(bowBuffer,0,hip*k,192,204-hip*k,0,hip,64,68-hip);
 c.save();c.translate(32,hip);c.transform(1,0,-lean*.43*pose,1-.32*pose,0,0);
 c.drawImage(bowBuffer,0,0,192,hip*k,-32,-hip,64,hip+.22);c.restore();c.restore();
}
let speechLayer=[];
function drawSpeechBubble(c,n,x,y,isPlayer){let msg=n.speech;if(!msg)return;let lines=[];while(msg.length>29){let j=msg.lastIndexOf(' ',29);if(j<1)j=29;lines.push(msg.slice(0,j));msg=msg.slice(j).trim()}lines.push(msg);c.save();c.font='12px system-ui';let bw=Math.max(...lines.map(v=>c.measureText(v).width))+18,bh=lines.length*15+12;let bx=x-bw/2,by=y-100-bh;
 c.shadowColor='#10231b88';c.shadowBlur=4;c.fillStyle=isPlayer?'#f1e8d1':'#eee4cc';c.beginPath();c.roundRect(bx,by,bw,bh,4);c.fill();c.shadowBlur=0;c.strokeStyle='#998254';c.lineWidth=.75;c.stroke();poly(c,[[x-5,y-100],[x+5,y-100],[x,y-94]],'#eee4cc');lines.forEach((v,i)=>text(c,v,x,by+11+i*15,12,'#27372d','center','500'));c.restore();
}
// Redraw only the furniture edges between the viewer and a seated player.
function seatForeground(c,o){
 const {x,y,w,d,back,type}=o;
 const col=o.color||(type==='gardenChair'?'#9f8d65':'#5c7461');
 if(back==='xMax'||back==='yMax'){
  const along=back==='yMax',bx=along?x:x+w-.21,by=along?y+d-.21:y;
  const bw=along?w:.21,bd=along?.21:d;
  box(c,bx,by,bw,bd,14,21,shade(col,1.2),shade(col,.7),shade(col,.8));
  box(c,bx+.025,by+.025,bw-.05,bd-.05,34,2,'#b89e6b');
 }
 if(type==='chair')box(c,x+(back==='xMax'?.04:.18),y+d-.13,w-.22,.13,14,10,shade(col,1.2));
}
function drawPerson(c,n,isPlayer=false,isBot=false){let anchor=seatVisual(n),[x,y]=project(n.x,n.y,anchor.z);let opacity=isBot?visitorOpacity(n):1;if(opacity<=0)return;c.save();c.globalAlpha*=opacity;
 if(!anchor.sit){ellipse(c,x,y+3,12,5,'#0d1c1655');if(isPlayer)ellipse(c,x,y+2,17,8,null,'#e5c781')}
 let art=isPlayer?playerArt():artFor(n),sitting=anchor.sit,walking=!!n.walk,face=n.facing||'se',nearby=Math.hypot(player.x-n.x,player.y-n.y)<3.3,clock=isPlayer?now:simClock,speaking=n.speech&&clock<n.speechUntil,activeTalk=isPlayer?speaking:clock<(n.talkUntil||0);
 const pose=n.id==='welcome'?bowAmount():bowPose(n.farewellStart,simClock);
  if(pose>0)drawBowing(c,x,y,art,face,pose);else avatar(c,x,y,art,walking,sitting,face,1.88,n.phase||0,activeTalk?'talk':'idle');
 if(sitting&&anchor.seat)seatForeground(c,anchor.seat.owner);
 let name=isPlayer?identity.username:n.id==='welcome'?'Elias · Welcome':n.name,ly=y-(sitting?92:81),w=0;
 if(n.producer&&simClock<n.smileUntil){
  const lift=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.sin((n.smileUntil-simClock)*.004)*2;
  c.save();c.translate(x+29,y-53+lift);
  ellipse(c,0,0,11,11,'#ffdc78','#70502c');
  c.strokeStyle='#543921';c.lineWidth=1.6;c.lineCap='round';
  for(const dx of [-4,4]){c.beginPath();c.arc(dx,-1,2,Math.PI,2*Math.PI);c.stroke()}
  c.beginPath();c.arc(0,0,6,.15*Math.PI,.85*Math.PI);c.stroke();c.restore();
 }
 if(n.producer||!isBot||nearby||zoom*fitScale>=1.42||speaking&&zoom*fitScale>=.76)w=label(c,name,x,ly,isPlayer||n.id==='welcome');
 if(!isPlayer&&opacity>.35)hits.push({id:n.id,x:x-Math.max(w/2,22),y:y-91,w:Math.max(w,44),h:98,npc:isBot?null:n,bot:isBot?n:null});
 if(speaking&&(isPlayer||zoom*fitScale>=.65||nearby)&&opacity>.5)speechLayer.push({n,x,y,isPlayer,opacity});c.restore();
}
function openWelcome(n){
 openDialog(n.name,'Welcome to Poker Universe',n);playerDialogNPC=n;let body=$('#dialogBody');
 body.append(el('p','Welcome! Poker Universe is a collection of card games and strategy worlds — familiar cards, unfamiliar ways to play. You do not need to know poker to begin.'));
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

function worldToScreen(x,y){return [x*fitScale*zoom+camX,y*fitScale*zoom+camY]}
function screenToWorld(x,y){return [(x-camX)/(fitScale*zoom),(y-camY)/(fitScale*zoom)]}
function fitMap(){zoom=1;fitScale=Math.min(vw/WORLD_W,vh/WORLD_H);camX=(vw-WORLD_W*fitScale)/2;camY=(vh-WORLD_H*fitScale)/2;follow=false}
// Frame the arch and the foot of the stairs together as the player approaches.
function followPosition(){
 const [x,y]=project(player.x,player.y,18+(stairWalk?.z||0)),s=fitScale*zoom;
 const distance=Math.hypot(player.x-retreat.doorX,player.y-retreat.doorY);
 const weight=stairWalk?1-stairWalk.step/(flight.count+1):clamp(1-distance/5,0,1);
 const left=clamp(300*s-vw/2,0,vw*.31)*weight;
 const down=clamp(360*s+64-vh/2,0,vh*.2)*weight;
 return [vw/2-x*s-left,vh/2-y*s+down]
}
function centerPlayer(forceZoom=false){if(forceZoom||fitScale*zoom<.58)zoom=clamp((vw<720?1.08:1.16)/fitScale,1,1.55/fitScale);[camX,camY]=followPosition();follow=true}
function resize(){let oldScale=fitScale*zoom;vw=world.clientWidth;vh=world.clientHeight;dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);fitMap();centerPlayer(true);first=false}
function changeZoom(ratio,point=[vw/2,vh/2]){let p=screenToWorld(...point);zoom=clamp(zoom*ratio,1,Math.max(1,1.55/fitScale));camX=point[0]-p[0]*fitScale*zoom;camY=point[1]-p[1]*fitScale*zoom;follow=false}
function visible(x,y,w=1,d=1){let p=project(x+w/2,y+d/2),[sx,sy]=worldToScreen(...p),s=zoom*fitScale;let margin=Math.max(140,(w+d)*32)*s;return sx>-margin&&sx<vw+margin&&sy>-margin&&sy<vh+margin}
let lastHUD=0,frameRate=60;
const updatePet=window.PURobots.follower({valid,findPath,facingToward,project,rows:spriteRows});
function currentPet(){
 const pet=state.looks[state.build].pet;
 if(!pet||!isPlayerAccount())return null;
 const owned=state.inventory.find(i=>i.equipped==='pet'&&itemByKey.get(i.key)?.id===pet);
 if(owned&&Date.parse(owned.expires_at)>Date.now()+state.serverOffset)return pet;
 return null;
}
function shopLayer(){return 0}
function render(t){now=t;if($('#retreat')?.open||window.NineDown?.active||document.body.classList.contains("pu-entry-active")){last=t;requestAnimationFrame(render);return}const rawDt=(t-last)/1000,dt=Math.min(rawDt,.065);last=t;update(dt);if(rawDt>0&&rawDt<1)frameRate=.94*frameRate+.06/rawDt;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,vw,vh);let s=fitScale*zoom;ctx.save();ctx.translate(camX,camY);ctx.scale(s,s);ctx.imageSmoothingEnabled=true;
 // Copy only the viewed part of the pre-rendered floor bitmap.
 let left=clamp(Math.floor(-camX/s),0,WORLD_W),top=clamp(Math.floor(-camY/s),0,WORLD_H),right=clamp(Math.ceil((vw-camX)/s),0,WORLD_W),bottom=clamp(Math.ceil((vh-camY)/s),0,WORLD_H);
 if(right>left&&bottom>top)ctx.drawImage(backdrop,left,top,right-left,bottom-top,left,top,right-left,bottom-top);
 drawFloorGlow(ctx,t);drawBannerReflection(ctx,t);
 if(marker){const p=project(marker.x,marker.y);ellipse(ctx,p[0],p[1],21,9,'#dfc58044','#eed299');ellipse(ctx,p[0],p[1],4,2,'#f5d89f')}
 const companion=updatePet(stairWalk?{x:retreat.doorX,y:retreat.doorY,facing:"ne",walk:false}:player,currentPet(),dt,t);
 hits=[];speechLayer=[];let scene=[...liveScene(dt,t),...(companion?[companion]:[]),...objects.filter(o=>visible(o.x,o.y,o.w,o.d)).map(o=>({depth:o.x+o.y+(o.w+o.d)*.5,o})),...npcs.filter(n=>visible(n.x,n.y)).map(n=>({depth:n.x+n.y,n})),...(producer?[...bots,producer]:bots).filter(n=>visible(n.x,n.y)).map(n=>({depth:n.x+n.y,n,bot:true})),...sweepBots.filter(n=>visible(n.x,n.y)).map(n=>({depth:n.x+n.y,n,sweep:true})),{depth:seatVisual(player).depth??(player.x+player.y),n:player,isPlayer:true}].sort((a,b)=>shopLayer(a)-shopLayer(b)||a.depth-b.depth);
 for(let e of scene)e.paintPet?e.paintPet(ctx):e.o?furniture(ctx,e.o):e.sweep?drawSweepBot(ctx,e.n):drawPerson(ctx,e.n,e.isPlayer,e.bot);
 // Bubbles on a separate layer stay legible above people and scenery.
 for(let item of speechLayer){ctx.save();ctx.globalAlpha*=item.opacity;drawSpeechBubble(ctx,item.n,item.x,item.y,item.isPlayer);ctx.restore()}
 for(const seat of seats)if(visible(seat.x,seat.y)){let p=project(seat.x,seat.y,21);hits.push({id:'seat',x:p[0]-16,y:p[1]-10,w:32,h:22,seat})}
 ctx.restore();if(t-lastHUD>180){lastHUD=t;drawMiniMap();$('#crowdStatus').textContent=bots.length+' simulated · '+Math.round(frameRate)+' FPS';$('#visibleStatus').textContent=scene.filter(e=>e.bot&&!e.n.producer).length+' in view'}requestAnimationFrame(render)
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
function startRoute(path,cb){route=path;arrival=cb;marker=path.length?path[path.length-1]:null;if(path.length){if(fitScale*zoom<.58)centerPlayer(true);else follow=true}else{arrival=null;cb?.()}}
function walkTo(x,y,cb=null,near=false){if(stairWalk)return false;releaseStick();if(seatMotion||player.sit){stand(()=>walkTo(x,y,cb,near));return true}let path=near?nearestPath(x,y)?.path:findPath(x,y);if(path===null||path===undefined){notify('That spot is blocked. Try an open walkway.');return false}startRoute(path,cb);return true}
function goNPC(n){$('#places').hidden=true;if(Math.hypot(player.x-n.x,player.y-n.y)<1.8&&!player.sit&&!seatMotion){route=[];marker=null;arrival=null;openNPC(n)}else walkTo(n.x,n.y,()=>openNPC(n),true)}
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
 releaseStick();player.facing='ne';player.walk=false;window.NineDown.open(refreshWallet,o.machine);
}
function goNine(o){
 $('#places').hidden=true;
 walkTo(o.x+.4,o.y+2.4,()=>takeTerminal(o));
}
function checkTerminal(dt){
 const spot=nineCabinets.find(o=>Math.abs(player.x-o.x-.4)<.46&&Math.abs(player.y-o.y-2.4)<.46);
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
 welcome:[['I am new here. What is this place?','Poker Universe turns cards into different strategy worlds.','I will meet the game attendants.'],['Do I have to gamble?','No. We play for strategy, wins and losses.','That is exactly what I wanted.'],['Where can I start?','Ask an attendant about a game, or explore the plaza.','Thank you!']]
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
  let p=greetState.pending;greetState.pending=null;if(Math.hypot(p.x-welcomeNPC.x,p.y-welcomeNPC.y)<3.3){welcomeNPC.facing=facingToward(welcomeNPC,p);greetState.start=simClock;greetState.until=simClock+1250;greetState.next=simClock+1400;crowdStats.bows++;welcomeNPC.speech=p.mode==='departing'?'Thank you for visiting!':'Welcome to Poker Universe.';welcomeNPC.speechUntil=simClock+1900;welcomeNPC.talkUntil=0}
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
function drawSweepBot(c,b){
 const [x,y]=project(b.x,b.y),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,phase=reduced?0:now/160;
 const motion=b.walk&&!reduced?Math.sin(phase)*.7:0;
 c.save();c.translate(x,y);
 ellipse(c,2,4,21,10,'#12251c85');ellipse(c,0,1,19,10,'#192b26','#13221e');
 // Two visible scrub brushes and a low wheeled chassis.
 for(let side of [-1,1]){const px=side*16,py=1;ellipse(c,px,py,7,4,'#85764e','#53472d');for(let i=0;i<5;i++){const a=phase+i*Math.PI*2/5;line(c,[px,py],[px+Math.cos(a)*7,py+Math.sin(a)*3],'#dfc289',1.4)}}
 const steel=c.createLinearGradient(-19,0,19,0);steel.addColorStop(0,'#3a4a47');steel.addColorStop(.3,'#c3d0cc');steel.addColorStop(.55,'#71847f');steel.addColorStop(1,'#26332f');ellipse(c,0,-5,19,11,steel,'#142f27');ellipse(c,0,-11-motion,17,10,lit(c,b.color,-14,-18,14,-4,1.6,.55),'#c0a46c');
 ellipse(c,0,-13-motion,12,7,lit(c,'#508c7e',-10,-18,10,-8,1.5,.6),'#d4b87b');const dome=c.createRadialGradient(-4,-18-motion,.5,0,-15-motion,11);dome.addColorStop(0,'#f2fffb');dome.addColorStop(.35,'#9cc7bb');dome.addColorStop(1,'#3d6f66');ellipse(c,0,-15-motion,10,5.5,dome);
 f(c,-10,-4-motion,20,5,'#1e3834');let eye=reduced||Math.floor(now/700)%5!==0?'#e7d18e':'#56786e';f(c,-6,-3-motion,4,2,eye);f(c,2,-3-motion,4,2,eye);
 let lamp=reduced?.65:.55+.3*Math.sin(phase*.4);c.globalAlpha=lamp;ellipse(c,0,-17-motion,3.5,2.5,'#f4db99');c.globalAlpha=1;
 if(b.walk&&!reduced){for(let i=0;i<3;i++){let a=phase*.6+i*2.1;ellipse(c,Math.sin(a)*21,5+Math.cos(a)*6,1.4,1,'#e0cf9180')}}
 c.restore();label(c,b.name,x,y-35,true);
 if(b.speech&&simClock<b.speechUntil)speechLayer.push({n:b,x,y:y+44,isPlayer:false,opacity:1});
}
function drawBannerReflection(c,t){
 const o=objects.find(o=>o.type==='billboard');if(!o||!visible(o.x,o.y,o.w,o.d))return;
 const [sx,sy]=project(o.x+o.w*.5,o.y+.8),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 c.save();c.translate(sx,sy);c.scale(146,39);let alpha=reduced?.12:.12+.035*Math.sin(t/1400),g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(243,209,142,'+alpha+')');g.addColorStop(1,'rgba(243,209,142,0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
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
 if(fitScale*zoom<.58)centerPlayer(true);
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
 if(stick.id===null)return false;
 if(player.sit){stand();return true}
 const {x,y}=stick,force=Math.hypot(x,y);
 player.walk=false;
 if(!force)return true;
 const a=x+2*y,b=2*y-x,step=5*force*Math.min(dt,.065)/Math.hypot(a,b);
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
 if(follow){const [tx,ty]=followPosition();camX+=(tx-camX)*Math.min(1,dt*9);camY+=(ty-camY)*Math.min(1,dt*9)}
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
let gesture=null,pointers=new Map();
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){gesture={x:e.offsetX,y:e.offsetY,cx:camX,cy:camY,moved:false};}else if(pointers.size===2){let p=[...pointers.values()];gesture={pinch:true,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),moved:true}}});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(gesture?.pinch&&pointers.size===2){let [p,q]=[...pointers.values()],dist=Math.hypot(p.x-q.x,p.y-q.y),r=canvas.getBoundingClientRect();if(gesture.d>0)changeZoom(dist/gesture.d,[(p.x+q.x)/2-r.left,(p.y+q.y)/2-r.top]);gesture.d=dist;return}if(!gesture||gesture.pinch)return;let dx=e.offsetX-gesture.x,dy=e.offsetY-gesture.y;if(Math.hypot(dx,dy)>5)gesture.moved=true;if(gesture.moved){follow=false;camX=gesture.cx+dx;camY=gesture.cy+dy}});
canvas.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);if(pointers.size)return;if(gesture&&!gesture.moved){let [x,y]=screenToWorld(e.offsetX,e.offsetY);const targets=[...hits].reverse().filter(h=>h.polygon?pointInPolygon(x,y,h.polygon):x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);
 // A passing local visitor must not intercept a tap on a live player.
 const hit=targets.find(h=>h.npc?.remote)||targets[0];if(hit){if(hit.npc?.remote)window.PUPhone.profile({peer_id:hit.npc.id});else if(hit.npc)goNPC(hit.npc);else if(hit.seat)goSeat(hit.seat);else if(hit.bot)inspectBot(hit.bot);else if(hit.honor)goHonor(hit.honor);else if(hit.billboard)goBillboard(hit.billboard);else if(hit.shop)goShop();else if(hit.object===retreat)goRetreat();else if(hit.object?.type==='nine')goNine(hit.object);else if(hit.object?.type==='capsule')goCapsule(hit.object)}else{let [tx,ty]=unproject(x,y);if(walkTo(tx,ty)&&vw<720)follow=true}}gesture=null});
canvas.addEventListener('pointercancel',()=>{pointers.clear();gesture=null});
canvas.addEventListener('wheel',e=>{e.preventDefault();changeZoom(e.deltaY<0?1.12:1/1.12,[e.offsetX,e.offsetY])},{passive:false});
function interact(){let choices=[{d:Math.hypot(retreat.doorX-player.x,retreat.doorY-player.y),f:goRetreat},...nineCabinets.map(o=>({d:Math.hypot(o.x+.9-player.x,o.y+.4-player.y),f:()=>goNine(o)})),...npcs.map(n=>({d:Math.hypot(n.x-player.x,n.y-player.y),f:()=>goNPC(n)})),...objects.filter(o=>o.type==='capsule').map(o=>({d:Math.hypot(o.x+o.w/2-player.x,o.y+o.d/2-player.y),f:()=>goCapsule(o)})),...seats.map(s=>({d:Math.hypot(s.x-player.x,s.y-player.y),f:()=>goSeat(s)})),...objects.filter(o=>o.type==='honor'||o.type==='billboard').map(o=>({d:Math.hypot(o.x+o.w/2-player.x,o.y+o.d/2-player.y),f:()=>o.type==='honor'?goHonor(o):goBillboard(o)}))].sort((a,b)=>a.d-b.d);if(choices[0].d<=2.2)choices[0].f();else notify('Walk near an attendant, seat, display or arcade machine first.')}
document.addEventListener('keydown',e=>{if(stairWalk||document.body.classList.contains('pu-entry-active')||document.querySelector('dialog[open]')||['INPUT','TEXTAREA','BUTTON','A','IFRAME'].includes(document.activeElement?.tagName))return;let k=e.key.toLowerCase();let dirs={arrowup:[-1,0],w:[-1,0],arrowdown:[1,0],s:[1,0],arrowleft:[0,1],a:[0,1],arrowright:[0,-1],d:[0,-1]};if(dirs[k]){e.preventDefault();let [dx,dy]=dirs[k];if(!route.length&&!seatMotion){if(player.sit)stand(()=>walkTo(Math.floor(player.x)+dx,Math.floor(player.y)+dy));else walkTo(Math.floor(player.x)+dx,Math.floor(player.y)+dy);if(zoom>1)follow=true}}else if(k==='e'){e.preventDefault();interact()}});
$('#minus').onclick=()=>changeZoom(1/1.22);$('#plus').onclick=()=>changeZoom(1.22);$('#fit').onclick=fitMap;$('#center').onclick=()=>centerPlayer(true);
$('#sitBtn').onclick=()=>{if(seatMotion)return;if(player.sit){stand()}else{let best=seats.map(s=>({s,d:Math.hypot(s.x-player.x,s.y-player.y)})).sort((a,b)=>a.d-b.d)[0];goSeat(best.s)}};
$('#interactBtn').onclick=interact;
$('#chatForm').onsubmit=e=>{e.preventDefault();if(!isPlayerAccount())return;let m=$('#chat').value.trim();if(!m)return;player.speech=m;player.speechUntil=now+6500;$('#chat').value='';canvas.focus({preventScroll:true})};
function openDialog(title,tag,art){delete $('#dialogBody').dataset.cosmeticView;playerDialogNPC=null;playerDialogBot=null;$('#dialogTitle').textContent=title;$('#dialogTag').textContent=tag;let p=$('#portrait').getContext('2d');p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,136,172);p.setTransform(2,0,0,2,0,0);if(title==='Robot Gacha'){p.fillStyle='#102221';p.fillRect(0,0,68,86);window.PURobots.draw(p,'robot-cat',34,72,73,7)}else if(art)avatar(p,34,107,art.build?art:artFor(art),false,false,'s',2.5);else{p.fillStyle='#263e34';p.fillRect(0,0,68,78);text(p,'✦',34,39,35,'#dbbc7e')};$('#dialogBody').classList.remove('wardrobeBody');$('#dialogBody').replaceChildren();let switching=dlg.open;if(!switching)dlg.showModal();else window.PUPlazaServices?.animateContent($('#dialogBody'))}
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
    n.route=path;n.speed=Math.max(2.5,path.length/2.5);
   }
   n.tx=x;n.ty=y;n.sit=seat;
  }
  if(username.toLowerCase()==='jdeamouse')removeProducer();
  next.set(id,n);
 }
 livePlayers=next;lastPulse=Date.now();
}
function liveScene(dt,t){
 const scene=[];
 if(livePlayers.size&&Date.now()-lastPulse>22000){livePlayers.clear();window.PUPhone.sync(undefined,[])}
 for(const n of livePlayers.values()){
  advance(n,n.route,dt,n.speed);
  if(!n.walk)n.facing=n.destinationFacing;
  const climbing=onFlight(n.x,n.y);
  n.stairZ=climbing?heightAtY(n.y):undefined;
  const pet=n.followPet(climbing?{x:retreat.doorX,y:retreat.doorY,facing:"ne",walk:false}:n,n.art.look.pet,dt,t);
  if(pet)scene.push(pet);
  if(visible(n.x,n.y))scene.push({depth:seatVisual(n).depth??n.x+n.y,n});
 }
 return scene;
}
let presenceTimer;
function syncProducer(){
 const epoch=++producerEpoch;clearTimeout(producerTimer);clearTimeout(presenceTimer);removeProducer();livePlayers.clear();
 async function presence(){
  if(epoch!==producerEpoch||!isPlayerAccount())return;
  if(!document.hidden){
   try{
    const data=await window.PUCosmetics.request('presence',{x:stairWalk?retreat.doorX:player.x,y:player.y,facing:player.facing,walking:!!player.walk});
    if(epoch!==producerEpoch)return;
    updateLivePlayers(data.players);window.PUPhone.sync(data.counts,data.players);
   }catch{/* Keep the last sample for at most the server's presence window. */}
  }
  if(epoch===producerEpoch)presenceTimer=setTimeout(presence,3000);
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

function openHelp(){openDialog('Explore the plaza','Controls',playerArt());const body=$('#dialogBody');body.append(el('p','Click or tap an open floor tile to walk. Meet Elias at Arrival for guidance. For a quiet break, tap the stairs by Arrival or choose The Retreat in Places. Tap an attendant or game poster to approach it. Tap a seat to sit.'),el('p','Tap a player for their profile or open Phone → Players to find them by username. Tap a visitor to see their outfit and shop prices. You might meet jDeaMouse wandering around.'),el('p','Drag to pan, scroll or pinch to zoom. Use WASD or arrow keys to move; E interacts. Your wardrobe and inventory are saved to your account. Find Robot Gacha by the central fountain. Equip one pet from your wardrobe to follow you.'));}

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
for(let [title,sub,symbol,fn] of [...nineCabinets.map(o=>[o.name,'One-minute arcade terminal','9',()=>goNine(o)]),...objects.filter(o=>o.type==='capsule').map(o=>[o.name,o.robot?'Four pets · 30 days · 1,000 PU':'Spectacles & Aura',o.robot?'⚙':'✦',()=>goCapsule(o)]),['Social seating','Relax in the central lounge','▤',()=>{$('#places').hidden=true;goSeat(seats[0])}],['Poker Universe floating banner','View the animated gateway flag','♦',()=>goBillboard()],['Honour gallery','Showcase your demo trophies','✦',()=>goHonor(objects.find(o=>o.type==='honor'))]]){let b=el('button','','destination'),info=el('span');info.append(el('strong',title),el('small',sub));b.append(el('span',symbol,'sym'),info,el('span','›'));b.onclick=fn;$('#destinations').append(b)}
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
new ResizeObserver(resize).observe(world);resize();const spriteReadyPromise=initSprites();spriteReadyPromise.then(()=>{initVisitors();last=performance.now();drawMiniMap();requestAnimationFrame(render)}).catch(e=>{notify("Character textures failed to load.");console.error(e);requestAnimationFrame(render)});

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
// Private, non-interactive view. No account, chat, or hit targets in the film.
function arrivalPreview(){
 const view=document.createElement('canvas');view.width=1060;view.height=700;
 const c=view.getContext('2d'),[x,y]=project(floorMark.x,floorMark.y);
 c.translate(view.width/2-x,view.height/2-y);c.drawImage(backdrop,0,0);
 drawFloorGlow(c,1000,true);
 const props=objects.filter(o=>['sofa','chair','coffee','lamp','plant','fountain'].includes(o.type));
 props.sort((a,b)=>a.x+a.y+(a.w+a.d)/2-b.x-b.y-(b.w+b.d)/2);
 for(const o of props)furniture(c,o);
 for(const [u,v,style,dir] of [[31.5,24,'big-two','se'],[37,22,'bor','sw'],[34,19,'clothes','sw'],[39,25,'ban-luck','nw']]){
  const [a,b]=project(u,v);ellipse(c,a,b,13,5,'#08170964');avatar(c,a,b,npcStyle[style],false,false,dir,1.65);
 }
 return view;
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
 options:build=>Object.fromEntries(['body','hair','top','bottom','shoes'].map(slot=>[slot,SPRITE_ITEMS.filter(i=>i.build===build&&i.slot===slot).map(i=>({id:i.id,name:i.name}))])),
 defaults:build=>({build,...Object.fromEntries(['body','hair','top','bottom','shoes'].map(k=>[k,defaults[build][k]]))}),
 preview:(canvas,a,facing='se',walking=false)=>{const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);const scale=Math.min(canvas.width/46,canvas.height/60);avatar(c,canvas.width/2,canvas.height*.78,{build:a.build,look:{...a,held:'held-deck'}},walking,false,facing,scale)},
 poster:posterArt,
  prepareGameReturn,
  farewellGameHost,
  enterGuest:()=>applyIdentity(null),
 enterPlayer:profile=>applyIdentity(profile),
 current:()=>({...identity})
};

// Keep the entire document (including dialogs and embedded retreats) in fullscreen.
(()=>{
 const root=document.documentElement,buttons=document.querySelectorAll('[data-fullscreen]');
 const native=()=>document.fullscreenElement||document.webkitFullscreenElement;
 function paint(){
  const active=!!native()||root.classList.contains('plaza-expanded');
  const label=active?'Exit fullscreen':'Enter fullscreen';
  for(const b of buttons){
   if(!b.closest('.controls'))b.textContent=label;
   b.title=label;b.setAttribute('aria-label',label);
   b.setAttribute('aria-pressed',String(active));
  }
 }
 function expand(){
  root.classList.add('plaza-expanded');
  notify('Expanded view · Browser bars may remain visible.');
 }
 async function toggle(){
  try{
   if(native())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
   else if(root.classList.contains('plaza-expanded'))root.classList.remove('plaza-expanded');
   else if(root.requestFullscreen)await root.requestFullscreen();
   else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen();
   else expand();
  }catch{if(!native())expand()}
  paint();
  if(!landing.open)canvas.focus({preventScroll:true});
 }
 buttons.forEach(b=>b.onclick=toggle);
 document.addEventListener('fullscreenchange',paint);
 document.addEventListener('webkitfullscreenchange',paint);
 root.addEventListener('webkitfullscreenerror',()=>{if(!native()){expand();paint()}});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&root.classList.contains('plaza-expanded'))toggle()
 });
 paint();
})();

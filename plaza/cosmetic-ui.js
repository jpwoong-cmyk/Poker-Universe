window.PUCosmeticUI={create(d){
 const {el,action,openDialog,body,state,identity,guestPrompt,playerArt,drawLookPreview,itemPreview,slotNames,catalog,byKey,refreshInventory,mutate,notify}=d;
 let tab='top',viewSerial=0;
 const active=x=>!x.expires_at||Date.parse(x.expires_at)>Date.now()+state().serverOffset;
 const inventory=()=>state().inventory.filter(active);
 const expiry=date=>'Until '+new Date(date).toLocaleString('en-SG',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Singapore'})+' SGT';
 function watchExpiry(root,render){
  const dates=inventory().filter(i=>i.expires_at).map(i=>Date.parse(i.expires_at));
  if(!dates.length)return;
  const serial=viewSerial;
  const timer=setInterval(()=>{
   if(viewSerial!==serial||!root.closest('dialog')?.open||!root.contains(marker)){clearInterval(timer);return}
   if(Date.now()+state().serverOffset>=Math.min(...dates)){clearInterval(timer);render()}
  },1000);
  const marker=root.firstChild;
 }
 const owns=i=>inventory().filter(x=>x.key===i.key);
 const price=n=>Number(n).toLocaleString('en-SG')+' PU';
 const guard=()=>{if(identity().mode!=='player'){guestPrompt('Sign in to personalise your character.');return false}return true};
 function balanceLine(root){const w=d.wallet();root.append(el('div',w.status==='ready'?price(w.balance)+' available':w.status==='loading'?'Checking PU Credits…':'PU Credits temporarily unavailable','room-note'))}
 function ensure(root,paint){
  if(!guard())return;
  const serial=++viewSerial;root.dataset.cosmeticView=String(serial);
  root.replaceChildren(el('div','Loading your collection…','room-note'));
  Promise.all([refreshInventory(true),d.refreshWallet()]).then(()=>{if(root.dataset.cosmeticView!==String(serial)||serial!==viewSerial||!root.isConnected||!root.closest('dialog')?.open)return;paint()});
 }
 function status(root,s){let a=root.querySelector('.cosmetic-status');if(!a){a=el('p','','cosmetic-status');a.setAttribute('role','status');root.append(a)}a.textContent=s}
 async function commit(root,btn,type,args,done){
  if(btn.disabled)return;const serial=viewSerial,buttons=[...root.querySelectorAll('button')],prev=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);
  status(root,'Working…');try{const res=await mutate(type,args);if(viewSerial===serial&&root.dataset.cosmeticView===String(serial)&&root.closest('dialog')?.open)done(res);else notify(res.name?res.name+' · complete':'Saved');}
  catch(e){if(viewSerial===serial&&root.dataset.cosmeticView===String(serial)&&root.closest('dialog')?.open){status(root,e.message);buttons.forEach((b,j)=>b.disabled=prev[j])}else notify(e.message)}
 }
 function wardrobe(){if(!guard())return;openDialog('Wardrobe','Character & collection',playerArt());let root=body();root.classList.add('wardrobeBody');ensure(root,()=>renderWardrobe(root))}
 function renderWardrobe(root){
  root.replaceChildren();root.classList.add('wardrobeBody');
  if(!state().ready){root.append(el('div',state().error||'Inventory unavailable.','room-note'));action(root,'Retry',wardrobe,'primary');return}
  const art=playerArt(),hero=el('div','','wardrobeHero'),copy=el('div');
  copy.append(el('h3','Your character'),el('small',inventory().length+(inventory().length===1?' item · ':' items · ')+(inventory().find(x=>x.equipped==='pet')?'Companion active':'Your collection')));
  hero.append(drawLookPreview(art,144),copy);root.append(hero);
  const slots=[...new Set(inventory().map(x=>byKey.get(x.key)?.slot).filter(Boolean))].filter(k=>!['body','hair'].includes(k));
  if(!slots.includes(tab))tab=slots[0]||'top';
  const tabs=el('div','','slotTabs');for(let k of slots){const b=action(tabs,slotNames[k]||k,()=>{tab=k;renderWardrobe(root)},k===tab?'active':'');b.setAttribute('aria-pressed',String(k===tab))}root.append(tabs);
  const list=el('div','','items wardrobeItems');root.append(list);
  const rows=inventory().filter(x=>byKey.get(x.key)?.slot===tab);
  const grouped=new Map();for(const x of rows){if(!grouped.has(x.key))grouped.set(x.key,[]);grouped.get(x.key).push(x)}
  for(const [key,instances] of grouped){
   const i=byKey.get(key),equipped=instances.find(x=>x.equipped===tab),worn=!!equipped||art.look[tab]===i.id;
   let b=el('button','','item'+(worn?' selected':''));b.type='button';
   b.append(itemPreview(i),el('b',i.name),el('span',i.rarity,'rarity '+i.rarity.toLowerCase()),el('small',(worn?'Equipped':'Equip')+(instances.length>1?' · '+instances.length+' owned':'')));
   if(tab==='pet')b.append(el('small',expiry(instances[0].expires_at)));
   b.setAttribute('aria-pressed',String(worn));b.onclick=()=>{if(worn)return;commit(root,b,'equip',{instance_id:instances[0].id},()=>renderWardrobe(root))};list.append(b);
  }
  if(inventory().some(x=>x.equipped===tab)){
   const b=action(root,tab==='pet'?'Unequip pet':['top','bottom','shoes','held'].includes(tab)?'Restore starter item':'Remove accessory',()=>commit(root,b,'unequip',{slot:tab},()=>renderWardrobe(root)));
  }
  root.append(el('small',tab==='pet'?'One pet follows you at a time. Its timer runs even while unequipped.':'Bags stow the default deck. You can still hold gifts.','wardrobeFoot'));
  watchExpiry(root,()=>renderWardrobe(root));
 }
 function shop(source){if(!guard())return;const root=body();ensure(root,()=>renderShop(root,source))}
 function renderShop(root,source){
  root.replaceChildren();
  if(source==='mira'){
   const tabs=el('div','','slotTabs');
   const gifts=action(tabs,'Gifts & accessories',()=>renderShop(root,source),'active');
   const decks=action(tabs,'Decks',()=>{
    gifts.classList.remove('active');gifts.setAttribute('aria-pressed','false');
    decks.classList.add('active');decks.setAttribute('aria-pressed','true');
    const panel=el('div');root.replaceChildren(tabs,panel);root.scrollTop=0;
    window.PUDeckShop.mount(panel,true,d.refreshWallet);
   });
   gifts.setAttribute('aria-pressed','true');decks.setAttribute('aria-pressed','false');
   root.append(tabs);root.scrollTop=0;
  }
  balanceLine(root);if(!state().ready){status(root,state().error||'Inventory unavailable.');action(root,'Retry',()=>shop(source));return}
  const category=source==='mira'?[['held','Gifts'],['headset','Headsets'],['necklace','Necklaces'],['bag','Bags']]:[['top','Shirts'],['headwear','Caps & hats'],['bottom','Jeans & pants'],['shoes','Footwear']];
  for(const [slot,label] of category){root.append(el('h3',label));const list=el('div','','items shopItems');
   for(const i of catalog.filter(i=>i.source===source&&i.slot===slot)){
    const card=el('div','','item stockItem'),count=owns(i).length;card.append(itemPreview(i),el('b',i.name),el('small',price(i.price)+(count?' · '+count+' owned':'')));
    if(i.giftable)card.append(el('small','Giftable','cosmetic-muted'));
    const b=action(card,'Buy · '+price(i.price),()=>commit(root,b,'buy',{key:i.key,expected_price:i.price},res=>{notify(res.name+' added to wardrobe');renderShop(root,source)}),'primary');
    b.disabled=d.wallet().status!=='ready'||d.wallet().balance<i.price;
    if(count){const e=action(card,'Equip',()=>commit(root,e,'equip',{instance_id:owns(i)[0].id},()=>renderShop(root,source)));}
    list.append(card);
   }root.append(list);
  }
  action(root,'My wardrobe',wardrobe);root.append(el('small','No real-money purchases.'));
 }
 function capsule(pool='eyewear'){if(!guard())return;openDialog(pool==='robot'?'PETS':'Capsule machine',pool==='robot'?'Plaza companions':'Exclusive cosmetics',null);const root=body();ensure(root,()=>renderCapsule(root,pool))}
 function renderCapsule(root,pool){
  if(pool==='robot')return robotGacha(root);
  root.scrollTop=0;
  if(!['aura','eyewear'].includes(pool))pool='eyewear';
  root.replaceChildren();balanceLine(root);if(!state().ready){status(root,state().error||'Inventory unavailable.');action(root,'Retry',()=>capsule(pool));return}
  const tabs=el('div','','slotTabs');for(const [id,title] of [['eyewear','Spectacles'],['aura','Aura']])action(tabs,title,()=>renderCapsule(root,id),pool===id?'active':'');root.append(tabs);
  const cost=pool==='aura'?500:300;
  root.append(el('p','Each draw gives one item. Duplicates stay in your collection. Trading will open in a later update.'));
  const list=el('div','','items shopItems');for(const i of catalog.filter(i=>i.pool===pool).sort((a,b)=>Number(!!b.art?.game)-Number(!!a.art?.game))){
   const card=el('div','','item');card.append(itemPreview(i),el('b',i.name),el('span',i.rarity+' · '+i.weight+'%','rarity '+i.rarity.toLowerCase()),el('small',owns(i).length+' owned'));list.append(card)
  }root.append(list);
  const draw=action(root,'Draw one capsule · '+price(cost),()=>{
   if(!confirm('Spend '+price(cost)+' for one random '+(pool==='aura'?'aura':'pair of spectacles')+'? Duplicates are possible.'))return;
   commit(root,draw,'draw',{pool,pool_version:30,expected_price:cost},res=>{
    const i=byKey.get(res.key);root.replaceChildren();const tile=el('div','','capsule-result');tile.append(el('small','Capsule opened'),itemPreview(i,155),el('h3',res.name),el('span',res.rarity,'rarity '+res.rarity.toLowerCase()),el('p','Added to your collection · '+owns(i).length+' owned'));root.append(tile);action(root,'Continue',()=>renderCapsule(root,pool),'primary');action(root,'My wardrobe',wardrobe);
   });
  },'primary');draw.disabled=d.wallet().status!=='ready'||d.wallet().balance<cost;
  root.insertBefore(draw,list);draw.classList.add('capsuleDraw');
  root.append(el('small','Common 50% · Rare 30% · Epic 15% · Legendary 5%. PU Credits have no cash value.'));
 }
 function robotGacha(root){
  root.scrollTop=0;root.replaceChildren();balanceLine(root);
  if(!state().ready){status(root,state().error||'Inventory unavailable.');action(root,'Retry',()=>capsule('robot'));return}
  const grid=el('div','','items robotGrid');
  for(const i of catalog.filter(i=>i.pool==='robot')){
   const card=el('div','','item'),pet=owns(i)[0];
   card.append(itemPreview(i,116),el('b',i.name),el('small','1 in 7'));
   if(pet)card.append(el('small',expiry(pet.expires_at)));
   grid.append(card);
  }
  root.append(el('p','Equip one Plaza pet. Its 30 days start at draw time. A repeat adds 30 days to that pet.'),grid);
  const draw=action(root,'Draw one pet · 1,000 PU',()=>{
   if(!confirm('Spend 1,000 PU on a random robot pet? Each has a 1 in 7 chance. A repeat adds 30 days to that species.'))return;
   commit(root,draw,'draw',{pool:'robot',pool_version:'7',expected_price:1000},res=>{
    const i=byKey.get(res.key),tile=el('div','','capsule-result robotResult');
    root.replaceChildren();balanceLine(root);
    tile.append(el('small',res.extended?'30 days added':'Companion unlocked'),itemPreview(i,180),el('h3',res.name),el('p',expiry(res.expires_at)));root.append(tile);
    if(owns(i).some(x=>x.equipped==='pet'))root.append(el('p','Already following you.'));
    else{
     const equip=action(root,'Equip '+i.name,()=>commit(root,equip,'equip',{instance_id:res.instance_id},()=>{tab='pet';wardrobe()}),'primary');
    }
    action(root,'Back to PETS',()=>robotGacha(root));
    root.scrollTop=0;
   });
  },'primary');
  draw.classList.add('capsuleDraw');draw.disabled=true;
  window.PURobots.ready.then(ok=>{
   if(!root.contains(draw))return;
   if(!ok){status(root,'Robot preview unavailable. Reload to try again.');return}
   const w=d.wallet();draw.disabled=w.status!=='ready'||w.balance<1000;
   if(w.status==='ready'&&w.balance<1000)status(root,price(1000-w.balance)+' more needed.');
  });
  watchExpiry(root,()=>robotGacha(root));
  action(root,'My wardrobe',()=>{tab='pet';wardrobe()},'petWardrobe');
  root.append(el('small','Cosmetic only. Pets cannot be traded or gifted. PU Credits have no cash value.'));
 }
 return {wardrobe,shop,capsule};
}};

window.PUDeckShop=(()=>{
 const {names,title,request}=window.PUDecks;
 const text=(tag,value,cls='')=>{const node=document.createElement(tag);node.textContent=value;node.className=cls;return node};
 const button=(value,run,cls='')=>{
  const node=text('button',value,cls);node.type='button';node.onclick=run;return node
 };
 function swatch(id){
  const back=text('span','','deck-swatch');back.dataset.puDeck=id;back.setAttribute('aria-hidden','true');return back
 }
 function mount(host,shop=false,refreshWallet=()=>{}){
  const root=text('div','','deck-store');
  host.replaceChildren(root);
  let data,selected,index=0,front=false,confirm=false,busy=false,sequence=0;
  const tell=text('div','','deck-note');tell.setAttribute('role','status');
  async function change(action='list'){
   if(busy)return;
   busy=true;confirm=false;
   root.querySelectorAll('button').forEach(b=>b.disabled=true);
   tell.textContent=action==='list'?'Checking your decks…':'Saving…';root.append(tell);
   try{
    data=await request(action,selected);
    if(!data.prices)throw Error('Refresh to get the latest prices.');
    if(action==='buy')await refreshWallet();
    if(!root.isConnected)return;
    selected=action==='list'?data.active:selected;
    tell.textContent=action==='buy'?title(selected)+' unlocked permanently.':action==='equip'?title(selected)+' equipped.':'';
    paint();
   }catch(error){
    tell.textContent=error.message;
    root.replaceChildren(tell,button('Refresh decks',()=>change()));
   }finally{busy=false}
  }
  function paint(){
   sequence++;
   const options=text('div','','deck-options');
   for(const id of names){
    const owned=data.owned.includes(id);
    if(!owned&&!shop)continue;
    const b=button('',()=>{selected=id;confirm=false;tell.textContent='';paint();root.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})});
    b.append(swatch(id),text('span',title(id)),text('small',data.active===id?'In use':owned?'Owned':data.prices[id]+' PU'));
    b.setAttribute('aria-pressed',String(id===selected));options.append(b)
   }
   root.replaceChildren(options);
   if(shop)preview();
   const actions=text('div','','deck-actions');
   const price=data.prices[selected];
   if(data.active===selected)actions.append(text('span',title(selected)+' · Equipped'));
   else if(data.owned.includes(selected))actions.append(button('Equip '+title(selected),()=>change('equip'),'primary'));
   else if(confirm){
    actions.append(text('span','Unlock '+title(selected)+' permanently for '+price+' PU?'),
     button('Confirm · '+price+' PU',()=>change('buy'),'primary'),button('Cancel',()=>{confirm=false;paint()}));
   }else{
    const b=button('Buy '+title(selected)+' · '+price+' PU',()=>{confirm=true;paint()},'primary');
    b.disabled=data.balance<price;
    actions.append(b);
    if(b.disabled)actions.append(text('small',(price-data.balance)+' more PU needed.'))
   }
   if(shop)root.append(text('small',data.balance.toLocaleString('en-SG')+' PU available · One-time unlock'));
   root.append(actions,tell);
  }
  function preview(){
   const viewer=text('div','','deck-viewer'),stage=button('',flip,'deck-stage');
   const caption=text('span','Loading card…');
   const toggle=button('Flip',flip);
   let card,core;
   function label(){
    caption.textContent=front?core.DECK[index].name+' · '+(index+1)+'/52':title(selected)+' · Back';
    stage.setAttribute('aria-label',front?'Show back':'Show front')
   }
   function flip(){
    if(!card)return;
    front=!front;core.setFace(card,front?'front':'back');label()
   }
   async function show(step=0){
    const n=++sequence;
    index=(index+step+52)%52;
    if(step)front=true;
    stage.disabled=toggle.disabled=true;
    try{
     core=await import('../cards/shared/card-core.js');
     if(sequence!==n||!viewer.isConnected)return;
     const next=await core.createCard(core.DECK[index].id,{width:'100%',face:front?'front':'back'});
     if(sequence!==n||!viewer.isConnected){core.destroyCard(next);return}
     if(card)core.destroyCard(card);
     card=next;stage.replaceChildren(card);label();stage.disabled=toggle.disabled=false;
    }catch{if(sequence===n)caption.textContent='Preview unavailable. Try another card.'}
   }
   viewer.dataset.puDeck=selected;
   const prev=button('‹',()=>show(-1)),next=button('›',()=>show(1));
   prev.setAttribute('aria-label','Previous card');next.setAttribute('aria-label','Next card');
   stage.append(swatch(selected));viewer.append(prev,stage,next);
   const line=text('div','','deck-caption');line.append(caption,toggle);
   root.append(viewer,line);show()
  }
  change();
 }
 return {mount}
})();

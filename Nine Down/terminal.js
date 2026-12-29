(()=>{
 const $=sel=>dialog.querySelector(sel),rules=window.NineRules;
 const dialog=document.createElement('dialog');
 dialog.id='nd';dialog.setAttribute('aria-label','Nine Down');
 document.body.append(dialog);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const rank=n=>['A','2','3','4','5','6','7','8','9','10','J','Q','K'][n];
 const suit=n=>'♠♥♦♣'[Math.floor(n/13)];
 const face=n=>'<span class="nd-card '+([1,2].includes(Math.floor(n/13))?'red':'')+'"><b>'+rank(n%13)+'</b><i>'+suit(n)+'</i><b>'+rank(n%13)+'</b></span>';
 const title='<h1 aria-label="Nine Down"><span><i>N</i><i>I</i><i>N</i><i>E</i></span> <em>DOWN</em></h1>';
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const token=()=>sessionStorage.getItem('poker-universe.session.v1');
 let serial=0,phase,session,onWallet,clock,round,boards,state,stage,moves,started,sending,locked;
 function alive(k){return k===serial&&dialog.open}
 async function request(payload,k){
  for(let attempt=0;attempt<3;attempt++){
   if(!alive(k)||session!==token())throw Error('Session changed.');
   let res,data;
   try{
    res=await fetch('https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-nine-down',{
     method:'POST',headers:{'Content-Type':'application/json','x-pu-session':session},
     body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(4000)});
    data=await res.json();
   }catch{}
   if(res?.ok&&data)return data;
   if(payload.action==='start'||(res&&res.status<500&&res.status!==425))throw Error(data?.error||'Check your connection and try again.');
   await wait(200);
  }
  throw Error('Connection lost. Check your wallet before trying again.');
 }
 function leave(){
  ++serial;cancelAnimationFrame(clock);dialog.close();dialog.replaceChildren();phase='closed';
 }
 function menu(message='',score=null,paid=null){
  ++serial;cancelAnimationFrame(clock);phase='menu';
  dialog.innerHTML='<section class="nd-menu"><small>POKER UNIVERSE &nbsp; / &nbsp; ARCADE &nbsp; 01</small>'+title+
   (score==null?'<div class="nd-sample" aria-hidden="true"><span>A</span>'+face(1)+'<span>3</span></div><p>Tap the deck. Match the same rank or one higher or lower. Tap a panel to lock your card in place.</p><p>Draw again to discard. Your hand survives each 5-second refresh. Ace is low. Finish the minute to earn credits.</p>':
    '<div class="nd-award">'+score+' clears</div><p>+'+paid+' PU Credits</p>')+
   '<strong>60 seconds · 1 PU per 10 clears · 5 PU max</strong><div role="status"></div><button class="nd-start">'+(score==null?'Start Game':'Play Again')+'</button><button class="nd-leave">Leave</button></section>';
  $('[role=status]').textContent=message;$('.nd-leave').onclick=leave;$('.nd-start').onclick=start;$('.nd-start').focus();
 }
 function tile(i){return $('#nd-t'+i)}
 function paint(){
  for(let i=0;i<9;i++){
   const button=tile(i),n=state.face[i],value=state.board[i];
   button.innerHTML=n==null?rank(value):face(n);
   button.disabled=n!=null;
   button.classList.toggle('match',n==null&&state.hand!=null&&Math.abs(value-state.hand%13)<=1);
   button.setAttribute('aria-label',n==null?'Panel '+(i+1)+', '+rank(value):'Cleared '+rank(n%13)+suit(n));
  }
  $('#nd-hand').innerHTML=state.hand==null?'<span>HAND</span>':face(state.hand);
  $('#nd-left').textContent=state.deck.length+' left';
  $('#nd-deck').disabled=!state.deck.length;
  $('#nd-score').textContent=state.score;
  $('#nd-hint').textContent=state.face.every(n=>n!=null)?'Board clear! Next deal shortly.':state.hand==null?'Tap the deck to draw':state.board.some((v,i)=>state.face[i]==null&&Math.abs(v-state.hand%13)<=1)?'Tap a lit panel or draw again':'Wait for the refresh or draw again';
 }
 function fly(el,from,to,duration,delay=0,fade=false){
  if(reduced.matches||!el?.animate)return;
  const x=from.x+from.width/2-to.x-to.width/2,y=from.y+from.height/2-to.y-to.height/2;
  const at={transform:'translate('+x+'px,'+y+'px) scale(.78) rotate(-9deg)',opacity:fade?0:1};
  const rest={transform:'none',opacity:1};
  el.animate(fade?[rest,at]:[at,rest],{duration,delay,fill:'both',easing:'cubic-bezier(.23,.75,.29,1)'});
 }
 function move(i){
  if(phase!=='play'||locked||performance.now()-started>=(stage+1)*5000)return;
  if(!rules.play(state,i)){
   if(i>=0&&!reduced.matches)tile(i).animate?.([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],130);
   return;
  }
  moves.push(i);paint();
  const from=$(i<0?'#nd-deck':'#nd-hand'),dest=i<0?$('#nd-hand'):tile(i);
  fly(dest.firstElementChild,from.getBoundingClientRect(),dest.getBoundingClientRect(),i<0?145:175);
  if(i>=0&&!reduced.matches)dest.animate?.([{boxShadow:'0 0 28px #5effcf',borderColor:'#fff'},{boxShadow:'none'}],280);
 }
 function returnCards(){
  const deck=$('#nd-deck').getBoundingClientRect();
  for(let i=0;i<9;i++)if(state.face[i]!=null){
   const b=tile(i);b.style.zIndex=5+i;fly(b.firstElementChild,b.getBoundingClientRect(),deck,255,i*12,true);
  }
 }
 async function boundary(k){
  locked=true;returnCards();
  const index=stage,score=state.score,packet={action:'board',id:round,stage:index,moves};
  sending=sending.then(async()=>{
   const r=await request(packet,k);
   if(!alive(k))return;
   if(r.score!==score)throw Error('Round out of sync. Check your wallet.');
   if(index<10)boards[index+2]=r.next;
   if(index===11){
    onWallet();await wait(400);
    if(alive(k))menu('',score,r.paid);
   }
  }).catch(e=>{if(alive(k))menu(e.message)});
  if(index===11){phase='checking';$('#nd-hint').textContent='Checking your score…';return}
  await wait(reduced.matches?0:365);
  if(!alive(k))return;
  if(!boards[index+1]){ $('#nd-hint').textContent='Syncing board…';await sending }
  if(!alive(k))return;
  stage++;moves=[];rules.refresh(state,boards[stage]);
  for(let i=0;i<9;i++)tile(i).style.zIndex='';
  paint();locked=false;
 }
 function tick(k){
  if(!alive(k)||phase!=='play')return;
  const t=performance.now()-started;
  $('#nd-sec').textContent=String(Math.ceil(Math.max(0,60000-t)/1000)).padStart(2,'0');
  $('#nd-line').style.transform='scaleX('+Math.max(0,1-(t-stage*5000)/5000)+')';
  if(!locked&&t>=(stage+1)*5000)boundary(k);
  clock=requestAnimationFrame(()=>tick(k));
 }
 async function start(){
  if(phase!=='menu')return;
  phase='starting';const k=++serial;
  dialog.innerHTML='<section class="nd-game"><header><button class="nd-exit">Leave</button>'+title+'<div><b id="nd-sec">60</b> s</div></header>'+
   '<div class="nd-center"><div class="nd-metrics"><span>Cleared <b id="nd-score">0</b></span><span>Refresh · 5s</span></div><div class="nd-track"><i id="nd-line"></i></div>'+
   '<div class="nd-grid">'+Array.from({length:9},(_,i)=>'<button id="nd-t'+i+'"></button>').join('')+'</div></div>'+
   '<div class="nd-controls"><div class="nd-pair"><button id="nd-deck" aria-label="Draw another card"><b>♠</b><span id="nd-left">DRAW</span></button><div id="nd-hand" aria-live="polite"></div></div><div id="nd-hint" role="status">Preparing deck…</div></div></section>';
  $('.nd-exit').onclick=leave;
  for(let i=0;i<9;i++)tile(i).onclick=()=>move(i);
  $('#nd-deck').onclick=()=>move(-1);
  await wait(reduced.matches?0:1190);
  if(!alive(k))return;
  try{
   const data=await request({action:'start'},k);
   if(!alive(k))return;
   round=data.id;boards=data.boards;state=rules.deal(data.deck,boards[0]);
   stage=0;moves=[];sending=Promise.resolve();locked=false;phase='play';paint();started=performance.now();tick(k);$('#nd-deck').focus({preventScroll:true});
  }catch(e){if(alive(k))menu(e.message)}
 }
 dialog.oncancel=e=>{e.preventDefault();leave()};
 dialog.onkeydown=e=>{
  if(phase!=='play'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(/^[1-9]$/.test(e.key)){e.preventDefault();move(Number(e.key)-1)}
  if(e.code==='Space'){e.preventDefault();move(-1)}
 };
 window.NineDown={get active(){return dialog.open},open(refresh){
  if(dialog.open)return;session=token();onWallet=refresh;dialog.showModal();menu();
 }};
})();

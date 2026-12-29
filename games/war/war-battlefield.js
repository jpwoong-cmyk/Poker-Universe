import {openDuel} from '../../core/verified-duels.js?v=28';
import {newMatch,actor,rank,label,declarations,submitOrder,settleCombat,nextTurn} from './war-engine.js?v=rank-wrap-1';
import {chooseWarOrder} from './war-ai.js?v=rank-wrap-1';
import {createCard,destroyCard} from '../../cards/shared/card-core.js';
import {CARD_BY_ID} from '../../cards/shared/deck.js';
const $=id=>document.getElementById(id);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export function mountBattlefield(){
  let duel=null,pending=null;
  let state=null,client=null,draft=[],busy=false,failed=false,aiError="",controller=null,session=0;
  let reveal={revealed:0,resolved:0,active:-1,playing:false};
  let drag=null,selected=null;
  const humanTurn=()=>state&&actor(state)===0&&!busy&&!reveal.playing;
  const make=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
  function clear(root){root.querySelectorAll('.pu-card').forEach(destroyCard);root.replaceChildren();}
  function showCard(parent,id){const info=CARD_BY_ID.get(id);const placeholder=make('div','war-card-fallback',`${info.rank} ${info.symbol}`);placeholder.classList.toggle('red-ink',info.color==='red');parent.append(placeholder);createCard(id,{width:'100%'}).then(card=>{if(placeholder.isConnected)placeholder.replaceWith(card);else destroyCard(card);}).catch(()=>{});}
  function resetDraft(){draft=Array(5).fill(null);selected=null;clearDrag();}
  function clearDrag(){
    const active=drag;drag=null;
    if(active){
      active.source.classList.remove('drag-origin');
      if(active.ghost){clear(active.ghost);active.ghost.remove();}
      try{if(active.source.hasPointerCapture?.(active.pointer))active.source.releasePointerCapture(active.pointer);}catch{}
    }
    document.body.classList.remove('war-dragging');
    $('war-player').querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));
  }
  function selectStateText(){
    if(drag?.id)return `Dragging: ${CARD_BY_ID.get(drag.id).name}`;
    if(humanTurn())return selected?`${CARD_BY_ID.get(selected).rank}${CARD_BY_ID.get(selected).symbol} selected • tap a position`:`${draft.filter(Boolean).length}/${state.count} deployed`;
    return '';
  }
  function updateGhost(x,y){if(drag?.ghost)drag.ghost.style.transform=`translate(${x-drag.offsetX}px, ${y-drag.offsetY}px)`;}
  function clearCardFromDraft(id){draft=draft.map(o=>o?.id===id?null:o);}
  function slotFromPoint(x,y){
    const hit=document.elementFromPoint(x,y)?.closest?.('#war-player .war-slot[data-slot]:not(.inactive)');
    if(!hit||!humanTurn())return null;
    const idx=Number(hit.dataset.slot);return Number.isInteger(idx)&&idx>=0&&idx<state.count?idx:null;
  }
  function placeCard(id,index){
    if(!humanTurn()||!Number.isInteger(index)||index<0||index>=state.count||!state.players[0].hand.includes(id))return;
    const existing=draft.find(o=>o?.id===id);
    clearCardFromDraft(id);draft[index]=existing||{id,declared:rank(id)};selected=null;render();
  }
  function beginDrag(id,sourceIndex,source,event){
    if(!humanTurn()||drag)return;
    const rect=source.getBoundingClientRect();
    const ghost=make('div','war-drag-ghost');ghost.style.width=`${rect.width}px`;showCard(ghost,id);document.body.append(ghost);
    drag={id,sourceIndex,source,pointer:event.pointerId,ghost,startX:event.clientX,startY:event.clientY,offsetX:event.clientX-rect.left,offsetY:event.clientY-rect.top};
    source.classList.add('drag-origin');document.body.classList.add('war-dragging');
    // Keep the captured source and draft intact until pointerup or cancellation.
    try{source.setPointerCapture?.(event.pointerId);}catch{}
    updateGhost(event.clientX,event.clientY);$('war-selection').textContent=selectStateText();
  }
  function endDrag(event){
    if(!drag||event.pointerId!==drag.pointer)return;
    const {id,sourceIndex,startX,startY}=drag;
    if(Math.hypot(event.clientX-startX,event.clientY-startY)<6){clearDrag();if(sourceIndex!==null&&selected&&selected!==id){placeCard(selected,sourceIndex);return;}selected=selected===id?null:id;render();return;}
    const target=slotFromPoint(event.clientX,event.clientY);
    const onHand=!!document.elementFromPoint(event.clientX,event.clientY)?.closest('#war-hand');
    clearDrag();
    if(target!==null){placeCard(id,target);return;}
    if(sourceIndex!==null&&onHand&&humanTurn())draft[sourceIndex]=null;
    // Outside drops and cancellations preserve the existing deployment.
    render();
  }
  function bindDraggable(el,id,sourceIndex){
    el.classList.add('war-draggable');
    el.addEventListener('dragstart',e=>e.preventDefault());
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||drag||!humanTurn())return;
      e.preventDefault();beginDrag(id,sourceIndex,el,e);
    });
    el.addEventListener('lostpointercapture',e=>{
      if(drag?.pointer!==e.pointerId)return;clearDrag();if(state)render();
    });
  }
  window.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointer)return;
    e.preventDefault();updateGhost(e.clientX,e.clientY);
    const target=slotFromPoint(e.clientX,e.clientY);
    $('war-player').querySelectorAll('.war-slot').forEach(n=>n.classList.toggle('drop-target',target!==null&&Number(n.dataset.slot)===target));
  },{passive:false});
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('pointercancel',e=>{if(drag?.pointer===e.pointerId){clearDrag();if(state)render();}});
  window.addEventListener('blur',()=>{if(drag){clearDrag();if(state)render();}});

  function resultClassFor(who,index){if(!state||state.phase!=='revealed'||index>=reveal.resolved)return'';const base=state.results[index].outcome*(who===0?1:-1);return base>0?'result-win':base<0?'result-loss':'result-tie';}
  function render(){
    if(!state)return;const s=state, ended=s.phase==='ended', mine=s.players[0], enemy=s.players[1];
    $('war-round').textContent=`TURN ${String(s.round).padStart(2,'0')} / ${s.defender===0?'DEFENDER':'ATTACKER'}`;
    $('war-counts').textContent=`${s.count} active positions · ${mine.eliminated.length} eliminated`;
    $('enemy-count').textContent=`${enemy.hand.length} hand`; $('player-count').textContent=`${mine.hand.length} hand`;
    $('enemy-deck-count').textContent=String(enemy.deck.length);$('enemy-recover-count').textContent=String(enemy.recovering.length);
    $('player-deck-count').textContent=String(mine.deck.length);$('player-recover-count').textContent=String(mine.recovering.length);
    $('battle-mode-status').textContent=ended?(s.winner==='draw'?'Mission ended in a draw.':s.winner===0?'Victory. Enemy force exhausted.':'Defeat. Your force is exhausted.')
      :failed?`AI decision failed: ${aiError}. Retry when ready.`
      :reveal.playing?'Revealing enemy line…'
      :busy?'Enemy commander is planning…'
      :s.phase==='revealed'?'Combat resolved. Winners returned to decks, losses removed, ties in recovery. Advance to the next turn.'
      :s.phase==='recovery'?'No engagement. Advance to the next turn.'
      :humanTurn()?(s.phase==='defend'?'Drag or tap a card, then its position. Choose declared ranks.':'Drag or tap a card, then its position.'):'Awaiting enemy orders.';

    if(duel){
      $('battle-mode-status').textContent=(s.receipt||'Verified Solo')+' · '+$('battle-mode-status').textContent;
    }
    for(const [rootId,who] of [['war-enemy',1],['war-player',0]]){
      const root=$(rootId); clear(root);
      for(let i=0;i<5;i++){
        const slot=make('div','position war-position');
        const active=i<s.count&&!ended;
        const isAnimating=i===reveal.active&&reveal.playing;
        const o=s.orders[who]?.[i]||(who===0&&humanTurn()?draft[i]:null);
        const declared=(o&&s.defender===who&&o.declared!=null)?label(o.declared):`0${i+1}`;
        const tag=make('span','declaration',active?declared:'—');
        slot.append(tag);
        const interactive = who===0 && active;
        const cardBox=make(interactive?'div':'div','war-slot');
        cardBox.dataset.slot=i;
        if(active){
          if(o && (who===0 || (s.phase==='revealed' && i<reveal.revealed))){
            showCard(cardBox,o.id);
            if(who===0 && humanTurn() && o){bindDraggable(cardBox,o.id,i);} 
          } else if(o && who===1){
            const hidden=make('div','field-card hidden-card','♦'); if(isAnimating && s.phase==='revealed' && i===reveal.revealed-1) hidden.classList.add('enemy-reveal'); cardBox.append(hidden);
          } else {
            cardBox.classList.add('empty-card'); cardBox.textContent=active?`0${i+1}`:'—';
          }
        } else { cardBox.classList.add('inactive'); cardBox.textContent='—'; }
        if(interactive && humanTurn()) {
          cardBox.setAttribute('aria-label',`Deployment position ${i+1}${o?' '+CARD_BY_ID.get(o.id).name:''}`);
          cardBox.setAttribute('role','button');cardBox.tabIndex=0;
          const tap=()=>{if(selected)placeCard(selected,i);else if(o){selected=o.id;render();}};
          // Occupied draggable slots use pointerup; empty slots use normal click.
          cardBox.addEventListener('click',e=>{if(!o||e.detail===0)tap();});
          cardBox.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap();}});
        }
        const resultClass=resultClassFor(who,i); if(resultClass) {cardBox.classList.add(resultClass); if(i===reveal.active) cardBox.classList.add('result-active');}
        slot.append(cardBox);

        if(who===0&&humanTurn()&&s.phase==='defend'&&o){
          const sel=make('select','war-declare'); sel.setAttribute('aria-label',`Declare rank at position ${i+1}`);
          for(const n of declarations(o.id)){const opt=make('option','',label(n)); opt.value=n; opt.selected=n===o.declared; sel.append(opt);} 
          sel.addEventListener('change',()=>{draft[i].declared=Number(sel.value); tag.textContent=label(draft[i].declared);});
          slot.append(sel);
        }
        if(s.phase==='revealed' && i<reveal.resolved && active){
          const v=s.results[i].outcome*(who===0?1:-1);
          // The outcome is already relative to this side. Winners need no label.
          const txt=v>0?'\u00a0':v<0?'Eliminated':'Recovering';
          const result=make('span',`war-result ${v>0?'win':v<0?'loss':'tie'} ${i===reveal.active?'live':''}`,txt);
          if(v>0)result.setAttribute('aria-hidden','true');
          slot.append(result);
        }
        root.append(slot);
      }
    }

    const hand=$('war-hand'),scroll=hand.scrollLeft; clear(hand);
    for(const id of mine.hand){
      const used=s.orders[0]?.some(o=>o.id===id)||draft.some(o=>o?.id===id); const b=make('button','war-hand-card'); b.type='button'; b.disabled=!humanTurn()||Boolean(used); b.setAttribute('aria-label',CARD_BY_ID.get(id).name); b.classList.toggle('used',Boolean(used)); b.setAttribute('aria-pressed',String(selected===id));b.addEventListener('click',e=>{if(e.detail===0&&humanTurn()&&!used){selected=selected===id?null:id;render();}}); if(drag?.id===id)b.classList.add('drag-origin'); showCard(b,id); if(!used&&humanTurn()) bindDraggable(b,id,null); hand.append(b);
    }
    hand.scrollLeft=scroll;
    $('war-selection').textContent=selectStateText();
    $('war-commit').hidden=!humanTurn(); $('war-commit').disabled=draft.filter(Boolean).length!==s.count; $('war-clear').hidden=!humanTurn(); $('war-next').hidden=!(!busy && !reveal.playing && ((s.phase==='revealed' && s.settled) || s.phase==='recovery' || ended)); $('war-next').textContent=ended?'New mission →':'Next turn →'; $('war-retry').hidden=!failed;
    const log=$('war-log'); log.replaceChildren(...s.log.slice(-12).map(x=>make('li','',x)));
  }

  async function playRevealSequence(){
    const generation=session, engagement=state;
    const current=()=>generation===session && state===engagement;
    reveal={revealed:0,resolved:0,active:-1,playing:true}; render();
    for(let i=0;i<engagement.count;i++){
      if(!current())return;
      reveal={...reveal,revealed:i+1,active:i}; render(); await wait(420);
      if(!current())return;
      reveal={...reveal,resolved:i+1,active:i}; render(); await wait(760);
    }
    if(!current())return;
    // Transfer cards and update actual hand/deck/tent counts before Next Turn.
    state=settleCombat(state);
    reveal={...reveal,active:-1,playing:false}; render();
  }

  // Both players use the same post-deployment flow when the final order arrives.
  async function afterDeployment(){
    resetDraft();
    if(state.phase==='revealed') await playRevealSequence();
    else render();
  }

  async function advanceAI(){
    if(!state||actor(state)!==1||busy)return; const generation=session; busy=true; failed=false; const requestController=new AbortController(); controller=requestController; const timer=setTimeout(()=>requestController.abort(),45000); render();
    try{const order=await chooseWarOrder(state,client,requestController.signal); if(generation!==session)return; state=submitOrder(state,1,order); await afterDeployment();}
    catch(e){if(generation!==session)return; failed=true; aiError=e.message; console.warn('WAR AI decision:',e.message);}
    finally{clearTimeout(timer); if(generation===session){busy=false; controller=null; render();}}
  }

  $('war-commit').addEventListener('click',async ()=>{
    if(!humanTurn()||drag)return;
    const generation=session;
    if(duel){
      busy=true;
      try{
        const packet=await duel.play(draft.slice(0,state.count));
        if(generation!==session)return;
        pending=packet.state;state=packet.animation;busy=false;
        await afterDeployment();
      }catch(e){if(generation===session){busy=false;render();$('battle-mode-status').textContent=e.message}}
      return;
    }
    try{state=submitOrder(state,0,draft.slice(0,state.count)); await afterDeployment(); if(generation===session) await advanceAI();}catch(e){if(generation===session)$('battle-mode-status').textContent=e.message;}
  });
  $('war-clear').addEventListener('click',()=>{if(humanTurn()){resetDraft();render();}});
  $('war-next').addEventListener('click',async()=>{if(!state||busy||reveal.playing)return;
    if(duel){
      const g=session;
      if(state.phase==='ended'){
        busy=true;
        try{const fresh=await openDuel('war');if(g!==session)return;duel=fresh;pending=fresh.initial}
        catch(e){if(g===session){busy=false;$('battle-mode-status').textContent=e.message}return}
        busy=false;
      }
      if(!pending)return;
      state=pending;pending=null;resetDraft();reveal={revealed:0,resolved:0,active:-1,playing:false};render();return;
    }
     reveal={revealed:state.count,resolved:0,active:-1,playing:false}; state=state.phase==='ended'?newMatch():nextTurn(state); resetDraft(); reveal={revealed:0,resolved:0,active:-1,playing:false}; render(); advanceAI();});
  $('war-retry').addEventListener('click',advanceAI);
  return {
    start(c,online=null){session++; controller?.abort(); client=c; duel=online;pending=null;state=duel?.initial??newMatch(); busy=failed=false; resetDraft(); reveal={revealed:0,resolved:0,active:-1,playing:false}; $('war-connect').hidden=true; $('war-match').hidden=false; render(); advanceAI();},
    stop(){session++;duel=pending=null; controller?.abort(); controller=null; state=client=null; busy=failed=false; resetDraft(); reveal={revealed:0,resolved:0,active:-1,playing:false}; for(const id of ['war-enemy','war-player','war-hand']) clear($(id));  $('war-connect').hidden=false; $('war-match').hidden=true;}
  };
}


// Same-origin Plaza panels share one modal. Direct links also work on their own.
(() => {
  if (parent !== window) {
    try { if (parent.PUPhone) { window.PUPhone = parent.PUPhone; return; } } catch {}
  }
  const request = window.PUCosmetics.request;
  const games = {war:'WAR','black-or-red':'Black or Red','big-two':'Big Two · Dai Di','ban-luck':'Ban Luck (21)','in-between':'In-Between',capitalism:'Capitalism'};
  const paths = {
    mail:'M2 5h20v14H2z M2 6l10 8 10-8',
    phone:'M6 2h12v20H6z M10 5h4 M11 19h2',
    profile:'M4 3h16v18H4z M8 17c0-5 8-5 8 0 M12 6a3 3 0 1 0 .01 0',
    people:'M2 20v-2c0-6 12-6 12 0v2 M8 4a4 4 0 1 0 .01 0 M16 5a3 3 0 0 1 0 6 M17 14q5 0 5 6',
    friends:'M2 20v-2c0-6 12-6 12 0v2 M8 4a4 4 0 1 0 .01 0 M15 10l2 2 5-6',
    rooms:'M3 21h18 M6 21V4l10-2v19 M16 5h4v16 M12 12h1',
    lounge:'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 13h6',
    games:'M3 5l7-2 M4 5l-2 13 4 1 M9 3l13 2-3 17-13-2z M14 8l3 4-4 4-3-4z',
    wallet:'M3 6h18v14H3z M3 6l14-4v4 M21 10h-6v6h6 M17 13h1',
    wardrobe:'M3 6l6-3q3 6 6 0l6 3 2 5-5 2v8H6v-8l-5-2z',
    collection:'M2 3h8v8H2z M14 3h8v8h-8z M2 15h8v6H2z M14 15h8v6h-8z',
    awards:'M6 3h12v5q0 7-6 7T6 8z M6 5H2q0 6 5 6 M18 5h4q0 6-5 6 M12 15v6 M7 21h10',
    office:'M2 8l10-6 10 6z M5 11v7 M10 11v7 M14 11v7 M19 11v7 M2 21h20',
    ai:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M2 15h3 M19 9h3 M19 15h3',
    help:'M12 2a10 10 0 1 0 .01 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17v.2',
    places:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12z M12 7a3 3 0 1 0 .01 0',
    visitors:'M4 22V2h16v20l-4-3-4 3-4-3z M8 9v2 M16 9v2 M9 14q3 3 6 0',
    account:'M3 6h5m4 0h9 M3 12h12m4 0h2 M3 18h4m4 0h10 M10 4a2 2 0 1 0 .01 0 M17 10a2 2 0 1 0 .01 0 M9 16a2 2 0 1 0 .01 0',
    logout:'M11 3H4v18h7 M9 12h13 M17 7l5 5-5 5',
    gift:'M4 10v11h16V10 M2 6h20v4H2z M12 6v15 M12 6C1 7 7-5 12 6c11 1 5-11 0 0',
    back:'M15 5l-7 7 7 7',close:'M5 5l14 14 M19 5L5 19'
  };
  function icon(key) {
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('ph-icon');
    path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  function el(tag,cls='',value=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;
  }
  const note=text=>el('p','ph-note',text), heading=text=>el('h3','',text);
  function row(...children){const r=el('div','ph-row');r.append(...children);return r}
  const phone=el('dialog','pu-phone'), title=el('h2'), body=el('div','ph-content'), status=el('div','ph-status');
  let config={}, version=0, counts={}, players=[], total=0, timer, lastSeen=0;
  const mail=document.getElementById('mailBtn'), menu=document.getElementById('menuBtn');
  const badge=el('span','ph-count');
  title.id='phone-title';title.tabIndex=-1;phone.setAttribute('aria-labelledby',title.id);
  status.setAttribute('role','status');
  function error(e){status.textContent=e.message||'Please try again.'}
  function button(text,fn,cls='',symbol=''){
    const b=el('button',cls,text);b.type='button';
    if(symbol)b.prepend(icon(symbol));
    b.onclick=async()=>{
      if(b.disabled)return;
      const v=version;b.disabled=true;status.textContent='';
      try{await fn(b,()=>v===version&&phone.open)}
      catch(e){if(v===version)error(e)}
      finally{if(b.isConnected&&!b.dataset.done)b.disabled=false}
    };
    return b;
  }
  function control(name,key,fn){
    const b=button('',fn,'ph-control',key);b.setAttribute('aria-label',name);return b;
  }
  const back=control('Back','back',()=>goBack()), close=()=>{version++;clearInterval(timer);phone.close()};
  let goBack;
  const bar=el('div','ph-bar');bar.append(back,title,control('Close phone','close',close));
  phone.append(bar,body,status);document.body.append(phone);
  phone.addEventListener('cancel',e=>{e.preventDefault();close()});
  phone.addEventListener('click',e=>{if(e.target===phone){
    const r=phone.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  }});
  function sync(next=counts,online){
    counts=next||{};total=(counts.requests||0)+(counts.invites||0)+(counts.messages||0);
    if(online){players=online;lastSeen=Date.now()}
    badge.textContent=total>99?'99+':String(total);badge.hidden=!total;
    mail?.setAttribute('aria-label','Inbox'+(total?', '+total+' unread':''));
    for(const b of phone.querySelectorAll('.ph-app .ph-count')){b.textContent=badge.textContent;b.hidden=!total}
    const level=phone.querySelector('.ph-level');if(level)level.textContent='Level '+(1+Math.floor((counts.wins||0)/5));
    if(online&&phone.open&&body.querySelector('.ph-online'))renderOnline();
  }
  mail?.append(icon('mail'),badge);menu?.prepend(icon('phone'));
  if(mail)mail.onclick=()=>inbox();
  function reset(){close();body.replaceChildren();title.textContent='';goBack=null;sync({},[]);lastSeen=0}
  function page(name,backFn,render,privateView=true){
    if(privateView&&config.user&&!config.user()){close();config.auth();return}
    clearInterval(timer);
    const v=++version,active=()=>v===version&&phone.open;
    goBack=backFn;back.hidden=!backFn;title.textContent=name;status.textContent='';
    body.className='ph-content';body.replaceChildren(note('Loading…'));body.scrollTop=0;
    if(!phone.open)phone.showModal();
    title.focus({preventScroll:true});
    const show=(...nodes)=>{if(active())body.replaceChildren(...nodes)};
    const poll=(fn,delay=5500)=>{
      let busy=false;
      timer=setInterval(async()=>{
        if(!active()||document.hidden||busy)return;
        busy=true;try{await fn()}catch(e){if(active())error(e)}finally{busy=false}
      },delay);
    };
    Promise.resolve().then(()=>render({active,show,poll})).catch(e=>{
      if(!active())return;
      show(note(e.message),button('Try again',()=>page(name,backFn,render,privateView)));
    });
  }
  function launch(fn){return ()=>{close();fn()}}
  function home(){
    const user=config.user();
    page('Phone',null,({show})=>{
      const grid=el('div','ph-grid'),intro=el('div','ph-intro');
      intro.append(el('span','',user?.username||'Guest'),el('span',user?'ph-level':'',user?'Level '+(1+Math.floor((counts.wins||0)/5)):'Explore'));
      const apps=[['mail','Inbox',inbox],['friends','Friends',friends],['people','Players',directory],
        ['profile','Profile',()=>profile({},home)],...config.apps()];
      for(const [key,name,fn] of apps){
        const app=button(name,fn,'ph-app',key);if(key==='mail')app.append(badge.cloneNode(true));grid.append(app);
      }
      show(intro,grid,el('small','ph-credit','© 2026 jDeaMouse · IMAGINATION IN CREATION'));
    },false);
  }
  function playerButton(p,backFn,detail=''){
    const b=button(p.username,()=>profile({peer_id:p.id},backFn),'ph-person');
    if(detail)b.append(el('small','',detail));return b;
  }
  function renderOnline(){
    const list=body.querySelector('.ph-online');if(!list)return;
    const current=Date.now()-lastSeen<22000;
    const info=current?'No other players in the Plaza right now.':'Waiting for a Plaza connection…';
    const sorted=[...players].sort((a,b)=>a.username.localeCompare(b.username));
    const key=current?sorted.map(p=>p.id).join(',')+info:info;
    if(list.dataset.key===key)return;
    list.dataset.key=key;
    list.replaceChildren(...(current&&players.length?sorted.map(p=>playerButton(p,directory,'Online')):[note(info)]));
  }
  function directory(){
    page('Players',home,({show})=>{
      const f=el('form','ph-row'),input=el('input');
      input.placeholder='Exact username';input.setAttribute('aria-label','Username');input.required=true;input.maxLength=40;
      const find=el('button','ph-primary','Find');find.type='submit';f.append(input,find);
      f.onsubmit=e=>{e.preventDefault();if(input.value.trim())profile({username:input.value.trim()},directory)};
      show(f,heading('Online in the Plaza'),el('div','ph-online'));renderOnline();
    });
  }
  function change(action,p,done){
    return async(_,active)=>{await request(action,{peer_id:p.id});if(active())done()};
  }
  function friends(){
    page('Friends',home,async({show})=>{
      const data=await request('friends');
      const nodes=[button('Find a player',directory,'ph-primary','people')];
      for(const [label,group] of [['Friends',data.friends.filter(p=>p.accepted)],['Pending',data.friends.filter(p=>!p.accepted)]]){
        if(!group.length)continue;
        nodes.push(heading(label),...group.map(p=>playerButton(p,friends,p.accepted?(p.online?'Online':'Offline'):p.outgoing?'Sent':'Respond')));
      }
      if(!data.friends.length)nodes.push(note('Find a player by username or tap their character in the Plaza.'));
      if(data.blocked.length)nodes.push(heading('Blocked'),...data.blocked.map(p=>row(el('span','',p.username),button('Unblock',change('unblock',p,friends)))));
      show(...nodes);
    });
  }
  function profile(args={},from=null){
    page('Player profile',from,async({active,show})=>{
      const p=await request('phone_profile',args);if(!active())return;
      const again=()=>profile({peer_id:p.id},from),id=el('div','ph-id'),info=el('div');
      const left=5-p.wins%5,progress=el('progress');progress.max=5;progress.value=p.wins%5;
      progress.setAttribute('aria-label','Wins towards next level');
      info.append(el('small','',p.online?'Online':'Offline'),el('strong','',p.username),el('span','','Level '+p.level),progress,note(left+' win'+(left===1?'':'s')+' to Level '+(p.level+1)));
      if(config.avatar&&p.look)id.append(config.avatar(p.look));
      id.append(info);
      const nodes=[id],accepted=p.relationship==='friends';
      if(!p.self){
        const actions=row();
        if(p.relationship==='received')actions.append(button('Accept',change('accept',p,again),'ph-primary'),button('Decline',change('remove',p,again)));
        else if(p.relationship==='sent')actions.append(button('Cancel request',change('remove',p,again)));
        else if(!accepted)actions.append(button('Add as friend',change('request',p,again),'ph-primary'));
        const pm=button('Private message',()=>thread(p,again),accepted?'ph-primary':'','mail');
        const gift=button('Gift',()=>gifts(p,again),'','gift');
        pm.disabled=gift.disabled=!accepted;
        actions.append(pm,gift);nodes.push(actions);
        if(!accepted)nodes.push(note('Messages and gifts unlock when you become friends.'));
      }
      const table=el('table'), header=table.createTHead().insertRow();
      for(const label of ['Game','Played','Won'])header.append(el('th','',label));
      const tbody=table.createTBody();
      function line(game,played,won){const r=tbody.insertRow();r.append(el('th','',game),el('td','',played),el('td','',won))}
      let played=0;
      for(const stat of p.stats||[]){if(stat.game==='nine-down')continue;line(games[stat.game]||stat.game,stat.played,stat.won);played+=stat.played}
      line('Nine Down',p.arcade,'—');line('Total',played+p.arcade,p.wins);
      nodes.push(heading('Game record'),table,note('Every five verified wins earn one level. Nine Down counts rounds only.'));
      if(!p.self){
        const tools=row();
        const confirmChange=(label,action)=>button(label,(_,active)=>{if(confirm(label+' · '+p.username+'?'))return change(action,p,from||close)(null,active)},'ph-subtle');
        if(accepted)tools.append(confirmChange('Remove friend','remove'));
        tools.append(confirmChange('Block player','block'));nodes.push(tools);
      }
      show(...nodes);
    });
  }
  const date=new Intl.DateTimeFormat('en-SG',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const content=m=>m.gift_name?'Gift · '+m.gift_name:m.body;
  function inbox(){
    page('Inbox',home,async({active,show,poll})=>{
      let previous='';
      async function update(){
        const data=await request('phone_inbox');if(!active())return;
        sync(data.counts);
        const key=JSON.stringify(data);if(key===previous)return;
        previous=key;
        const nodes=[];
        if(data.invites.length)nodes.push(heading('Room invitations'));
        for(const i of data.invites){
          const args={room_id:i.room_id};
          const join=button('Join',async(_,stillHere)=>{
            const live=await request('phone_check_invite',args);
            if(stillHere()){close();config.join(live)}
          },'ph-primary');
          const dismiss=button('Dismiss',async(_,stillHere)=>{await request('phone_dismiss',args);if(stillHere())inbox()});
          nodes.push(el('strong','',i.username+' · '+i.name),note((games[i.game_id]||i.game_id)+' · Open for two minutes'),row(join,dismiss));
        }
        if(data.requests.length)nodes.push(heading('Friend requests'));
        for(const p of data.requests)nodes.push(row(playerButton(p,inbox),button('Accept',change('accept',p,inbox),'ph-primary'),button('Decline',change('remove',p,inbox))));
        nodes.push(heading('Private messages'));
        for(const c of data.chats){
          const b=button('',()=>thread(c,inbox),'ph-chat');
          b.append(el('strong','',c.username),el('small','',date.format(new Date(c.created_at))),el('span','',(c.mine?'You · ':'')+content(c)));
          if(c.unread)b.append(el('b','ph-count',c.unread));
          nodes.push(b);
        }
        if(!data.chats.length)nodes.push(note('Your private conversations and gifts will appear here.'));
        nodes.push(button('Open friends',friends,'','friends'));
        const pos=body.scrollTop;show(...nodes);body.scrollTop=pos;
      }
      await update();if(active())poll(update,8000);
    });
  }
  function thread(p,from){
    const again=()=>thread(p,from);
    page(p.username,from,async({show,active,poll})=>{
      const list=el('div','ph-log'),form=el('form','ph-row'),input=el('input'),send=el('button','ph-primary','Send');
      const openGifts=button('Gift',()=>gifts(p,again),'','gift');
      const actions=row(button('Profile',()=>profile({peer_id:p.id},again),'','profile'),openGifts);
      const locked=note('You can only send messages to friends.');
      input.maxLength=500;input.required=true;input.placeholder='Private message';input.setAttribute('aria-label','Private message');
      send.type='submit';form.append(input,send);
      list.tabIndex=0;list.setAttribute('aria-label','Conversation');
      let previous='',pageBefore=null,revision=0,pending=false;
      async function load(before=null){
        const seq=++revision,data=await request('thread',{peer_id:p.id,before});
        if(!active()||seq!==revision)return;
        const key=JSON.stringify(data);
        if(previous===key&&before===pageBefore)return;
        const initial=!previous,atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<45;
        pageBefore=before;
        const nodes=[],ids=[];
        if(data.messages.length===50)nodes.push(button('Older messages',()=>load(data.messages[0].id)));
        if(!data.messages.length)nodes.push(note(before?'Beginning of your conversation.':'Say hello to '+p.username+'.'));
        for(const m of data.messages){
          const mine=m.sender_id!==p.id;
          const msg=el('div','ph-msg'+(mine?' mine':''));
          if(!mine)ids.push(m.id);
          const del=button('Delete',async()=>{
            if(!confirm(mine?'Delete this message for both of you? Gifts stay with the recipient.':'Remove this message from your inbox?'))return;
            await request('delete_message',{message_id:m.id});if(active())await load(before);
          },'ph-subtle');
          msg.append(el('div','',content(m)),row(el('small','',date.format(new Date(m.created_at))),del));nodes.push(msg);
        }
        if(before)nodes.push(button('Latest messages',()=>load()));
        list.replaceChildren(...nodes);
        openGifts.hidden=form.hidden=!data.can_send;locked.hidden=data.can_send;
        if(initial){show(actions,list,form,locked);body.classList.add('ph-thread')}
        if(initial||atEnd||before)list.scrollTop=list.scrollHeight;
        if(document.hidden)return;
        if(ids.length){
          const c=await request('phone_read',{ids});if(!active()||seq!==revision)return;sync(c);
        }
        previous=key;
      }
      form.onsubmit=async e=>{
        e.preventDefault();if(pending||!input.value.trim())return;
        pending=send.disabled=input.readOnly=true;status.textContent='';
        try{
          await request('send',{peer_id:p.id,message:input.value.trim()});
          if(!active())return;
          input.value='';await load();list.scrollTop=list.scrollHeight;
        }catch(e){if(active())error(e)}
        finally{pending=send.disabled=input.readOnly=false;if(active())input.focus()}
      };
      await load();if(active())poll(()=>{if(!pageBefore&&!pending)return load()},4500);
    });
  }
  function gifts(p,from){
    page('Gift to '+p.username,from,async({active,show})=>{
      const data=await request('get');if(!active())return;
      const options={'shared/held-flowers':['Flowers',10],'shared/held-teddy':['Teddy bear',50]};
      const nodes=[note('Balance · '+data.balance+' PU Credits'),heading('Buy from Mira')];
      function choose(key,item){
        const [name,price]=options[key],label=item?name+(item.equipped?' · Equipped':' · Owned'):name+' · '+price+' PU';
        const b=button(label,()=>{
          page('Confirm gift',()=>gifts(p,from),({show})=>{
            const details=item?'Transfer your '+name.toLowerCase()+(item.equipped?' and unequip it':''):'Spend '+price+' PU on '+name.toLowerCase();
            const confirm=button('Send gift',async(_,stillHere)=>{
              const args=item?{instance_id:item.id}:{key,expected_price:price};
              await (config.mutate||request)(item?'gift':'buy_gift',{...args,peer_id:p.id});
              if(stillHere())thread(p,from);
            },'ph-primary','gift');
            show(heading(p.username),note(details+' for '+p.username+'? This transfer is permanent.'),confirm);
          });
        },'','gift');
        b.disabled=!item&&data.balance<price;nodes.push(b);
      }
      Object.keys(options).forEach(k=>choose(k));
      nodes.push(heading('From your wardrobe'));
      const owned=data.inventory.filter(i=>options[i.key]&&i.origin!=='starter');
      if(!owned.length)nodes.push(note('Owned flowers and teddy bears can be transferred here.'));
      owned.forEach(i=>choose(i.key,i));show(...nodes);
    });
  }
  function invite(room){
    page('Invite friends',null,async({show})=>{
      const data=await request('friends');
      const online=data.friends.filter(p=>p.accepted&&p.online&&!room.players.some(s=>s.username===p.username));
      const nodes=[heading(room.name),note('Invitations last two minutes. Seats go to the first players to join.')];
      if(!online.length)nodes.push(note('No other friends are online in the Plaza.'),button('Refresh',()=>invite(room)));
      for(const p of online){
        const send=button('Invite',async b=>{
          await request('phone_invite',{peer_id:p.id,room_id:room.id});
          b.textContent='Sent';b.dataset.done='true';
        },'ph-primary');
        nodes.push(row(playerButton(p,()=>invite(room)),send));
      }
      show(...nodes);
    });
  }
  window.PUPhone={configure:options=>{config=options},reset,sync,home,profile,invite,inbox,launch};
  reset();
})();

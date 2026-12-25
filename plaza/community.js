'use strict';
// Separate community UI. Uses the same tab-scoped account session as Poker Universe.
window.PUCommunity=(()=>{
 const endpoint='https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-community';
 const sessionKey='poker-universe.session.v1';
 const categories={suggestion:'Feature suggestion',bug:'Report a bug',game:'New game idea',feedback:'General feedback'};
 const statuses={new:'New',reviewing:'Reviewing',planned:'Planned',closed:'Closed'};
 const el=(tag,content,cls)=>{const n=document.createElement(tag);if(content!=null)n.textContent=content;if(cls)n.className=cls;return n};
 const btn=(parent,text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;parent.append(b);return b};
 const select=(values,value)=>{const n=el('select');for(const [v,t] of Object.entries(values)){const o=el('option',t);o.value=v;n.append(o)}n.value=value;return n};
 const field=(parent,name,input)=>{const label=el('label',name);label.append(input);parent.append(label)};
 const token=()=>{try{return sessionStorage.getItem(sessionKey)||''}catch{return ''}};
 async function request(action,data={},session=token()){
  if(!session){const e=new Error('Please sign in to use the community office.');e.status=401;throw e}
  let res;try{res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pu-session':session},body:JSON.stringify({...data,action})})}catch{throw new Error('Cannot reach the community office. Your input has not been sent.')}
  let result;try{result=await res.json()}catch{throw new Error('Community office temporarily unavailable.')}
  if(!res.ok){if(res.status===401&&token()===session){try{sessionStorage.removeItem(sessionKey)}catch{}}const e=new Error(result.error||'Request failed.');e.status=res.status;throw e}return result;
 }
 function open(body,signIn){
  const root=el('section',null,'community-ui');body.append(root);
  let identity=null,view='submit',page=0,version=0,draft='',category='suggestion',clientId=null,loaded=false,session=token();
  function signedOut(message='Sign in to send a suggestion or view your submissions.'){
   root.replaceChildren(el('p',message,'room-note'));const actions=el('div',null,'actions');root.append(actions);signIn(actions);
  }
  const draftKey=()=> 'pu-community-draft:'+identity.username.toLowerCase();
  function loadDraft(){if(loaded)return;loaded=true;try{const raw=localStorage.getItem(draftKey());if(raw){let d=JSON.parse(raw);draft=String(d.body||'').slice(0,2000);category=categories[d.category]?d.category:'suggestion';clientId=typeof d.clientId==='string'?d.clientId:null}}catch{}}
  function saveDraft(){try{localStorage.setItem(draftKey(),JSON.stringify({body:draft,category,clientId}))}catch{}}
  async function start(){if(!session){signedOut();return}root.replaceChildren(el('p','Connecting to the Community Office…','room-note'));try{identity=await request('me',{},session);if(!root.isConnected||token()!==session)return;loadDraft();render()}catch(e){if(e.status===401)signedOut(e.message);else{root.replaceChildren(el('p',e.message,'room-note'));btn(root,'Try again',start)}}}
  function header(){root.replaceChildren(el('p','Signed in as '+identity.username+(identity.admin?' · Administrator':''),'community-account'));const nav=el('div',null,'slotTabs community-tabs');root.append(nav);for(const [id,name] of [['submit','Send suggestion'],['mine','My submissions'],...(identity.admin?[['inbox','Admin inbox']]:[])]){const b=btn(nav,name,()=>{view=id;page=0;render()},view===id?'active':'');b.setAttribute('aria-pressed',String(view===id))}}
  function render(){const run=++version;if(!root.isConnected||token()!==session){signedOut();return}header();if(view==='submit'){renderForm();return}renderList(run)}
  function renderForm(){
   const form=el('form',null,'community-form');const cat=select(categories,category);const input=el('textarea');input.rows=6;input.maxLength=2000;input.required=true;input.placeholder='What would you like to improve?';input.value=draft;
   field(form,'Category',cat);field(form,'Your suggestion',input);const status=el('p',null,'community-status');status.setAttribute('role','status');
   const send=el('button','Send to administration','primary');send.type='submit';form.append(send,status);root.append(form);
   const changed=()=>{draft=input.value;category=cat.value;clientId=null;saveDraft()};input.oninput=changed;cat.onchange=changed;
   form.onsubmit=async e=>{e.preventDefault();if(send.disabled)return;const message=input.value.trim();if(!message){status.textContent='Write a suggestion first.';return}draft=input.value;category=cat.value;if(!clientId)clientId=crypto.randomUUID();saveDraft();send.disabled=true;cat.disabled=true;input.disabled=true;status.textContent='Sending…';
    try{await request('submit',{category,body:message,client_id:clientId},session);draft='';clientId=null;saveDraft();input.value='';status.textContent='Your suggestion was received. See My submissions for updates.'}
    catch(err){status.textContent=err.message;if(err.status===401){signedOut('Your session expired. Your draft is saved on this device. Sign in again.');return}}
    finally{send.disabled=false;cat.disabled=false;input.disabled=false}
   };
  }
  async function renderList(run){
   const list=el('div',null,'community-list');root.append(list);list.append(el('p','Loading submissions…','room-note'));
   try{const data=await request(view, {page},session);if(version!==run||!root.isConnected||token()!==session)return;list.replaceChildren();const items=data.items||[],more=items.length>25;
    if(!items.length)list.append(el('p',view==='inbox'?'No community suggestions yet.':'You have not sent any suggestions yet.','room-note'));
    for(const item of items.slice(0,25))list.append(card(item,view==='inbox'));
    const actions=el('div',null,'actions community-pagination');list.append(actions);const prev=btn(actions,'Previous',()=>{page--;render()});prev.disabled=page===0;actions.append(el('span','Page '+(page+1)));const next=btn(actions,'Next',()=>{page++;render()});next.disabled=!more;btn(actions,'Refresh',render);
   }catch(e){if(version!==run)return;if(e.status===401){signedOut(e.message);return}list.replaceChildren(el('p',e.message,'room-note'));btn(list,'Retry',render)}
  }
  function card(item,isAdmin){
   const card=el('article',null,'community-item'),head=el('div',null,'community-item-head');head.append(el('strong',categories[item.category]||item.category),el('span',statuses[item.status]||item.status,'community-state'));card.append(head);
   const date=new Date(item.created_at).toLocaleString('en-SG',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'});
   card.append(el('small',(isAdmin?item.username+' · ':'')+date+' SGT'),el('p',item.body,'community-message'));
   if(isAdmin){const form=el('form',null,'community-review');const st=select(statuses,item.status),reply=el('textarea');reply.rows=3;reply.maxLength=1000;reply.value=item.admin_reply||'';reply.placeholder='Optional response to the player';field(form,'Status',st);field(form,'Admin response',reply);const save=el('button','Save update','primary');save.type='submit';const feedback=el('p',null,'community-status');feedback.setAttribute('role','status');form.append(save,feedback);card.append(form);
    form.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;save.disabled=true;feedback.textContent='Saving…';try{await request('review',{id:item.id,status:st.value,reply:reply.value.trim()},session);render()}catch(err){feedback.textContent=err.message;if(err.status===401)signedOut(err.message)}finally{save.disabled=false}};
   }else if(item.admin_reply){card.append(el('strong','Response from jDeaMouse'),el('p',item.admin_reply,'community-message'))}
   return card;
  }
  start();
 }
 return {open};
})();

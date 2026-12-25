/* The plaza owns presentation; account, chat and room pages retain their own JS. */
(() => {
  const root=new URL("./",document.baseURI), $=id=>document.getElementById(id);
  const modal=$("plazaService"), frame=$("plazaServiceFrame"), status=$("serviceStatus"), loading=$("serviceLoading"), closeBtn=$("serviceClose"), backBtn=$("serviceBack"), heading=$("serviceTitle");
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let backTo=null, closing=false, serial=0, requested=null, frameReady=false, aiOpening=false, contentAnimation=null, loadTimer=0, loadFailed=false;
  const known={
    "account/index.html":"profile",
    "lounge/index.html":"lounge",
    "rooms/index.html":"rooms"
  };
  function classify(value){
    const u=new URL(value,root);
    if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return null;
    const key=u.pathname.slice(root.pathname.length);
    const kind=Object.hasOwn(known,key)?known[key]:null;
    if(!kind)return null;
    const view=kind==="profile"&&u.hash==="#collection"?"collection":kind;
    return {url:u,kind,view};
  }
  function isRoot(u){
    return u.origin===root.origin&&(u.pathname===root.pathname||u.pathname===new URL("index.html",root).pathname);
  }
  const names={profile:"Player profile",collection:"Collection & statistics",lounge:"The Lounge",rooms:"Waiting rooms"};
  function title(info){
    modal.dataset.view=info.view;heading.textContent=names[info.view];
    if(info.kind==="rooms"){
      const games={war:"WAR", "black-or-red":"Black or Red","big-two":"Dai Di","ban-luck":"Ban Luck","in-between":"In-Between"};
      const g=games[info.url.searchParams.get("game")];
      if(g)heading.textContent=g+" · rooms";
    }
    frame.title=heading.textContent;
  }
  function setStatus(message){
    status.replaceChildren();
    status.hidden=!message;
    if(message)status.textContent=message;
  }
  function setLoading(value){
    clearTimeout(loadTimer);loadFailed=false;
    if(value)loadTimer=setTimeout(()=>{
      if(modal.open&&!frameReady){
        loadFailed=true;
        setStatus("This service is taking longer than expected. You may close this panel or wait for it to load.");
      }
    },12000);
    modal.classList.toggle("is-loading",value);
    loading.hidden=!value;frameReady=!value;
    backBtn.disabled=closing;closeBtn.disabled=closing;
  }
  function open(value,onBack){
    const info=classify(value);
    if(!info||closing||modal.open)return false;
    requested=info;backTo=typeof onBack==="function"?onBack:null;
    backBtn.hidden=!backTo;title(info);setStatus("");
    ++serial;setLoading(true);frame.hidden=false;
    modal.showModal();
    frame.src=info.url.href;
    closeBtn.focus({preventScroll:true});
    return true;
  }
  function showExitPrompt(text){
    return new Promise(resolve=>{
      setStatus(text);
      const buttons=document.createElement("div");buttons.className="service-confirm-actions";
      for(const [label,yes] of [["Stay",false],["Leave & return",true]]){
        const b=document.createElement("button");b.type="button";b.textContent=label;
        if(yes)b.className="primary";
        b.onclick=()=>{setStatus("");resolve(yes)};
        buttons.append(b);
      }
      status.append(buttons);buttons.firstElementChild.focus();
    });
  }
  async function close(goBack=false){
    if(!modal.open||closing)return;
    closing=true;backBtn.disabled=closeBtn.disabled=true;frame.inert=true;
    try{
      // A page can already have live presence while its stylesheet is loading.
      // Consult the current document's hook even before the surface is revealed.
      let hook=null, blank=false;
      try{hook=frame.contentWindow?.PUPlazaLifecycle;blank=frame.contentWindow?.location.href==="about:blank"}catch{}
      if(!frameReady&&!hook&&!loadFailed&&!blank){
        setStatus("This panel is still opening. Wait for it to finish, then close it.");
        return;
      }
      const confirmation=hook?.confirmation?.();
      if(confirmation&&!(await showExitPrompt(confirmation)))return;
      setStatus("Returning to the plaza…");
      if(hook?.beforeClose&&!(await hook.beforeClose())){
        setStatus(hook.blockedMessage?.()||"Wait for the current operation to finish. If leaving failed, check the message in this panel and try again.");
        return;
      }
      // Run the exit animation before removing the iframe/popup. Leave hooks
      // above must resolve first so live rooms and Lounge presence are released.
      if(!motion.matches&&typeof modal.animate==="function"){
        await modal.animate([{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(10px) scale(.985)"}],{duration:170,easing:"ease-in",fill:"forwards"}).finished.catch(()=>{});
        // Remove the completed effect so a newly opened panel is not transparent.
        modal.classList.add("is-exiting");modal.getAnimations().forEach(a=>a.cancel());
      }
      const callback=backTo;
      modal.close();clearTimeout(loadTimer);++serial;requested=null;frameReady=false;
      frame.hidden=true;frame.removeAttribute("src");setStatus("");modal.classList.remove("is-exiting");
      if(goBack&&callback)callback();
      else $("scene").focus({preventScroll:true});
    }catch(err){setStatus("Could not close this panel. Try again. "+(err?.message||""))}
    finally{closing=false;frame.inert=false;backBtn.disabled=closeBtn.disabled=false}
  }
  async function loaded(){
    if(!modal.open||!requested)return;
    const generation=++serial;
    let doc,info;
    try{
      const u=new URL(frame.contentWindow.location.href);
      if(u.protocol==="about:")return;
      if(isRoot(u)){frameReady=true;await close(false);return}
      info=classify(u);
      if(!info)throw Error("This page is not a plaza service.");
      doc=frame.contentDocument;
      if(!doc?.body)throw Error("The service did not load.");
    }catch(err){setLoading(false);frame.hidden=true;setStatus(err.message+" Close this panel and try again.");return}
    requested=info;title(info);
    doc.documentElement.classList.add("pu-plaza-embedded");
    doc.documentElement.dataset.plazaView=info.view;
    // Lounge sign-out remains reachable after removing the repeated site nav.
    const logout=info.kind==="lounge"&&doc.getElementById("logout");
    if(logout&&logout.closest("header")){
      const row=doc.createElement("div");row.className="plaza-embedded-actions";
      row.append(logout);doc.querySelector("main")?.prepend(row);
    }
    // Native auth return URLs, room invites and other page-to-page links all
    // stay within the same iframe, sharing the same-origin sessionStorage.
    doc.addEventListener("click",e=>{
      const a=e.target.closest?.("a[href]");if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      const u=new URL(a.href);
      if(isRoot(u)){
        e.preventDefault();e.stopImmediatePropagation();
        if(u.searchParams.has("entry")){const mode=u.searchParams.get("mode")==="register"?"create":"login";const ret=u.searchParams.get("return");let resume=null;try{const target=new URL(ret||"",root);if(classify(target))resume=()=>open(target,backTo)}catch{}
        close(false).then(()=>{if(!modal.open)window.PUEntrance?.openAuth(mode,resume)});}
        else close(false);
      }
    },true);
    doc.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!doc.querySelector("dialog[open]")){
        e.preventDefault();close(false);
      }
    });
    frame.contentWindow.addEventListener("pagehide",()=>{
      if(modal.open&&!closing){++serial;setLoading(true)}
    },{once:true});
    frame.contentWindow.addEventListener("hashchange",()=>{
      const next=classify(frame.contentWindow.location.href);
      if(next){title(next);doc.documentElement.dataset.plazaView=next.view}
    });
    // Style the existing pages inside the pop-up before revealing them.
    // No standalone page receives this stylesheet.
    const path=new URL("plaza/embedded.css?v=0.8-overlays",root).href;
    await new Promise(resolve=>{
      const css=doc.createElement("link");css.rel="stylesheet";css.href=path;
      const timer=setTimeout(resolve,2200);
      css.onload=css.onerror=()=>{clearTimeout(timer);resolve()};
      doc.head.append(css);
    });
    if(generation!==serial||!modal.open)return;
    setLoading(false);setStatus("");
    if(info.view==="collection")doc.getElementById("collection")?.scrollIntoView({block:"start"});
    frame.contentWindow.dispatchEvent(new Event("resize"));
    animateContent(frame);
  }
  function animateContent(node){
    if(!node||motion.matches||typeof node.animate!=="function")return;
    if(node.id==="dialogBody"){contentAnimation?.cancel();contentAnimation=null}
    const a=node.animate([{opacity:.15,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],{duration:230,easing:"cubic-bezier(.2,.75,.3,1)"});
    if(node.id==="dialogBody")contentAnimation=a;
  }
  async function openAI(fallback){
    if(aiOpening)return;aiOpening=true;
    try{
      const ai=await import(new URL("AI/ai-selector.js",root).href);
      ai.mountConnection({helper:false});
      await ai.openConnection();
    }catch(e){
      if(typeof fallback==="function")fallback();
      const body=$("dialogBody");if(body){const p=document.createElement("p");p.setAttribute("role","status");p.textContent="AI connection could not open. Please try again.";body.prepend(p)}
    }finally{aiOpening=false}
  }
  closeBtn.addEventListener("click",()=>close(false));
  backBtn.addEventListener("click",()=>close(true));
  modal.addEventListener("cancel",e=>{e.preventDefault();close(false)});
  frame.addEventListener("load",loaded);
  window.PUPlazaServices={accepts:value=>Boolean(classify(value)),open,openAI,animateContent};
  // Old deep links now open the original Connection dialog without leaving the plaza.
  const url=new URL(location.href);
  if(url.searchParams.get("connection")==="1"){
    url.searchParams.delete("connection");history.replaceState(null,"",url);
    // The entrance now gates AI access; open the connection from the signed-in plaza menu.
  }
})();

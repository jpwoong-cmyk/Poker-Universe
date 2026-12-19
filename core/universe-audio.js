/* Loop the instrumental only after the narration is finished or skipped. */
function mountRoomMusic({header,src,volume}) {
  const audio=new Audio();
  audio.preload='metadata';audio.loop=true;
  const controls=document.createElement('span');
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Room music');
  Object.assign(controls.style,{display:'inline-flex',alignItems:'center',gap:'8px',flexWrap:'wrap',fontSize:'12px'});
  const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Music after speech';toggle.disabled=true;
  Object.assign(toggle.style,{font:'inherit',color:'inherit',background:'transparent',border:'1px solid currentColor',padding:'4px 8px',cursor:'pointer'});
  const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='1';slider.step='0.05';slider.value=String(volume);slider.setAttribute('aria-label','Music volume');slider.style.width='65px';slider.style.accentColor='currentColor';
  controls.append(toggle,slider);header.append(controls);
  let desired=true,enabled=false,closed=false,away=false,attempt=0;
  function updateVolume(){audio.volume=Number(slider.value);}
  function removeFallback(){document.removeEventListener('click',onInteraction,true);document.removeEventListener('keydown',onInteraction,true);}
  function addFallback(){if(!closed&&desired&&enabled&&!away){document.addEventListener('click',onInteraction,true);document.addEventListener('keydown',onInteraction,true);}}
  function onInteraction(e){if(!e.isTrusted||controls.contains(e.target)||!desired||!enabled||closed)return;if(e.type==='keydown'&&!['Enter',' ','Spacebar'].includes(e.key))return;void play();}
  async function play(){
    if(!desired||!enabled||closed||away)return;
    const ticket=++attempt;
    try{await audio.play();if(closed||away||!desired){audio.pause();return;}if(ticket!==attempt)return;removeFallback();toggle.textContent='Pause music';}
    catch(e){if(ticket!==attempt||closed||away||!desired)return;toggle.textContent='Play music';if(e.name==='NotAllowedError'||e.name==='AbortError')addFallback();else fail();}
  }
  function fail(){if(closed)return;closed=true;desired=false;++attempt;removeFallback();audio.pause();controls.style.display='none';console.warn('Room music unavailable:',String(src));}
  function start(){
    if(enabled||closed)return;
    enabled=true;toggle.disabled=false;toggle.textContent='Play music';addFallback();void play();
  }
  toggle.addEventListener('click',()=>{
    if(closed||!enabled)return;
    if(!audio.paused){desired=false;++attempt;removeFallback();audio.pause();toggle.textContent='Play music';}
    else{desired=true;addFallback();void play();}
  });
  slider.addEventListener('input',updateVolume);
  audio.addEventListener('pause',()=>{if(enabled&&!closed)toggle.textContent='Play music';});
  audio.addEventListener('error',fail);
  window.addEventListener('pagehide',()=>{away=true;++attempt;removeFallback();audio.pause();});
  window.addEventListener('pageshow',()=>{if(!away||closed)return;away=false;addFallback();void play();});
  updateVolume();audio.src=String(src);
  return {start};
}

/* One prerecorded introduction per universe visit. Never blocks gameplay. */
export function mountUniverseAudio({header,src=new URL('intro.mp3',location.href),volume=0.8,musicSrc=null,musicVolume=0.35}={}) {
  if(!header) return {stop(){}};
  const audio=new Audio();
  audio.preload='metadata';audio.loop=false;audio.volume=volume;
  const controls=document.createElement('span');
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Universe narration');
  Object.assign(controls.style,{display:'inline-flex',alignItems:'center',gap:'8px',flexWrap:'wrap',fontSize:'12px'});
  const button=(text)=>{const b=document.createElement('button');b.type='button';b.textContent=text;Object.assign(b.style,{font:'inherit',color:'inherit',background:'transparent',border:'1px solid currentColor',padding:'4px 8px',cursor:'pointer'});controls.append(b);return b;};
  const toggle=button('Play speech'),skip=button('Skip speech');
  const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='1';slider.step='0.05';slider.value=String(volume);slider.setAttribute('aria-label','Speech volume');slider.style.width='65px';slider.style.accentColor='currentColor';controls.append(slider);
  header.append(controls);
  let finished=false,fadeTimer=null,attempt=0;
  const music=musicSrc?mountRoomMusic({header,src:musicSrc,volume:musicVolume}):null;
  function removeFallback(){document.removeEventListener('click',onInteraction,true);document.removeEventListener('keydown',onInteraction,true);}
  function onInteraction(e){if(!e.isTrusted||finished||controls.contains(e.target))return;if(e.type==='keydown'&&!['Enter',' ','Spacebar'].includes(e.key))return;void play();}
  async function play(){if(finished)return;const ticket=++attempt;try{await audio.play();if(finished){audio.pause();return;}if(ticket!==attempt)return;removeFallback();toggle.textContent='Mute speech';}catch(e){if(ticket!==attempt||finished)return;if(e.name==='NotAllowedError'||e.name==='AbortError'){toggle.textContent='Play speech';}else{console.warn('Universe speech could not play:',e.name);stop(false);}}}
  function complete(){if(fadeTimer!==null){clearInterval(fadeTimer);fadeTimer=null;}audio.pause();try{audio.currentTime=0;}catch{}controls.style.display='none';music?.start();}
  function stop(fade=true){if(finished){if(!fade)complete();return;}finished=true;++attempt;removeFallback();if(!fade||audio.paused||audio.muted||audio.volume===0){complete();return;}const from=audio.volume,start=performance.now();toggle.disabled=skip.disabled=slider.disabled=true;fadeTimer=setInterval(()=>{const ratio=Math.min(1,(performance.now()-start)/1000);try{audio.volume=from*(1-ratio);}catch{}if(ratio===1)complete();},40);}
  toggle.addEventListener('click',()=>{if(finished)return;if(audio.paused){audio.muted=false;void play();}else{audio.muted=!audio.muted;toggle.textContent=audio.muted?'Unmute speech':'Mute speech';}});
  slider.addEventListener('input',()=>{try{audio.volume=Number(slider.value);}catch{}});
  skip.addEventListener('click',()=>stop(false));
  audio.addEventListener('ended',()=>stop(false));
  audio.addEventListener('error',()=>{if(!finished)console.warn('Universe speech unavailable:',String(src));stop(false);});
  window.addEventListener('pagehide',()=>stop(false));
  document.addEventListener('click',onInteraction,true);document.addEventListener('keydown',onInteraction,true);
  audio.src=String(src);void play();
  return {stop};
}

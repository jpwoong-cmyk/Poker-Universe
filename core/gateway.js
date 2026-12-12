const panel=document.querySelector('#panel'), title=document.querySelector('#panel-title'), content=document.querySelector('#panel-content');
const read=()=>{try{return localStorage.getItem('pu-name')||'Player'}catch{return 'Player'}};
let name=read();
const pages={collection:['Collection','<p>Standard poker deck · Equipped</p><p>Cosmetic designs and effects will unlock through future achievements. No gameplay advantages.</p>'],achievements:['Achievements','<p>0 achievements unlocked · 0 Deck Points</p><p>Progression becomes available when playable games are released.</p>'],profile:['Profile','<form id="profile-form"><label for="player-name">Display name</label><input id="player-name" maxlength="40" required><p><button class="cta" type="submit">Save name</button></p><p id="save-status" role="status"></p></form>']};
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{const [t,c]=pages[b.dataset.panel];title.textContent=t;content.innerHTML=c;panel.showModal();if(b.dataset.panel==='profile'){document.querySelector('#player-name').value=name;document.querySelector('#profile-form').addEventListener('submit',e=>{e.preventDefault();name=document.querySelector('#player-name').value.trim()||'Player';try{localStorage.setItem('pu-name',name);document.querySelector('#save-status').textContent='Saved on this browser.'}catch{document.querySelector('#save-status').textContent='Saved for this session only.'}})}}));panel.querySelector('.close').addEventListener('click',()=>panel.close());

// Measure real glyph positions; the decorative ball never changes title layout.
(() => {
  const heading = document.querySelector('.animated-title');
  if (!heading || !Element.prototype.animate) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const [top, bottom] = heading.querySelectorAll('.title-line');
  const dot = heading.querySelector('.title-dot');
  const ball = heading.querySelector('.rolling-ball');
  let active;
  const finish = () => { heading.classList.remove('is-rolling'); if(active){const a=active;active=null;a.cancel();} };
  const glyph = (el, i) => {const r=document.createRange();r.setStart(el.firstChild,i);r.setEnd(el.firstChild,i+1);return r.getBoundingClientRect();};
  const play = () => {
    if(motion.matches) return;
    const base=heading.getBoundingClientRect(), a=glyph(top,0), b=glyph(top,4), c=glyph(bottom,5), e=glyph(bottom,7), d=glyph(dot,0);
    const size=Math.max(7,parseFloat(getComputedStyle(heading).fontSize)*.12);
    ball.style.width=ball.style.height=`${size}px`;
    const x=r=>r.left-base.left, y=r=>r.top-base.top-size;
    // Glyph boxes include font ascenders; use a small optical adjustment.
    const lift=size*.65, upper=y(a)+lift, lower=y(c)+lift;
    const endX=d.left-base.left+(d.width-size)/2, endY=d.bottom-base.top-size*2.05;
    const edge=x(e)+e.width;
    const frame=(xx,yy,offset,easing='linear',sx=1,sy=1)=>({transform:`translate(${xx}px,${yy}px) scale(${sx},${sy})`,offset,easing});
    heading.classList.add('is-rolling');
    active=ball.animate([
      frame(x(a),upper,0,'ease-in'),frame(x(b)+b.width-size/2,upper,.32,'ease-in'),
      frame(x(c)+c.width*.35,lower,.49,'ease-out',1.16,.84),frame(x(c)+c.width*.55,lower-size*1.2,.55,'ease-in'),
      frame(x(c)+c.width*.75,lower,.61,'ease-out'),frame(edge-size*.2,lower,.76,'ease-in'),
      frame(endX,endY,.86,'ease-out',1.25,.75),frame(endX,endY-size*1.7,.91,'ease-in'),
      frame(endX,endY,.95,'ease-out',1.12,.88),frame(endX,endY-size*.45,.975,'ease-in'),frame(endX,endY,1)
    ],{duration:3400,fill:'forwards'});
    active.onfinish=finish;
  };
  // Finish safely if the viewport or motion preference changes mid-flight.
  window.addEventListener('resize',finish); motion.addEventListener('change',finish);
  if(document.fonts) document.fonts.ready.then(play); else play();
})();

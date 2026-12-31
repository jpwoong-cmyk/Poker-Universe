const panel=document.querySelector('#panel'), title=document.querySelector('#panel-title'), content=document.querySelector('#panel-content');
const read=()=>{try{return localStorage.getItem('pu-name')||'Player'}catch{return 'Player'}};
let name=read();
const pages={collection:['Collection','<p>Standard poker deck · Equipped</p><p>Cosmetic designs and effects will unlock through future achievements. No gameplay advantages.</p>'],achievements:['Achievements','<p>0 achievements unlocked · 0 Deck Points</p><p>Progression becomes available when playable games are released.</p>'],profile:['Profile','<form id="profile-form"><label for="player-name">Display name</label><input id="player-name" maxlength="40" required><p><button class="cta" type="submit">Save name</button></p><p id="save-status" role="status"></p></form>']};
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{const [t,c]=pages[b.dataset.panel];title.textContent=t;content.innerHTML=c;panel.showModal();if(b.dataset.panel==='profile'){document.querySelector('#player-name').value=name;document.querySelector('#profile-form').addEventListener('submit',e=>{e.preventDefault();name=document.querySelector('#player-name').value.trim()||'Player';try{localStorage.setItem('pu-name',name);document.querySelector('#save-status').textContent='Saved on this browser.'}catch{document.querySelector('#save-status').textContent='Saved for this session only.'}})}}));panel?.querySelector('.close')?.addEventListener('click',()=>panel.close());

// Title ball: guided rolling surfaces, ballistic falls and damped collisions.
(() => {
  const heading = document.querySelector('.animated-title');
  if (!heading) return;
  const [top, bottom] = heading.querySelectorAll('.title-line');
  const dot = heading.querySelector('.title-dot');
  const ball = heading.querySelector('.rolling-ball');
  if (!top || !bottom || !dot || !ball) return;
  const GRAVITY = 850, RESTITUTION = .51, SPEED = 140;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, geometry;
  const hero = heading.closest('.hero');
  const mobile = matchMedia('(max-width: 700px)');
  // Fit actual rendered glyph widths plus the full rotated card envelope.
  // Set the digit under the right edge of FIFTY, leaving space for the dot.
  function alignDigit() {
    const width = top.getBoundingClientRect().width;
    bottom.style.marginLeft = Math.max(0, width - bottom.getBoundingClientRect().width * .2) + 'px';
  }
  function fitTitle() {
    if (!hero) return;
    if (!mobile.matches) {
      hero.style.removeProperty('--title-size');
      alignDigit();
      return;
    }
    const width = hero.clientWidth;
    if (!width) return;
    const gap = parseFloat(getComputedStyle(hero).columnGap) || 6;
    function fits(size) {
      hero.style.setProperty('--title-size', `${size}px`);
      const a = top.getBoundingClientRect();
      alignDigit();
      const d = dot.getBoundingClientRect();
      const textWidth = Math.max(a.width, d.right - a.left);
      return textWidth + size * 1.85 + gap + 3 <= width;
    }
    let low = 1, high = width;
    for (let i = 0; i < 16; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid; else high = mid;
    }
    hero.style.setProperty('--title-size', `${Math.floor(low * 10) / 10}px`);
    alignDigit();
  }
  function glyph(el, i) {
    const range = document.createRange();
    range.setStart(el.firstChild, i);
    range.setEnd(el.firstChild, i + 1);
    return range.getBoundingClientRect();
  }
  function measure() {
    const base = heading.getBoundingClientRect();
    const font = getComputedStyle(heading);
    const size = parseFloat(font.fontSize);
    const radius = Math.max(3, size * .065);
    // Canvas font metrics locate the visible capital tops and baseline.
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
    const metrics = ctx.measureText('E');
    const ascent = metrics.fontBoundingBoxAscent || size * .9;
    const descent = metrics.fontBoundingBoxDescent || size * .2;
    const baseline = r => r.top - base.top + (r.height - ascent - descent) / 2 + ascent;
    const capTop = r => baseline(r) - (metrics.actualBoundingBoxAscent || size * .7);
    const a = glyph(top,0), b = glyph(top,top.firstChild.length-1);
    const c = glyph(bottom,0), d = glyph(dot,0);
    const lower = baseline(c) - (ctx.measureText('2').actualBoundingBoxAscent || size * .7);
    const fallTime = Math.sqrt(2 * Math.max(1, lower - capTop(a)) / GRAVITY);
    ball.style.width = ball.style.height = `${radius * 2}px`;
    return { radius, start: a.left-base.left+radius, upper: capTop(a)-radius,
      firstEdge: b.right-base.left, lower: lower-radius,
      landingSpeed: Math.max(1, (c.left + c.width * .52 - b.right) / fallTime),
      secondEdge: c.right-base.left, endX: Math.max(c.right+radius*1.6,(d.left+d.right)/2)-base.left,
      endY: baseline(d)-radius };
  }
  function draw(x,y) {
    ball.style.transform = `translate(${x-geometry.radius}px,${y-geometry.radius}px)`;
  }
  function settle() {
    cancelAnimationFrame(raf);
    fitTitle();
    geometry = measure();
    heading.classList.add('ball-ready');
    draw(geometry.endX,geometry.endY);
  }
  function play() {
    cancelAnimationFrame(raf);
    fitTitle();
    geometry = measure();
    heading.classList.add('ball-ready');
    if (motion.matches) { settle(); return; }
    const g = geometry;
    let x=g.start, y=g.upper, vx=SPEED, vy=0, stage=0, last=0, elapsed=0;
    draw(x,y);
    function step(dt) {
      elapsed += dt;
      if (stage===0) {
        x += vx*dt;
        if (x>=g.firstEdge) { x=g.firstEdge; vx=g.landingSpeed; stage=1; }
      } else if (stage===1 || stage===2) {
        // First fall, then bouncing and rolling along the lower line.
        x += vx*dt;
        if (vy!==0 || y<g.lower || stage===1) { vy+=GRAVITY*dt; y+=vy*dt; }
        if (y>=g.lower && vy>=0) {
          y=g.lower; vy=-vy*RESTITUTION; vx=Math.max(g.landingSpeed*.55,vx*.85); stage=2;
          if (Math.abs(vy)<18) vy=0;
        }
        if (stage===2 && x>=g.secondEdge) { stage=3; }
      } else if (stage===3) {
        // Guide the horizontal motion into the punctuation's reserved space.
        x=Math.min(g.endX,x+vx*dt);
        vy+=GRAVITY*dt; y+=vy*dt;
        if (y>=g.endY && vy>=0) {
          y=g.endY; vy=-vy*RESTITUTION; vx*=.65;
          if (Math.abs(vy)<18) { vy=0; stage=4; }
        }
      }
      if (elapsed>12) stage=4;
    }
    function tick(t) {
      let dt=last ? Math.min((t-last)/1000,.05) : 0;
      last=t;
      while(dt>0 && stage!==4) { const h=Math.min(dt,1/240); step(h); dt-=h; }
      if(stage===4) { settle(); return; }
      draw(x,y); raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  let resizeFrame = 0;
  let lastWidth = hero?.clientWidth;
  function resizeLayout() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      lastWidth = hero?.clientWidth;
      settle();
    });
  }
  window.addEventListener('resize', resizeLayout);
  if (hero && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => {
      if (hero.clientWidth !== lastWidth) resizeLayout();
    });
    observer.observe(hero);
  }
  mobile.addEventListener('change', resizeLayout);
  motion.addEventListener('change',settle);
  if(document.fonts) document.fonts.ready.then(play); else play();
})();

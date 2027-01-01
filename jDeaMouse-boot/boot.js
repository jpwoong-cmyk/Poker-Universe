// Drop in just after <body>. Games can await window.jDeaMouseBoot before starting audio.
(() => {
  'use strict';
  const script = document.currentScript;
  const { game, skipWhen, focus } = script.dataset;
  const direct = script.hasAttribute('data-direct');
  // The studio clip and the aisle use separate gesture state. A gesture
  // only reveals the control, so an accidental double tap cannot skip.
  if (direct) window.bindIntroSkip = (surface, button, enabled) => {
    let escapeAt = -Infinity, down = null, tap = null;
    const controller = new AbortController();
    const options = {signal:controller.signal, capture:true};
    surface.style.touchAction = 'manipulation';
    function reveal() {
      button.hidden = false;
      button.focus({preventScroll:true});
    }
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !enabled()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      const now = e.timeStamp;
      if (now - escapeAt < 650) { reveal(); escapeAt = -Infinity; }
      else escapeAt = now;
    }, options);
    surface.addEventListener('pointerdown', e => {
      if (!enabled() || !e.isPrimary || e.pointerType === 'mouse' ||
          e.target.closest('button,input,a,select,textarea,dialog[open] form')) {
        down = tap = null;
        return;
      }
      down = e;
    }, options);
    surface.addEventListener('pointercancel', () => { down = tap = null; }, options);
    surface.addEventListener('pointerup', e => {
      const start = down;
      down = null;
      const distance = p => Math.hypot(p.clientX-e.clientX,p.clientY-e.clientY);
      if (!enabled() || !start || start.pointerId !== e.pointerId ||
          e.timeStamp-start.timeStamp > 350 || distance(start) > 18) { tap = null; return; }
      if (tap && e.timeStamp-tap.timeStamp < 450 && distance(tap) < 45) {
        tap = null;
        reveal();
      } else tap = e;
    }, options);
    return () => controller.abort();
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'jDeaMouse.boot.v1:' + (game || new URL('.', script.src).pathname);
  const replay = new URLSearchParams(location.search).get('boot') === 'replay';
  let seen = false;
  try { seen = sessionStorage.getItem(key) === 'seen'; } catch { /* Private browsing */ }

  window.jDeaMouseBoot = Promise.resolve('bypassed');
  if (window !== window.top || motion.matches || (seen && !replay) ||
      (skipWhen && document.documentElement.matches(skipWhen)) ||
      !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;

  const host = document.createElement('div');
  host.id = 'jdeamouse-boot';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      :host { display:contents; }
      dialog { position:fixed; inset:0; margin:0; padding:0; border:0; width:100%;
        height:100%; max-width:none; max-height:none; background:#000; color:#fff;
        overflow:hidden; color-scheme:dark; font:15px/1.4 system-ui,sans-serif; }
      dialog::backdrop { background:#000; }
      video { display:block; width:100%; height:100%; object-fit:contain; pointer-events:none; }
      button { background:transparent; border:0; color:#ccc; font:inherit;
        min-height:44px; padding:10px 16px; cursor:pointer; touch-action:manipulation; }
      button:hover,button:focus-visible { color:white; }
      button:focus-visible { outline:2px solid white; outline-offset:3px; }
      #skip { position:absolute; bottom:max(10px,env(safe-area-inset-bottom));
        right:max(10px,env(safe-area-inset-right)); font-size:13px; color:#aaa; }
      #options:not([hidden]) { position:absolute; inset:0; display:flex; align-items:center;
        justify-content:center; flex-direction:column; gap:10px; background:#000; }
      #start { display:flex; gap:12px; align-items:center; color:white;
        border:1px solid #888; border-radius:3px; padding:12px 22px; }
      #start:focus-visible { border-color:transparent; }
      #quiet { font-size:14px; }
    </style>
    <dialog aria-label="jDeaMouse studio introduction">
      <video tabindex="-1" autofocus playsinline preload="auto" aria-label="jDeaMouse. Imagination in Creation. A silver mouse squeaks twice and scurries away."></video>
      <div id="options" hidden>
        <button type="button" id="start"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1L14 8 3 15Z"/></svg>Start with sound</button>
        <button type="button" id="quiet">Play silently</button>
      </div>
      <button type="button" id="skip">Skip intro</button>
    </dialog>`;
  const dialog = root.querySelector('dialog');
  const video = root.querySelector('video');
  const options = root.getElementById('options');
  const start = root.getElementById('start');
  const skip = root.getElementById('skip');
  skip.hidden = direct;
  const unbind = direct && window.bindIntroSkip(dialog, skip, () => dialog.open);
  let done = false, started = false, timer, resolveBoot;
  window.jDeaMouseBoot = new Promise(resolve => { resolveBoot = resolve; });

  function finish(reason) {
    if (done) return;
    done = true;
    if (unbind) unbind();
    clearTimeout(timer);
    window.removeEventListener('pagehide', leave);
    motion.removeEventListener('change', reduce);
    video.pause();
    video.removeAttribute('src');
    video.load();
    dialog.close();
    host.remove();
    if (reason === 'ended' || reason === 'skipped') {
      try { sessionStorage.setItem(key,'seen'); } catch { /* Storage is optional. */ }
    }
    resolveBoot(reason);
    if (focus && reason !== 'pagehide') document.querySelector(focus)?.focus({preventScroll:true});
  }
  function leave() { finish('pagehide'); }
  function reduce() { if (motion.matches) finish('reduced-motion'); }
  function watchdog(ms) {
    clearTimeout(timer);
    timer = setTimeout(() => finish('timeout'), ms);
  }
  async function play(muted, automatic = false) {
    options.hidden = true;
    video.muted = muted;
    watchdog(8000);
    try {
      await video.play();
    } catch (error) {
      if (done) return;
      if (automatic && error.name === 'NotAllowedError') {
        if (direct) return play(true);
        // Don't start the clock until the visitor can hear the eye glint.
        clearTimeout(timer);
        options.hidden = false;
        start.focus({preventScroll:true});
      } else {
        finish('unavailable');
      }
    }
  }
  start.onclick = () => play(false);
  root.getElementById('quiet').onclick = () => play(true);
  skip.onclick = () => finish('skipped');
  dialog.oncancel = event => { event.preventDefault(); if (!direct) finish('skipped'); };
  video.onended = () => finish('ended');
  video.onerror = () => finish('unavailable');
  video.onplaying = () => {
    if (done || started) return;
    started = true;
    // A stalled browser can rewind a completed clip before dispatching ended.
    // This intro has no seek controls and should only play once.
    video.onseeking = () => {
      if (video.currentTime < 0.1) finish('ended');
    };
    watchdog(7500);
    video.focus({preventScroll:true});
  };
  window.addEventListener('pagehide', leave);
  motion.addEventListener('change', reduce);
  document.body.append(host);
  dialog.showModal();
  // Choose once to avoid restarting or fetching both files on rotation.
  const file = matchMedia('(orientation: portrait)').matches ? 'portrait.mp4' : 'landscape.mp4';
  video.src = new URL(file,script.src).href;
  play(false,true);
})();

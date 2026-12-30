import {openDuel,roomId,returnToRoom} from '../../core/verified-duels.js?v=29';
import {mountUniverseAudio} from '../../core/universe-audio.js?v=room-music-1';
import {setupGameModes} from '../../core/game-modes.js';
import {verifyConnection} from '../../AI/connection.js';

import {mountConnection,openConnection} from '../../AI/ai-selector.js';
import {multiplayer} from '../../core/multiplayer.js';
import {mountBattlefield} from './war-battlefield.js?v=36';
import {setupUniverseScreen,setupHandPager} from '../../core/universe-screen.js?v=first-paint-1';
const board=document.getElementById('live-battle'),heading=document.getElementById('battle-title'),triggers=document.querySelectorAll('[data-start-game]');
const behavior=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const ui=mountBattlefield();mountConnection();let generation=0,started=false;
async function beginConnected(){
  const status=document.getElementById('war-connect-status'),btn=document.getElementById('war-connect-button');
  if(btn.disabled||started)return;
  const g=++generation;btn.disabled=true;
  const say=message=>{status.textContent=message;screen.setStatus(message);};
  say(roomId?'Joining match…':'Checking AI connection…');
  try{
    if(!roomId){
    let s;try{s=await verifyConnection();}catch(e){if(e.status!==401)throw e;}
    if(g!==generation)return;
    if(!s){await openConnection();s=await verifyConnection();}
    if(g!==generation)return;
    if(!s){say('Connect an LLM to play.');return;}
    }
    say('Dealing cards…');
    const online=await openDuel('war');
    if(g!==generation){online.close();return}
    say('');ui.start(online);started=true;screen.enter();heading.focus({preventScroll:true});intro.stop();
  }catch(e){if(g===generation)say(e.message);}finally{btn.disabled=false;}
}
function stop(){generation++;started=false;ui.stop();}
setupGameModes({dialog:document.getElementById('game-mode-dialog'),triggers,onSinglePlayer(){screen.begin();if(!started)beginConnected();},onMultiplayer(){board.hidden=true;stop();location.assign(multiplayer.lobbyUrl('war'));return 'Opening WAR waiting rooms…';}});
document.querySelector('[data-return-brief]').addEventListener('click',()=>{if(roomId)return returnToRoom();stop();screen.exit();triggers[0].focus({preventScroll:true});if(!screen.isCompact)triggers[0].scrollIntoView({behavior:behavior(),block:'center'});});
document.getElementById('war-connect-button').addEventListener('click',()=>beginConnected());

const intro=mountUniverseAudio({header:document.querySelector('.front-header'),musicSrc:new URL('War_Room.mp3',import.meta.url),musicVolume:0.35});

const screen=setupUniverseScreen({board,intro:[document.querySelector('.front-hero')],rules:document.getElementById('battle-brief'),header:document.querySelector('.front-header'),reports:[{node:document.querySelector('.war-log'),title:'Field report'}]});
setupHandPager(document.getElementById('war-hand'));


if(roomId){
  document.querySelectorAll('a[href],#take-seat,[data-start-game]').forEach(el=>{
    if(!el.getAttribute('href')?.startsWith('#'))el.hidden=true;
  });
  const leave=board.querySelector('[data-return-brief],#leave-seat');
  leave.textContent='Return to room';
  const label=board.querySelector('.section-heading > span');
  if(label)label.textContent='MULTIPLAYER';
  const connect=board.querySelector('.pu-game-connect');
  connect.querySelector('h3').textContent='Human opponent';
  connect.querySelector('p').textContent='Your room is still open.';
  connect.querySelector('button').textContent='Reconnect';
  screen.begin();screen.enter();beginConnected();
}

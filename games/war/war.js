import {openDuel} from '../../core/verified-duels.js?v=28';
import {mountUniverseAudio} from '../../core/universe-audio.js?v=room-music-1';
import {setupGameModes} from '../../core/game-modes.js';
import {verifyConnection} from '../../AI/connection.js';
import {llm as sharedAI} from '../../AI/llm.js';
import {mountConnection,openConnection} from '../../AI/ai-selector.js';
import {multiplayer} from '../../core/multiplayer.js';
import {mountBattlefield} from './war-battlefield.js?v=28';
import {setupUniverseScreen,setupHandPager} from '../../core/universe-screen.js?v=first-paint-1';
const board=document.getElementById('live-battle'),heading=document.getElementById('battle-title'),triggers=document.querySelectorAll('[data-start-game]');
const behavior=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const ui=mountBattlefield();mountConnection();let generation=0,started=false;
document.querySelector('[data-mode="verified"]').addEventListener('click',e=>{
  e.currentTarget.closest('dialog').close();
  screen.begin();
  beginConnected(true);
});
async function beginConnected(verified=false){
  const status=document.getElementById('war-connect-status'),btn=document.getElementById('war-connect-button');
  if(btn.disabled||started)return;
  const g=++generation;btn.disabled=true;
  const say=message=>{status.textContent=message;screen.setStatus(message);};
  say(verified?'Dealing a verified match…':'Checking AI connection…');
  try{
    if(verified===true){
      const duel=await openDuel('war');
      if(g!==generation)return;
      say('');ui.start(null,duel);started=true;screen.enter();heading.focus({preventScroll:true});intro.stop();return;
    }
    let s;try{s=await verifyConnection();}catch(e){if(e.status!==401)throw e;}
    if(g!==generation)return;
    if(!s){await openConnection();s=await verifyConnection();}
    if(g!==generation)return;
    if(!s){say('Connect an AI to begin your mission. Choose Start game to try again.');return;}
    say('');ui.start(sharedAI);started=true;screen.enter();heading.focus({preventScroll:true});intro.stop();
  }catch(e){if(g===generation)say(e.message);}finally{btn.disabled=false;}
}
function stop(){generation++;started=false;ui.stop();}
setupGameModes({dialog:document.getElementById('game-mode-dialog'),triggers,onSinglePlayer(){screen.begin();if(!started)beginConnected();},onMultiplayer(){board.hidden=true;stop();location.assign(multiplayer.lobbyUrl('war'));return 'Opening WAR waiting rooms…';}});
document.querySelector('[data-return-brief]').addEventListener('click',()=>{stop();screen.exit();triggers[0].focus({preventScroll:true});if(!screen.isCompact)triggers[0].scrollIntoView({behavior:behavior(),block:'center'});});
document.getElementById('war-connect-button').addEventListener('click',()=>beginConnected(false));

const intro=mountUniverseAudio({header:document.querySelector('.front-header'),musicSrc:new URL('War_Room.mp3',import.meta.url),musicVolume:0.35});

const screen=setupUniverseScreen({board,intro:[document.querySelector('.front-hero')],rules:document.getElementById('battle-brief'),header:document.querySelector('.front-header'),reports:[{node:document.querySelector('.war-log'),title:'Field report'}]});
setupHandPager(document.getElementById('war-hand'));


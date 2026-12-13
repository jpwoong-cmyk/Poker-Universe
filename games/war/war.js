import {mountUniverseAudio} from '../../core/universe-audio.js';
import {setupGameModes} from '../../core/game-modes.js';
import {verifyConnection} from '../../AI/connection.js';
import {llm as sharedAI} from '../../AI/llm.js';
import {mountConnection,openConnection} from '../../AI/ai-selector.js';
import {multiplayer} from '../../core/multiplayer.js';
import {mountBattlefield} from './war-battlefield.js';
const board=document.getElementById('live-battle'),heading=document.getElementById('battle-title'),triggers=document.querySelectorAll('[data-start-game]');
const behavior=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const ui=mountBattlefield();mountConnection();let generation=0,started=false;
async function beginConnected(){const g=++generation,status=document.getElementById('war-connect-status'),btn=document.getElementById('war-connect-button');btn.disabled=true;status.textContent='Checking session…';try{let s;try{s=await verifyConnection();}catch(e){if(e.status!==401)throw e;}if(g!==generation||board.hidden)return;if(!s){await openConnection();s=await verifyConnection();}if(g!==generation||board.hidden)return;if(!s){status.textContent='Connect an AI to begin your mission.';return;}status.textContent='';ui.start(sharedAI);started=true;intro.stop();}catch(e){if(g===generation)status.textContent=e.message;}finally{btn.disabled=false;}}
function stop(){generation++;started=false;ui.stop();}
setupGameModes({dialog:document.getElementById('game-mode-dialog'),triggers,onSinglePlayer(){board.hidden=false;heading.focus({preventScroll:true});board.scrollIntoView({behavior:behavior(),block:'start'});if(!started)beginConnected();},onMultiplayer(){board.hidden=true;stop();return multiplayer.configured?'Lobby preview. Live matchmaking not enabled.':'Waiting screen preview. Online matchmaking is not connected; no room has been created.';}});
document.querySelector('[data-return-brief]').addEventListener('click',()=>{stop();board.hidden=true;triggers[0].focus({preventScroll:true});triggers[0].scrollIntoView({behavior:behavior(),block:'center'});});
document.getElementById('war-connect-button').addEventListener('click',beginConnected);

const intro=mountUniverseAudio({header:document.querySelector('.front-header')});

import '../../core/fullscreen.js?v=1';
import {cardURL,initCard,flipCard} from './card-core.js';
const card=document.querySelector('.pu-card'), button=document.getElementById('flip-card'), status=document.getElementById('card-status');
function update(){const back=card.dataset.face==='back';button.setAttribute('aria-pressed',String(back));status.textContent=back?'Back face':'Front face';}
try{initCard(card,await import(new URL('card.js',cardURL(card.dataset.cardId)).href));card.addEventListener('pu:facechange',update);button.addEventListener('click',()=>flipCard(card));button.disabled=false;update();}catch(error){status.textContent='Card effects could not load.';console.error(error);}

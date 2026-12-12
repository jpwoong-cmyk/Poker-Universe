import { DECK,CARD_BY_ID } from './deck.js';
export { DECK };
const cache=new Map(), instances=new WeakMap();
const base=new URL('../',import.meta.url);
export function cardURL(id) {
  const info=CARD_BY_ID.get(String(id).toUpperCase());
  if(!info) throw new Error(`Unknown card: ${id}`);
  return new URL(`${info.suit}/${info.id}/`,base);
}
function loadStyle(url) {
  if([...document.querySelectorAll('link[rel="stylesheet"]')].some(l=>l.href===url.href&&l.sheet)) return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const link=document.createElement('link');link.rel='stylesheet';link.href=url.href;
    link.onload=resolve;link.onerror=()=>{link.remove();reject(new Error(`Cannot load ${url}`));};document.head.append(link);
  });
}
async function assets(id) {
  id=String(id).toUpperCase();
  if(!cache.has(id)) {
    const url=cardURL(id);
    const promise=Promise.all([
      fetch(new URL('index.html',url)).then(r=>{if(!r.ok)throw new Error(`HTTP ${r.status}: ${id}`);return r.text();}),
      loadStyle(new URL('card.css',url)),import(new URL('card.js',url).href)
    ]).then(([markup,,module])=>{
      const card=new DOMParser().parseFromString(markup,'text/html').querySelector('.pu-card');
      if(!card||card.dataset.cardId!==id||module.id!==id)throw new Error(`Mismatched assets: ${id}`);
      return {card,module};
    });cache.set(id,promise);promise.catch(()=>cache.delete(id));
  }return cache.get(id);
}
export function setFace(card,face) {
  if(!['front','back'].includes(face))throw new Error('Invalid face');
  const info=CARD_BY_ID.get(card.dataset.cardId);if(!info)throw new Error('Unknown card element');
  const changed=card.dataset.face!==face;card.dataset.face=face;
  card.setAttribute('aria-label',face==='back'?'Face-down playing card':info.name);
  if(changed)card.dispatchEvent(new CustomEvent('pu:facechange',{detail:{face}}));return face;
}
export function flipCard(card){return setFace(card,card.dataset.face==='back'?'front':'back');}
export function initCard(card,module,options={}) {
  if(instances.has(card))return card;
  if(module.id!==card.dataset.cardId)throw new Error('Card module mismatch');
  setFace(card,options.face??card.dataset.face??'front');
  const cleanup=module.setup?.(card,Object.freeze({flip:()=>flipCard(card),setFace:face=>setFace(card,face)}));
  instances.set(card,typeof cleanup==='function'?cleanup:null);return card;
}
export async function createCard(id,options={}) {
  const {card,module}=await assets(id);const node=document.importNode(card,true);
  if(options.width!=null)node.style.setProperty('--pu-card-width',typeof options.width==='number'?`${options.width}px`:options.width);
  return initCard(node,module,options);
}
export function destroyCard(card){try{instances.get(card)?.();}finally{instances.delete(card);card.remove();}}

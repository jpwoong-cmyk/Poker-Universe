import {DECK,CARD_BY_ID} from '../../cards/shared/deck.js';
export const SPOTS=Object.freeze(['rent','earning','draw',...Array.from({length:6},(_,i)=>`lease-${i+1}`)]);
export const COLORS=['black','red'];
export const color=id=>CARD_BY_ID.get(id).color;
export const rank=id=>({A:1,J:11,Q:12,K:13}[CARD_BY_ID.get(id).rank]??Number(CARD_BY_ID.get(id).rank));
export const value=id=>Math.min(10,rank(id));
export const strength=id=>rank(id)*2+Number(['hearts','spades'].includes(CARD_BY_ID.get(id).suit));
export function leaseValue(ids){
  if(ids.length===2&&ids.every(id=>rank(id)===1))return 21;
  return ids.reduce((sum,id)=>sum+(ids.length===2&&rank(id)===1?11:value(id)),0);
}
function shuffle(a,r){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const empty=()=>({holder:null,card:null,stacks:[[],[]],initialAce:[false,false],last:null});
const clone=s=>structuredClone(s);
function draw(p,n){const cards=p.deck.splice(0,n);p.hand.push(...cards);return cards.length;}
function begin(s,who){s.turn=who;const n=COLORS.some(c=>s.spots.draw[c].holder===who)?2:1;const drawn=draw(s.players[who],n);s.log.push(`${who===0?'You':'Opponent'} drew ${drawn}.`);}
export function newMatch({random=Math.random,decks=[DECK.map(c=>c.id),DECK.map(c=>c.id)]}={}){
  const s={players:decks.map(d=>({deck:shuffle(d,random),hand:[],score:{black:0,red:0}})),spots:Object.fromEntries(SPOTS.map(p=>[p,{black:empty(),red:empty()}])),turn:0,move:0,ended:false,winner:null,log:[]};
  s.players.forEach(p=>draw(p,4));begin(s,0);return s;
}
const isLease=spot=>spot.startsWith('lease-');
const rankLabel=n=>({1:'A',11:'J',12:'Q',13:'K'}[n]??String(n));
// Lease eligibility uses the established same-colour holding card, not the last played card.
// A neutralized lease retains its rank threshold until a stronger card takes control.
export function placementError(s,card,spot){
  if(!CARD_BY_ID.has(card)||!SPOTS.includes(spot))return 'Unknown card or territory.';
  if(!isLease(spot))return '';
  const c=color(card),holding=s.spots[spot][c].card;
  if(!holding)return '';
  const minimum=Math.max(1,rank(holding)-1);
  return rank(card)<minimum?`Lease ${spot.split('-')[1]} ${c}: ${rankLabel(rank(holding))} established. Play ${rankLabel(minimum)} or higher; your card stays in hand.`:'';
}
export function legalActions(s,who=s.turn){return s.ended||s.turn!==who?[]:s.players[who].hand.flatMap(card=>SPOTS.filter(spot=>!placementError(s,card,spot)).map(spot=>({id:`${card}:${spot}`,card,spot})));}
const pot=t=>leaseValue(t.stacks[0].map(x=>x.card))+leaseValue(t.stacks[1].map(x=>x.card));
function resolvePlacement(s,who,a){
  const p=s.players[who],c=color(a.card),t=s.spots[a.spot][c],own=t.holder===who,old=t.card,oldHolder=t.holder;
  const entry={card:a.card,owner:who,move:s.move};t.stacks[who].push(entry);t.last=entry;
  const beats=!old||strength(a.card)>strength(old),tie=old&&strength(a.card)===strength(old)&&oldHolder!==who;
  if(isLease(a.spot)){
    // Legal own placements may lower the holding rank by at most one.
    if(own||beats){
      t.holder=who;t.card=a.card;
      const ids=t.stacks[who].map(x=>x.card),amount=pot(t);
      const replace=t.initialAce[who]&&ids.length===2&&leaseValue(ids)===21;
      p.score[c]=Math.max(0,p.score[c]-(replace?1:0))+amount;
      t.initialAce[who]=ids.length===1&&rank(a.card)===1&&amount===1;
      s.log.push(`${who===0?'You':'Opponent'} ${a.spot} ${c}: +${amount}${replace?' (replaces initial Ace point)':''}.`);
    }else if(tie){t.holder=null;s.log.push(`${a.spot} ${c}: control neutralized.`);}
  }else if(beats){t.holder=who;t.card=a.card;}
  else if(tie){t.holder=null;s.log.push(`${a.spot} ${c}: control neutralized.`);}
  s.log.push(`${who===0?'You':'Opponent'} played ${a.card} on ${a.spot}.`);
}
function settle(s,who){for(const c of COLORS){const earn=s.spots.earning[c],rent=s.spots.rent[c];if(earn.holder===who){const n=value(earn.card);s.players[who].score[c]+=n;s.log.push(`${c} earning: +${n} for ${who===0?'you':'opponent'}.`);}if(rent.holder===who){const p=s.players[1-who],n=Math.min(p.score[c],value(rent.card));p.score[c]-=n;s.log.push(`${c} rent: -${n} from ${who===0?'opponent':'you'}.`);}}}
function finish(s){s.ended=true;const outcomes=COLORS.map(c=>Math.sign(s.players[0].score[c]-s.players[1].score[c]));const sum=outcomes.reduce((a,b)=>a+b,0);s.winner=sum>0?0:sum<0?1:'draw';}
export function play(state,who,action){const a=legalActions(state,who).find(x=>x.id===action?.id);if(!a)throw Error('Illegal or outdated move.');const s=clone(state);s.move++;const p=s.players[who];p.hand.splice(p.hand.indexOf(a.card),1);resolvePlacement(s,who,a);settle(s,who);const available=i=>s.players[i].hand.length+s.players[i].deck.length>0;if(!available(0)&&!available(1))finish(s);else begin(s,available(1-who)?1-who:who);s.log=s.log.slice(-40);return s;}
export function territorySummary(s,spot,c){const t=s.spots[spot][c];return {holder:t.holder,card:t.card,last:t.last,counts:t.stacks.map(a=>a.length),...(isLease(spot)?{contributions:t.stacks.map(a=>leaseValue(a.map(x=>x.card))),pot:pot(t)}:{value:t.holder===null?0:value(t.card)})};}
export function observation(s,who){return {move:s.move+1,you:who,ownHand:[...s.players[who].hand],handCounts:s.players.map(p=>p.hand.length),deckCounts:s.players.map(p=>p.deck.length),scores:s.players.map(p=>p.score),spots:Object.fromEntries(SPOTS.map(p=>[p,Object.fromEntries(COLORS.map(c=>[c,territorySummary(s,p,c)]))])),rules:'Separate black/red scores. A low; hearts beat diamonds and spades beat clubs on equal rank. A=1, JQK=10. Place one card per turn. End own turn: own earning adds value, own rent subtracts rival score (floor 0). Draw control gives two cards next turn, not cumulative. Lease: same-color per-player stacks valued separately; lone A=1, two-card A+face or AA=21, A+number uses 11, 3+ cards all A=1; no bust. Lease placement: either player may play any rank on an empty colour, otherwise rank must be at least holding rank minus one (same rank or higher allowed, no wrapping). Applies to neutralized leases too, using retained holding card. Suit strength decides takeover, not eligibility. Capture with higher strength or legal own placement pays whole pot; own legal weaker placement lowers holding rank. Lone Ace payout replaced on initial 21 transition. Eligible weaker rival placements add to pot but no payout or control change. Equal opposing rank/suit neutralizes control. Win individual colors; split is draw.'};}

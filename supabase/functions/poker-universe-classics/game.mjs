import {awards} from './rewards.mjs';
const big='big-two', ban='ban-luck', gap='in-between';
const rank=c=>Math.floor(c/4); // 3..K,A,2. Diamonds, clubs, hearts, spades.
const pip=c=>(rank(c)+2)%13+1;
function shuffle(){
  const deck=Array.from({length:52},(_,i)=>i);
  const random=new Uint32Array(1);
  for(let n=52;n>1;n--){
    const ceiling=2**32-2**32%n;
    do crypto.getRandomValues(random); while(random[0]>=ceiling);
    const j=random[0]%n;
    [deck[n-1],deck[j]]=[deck[j],deck[n-1]];
  }
  return deck;
}
function check(ok,message){if(!ok)throw new Error(message)}
export function combo(cards){
  const a=[...cards].sort((x,y)=>x-y), high=a.at(-1);
  const ranks=a.map(rank), groups=[...new Set(ranks)];
  if(groups.length===1&&a.length<=3)return high;
  if(a.length!==5)return -1;
  const flush=a.every(c=>c%4===a[0]%4);
  const straight=groups.length===5&&rank(high)-ranks[0]===4;
  const count=groups.map(r=>ranks.filter(x=>x===r).length);
  if(flush&&straight)return 500+high;
  if(count.includes(4))return 400+ranks[2];
  if(groups.length===2)return 300+ranks[2];
  if(flush)return 200+high;
  return straight?100+high:-1;
}
export function total(cards){
  let sum=cards.reduce((s,c)=>s+Math.min(10,pip(c)),0);
  if(sum<=11&&cards.some(c=>pip(c)===1))sum+=10;
  return sum;
}
export function create(game,roster,rotation=1){
  check([big,ban,gap].includes(game),'Unsupported table.');
  check(game===big?roster.length===4:roster.length>=3&&roster.length<=8,'Invalid table size.');
  check(new Set(roster.map(p=>p.uid)).size===roster.length,'One seat per account.');
  const players=roster.map(p=>({...p,points:100,moves:0}));
  const s={game,players,rotation,round:0,limit:game===big?3:5,revision:0,finished:false,log:[]};
  deal(s);
  return s;
}
function deal(s){
  s.round++;
  s.deck=shuffle();s.table=[];s.passes=0;s.lead=-1;
  const n=s.players.length;
  s.banker=s.rotation?Math.floor((s.round-1)/s.rotation)%n:0;
  for(const p of s.players)p.hand=s.deck.splice(0,s.game===big?13:s.game===ban?2:0).sort((a,b)=>a-b);
  if(s.game===big)s.turn=s.players.findIndex(p=>p.hand.includes(0));
  if(s.game===ban)s.turn=(s.banker+1)%n;
  if(s.game===gap){s.turn=0;s.table=s.deck.splice(0,2)}
}
function note(s,msg){s.log=[msg,...s.log].slice(0,5)}
function endRound(s){
  const done=s.round===s.limit||s.players.some(p=>p.points<=0);
  if(!done)return deal(s);
  s.finished=true;s.turn=-1;s.rewards=awards(s);
  s.deck=[];s.players.forEach(p=>p.hand=[]);
}
const label=c=>'3456789TJQKA2'[rank(c)].replace('T','10')+'♦♣♥♠'[c%4];
export function move(s,i,{action,cards,revision}){
  check(!s.finished&&i===s.turn&&revision===s.revision,'Turn changed. Refresh the table.');
  const ps=s.players,p=ps[i],next=(i+1)%ps.length;
  if(s.game===big){
    if(action==='pass'){
      check(s.table.length>0,'Lead with a card.');
      note(s,p.name+' passed.');
      if(++s.passes===ps.length-1){s.table=[];s.passes=0}
    }else{
      check(action==='play'&&Array.isArray(cards)&&[1,2,3,5].includes(cards.length)
        &&new Set(cards).size===cards.length&&cards.every(c=>p.hand.includes(c)),'Select valid cards from your hand.');
      check(s.lead!==-1||cards.includes(0),'Open with 3♦.');
      check(combo(cards)>=0&&(!s.table.length||(cards.length===s.table.length&&combo(cards)>combo(s.table))),'Play a stronger legal combination of the same size.');
      p.hand=p.hand.filter(c=>!cards.includes(c));s.table=cards;s.lead=i;s.passes=0;
      note(s,p.name+' played '+cards.map(label).join(' '));
    }
    p.moves++;s.turn=next;
    if(!p.hand.length){
      for(const q of ps){q.points-=q.hand.length;p.points+=q.hand.length}
      note(s,'Deal '+s.round+' · '+p.name+' went out.');endRound(s);
    }
  }else if(s.game===ban){
    check(['hit','stand'].includes(action),'Choose Hit or Stand.');
    if(action==='hit'){
      check(total(p.hand)<21&&p.hand.length<5,'Stand on this hand.');
      p.hand.push(s.deck.pop());
    }
    p.moves++;note(s,p.name+(action==='hit'?' drew.':' stood.'));
    if(action==='stand'||p.hand.length===5||total(p.hand)>=21){
      if(i!==s.banker)s.turn=next;
      else{
        for(const q of ps){
          if(q===p)continue;
          const a=total(q.hand),b=total(p.hand);
          const diff=a>21?-10:b>21?10:10*Math.sign(a-b);
          q.points+=diff;p.points-=diff;
        }
        p.points=Math.max(0,p.points);
        note(s,'Round '+s.round+' · '+ps.map(q=>q.name+' '+total(q.hand)).join(' · '));
        endRound(s);
      }
    }
  }else{
    check(['draw','skip'].includes(action),'Choose Draw or Skip.');
    const [lo,hi]=s.table.map(pip).sort((a,b)=>a-b);
    const card=s.deck.pop(),v=pip(card);
    const delta=action==='skip'?0:v===lo||v===hi?-20:v>lo&&v<hi?10:-10;
    p.moves++;p.points+=delta;
    note(s,p.name+(action==='skip'?' skipped.':' drew '+label(card)+' between '+s.table.map(label).join(' / ')+' ('+(delta>0?'+':'')+delta+').'));
    if(next===0||p.points<=0)endRound(s);
    else{s.turn=next;s.table=s.deck.splice(0,2)}
  }
  s.revision++;
}
export function view(s,i){
  const {game,revision,round,limit,turn,banker,table,finished,log,aborted}=s;
  return {game,revision,round,limit,turn,banker,table,finished,log,aborted,me:i,
    hand:s.players[i].hand,points:s.game===ban?total(s.players[i].hand):null,
    players:s.players.map(({name,hand,points},j)=>({name,count:hand.length,points,pu:s.rewards?.[j]}))};
}

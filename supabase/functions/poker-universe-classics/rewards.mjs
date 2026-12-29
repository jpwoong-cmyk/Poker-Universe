// Only the server calls this module, using final results computed by its own engine.
export const schedules = Object.freeze({
  'big-two': [8,5,3,2], 'ban-luck':[5], 'in-between':[3],
  war:[15,5], 'black-or-red':[20,10], capitalism:[25,15]
});
export function awards(state) {
  const {game,players,finished,aborted,round,limit}=state;
  const zero=players.some(p=>p.points===0);
  const valid=finished && !aborted && ['big-two','ban-luck','in-between'].includes(game)
    && (round===limit||zero) && players.every(p=>p.moves>=1)
    && new Set(players.map(p=>p.uid)).size===players.length;
  return players.map(p=>{
    if(!valid)return 0;
    if(game!=='big-two')return schedules[game][0];
    const ahead=players.filter(q=>q.points>p.points).length;
    const tied=players.filter(q=>q.points===p.points).length;
    // Divide the occupied places evenly, rounding down to whole credits.
    return Math.floor(schedules[game].slice(ahead,ahead+tied).reduce((a,b)=>a+b,0)/tied);
  });
}

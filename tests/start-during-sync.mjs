// Run with node --test tests/start-during-sync.mjs. Hold a read open across Start.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

for (const game of ['war','black-or-red','big-two','ban-luck','in-between']) {
  test(game+' starts once while a waiting-room poll is outstanding', async () => {
    const duel=['war','black-or-red'].includes(game);
    const elements=new Map();
    const get=id=>{
      if(!elements.has(id)) elements.set(id,{
        dataset:{},classList:{toggle(){},remove(){}},
        addEventListener(){},close(){},replaceChildren(){}
      });
      return elements.get(id);
    };
    const calls=[];
    const request=({action})=>new Promise(resolve=>calls.push({action,resolve}));
    const path=duel?'duel-room':'classic-match';
    const source=await readFile(new URL('../core/'+path+'.js',import.meta.url),'utf8');
    const api=vm.runInNewContext(source.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\n({attach,disconnect})',{
      window:get('window'),document:{getElementById:get},$:get,AbortController,
      getSession:()=>'local',duelRequest:request,
      fetch:async(url,opts)=>({ok:true,json:()=>request(JSON.parse(opts.body))}),
      setTimeout,clearTimeout
    });
    const start=get(duel?'duel-start':'classic-start');
    const capacity=duel?2:4;
    const room={id:'local',game_id:game,is_host:true,capacity,players:Array.from({length:capacity},()=>({ready:true}))};
    const tick=()=>new Promise(resolve=>setImmediate(resolve));
    try{
      room.players[0].ready=false;
      api.attach(room);
      assert.equal(start.disabled,true);
      room.players[0].ready=true;
      api.attach(room);
      assert.equal(start.disabled,false);
      start.onclick();
      assert.equal(start.disabled,true);
      start.onclick();
      await tick();
      assert.deepEqual(calls.map(c=>c.action),['sync','start']);
      calls[0].resolve({waiting:true});
      await tick();
      assert.equal(start.disabled,true);
      calls[1].resolve({waiting:true});
      await tick();
      assert.equal(start.disabled,false);
    }finally{api.disconnect()}
  });
}

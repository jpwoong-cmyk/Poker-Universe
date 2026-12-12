import { createLLMClient } from './llm.js';
const $ = id => document.getElementById(id);
const request = {gameId:'war',observation:{phase:'attacker',ownCard:{id:'9S',rank:9},enemyDeclaredRanks:[5,8,11],objective:'Choose an opposing position likely to be beaten. Opponent actual rank may differ by one.'},legalActions:[{id:'slot-1',declaredRank:5},{id:'slot-2',declaredRank:8},{id:'slot-3',declaredRank:11}]};
$('sample').textContent=JSON.stringify(request,null,2);
function base() {
  const url=new URL($('endpoint').value.trim());
  if(url.protocol!=='https:' || !url.hostname.endsWith('.workers.dev') || url.username || url.password) throw new Error('Enter your HTTPS workers.dev base address.');
  return url.origin;
}
async function run(test){
  $('health').disabled=$('run').disabled=true;
  $('status').textContent='Checking…';
  try {
    const root=base();
    if(!test){const response=await fetch(root+'/health',{signal:AbortSignal.timeout(15000)});const data=await response.json();$('status').textContent=JSON.stringify(data,null,2);return;}
    const client=createLLMClient({endpoint:root+'/choose-action',testSecret:$('secret').value});
    const action=await client.chooseAction({...request,signal:AbortSignal.timeout(45000)});
    $('status').textContent='AI returned a valid action:\n'+JSON.stringify(action,null,2);
  }catch(e){$('status').textContent=e.message+'\nCheck Worker bindings, secret, usage and logs.';}
  finally{$('health').disabled=$('run').disabled=false;}
}
$('health').addEventListener('click',()=>run(false));
$('test-form').addEventListener('submit',e=>{e.preventDefault();run(true);});

import {getSession,setSession} from './pu-api.js?v=16';
const endpoint="https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-character";
export async function characterRequest(action="get",appearance){
 const token=getSession();
 if(!token){const e=new Error("Please sign in.");e.status=401;throw e}
 let response;
 try{response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","x-pu-session":token},body:JSON.stringify({action,appearance}),cache:"no-store",signal:AbortSignal.timeout(10000)})}
 catch{throw new Error("Cannot reach your character. Check your connection and try again.")}
 let data;try{data=await response.json()}catch{throw new Error("Character service unavailable. Try again.")}
 if(!response.ok){if(response.status===401&&getSession()===token)setSession("");const e=new Error(data.error||"Character service unavailable.");e.status=response.status;throw e}
 return data;
}

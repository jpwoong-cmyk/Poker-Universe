// Private custom account session; never place the passcode or recovery code in storage.
const endpoint="https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe";
const root=new URL("../",import.meta.url);
const key="poker-universe.session.v1";
export const getSession=()=>sessionStorage.getItem(key)||"";
export function setSession(value){if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key);}
export function signInUrl(returnTo=location.href){
  const u=new URL("index.html",root);
  u.searchParams.set("entry","login"); u.searchParams.set("return",returnTo); return u.href;
}
export function safeReturn(){
  const value=new URL(location.href).searchParams.get("return");
  if(!value)return new URL("index.html",root).href;
  try {const u=new URL(value,root);if(u.origin===root.origin&&u.pathname.startsWith(root.pathname)&&!u.pathname.startsWith(new URL("account/",root).pathname))return u.href;}catch{}
  return new URL("index.html",root).href;
}
export function roomUrl({game,room}={}){const u=new URL("rooms/index.html",root);if(game)u.searchParams.set("game",game);if(room)u.searchParams.set("room",room);return u.href;}
export async function request(action,data={},opts={}){
  const token=getSession();
  let res;
  try{res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",...(token?{"x-pu-session":token}:{})},body:JSON.stringify({...data,action}),keepalive:opts.keepalive===true});}
  catch{throw new Error("Cannot reach Poker Universe. Check your connection and try again.");}
  let result;try{result=await res.json();}catch{throw new Error("The service is temporarily unavailable.");}
  if(!res.ok){if(res.status===401&&!["register","login","recover"].includes(action))setSession("");const e=new Error(result.error||"Request failed.");e.status=res.status;throw e;}
  if(result.token)setSession(result.token);
  return result;
}
export function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
export function button(text,fn,cls="pu-button"){const b=element("button",text,cls);b.type="button";b.addEventListener("click",fn);return b;}
export const byId=id=>document.getElementById(id);
export function poll(callback,error,delay=8000) {
  let alive=true,timer;
  const run=async()=>{if(!alive)return;try{await callback();}catch(e){error(e);}finally{if(alive)timer=setTimeout(run,document.hidden?30000:delay);}};
  run();return()=>{alive=false;clearTimeout(timer);};
}

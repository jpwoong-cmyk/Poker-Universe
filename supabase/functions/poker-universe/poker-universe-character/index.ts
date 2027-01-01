import postgres from "npm:postgres@3.4.7";
const url=Deno.env.get("SUPABASE_DB_URL");
if(!url)throw new Error("Database unavailable");
const sql=postgres(url,{max:1,prepare:false,idle_timeout:10,connect_timeout:10});
const origin="https://jpwoong-cmyk.github.io";
const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,x-pu-session","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const sets:Record<string,Record<string,string[]>>={
 broad:{body:["body-light","body-deep"],hair:["hair-short","hair-spiky","hair-auburn","hair-ash","hair-curtain","hair-texture","hair-curls"],top:["top-blue","top-teal","top-wine","top-gold","top-violet","top-olive","top-white"],bottom:["bottom-denim","bottom-shorts","bottom-pants"],shoes:["shoes-red","shoes-teal","shoes-normal","shoes-slippers"]},
 slim:{body:["body-light","body-brown"],hair:["hair-short","hair-pony","hair-copper","hair-brunette","hair-wolf","hair-buns","hair-braid"],top:["top-white","top-teal","top-wine","top-indigo","top-rose","top-singlet"],bottom:["bottom-black","bottom-denim"],shoes:["shoes-brown","shoes-normal","shoes-slippers"]}
};
const eyes=["classic","sleepy","fierce","watery","droopy","cheerful","curious","unimpressed"];
function starter(a:Record<string,string>){
 const b=a?.build;
 if(typeof b!=="string"||!Object.hasOwn(sets,b))return null;
 const opts=sets[b],hasEyes=Object.hasOwn(a,"eyes");
 if(Object.keys(a).length!==(hasEyes?7:6)||!Object.entries(opts).every(([k,v])=>Object.hasOwn(a,k)&&v.includes(a[k])))return null;
 if(hasEyes&&!eyes.includes(a.eyes))return null;
 return {build:b,body:a.body,hair:a.hair,top:a.top,bottom:a.bottom,shoes:a.shoes,...(hasEyes?{eyes:a.eyes}:{})};
}
Deno.serve(async req=>{
 if(req.headers.get("origin")&&req.headers.get("origin")!==origin)return reply({error:"Origin not permitted"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=req.headers.get("x-pu-session")||"";
 if(!/^[a-f0-9]{64}$/.test(token))return reply({error:"Please sign in."},401);
 try{
  const body=await req.text();if(body.length>4096)return reply({error:"Invalid request"},400);
  let input;try{input=JSON.parse(body)}catch{return reply({error:"Invalid request"},400)}
  if(!input||!["get","create"].includes(input.action))return reply({error:"Invalid action"},400);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("pu-session:"+token))),b=>b.toString(16).padStart(2,"0")).join("");
  const response=await sql.begin(async tx=>{
   const [user]=await tx`select u.id,u.username from pokeruniverse.user_sessions s join pokeruniverse.users u on u.id=s.user_id where s.token_hash=${hash} and s.expires_at>now() limit 1 for share of s`;
   if(!user)return {error:"Please sign in again.",status:401};
   if(input.action==="create"){
    const clean=starter(input.appearance);
    if(!clean)return {error:"Choose a valid starter character.",status:400};
    await tx`insert into pokeruniverse.player_characters (user_id,appearance) values (${user.id},${tx.json(clean)}::jsonb) on conflict (user_id) do nothing`;
   }
   const [row]=await tx`select appearance from pokeruniverse.player_characters where user_id=${user.id}`;
   return {user_id:user.id,username:user.username,appearance:row?.appearance??null};
  });
  return reply(response,response.status||200);
 }catch(e){console.error("Character service failed",e instanceof Error?e.name:"UnknownError");return reply({error:"Character service unavailable. Please try again."},503);}
});

/* Strict data-only import/export. No HTML, scripts, URLs, or executable attachments. */
export const PROVIDERS=Object.freeze({openai:'OpenAI',gemini:'Google Gemini',anthropic:'Anthropic Claude',cloudflare:'Cloudflare Workers AI',deepseek:'DeepSeek'});
const FORMAT='poker-universe-ai', ITERATIONS=600000, MAX=16384;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
export function validateConfig(c){
  if(!exact(c,['provider','model','apiKey','accountId'])||!Object.hasOwn(PROVIDERS,c.provider))throw Error('Unsupported configuration.');
  if(typeof c.model!=='string'||c.model.length>160||!(c.provider==='cloudflare'?/^@cf\/[a-zA-Z0-9][a-zA-Z0-9._-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(c.model):/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(c.model)))throw Error('Enter a supported text model ID.');
  if(typeof c.apiKey!=='string'||!/^[\x21-\x7e]{8,2048}$/.test(c.apiKey))throw Error('Enter a valid API key or token.');
  if(typeof c.accountId!=='string'||(c.provider==='cloudflare'?!/^[a-fA-F0-9]{32}$/.test(c.accountId):c.accountId!==''))throw Error('Invalid account ID.');
  return {provider:c.provider,model:c.model,apiKey:c.apiKey,accountId:c.accountId};
}
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
function un64(s,max){if(typeof s!=='string'||s.length>max||!s.length||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('Invalid encrypted file.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function key(pass,salt){if(typeof pass!=='string'||pass.length<12||pass.length>256)throw Error('Use a passphrase of 12–256 characters.');const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
const aad=enc.encode(FORMAT+':1');
export async function encryptConfig(config,pass){const c=validateConfig(config),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await key(pass,salt),enc.encode(JSON.stringify(c)));return JSON.stringify({format:FORMAT,version:1,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,salt:b64(salt),iv:b64(iv),ciphertext:b64(encrypted)},null,2);}
export async function decryptConfig(raw,pass){if(typeof raw!=='string'||enc.encode(raw).length>MAX)throw Error('Configuration file is too large.');let p;try{p=JSON.parse(raw);}catch{throw Error('Only encrypted Poker Universe JSON configurations are accepted.');}if(!exact(p,['format','version','kdf','iterations','salt','iv','ciphertext'])||p.format!==FORMAT||p.version!==1||p.kdf!=='PBKDF2-SHA256'||p.iterations!==ITERATIONS)throw Error('Unsupported configuration format.');const salt=un64(p.salt,24),iv=un64(p.iv,16),cipher=un64(p.ciphertext,8192);if(salt.length!==16||iv.length!==12||cipher.length<17)throw Error('Invalid encrypted file.');let clear;try{clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},await key(pass,salt),cipher);}catch{throw Error('Incorrect passphrase or damaged file.');}return validateConfig(JSON.parse(dec.decode(clear)));}
export async function readConfigFile(file,pass){if(!file||!file.name.toLowerCase().endsWith('.json')||file.size>MAX||file.size===0)throw Error('Select an encrypted .json configuration, maximum 16 KB.');return decryptConfig(await file.text(),pass);}

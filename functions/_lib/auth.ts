export type Role='user'|'admin';
export interface Env { USER_PASSWORD:string; ADMIN_PASSWORD:string; SESSION_SECRET?:string; GEMINI_API_KEY?:string; GEMINI_MODEL?:string; ELEVENLABS_API_KEY?:string; ELEVENLABS_VOICE_ID?:string; }
const enc=new TextEncoder();
function b64(data:Uint8Array){let s='';for(const b of data)s+=String.fromCharCode(b);return btoa(s).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');}
function unb64(s:string){s=s.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s);return Uint8Array.from(raw,c=>c.charCodeAt(0));}
async function sign(value:string,secret:string){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value))));}
export async function makeSession(role:Role,env:Env){const payload=b64(enc.encode(JSON.stringify({role,exp:Date.now()+7*24*60*60*1000})));const secret=env.SESSION_SECRET||env.ADMIN_PASSWORD;if(!secret)throw new Error('Session configuration missing');return payload+'.'+await sign(payload,secret);}
export async function readSession(request:Request,env:Env):Promise<Role|null>{try{const cookie=request.headers.get('Cookie')||'';const token=cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith('sayai_session='))?.slice(14);if(!token)return null;const [payload,sig]=token.split('.');const secret=env.SESSION_SECRET||env.ADMIN_PASSWORD;if(!secret||await sign(payload,secret)!==sig)return null;const data=JSON.parse(new TextDecoder().decode(unb64(payload)));if(data.exp<Date.now()||!['user','admin'].includes(data.role))return null;return data.role;}catch{return null;}}
export function cookie(value:string){return 'sayai_session='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800';}
export function clearCookie(){return 'sayai_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';}
export function json(data:unknown,status=200,headers:Record<string,string>={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8',...headers}});}

const COOKIE="noid_clanker_session";
const MAX_AGE=90*24*60*60;
function encode(data){
 let binary="";for(const byte of data)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
}
function decode(value){
 if(!/^[A-Za-z0-9_-]+$/.test(value))throw new Error("Invalid encoding");
 const binary=atob(value.replace(/-/g,"+").replace(/_/g,"/"));
 return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
async function hmac(secret,payload){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload)));
}
export function createLoginCode(){
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 return encode(bytes);
}
export async function digestLoginCode(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),byte=>byte.toString(16).padStart(2,"0")).join("");
}
export async function issueSession(secret){
 const payload=encode(new TextEncoder().encode(JSON.stringify({v:1,exp:Date.now()+MAX_AGE*1000})));
 return payload+"."+encode(await hmac(secret,payload));
}
export async function hasSession(request,secret){
 try{
  const cookieHeader=request.headers.get("Cookie")||"";
  const token=cookieHeader.split(";").map(part=>part.trim()).find(part=>part.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
  if(!token)return false;
  const [payload,signature,extra]=token.split(".");
  if(!payload||!signature||extra)return false;
  const data=JSON.parse(new TextDecoder().decode(decode(payload)));
  if(data.v!==1||!Number.isSafeInteger(data.exp)||data.exp<=Date.now())return false;
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  const signatureBytes=decode(signature),payloadBytes=new TextEncoder().encode(payload);
  return await crypto.subtle.verify("HMAC",key,signatureBytes.buffer,payloadBytes.buffer);
 }catch{return false}
}
export function sessionCookie(value){
 return COOKIE+"="+value+"; Domain=.noidshow.com; Path=/api/clanker; Max-Age="+MAX_AGE+"; Secure; HttpOnly; SameSite=Strict";
}
export function clearSessionCookie(){
 return COOKIE+"=; Domain=.noidshow.com; Path=/api/clanker; Max-Age=0; Secure; HttpOnly; SameSite=Strict";
}

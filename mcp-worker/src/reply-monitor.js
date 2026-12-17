const encoder=new TextEncoder();
function decode64url(value){if(typeof value!=="string"||!/^[A-Za-z0-9_-]+$/.test(value))throw Error("Invalid base64url");const raw=atob(value.replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
export function extractReply(value,depth=0){
 if(depth>8||value===null||typeof value!=="object")return null;
 for(const key of ["reply","answer","response"])if(typeof value[key]==="string"&&value[key].trim())return value[key].trim();
 for(const item of Array.isArray(value)?value:Object.values(value)){const found=extractReply(item,depth+1);if(found)return found}
 return null;
}
export function extractSignature(result){
 const meta=result?._meta||result?.structuredContent?._meta||{};
 return meta["askmyclanker/signature"]||meta["noid/signature"]||meta["signature"]||null;
}
async function keyDocument(verification,endpoint){
 if(verification&&typeof verification==="object"&&verification.algorithm==="Ed25519"&&verification.publicKey&&verification.kid&&verification.issuer)return verification;
 const url=verification?.key||verification?.key_url||verification?.public_key_url;
 const candidates=[];
 if(typeof url==="string"){try{candidates.push(new URL(url,endpoint).toString())}catch{}}
 try{const base=new URL(endpoint);candidates.push(new URL(".well-known/key",base.href.endsWith("/")?base.href:base.href+"/").toString())}catch{}
 for(const candidate of candidates){try{const r=await fetch(candidate,{headers:{Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(5000)});if(r.ok){const d=await r.json();if(d?.algorithm==="Ed25519"&&d.publicKey&&d.kid&&d.issuer)return d}}catch{}}
 return null;
}
export async function verifyReplySignature(result,verification,endpoint){
 const proof=extractSignature(result);
 if(!proof)return "missing";
 if(proof.algorithm!=="Ed25519"||typeof proof.payload!=="string"||typeof proof.signature!=="string"||typeof proof.kid!=="string")return "unsupported";
 const doc=await keyDocument(verification,endpoint);
 if(!doc)return "missing";
 try{
  if(doc.algorithm!=="Ed25519"||proof.kid!==doc.kid)return "invalid";
  const payload=JSON.parse(proof.payload);
  if(payload.issuer!==doc.issuer||JSON.stringify(payload.content)!==JSON.stringify(result.content))return "invalid";
  const publicKey=typeof doc.publicKey==="string"?decode64url(doc.publicKey):doc.publicKey;
  const key=await crypto.subtle.importKey(typeof publicKey==="string"?"raw":publicKey instanceof Uint8Array?"raw":"jwk",typeof publicKey==="string"?decode64url(publicKey):publicKey,{name:"Ed25519"},false,["verify"]);
  const signature=decode64url(proof.signature),bytes=encoder.encode(proof.payload);
  const ok=await crypto.subtle.verify("Ed25519",key,Uint8Array.from(signature).buffer,Uint8Array.from(bytes).buffer);
  return ok?"valid":"invalid";
 }catch{return "invalid"}
}
export async function replyDigest(text){
 const bytes=await crypto.subtle.digest("SHA-256",encoder.encode(text));
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
}

export function replyNotificationDecision({verification,baseline=false,previousStatus=null}={}){
 if(previousStatus==="sent")return {notify:false,status:"sent"};
 if(previousStatus==="pending")return {notify:true,status:"pending"};
 if(previousStatus==="unverified")return {notify:false,status:"unverified"};
 if(baseline)return verification==="valid"?{notify:false,status:"sent"}:{notify:false,status:"unverified"};
 return {notify:true,status:"pending"};
}

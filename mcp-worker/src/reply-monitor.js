const encoder=new TextEncoder();
function decode64url(value){if(typeof value!=="string"||!/^[A-Za-z0-9_-]+$/.test(value))throw Error("Invalid base64url");const raw=atob(value.replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
export function extractReply(value,depth=0){
 if(depth>8||value===null||typeof value!=="object")return null;
 for(const key of ["reply","answer","response"])if(typeof value[key]==="string"&&value[key].trim())return value[key].trim();
 for(const item of Array.isArray(value)?value:Object.values(value)){const found=extractReply(item,depth+1);if(found)return found}
 return null;
}
function isSignatureEnvelope(value){
 return !!value&&typeof value==="object"&&value.algorithm==="Ed25519"&&typeof value.payload==="string"&&typeof value.signature==="string"&&typeof value.kid==="string";
}
function findSignatureEnvelope(value,depth=0){
 if(depth>6||value===null||typeof value!=="object")return null;
 if(isSignatureEnvelope(value))return value;
 for(const [key,item] of Object.entries(value)){
  if(key==="text"||key==="content")continue;
  const found=findSignatureEnvelope(item,depth+1);
  if(found)return found;
 }
 return null;
}
function parseContentJson(result){
 const parsed=[];
 for(const item of Array.isArray(result?.content)?result.content:[]){
  if(typeof item?.text!=="string")continue;
  try{const value=JSON.parse(item.text);if(value&&typeof value==="object")parsed.push(value)}catch{}
 }
 return parsed;
}
export function extractSignature(result){
 const roots=[result?._meta,result?.meta,result?.structuredContent?._meta,result?.structuredContent?.meta,result?.structuredContent,...parseContentJson(result)];
 for(const root of roots){
  if(!root||typeof root!=="object")continue;
  for(const key of ["askmyclanker/signature","noid/signature","signature"])if(isSignatureEnvelope(root[key]))return root[key];
  const found=findSignatureEnvelope(root);if(found)return found;
 }
 return null;
}
function keyNames(value){
 return value&&typeof value==="object"?Object.keys(value).filter(k=>k!=="text"&&k!=="content").slice(0,40):[];
}
function keyRecord(doc){
 if(!doc||typeof doc!=="object")return null;
 if(Array.isArray(doc.keys))return doc.keys.find(k=>k&&typeof k==="object")||null;
 return doc;
}
function getKeyDocumentField(doc,names){
 for(const name of names)if(doc?.[name]!==undefined)return doc[name];
 return undefined;
}
async function fetchKeyDocument(verification,endpoint){
 const candidates=[];
 const urls=[verification?.key,verification?.key_url,verification?.public_key_url];
 for(const value of urls){
  if(typeof value!=="string")continue;
  try{const u=new URL(value,endpoint);if(u.protocol==="https:"&&u.origin===new URL(endpoint).origin)candidates.push(u.toString())}catch{}
 }
 try{const base=new URL(endpoint);candidates.push(new URL(".well-known/key",base.href.endsWith("/")?base.href:base.href+"/").toString())}catch{}
 for(const candidate of [...new Set(candidates)]){
  try{
   const r=await fetch(candidate,{headers:{Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(5000)});
   if(!r.ok)continue;
   const doc=await r.json();if(doc&&typeof doc==="object")return doc;
  }catch{}
 }
 return null;
}
function normalizedKey(doc){
 const record=keyRecord(doc);
 if(!record)return null;
 const algorithm=getKeyDocumentField(record,["algorithm","alg"]);
 const publicKey=getKeyDocumentField(record,["publicKey","public_key","public_key_bytes","key"]);
 const jwk=getKeyDocumentField(record,["jwk"]);
 const kid=getKeyDocumentField(record,["kid","keyId","key_id","id"]);
 const issuer=getKeyDocumentField(record,["issuer","iss","url"]);
 return {algorithm,publicKey:publicKey??jwk,kid,issuer};
}
export async function inspectReplySignature(result,verification,endpoint){
 const proof=extractSignature(result);
 const rawKey=await fetchKeyDocument(verification,endpoint);
 const record=keyRecord(rawKey),normalized=normalizedKey(rawKey);
 const contentShapes=(Array.isArray(result?.content)?result.content:[]).map(item=>{
  const parsed=typeof item?.text==="string"?(()=>{try{return JSON.parse(item.text)}catch{return null}})():null;
  return {type:typeof item?.type==="string"?item.type:null,textPresent:typeof item?.text==="string",textLength:typeof item?.text==="string"?item.text.length:null,textJsonFields:keyNames(parsed),textJsonSignatureFields:keyNames(findSignatureEnvelope(parsed))};
 });
 return {
  proofPresent:!!proof,
  proofFields:keyNames(proof),
  resultFields:keyNames(result),
  metaFields:keyNames(result?._meta||result?.meta),
  structuredFields:keyNames(result?.structuredContent),
  structuredMetaFields:keyNames(result?.structuredContent?._meta||result?.structuredContent?.meta),
  contentShapes,
  verificationFields:keyNames(verification),
  advertisedAlgorithm:typeof verification?.algorithm==="string"?verification.algorithm:null,
  advertisedKeyPresent:!!(verification?.publicKey||verification?.public_key),
  advertisedKeyUrlPresent:!!(verification?.key||verification?.key_url||verification?.public_key_url),
  keyDocumentFound:!!rawKey,
  keyDocumentFields:keyNames(rawKey),
  keyRecordFields:keyNames(record),
  keyDocumentAlgorithm:typeof normalized?.algorithm==="string"?normalized.algorithm:null,
  keyIdPresent:typeof normalized?.kid==="string",
  keyIssuerPresent:typeof normalized?.issuer==="string",
  publicKeyPresent:typeof normalized?.publicKey==="string"||!!(normalized?.publicKey&&typeof normalized.publicKey==="object"),
  publicKeyType:typeof normalized?.publicKey
 };
}
async function keyDocument(verification,endpoint){
 if(verification&&typeof verification==="object"&&verification.algorithm==="Ed25519"&&(verification.publicKey||verification.public_key)&&verification.kid&&verification.issuer)return verification;
 return normalizedKey(await fetchKeyDocument(verification,endpoint));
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
  const publicKey=doc.publicKey;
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

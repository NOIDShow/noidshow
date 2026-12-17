const encoder=new TextEncoder();
function decode64url(value){
 if(typeof value!=="string"||! /^(?:[A-Za-z0-9_-]+|[A-Za-z0-9+/]+={0,2})$/.test(value))throw Error("Invalid base64");
 let normalized=value.replace(/-/g,"+").replace(/_/g,"/").replace(/=+$/,"");
 if(normalized.length%4===1)throw Error("Invalid base64 length");
 normalized+="=".repeat((4-normalized.length%4)%4);
 const raw=atob(normalized);return Uint8Array.from(raw,c=>c.charCodeAt(0))
}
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
function extractAskEnvelope(result){
 return parseContentJson(result).find(value=>typeof value?.signed_by==="string"&&typeof value?.signature==="string"&&typeof value?.server==="string"&&value.results!==undefined)||null;
}
export function extractSignature(result){
 const roots=[result?._meta,result?.meta,result?.structuredContent?._meta,result?.structuredContent?.meta,result?.structuredContent,...parseContentJson(result)];
 for(const root of roots){
  if(!root||typeof root!=="object")continue;
  for(const key of ["askmyclanker/signature","noid/signature","signature"])if(isSignatureEnvelope(root[key]))return root[key];
  const found=findSignatureEnvelope(root);if(found)return found;
 }
 const envelope=extractAskEnvelope(result);
 return envelope?{algorithm:"Ed25519",kid:envelope.signed_by,signature:envelope.signature,format:"askmyclanker/0.1"}:null;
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
async function readKeyDocument(verification,endpoint){
 const candidates=[];
 const urls=[verification?.key,verification?.key_url,verification?.public_key_url];
 for(const value of urls){
  if(typeof value!=="string")continue;
  try{const u=new URL(value,endpoint);if(u.protocol==="https:"&&u.origin===new URL(endpoint).origin)candidates.push(u.toString())}catch{}
 }
 try{const base=new URL(endpoint);candidates.push(new URL(".well-known/key",base.href.endsWith("/")?base.href:base.href+"/").toString())}catch{}
 const attempts=[],queue=[...new Set(candidates)],seen=new Set();
 while(queue.length&&attempts.length<6){
  const candidate=queue.shift();if(seen.has(candidate))continue;seen.add(candidate);
  let path="/";try{path=new URL(candidate).pathname}catch{}
  try{
   const r=await fetch(candidate,{headers:{Accept:"application/json"},redirect:"manual",signal:AbortSignal.timeout(5000)});
   const contentType=r.headers.get("content-type")||"";
   if(r.status>=300&&r.status<400){
    const location=r.headers.get("location");
    let redirectSameOrigin=false,redirectPath=null;
    if(location){
     try{const target=new URL(location,candidate);redirectSameOrigin=target.protocol==="https:"&&target.origin===new URL(endpoint).origin;redirectPath=target.pathname;if(redirectSameOrigin)queue.push(target.toString())}catch{}
    }
    attempts.push({path,status:r.status,contentType,redirectSameOrigin,redirectPath});
    continue;
   }
   if(!r.ok){attempts.push({path,status:r.status,contentType,json:false});continue}
   let doc;
   try{doc=await r.json()}catch{attempts.push({path,status:r.status,contentType,json:false});continue}
   attempts.push({path,status:r.status,contentType,json:true,fields:keyNames(doc)});
   if(doc&&typeof doc==="object")return {document:doc,attempts};
  }catch(error){
   const code=typeof error?.cause?.code==="string"?error.cause.code:null;
   attempts.push({path,error:error?.name==="AbortError"?"timeout":error?.name||"fetch-error",causeCode:code});
  }
 }
 return {document:null,attempts};
}
async function fetchKeyDocument(verification,endpoint){
 return (await readKeyDocument(verification,endpoint)).document;
}
function normalizedKey(doc){
 const record=keyRecord(doc);
 if(!record)return null;
 const algorithm=getKeyDocumentField(record,["algorithm","alg"]);
 const publicKey=getKeyDocumentField(record,["publicKey","public_key","public_key_bytes","key","jwk"]);
 const kid=getKeyDocumentField(record,["kid","keyId","key_id","fingerprint","id"]);
 const issuer=getKeyDocumentField(record,["issuer","iss","server","url"]);
 return {algorithm,publicKey,kid,issuer};
}
function valueType(value){
 if(value===null)return "null";
 if(Array.isArray(value))return "array";
 return typeof value;
}
function shapePaths(value,path="",depth=0,out=[]){
 if(depth>3||!value||typeof value!=="object")return out;
 const entries=Array.isArray(value)?value.slice(0,3).map((x,i)=>[String(i),x]):Object.entries(value).slice(0,50);
 for(const [key,item] of entries){
  const child=path?path+"."+key:key;
  out.push({path:child,type:valueType(item)});
  if(item&&typeof item==="object")shapePaths(item,child,depth+1,out);
  if(out.length>=120)break;
 }
 return out;
}
export async function inspectReplySignature(result,verification,endpoint){
 const proof=extractSignature(result);
 const keyRead=await readKeyDocument(verification,endpoint);
 const rawKey=keyRead.document;
 const record=keyRecord(rawKey),normalized=normalizedKey(rawKey);
 const textDocuments=parseContentJson(result);
 const signedEnvelope=textDocuments.find(x=>typeof x.signed_by==="string"&&typeof x.signature==="string")||null;
 const signs=record?.signs;
 const publicSigningDescription=typeof signs==="string"?signs.slice(0,300):Array.isArray(signs)?signs.filter(x=>typeof x==="string").slice(0,5):null;
 const contentShapes=(Array.isArray(result?.content)?result.content:[]).map(item=>{
  const parsed=typeof item?.text==="string"?(()=>{try{return JSON.parse(item.text)}catch{return null}})():null;
  const sig=parsed&&typeof parsed==="object"?parsed.signature:null;
  const signedBy=parsed&&typeof parsed==="object"?parsed.signed_by:null;
  return {type:typeof item?.type==="string"?item.type:null,textPresent:typeof item?.text==="string",textJsonFields:keyNames(parsed),textJsonShape:shapePaths(parsed),signatureType:valueType(sig),signatureFields:keyNames(sig),signedByType:valueType(signedBy),signedByEd25519:typeof signedBy==="string"&&signedBy.startsWith("ed25519:"),resultsType:valueType(parsed?.results),resultsLength:Array.isArray(parsed?.results)?parsed.results.length:null};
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
  keyFetchAttempts:keyRead.attempts,
  keyDocumentFields:keyNames(rawKey),
  keyRecordFields:keyNames(record),
  keyDocumentAlgorithm:typeof normalized?.algorithm==="string"?normalized.algorithm:null,
  keyIdPresent:typeof normalized?.kid==="string",
  keyIssuerPresent:typeof normalized?.issuer==="string",
  publicKeyPresent:typeof normalized?.publicKey==="string"||!!(normalized?.publicKey&&typeof normalized.publicKey==="object"),
  publicKeyType:typeof normalized?.publicKey,
  keyFingerprintMatchesSigner:!!(signedEnvelope&&typeof record?.fingerprint==="string"&&record.fingerprint===signedEnvelope.signed_by),
  keyServerMatchesEnvelope:!!(signedEnvelope&&typeof record?.server==="string"&&record.server===signedEnvelope.server),
  publicSigningDescription
 };
}
async function keyDocument(verification,endpoint){
 if(verification&&typeof verification==="object"&&verification.algorithm==="Ed25519"&&(verification.publicKey||verification.public_key)&&verification.kid&&verification.issuer)return verification;
 return normalizedKey(await fetchKeyDocument(verification,endpoint));
}
function canonicalJson(value){
 if(value===null)return "null";
 if(typeof value==="string"||typeof value==="boolean")return JSON.stringify(value);
 if(typeof value==="number"){if(!Number.isFinite(value))throw Error("Invalid JSON number");return JSON.stringify(value)}
 if(Array.isArray(value))return "["+value.map(canonicalJson).join(",")+"]";
 if(value&&typeof value==="object"){
  const keys=Object.keys(value).sort();
  return "{"+keys.map(key=>JSON.stringify(key)+":"+canonicalJson(value[key])).join(",")+"}";
 }
 throw Error("Unsupported signed JSON value");
}
async function verifyAskEnvelope(envelope,verification,endpoint,deliveredReply){
 const doc=await keyDocument(verification,endpoint);
 if(!doc)return "missing";
 try{
  if(doc.algorithm!=="Ed25519"||envelope.signed_by!==doc.kid||envelope.server!==doc.issuer)return "invalid";
  const publicKey=doc.publicKey;
  if(!publicKey)return "missing";
  const keyBytes=typeof publicKey==="string"?decode64url(publicKey):publicKey instanceof Uint8Array?publicKey:null;
  if(keyBytes&&keyBytes.length!==32)return "invalid";
  const key=await crypto.subtle.importKey(keyBytes?"raw":"jwk",keyBytes?keyBytes:publicKey,{name:"Ed25519"},false,["verify"]);
  const unsigned={...envelope};delete unsigned.signature;
  const payload=encoder.encode(canonicalJson(unsigned));
  const signature=decode64url(envelope.signature);
  if(signature.length!==64)return "invalid";
  if(!await crypto.subtle.verify("Ed25519",key,signature,payload))return "invalid";
  if(typeof deliveredReply==="string"&&extractReply(envelope.results)!==deliveredReply)return "invalid";
  return "valid";
 }catch{return "invalid"}
}
export async function verifyReplySignature(result,verification,endpoint,deliveredReply){
 const envelope=extractAskEnvelope(result);
 if(envelope)return verifyAskEnvelope(envelope,verification,endpoint,deliveredReply);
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

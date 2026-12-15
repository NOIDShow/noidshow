const encoder=new TextEncoder();
function decode64url(s){
 if(typeof s!=="string"||!/^[A-Za-z0-9_-]+$/.test(s))throw Error("Invalid base64url");
 const raw=atob(s.replace(/-/g,"+").replace(/_/g,"/"));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
export async function verifyBytes(publicKey,signature,bytes){
 try{
  const format=publicKey instanceof Uint8Array?"raw":"jwk";
  const key=await crypto.subtle.importKey(format,publicKey,{name:"Ed25519"},false,["verify"]);
  return await crypto.subtle.verify("Ed25519",key,signature,bytes);
 }catch{return false}
}
export async function verifyEnvelope(result,keyDocument,expectedIssuer="https://mcp.noidshow.com"){
 try{
  const proof=result?._meta?.["noid/signature"];
  if(!proof||proof.algorithm!=="Ed25519"||keyDocument?.algorithm!=="Ed25519"||
     proof.kid!==keyDocument.kid||keyDocument.issuer!==expectedIssuer)return false;
  const payload=JSON.parse(proof.payload);
  if(payload.issuer!==expectedIssuer||JSON.stringify(payload.content)!==JSON.stringify(result.content))return false;
  return await verifyBytes(keyDocument.publicKey,decode64url(proof.signature),encoder.encode(proof.payload));
 }catch{return false}
}

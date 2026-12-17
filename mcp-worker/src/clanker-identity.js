import {extractToolData,findString} from "./clanker-outbox.js";
export const identityStore=(inbox,action,data={})=>inbox.fetch("https://internal/identity/"+action,{method:"POST",body:JSON.stringify(data)}).then(r=>r.json());
export function personId(data){
 if(!data||typeof data!=="object")return null;
 return findString(data,["person_id","personId","user_id","userId"]) ||
  (typeof data.person?.id==="string"?data.person.id:null) ||
  (typeof data.user?.id==="string"?data.user.id:null);
}
export function authenticatedArgs(args,identity,{sender=false}={}){
 const clean={...args};delete clean.key;delete clean.sender_token;
 if(identity?.key)clean.key=identity.key;
 if(sender&&identity?.sender_token)clean.sender_token=identity.sender_token;
 return clean;
}
export async function verifyIdentity(connect,target,identity){
 if(!identity?.key)throw Error("No paired key");
 const ids=[];
 for(let n=0;n<2;n++){
  const c=await connect(target);
  try{
   if(!c.tools.some(t=>t.name==="whoami"))throw Error("Remote whoami unavailable");
   const r=await c.callTool("whoami",{key:identity.key});
   if(r.isError)throw Error("Remote identity rejected");
   const id=personId(extractToolData(r));
   if(!id)throw Error("Remote person identifier unavailable");
   ids.push(id);
  }finally{c.close()}
 }
 if(ids[0]!==ids[1]||(identity.person_id&&identity.person_id!==ids[0]))throw Error("Remote identity mismatch");
 return ids[0];
}
export async function redeemIdentity(connect,inbox,target,code,name,{retryUncertain=false}={}){
 if(!code)throw Error("Pairing code secret is unavailable");
 const claim=await identityStore(inbox,retryUncertain?"retry-claim":"claim",{target});
 if(!claim.claimed)throw Error("Pairing already exists or requires review");
 let c;
 try{
  c=await connect(target);
  const pair=c.tools.find(t=>t.name==="pair");
  if(!pair?.inputSchema?.properties?.code||!pair.inputSchema.properties.name)throw Error("Remote pairing schema unsupported");
  const r=await c.callTool("pair",{code,name});
  if(r.isError)throw Error("Pairing rejected");
  const key=findString(extractToolData(r),["key"]);
  if(!key)throw Error("Pairing returned no key");
  // Persist the one-time key before attempting any further network call.
  await identityStore(inbox,"save",{target,key});
 }catch{
  await identityStore(inbox,"uncertain",{target});
  throw Error("Pairing outcome requires review; do not retry automatically");
 }finally{c?.close()}
 const identity=await identityStore(inbox,"get",{target});
 const id=await verifyIdentity(connect,target,identity);
 await identityStore(inbox,"save",{target,person_id:id,verified:true});
 return {paired:true,verified:true};
}

import test from "node:test";
import assert from "node:assert/strict";
import {extractReply,extractSignature,replyDigest,verifyReplySignature,replyNotificationDecision,inspectReplySignature} from "../src/reply-monitor.js";
test("extracts only explicit reply fields",()=>{
 assert.equal(extractReply({content:[{text:JSON.stringify({status:"answered",reply:"Hello."})}]}),null);
 assert.equal(extractReply({structuredContent:{answer:"This is the reply."}}),"This is the reply.");
});
test("detects absent signature without treating the reply as verified",async()=>{
 assert.equal(extractSignature({content:[{type:"text",text:"private test"}]}),null);
 assert.equal(await verifyReplySignature({content:[{type:"text",text:"private test"}]},null,"https://askmyclanker.com/adam"),"missing");
});
test("deduplicates text by stable digest",async()=>{
 const a=await replyDigest("private fixture");
 const b=await replyDigest("private fixture");
 const c=await replyDigest("changed fixture");
 assert.equal(a,b);assert.notEqual(a,c);
});

test("new replies alert with their signature status and deduplicate",()=>{
 for(const verification of ["valid","missing","invalid","unsupported"]){
  assert.deepEqual(replyNotificationDecision({verification}),{notify:true,status:"pending"});
 }
 assert.deepEqual(replyNotificationDecision({verification:"valid",baseline:true}),{notify:false,status:"sent"});
 assert.deepEqual(replyNotificationDecision({verification:"missing",baseline:true}),{notify:false,status:"unverified"});
 assert.deepEqual(replyNotificationDecision({verification:"valid",previousStatus:"pending"}),{notify:true,status:"pending"});
 assert.deepEqual(replyNotificationDecision({verification:"missing",previousStatus:"pending"}),{notify:true,status:"pending"});
 assert.deepEqual(replyNotificationDecision({verification:"valid",previousStatus:"sent"}),{notify:false,status:"sent"});
 assert.deepEqual(replyNotificationDecision({verification:"missing",previousStatus:"sent"}),{notify:false,status:"sent"});
 assert.deepEqual(replyNotificationDecision({verification:"valid",previousStatus:"unverified"}),{notify:false,status:"unverified"});
});

test("finds signed envelopes nested in MCP metadata without reading text content",async()=>{
 const proof={algorithm:"Ed25519",kid:"fixture-key",payload:"{}",signature:"AA"};
 const result={content:[{type:"text",text:"private reply body"}],_meta:{"askmyclanker/result":{signed:proof}}};
 assert.deepEqual(extractSignature(result),proof);
 const shape=await inspectReplySignature(result,{algorithm:"Ed25519",key:"https://example.test/key"},"https://askmyclanker.com/adam");
 assert.equal(shape.proofPresent,true);
 assert.deepEqual(shape.proofFields,["algorithm","kid","payload","signature"]);
 assert.deepEqual(shape.metaFields,["askmyclanker/result"]);
});

test("finds an Ed25519 envelope serialized in MCP text content without exposing it",()=>{
 const proof={algorithm:"Ed25519",kid:"fixture-key",payload:"{\\\"content\\\":[]} ",signature:"AA"};
 const result={content:[{type:"text",text:JSON.stringify({signature:proof})}],isError:false};
 assert.deepEqual(extractSignature(result),proof);
});
test("shape diagnostics inspect JSON text fields without returning text",async()=>{
 const result={content:[{type:"text",text:JSON.stringify({reply:"private fixture",signature:{algorithm:"Ed25519",kid:"fixture-key",payload:"{}",signature:"AA"}})}]};
 const shape=await inspectReplySignature(result,null,"https://askmyclanker.com/adam");
 assert.equal(shape.contentShapes[0].textPresent,true);
 assert(shape.contentShapes[0].textJsonFields.includes("signature"));
 assert.deepEqual(shape.contentShapes[0].signatureFields,["algorithm","kid","payload","signature"]);
 assert.equal(JSON.stringify(shape).includes("private fixture"),false);
});

test("verifies Adam canonical Ed25519 response envelopes and binds the delivered reply",async()=>{
 const pair=await crypto.subtle.generateKey({name:"Ed25519"},true,["sign","verify"]);
 const server="https://askmyclanker.com/adam",signedBy="ed25519:test-key";
 const envelope={spec:"askmyclanker/0.1",server,request_id:"fixture-request",issued_to:"fixture-client",issued_at:"2026-01-01T00:00:00Z",expires:"2026-01-01T00:05:00Z",licence:"fixture licence",results:{reply:"fixture reply"},hints:[],signed_by:signedBy};
 const canonical=value=>value===null?"null":typeof value==="string"||typeof value==="boolean"?JSON.stringify(value):typeof value==="number"?JSON.stringify(value):Array.isArray(value)?"["+value.map(canonical).join(",")+"]":"{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
 const bytes=new TextEncoder().encode(canonical(envelope));
 const rawSignature=new Uint8Array(await crypto.subtle.sign("Ed25519",pair.privateKey,bytes));
 const b64url=bytes=>btoa(String.fromCharCode(...bytes)).split("+").join("-").split("/").join("_").replace(/=+$/,"");
 const rawKey=new Uint8Array(await crypto.subtle.exportKey("raw",pair.publicKey));
 const response={content:[{type:"text",text:JSON.stringify({...envelope,signature:b64url(rawSignature)})}]};
 const keyDocument={alg:"Ed25519",fingerprint:signedBy,server,public_key:b64url(rawKey),signs:"canonical JSON (sorted keys, no spaces) of each response envelope without 'signature'"};
 const originalFetch=globalThis.fetch;
 let fetchedKeyPath=null;
 globalThis.fetch=async(url)=>{fetchedKeyPath=new URL(String(url)).pathname;return new Response(JSON.stringify(keyDocument),{status:200,headers:{"Content-Type":"application/json"}})};
 try{
  assert.equal(await verifyReplySignature(response,null,server,"fixture reply"),"valid");
  assert.equal(fetchedKeyPath,"/adam/.well-known/key");
  assert.equal(await verifyReplySignature(response,null,server,"changed reply"),"invalid");
  const tampered={content:[{type:"text",text:JSON.stringify({...envelope,results:{reply:"changed reply"},signature:b64url(rawSignature)})}]};
  assert.equal(await verifyReplySignature(tampered,null,server,"changed reply"),"invalid");
 }finally{globalThis.fetch=originalFetch}
});

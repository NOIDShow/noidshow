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
 assert.deepEqual(shape.contentShapes[0].textJsonSignatureFields,["algorithm","kid","payload","signature"]);
 assert.equal(JSON.stringify(shape).includes("private fixture"),false);
});

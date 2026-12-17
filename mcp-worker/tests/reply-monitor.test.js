import test from "node:test";
import assert from "node:assert/strict";
import {extractReply,extractSignature,replyDigest,verifyReplySignature,replyNotificationDecision} from "../src/reply-monitor.js";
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

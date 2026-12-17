import test from "node:test";
import assert from "node:assert/strict";
import {extractReply,extractSignature,replyDigest,verifyReplySignature} from "../src/reply-monitor.js";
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

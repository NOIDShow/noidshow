import test from "node:test";
import assert from "node:assert/strict";
import {verifyBytes,verifyEnvelope} from "../src/signature-verify.js";
const hex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
test("RFC 8032 public vector",async()=>{
 const key=hex("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a");
 const sig=hex("e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b");
 assert.equal(await verifyBytes(key,sig,new Uint8Array()),true);
 assert.equal(await verifyBytes(key,sig,new Uint8Array([1])),false);
});
test("inline envelope binds delivered content",async()=>{
 const kp=await crypto.subtle.generateKey({name:"Ed25519"},true,["sign","verify"]);
 const issuer="https://mcp.noidshow.com",content=[{type:"text",text:"hello"}];
 const payload=JSON.stringify({issuer,tool:"show_info",content});
 const bytes=new Uint8Array(await crypto.subtle.sign("Ed25519",kp.privateKey,new TextEncoder().encode(payload)));
 const signature=btoa(String.fromCharCode(...bytes)).split("+").join("-").split("/").join("_").replace(/=+$/,"");
 const result={content,_meta:{"noid/signature":{algorithm:"Ed25519",kid:"test",payload,signature}}};
 const doc={issuer,algorithm:"Ed25519",kid:"test",publicKey:await crypto.subtle.exportKey("jwk",kp.publicKey)};
 assert.equal(await verifyEnvelope(result,doc),true);
 assert.equal(await verifyEnvelope({...result,content:[{type:"text",text:"changed"}]},doc),false);
 assert.equal(await verifyEnvelope(result,{...doc,kid:"wrong"}),false);
});

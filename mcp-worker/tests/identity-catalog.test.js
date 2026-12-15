import test from "node:test";
import assert from "node:assert/strict";
import {authenticatedArgs,verifyIdentity,redeemIdentity} from "../src/clanker-identity.js";
import {browseCatalog,collectionInfo,paginateWords} from "../src/catalog.js";
test("credentials are injected server-side only",()=>{
 assert.deepEqual(authenticatedArgs({body:"hi",key:"untrusted",sender_token:"untrusted"},{key:"stored",sender_token:"stored-token"},{sender:true}),{body:"hi",key:"stored",sender_token:"stored-token"});
});
test("identity survives separate sessions without sending",async()=>{
 let calls=0;
 const connect=async()=>({tools:[{name:"whoami"}],callTool:async(n,a)=>{assert.equal(n,"whoami");assert.equal(a.key,"stored");calls++;return {content:[{text:'{"person_id":"person-1"}'}]}},close(){}});
 assert.equal(await verifyIdentity(connect,"adam",{key:"stored",person_id:"person-1"}),"person-1");assert.equal(calls,2);
 await assert.rejects(()=>verifyIdentity(connect,"adam",{key:"stored",person_id:"other"}),/mismatch/);
});
test("no code cannot initiate pairing",async()=>{await assert.rejects(()=>redeemIdentity(()=>{throw Error()},null,"adam","","NO ID"),/unavailable/)});
test("catalog pagination and collection",()=>{
 const rows=[1,2,3].map(n=>({id:String(n),title:"Episode "+n,published:"2026-01-01",url:"https://example.org/"+n,notes:"sample",transcripts:[]}));
 const first=browseCatalog(rows,{limit:2});assert.equal(first.items.length,2);
 assert.equal(browseCatalog(rows,{cursor:first.next_cursor}).items[0].id,"3");
 assert.equal(collectionInfo(rows).collections[0].count,3);
 assert.equal(browseCatalog(rows,{collection:"missing"}).items.length,0);
 assert.throws(()=>browseCatalog(rows,{cursor:"invalid"}));
 assert.equal(paginateWords("hello world").text,"hello world");
});

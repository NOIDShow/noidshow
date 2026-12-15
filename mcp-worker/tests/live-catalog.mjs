import assert from "node:assert/strict";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StreamableHTTPClientTransport} from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import {verifyEnvelope} from "../src/signature-verify.js";
const client=new Client({name:"noid-generic-catalog-test",version:"1.0.0"});
try{
 await client.connect(new StreamableHTTPClientTransport(new URL("https://mcp.noidshow.com/mcp")));
 const tools=await client.listTools();
 for(const name of ["catalog","collections","get_item","latest_episodes","get_episode"])assert(tools.tools.some(t=>t.name===name));
 const keys=await (await fetch("https://mcp.noidshow.com/.well-known/key")).json();
 async function call(name,args={}){
  const r=await client.callTool({name,arguments:args});
  assert(!r.isError,"Tool failed: "+name);
  assert(await verifyEnvelope(r,keys),"Signature failed: "+name);
  return JSON.parse(r.content[0].text);
 }
 const sample=await client.callTool({name:"collections",arguments:{}});
 assert(await verifyEnvelope(sample,keys),"Original signature failed");
 const altered=structuredClone(sample);altered.content[0].text+=" tampered";
 assert.equal(await verifyEnvelope(altered,keys),false,"Tampered content accepted");
 const collections=await call("collections");
 assert(collections.collections.length>0);
 const page=await call("catalog",{limit:1});
 assert(page.items.length>0);
 const item=await call("get_item",{item_id:page.items[0].item_id});
 assert.equal(item.title,page.items[0].title);
 const original=await call("get_episode",{id:item.id});
 assert.equal(original.title,item.title);
 console.log("LIVE_GENERIC_CATALOG_AND_SIGNATURES_PASS");
}finally{await client.close()}

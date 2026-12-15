import test from "node:test";
import assert from "node:assert/strict";
import {directoryContainsNoId,checkDirectory} from "../src/directory.js";
test("directory requires the exact canonical NO ID endpoint",()=>{
 assert.equal(directoryContainsNoId({servers:[{url:"https://mcp.noidshow.com/mcp"}]}),true);
 assert.equal(directoryContainsNoId({servers:[{url:"https://evil.example/mcp.noidshow.com/mcp"}]}),false);
 assert.throws(()=>directoryContainsNoId({}));
});
test("directory failures are reported",async()=>{await assert.rejects(()=>checkDirectory(async()=>new Response("",{status:503})),/503/)});

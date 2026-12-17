import test from "node:test";
import assert from "node:assert/strict";
import {createLoginCode,digestLoginCode} from "../src/admin-auth.js";

test("login codes are unguessable URL-safe values",()=>{
 const a=createLoginCode(),b=createLoginCode();
 assert.match(a,/^[A-Za-z0-9_-]{43}$/);
 assert.notEqual(a,b);
});

test("login code digests are stable SHA-256 hex",async()=>{
 assert.equal(await digestLoginCode("abc"),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

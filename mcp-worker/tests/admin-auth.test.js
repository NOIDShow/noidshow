import test from "node:test";
import assert from "node:assert/strict";
import {createLoginCode,digestLoginCode,hasSession,issueSession,sessionCookie,clearSessionCookie} from "../src/admin-auth.js";

test("login codes are unguessable URL-safe values",()=>{
 const a=createLoginCode(),b=createLoginCode();
 assert.match(a,/^[A-Za-z0-9_-]{43}$/);
 assert.notEqual(a,b);
});

test("login code digests are stable SHA-256 hex",async()=>{
 assert.equal(await digestLoginCode("abc"),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("private sessions are signed, scoped to the console path and revocable",async()=>{
 const secret="existing-worker-admin-secret-for-tests";
 const token=await issueSession(secret);
 const request=new Request("https://producers.noidshow.com/api/clanker/outbox",{headers:{Cookie:"noid_clanker_session="+token}});
 assert.equal(await hasSession(request,secret),true);
 assert.equal(await hasSession(request,secret+"-wrong"),false);
 assert.match(sessionCookie(token),/Domain=\.noidshow\.com; Path=\/api\/clanker;.*HttpOnly; SameSite=Strict/);
 assert.match(clearSessionCookie(),/Max-Age=0/);
});

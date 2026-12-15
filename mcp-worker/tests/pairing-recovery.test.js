import test from "node:test";
import assert from "node:assert/strict";
import {pairingCandidates} from "../src/pairing-recovery.js";
test("only explicitly labelled codes are recovered",()=>{
 assert.deepEqual(pairingCandidates(["pairing code: ABC-12345","pairing code: ABC-12345"]),["ABC-12345"]);
 assert.deepEqual(pairingCandidates(["a code was issued on December 12","pairing code expires on December 26"]),[]);
 assert.equal(pairingCandidates(["pairing code: A123456","pairing code is B123456"]).length,2);
});

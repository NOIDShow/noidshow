# Clanker interoperability

## Production verification

The [Worker deployment and live tests](https://github.com/NOIDShow/noidshow/actions/runs/49477908750) passed on December 14, 2026 Pacific time. The tests exercised the deployed MCP endpoint, generic catalog and content retrieval, Ed25519 verification and changed-content rejection, both remote connection probes, authenticated HQ proxy access, and unauthorized outbox and identity access guards. No outbound correspondence was sent by these tests.

The live directory check found no NO ID listing. The [authoritative directory](https://askmyclanker.com/.well-known/mcp.json) is manually maintained. The Worker checks it every six hours and on authenticated demand.

## Identity

The Worker stores paired keys, person identifiers and sender tokens in its private Durable Object. Pairing is guarded against automatic retries after an uncertain result. The verification operation opens two fresh MCP sessions and compares the remote person identifier. Live state remains unpaired. No unique labelled code was recovered from the stored Adam replies, and no pairing secret was configured. Successful production pairing and identity continuity remain unverified until a valid code is securely provisioned or recovered.

## Compatibility

The Worker supports read-only catalog, collections and item retrieval over the existing episode archive. Existing NO ID tools remain available. Adam advertises `get` with item parts, while Robert advertises `get_item` and exposes permissive schemas for several tools. Remote probes discover each server's actual tools before sending requests. NO ID exposes `get_item` and retains its own episode and transcript tools. Metadata and content availability depend on the publisher feed.

The Worker uses an authenticated outbox with idempotency and explicit approval for sending. Unknown outcomes require review. Replies are retrieved using saved receipts. Pairing is separate from message delivery.

## Signatures and branding

See the [signature specification](https://mcp.noidshow.com/docs/signatures) and [reference verifier](https://mcp.noidshow.com/docs/signature-verify.js). Signatures retain the existing inline UTF-8 payload architecture. The registry manifest is `io.github.NOIDShow/noid` version 1.0.2 and references the permanent NO ID circle artwork. The deployment workflow independently checks the published registry entry and live image.

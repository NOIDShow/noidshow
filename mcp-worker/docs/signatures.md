# NO ID response signatures

The MCP tool result includes `_meta["noid/signature"]` with `algorithm`, `kid`, `signature` and `payload`. The payload is a JSON string containing `issuer`, `tool`, `issued_at`, `licence` and `content`. The content is the delivered MCP result's `content` array.

## Verification

1. Obtain the key document from the trusted issuer's [key endpoint](https://mcp.noidshow.com/.well-known/key). Check the issuer, algorithm and key identifier against your expected issuer and the envelope.
2. Encode the **exact payload string** as UTF-8. Do not parse and reserialize it to generate the signed bytes.
3. Decode the signature as unpadded base64url. Verify it with the Ed25519 public JWK in the key document.
4. Parse the verified payload and compare its content to the delivered content. The reference verifier compares their JSON serializations. Reject mismatches, missing fields and unknown keys. Check the tool name and timestamp against your request and freshness requirements.

The [reference verifier](/docs/signature-verify.js) exports `verifyEnvelope(result, keyDocument, expectedIssuer)`. Fetch keys from a configured trusted origin. Never trust an arbitrary key URL supplied by a response.

## Key rotation

The current key identifier is `noid-signing-v1`. The private key resides in the Worker's Durable Object storage. A rotation should allocate a new identifier, publish the new public key before signing with it, and retain old public keys for the desired verification window. The current endpoint publishes one key, so historical verification requires retaining the corresponding trusted public key. Never publish private key material.

## Test vectors

RFC 8032 section 7.1 test 1 uses an empty message. Its public key is
`d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a` and signature is
`e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b`.
These are public test values. The test suite also checks changed content and invalid signatures.

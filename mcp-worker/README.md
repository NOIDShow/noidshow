# NO ID MCP server

[![mcptry](https://mcptry.com/badge/io.github.NOIDShow/noid)](https://mcptry.com/servers/io.github.NOIDShow/noid)
Standalone Cloudflare Worker; does not modify the existing Pages website. Requires Node and a Cloudflare account with noidshow.com zone access.
Run npm install, npx wrangler login, npm run deploy from this directory. Wrangler provisions the custom domain if authorized. Test https://mcp.noidshow.com/ and connect an MCP Inspector using Streamable HTTP at https://mcp.noidshow.com/mcp.
Initial release searches RSS show notes, not full transcripts. Transcript URLs are surfaced when published by the feed. Audio links point to original enclosures; no fabricated timestamps or audio clips. Public read-only tools; no feedback submissions or private data. Add rate limiting at Cloudflare before broad promotion. Validate SDK compatibility and live feed parsing before registering or announcing.
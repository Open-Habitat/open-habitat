---
created: 2026-12-14
updated: 2026-12-17
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:iprally-client-registration
lane: iprally-login
lane_seq: 1
preparation: ready
closed: 2026-12-17
commits:
- hash: 460fd10abc6c87ee96d24c36d1b53fa3c24e35cd
  summary: register the default IPRally OAuth client
---

# IPRally rejects the default metadata URL as an unknown OAuth client

## Description

IPRally rejects the default Pi URL-based client ID before sign-in. Use the supported dynamic registration path for Habitat-managed IPRally where appropriate. Verify first connection and retry after a refused metadata client, preserve valid grants and explicit settings, keep other providers unchanged. Verify with synthetic OAuth and pinned Pi; distinguish reaching sign-in from licensed end-to-end testing.

## Comments

### 2026-12-14T13:33:37Z · @engineering

IPRally’s [MCP Setup and Administration](https://help.iprally.com/en/articles/16034767-mcp-setup-and-administration) documents Dynamic Client Registration (DCR). Pi and `pi-mcp` 1.10.0 in the pinned runtime support `oauth.clientRegistration: "dcr"`. Habitat sets it on new default IPRally entries and on reconnect for the old default entry when it has no stored tokens. Explicit settings, token-bearing entries, other providers, and the `offline_access` scope are unchanged. Habitat does not migrate or clear the credential file; Pi owns registration, PKCE state and tokens.

The loopback fixture advertised both registration mechanisms. Before the fix, pinned Pi chose its metadata URL again on normal retry after the synthetic `invalid_request` / `Unknown client`. The failed attempt had left a PKCE verifier and state, but no client registration or tokens. With the fix, the same retry path handled a registration refusal without opening a browser, then registered a public client named `pi`, advertised the registered client ID and `http://127.0.0.1:<port>/callback`, reused both after cancellation, rejected wrong state and path, exchanged the correct pasted callback with PKCE, and later refreshed without browser interaction. This exercises the sealed Pi wrapper and real daemon RPC login code against a local provider, not the live IPRally tenant.

The full integrations package and the daemon’s focused integration-route and login-attempt tests passed with `-race`; 8 Chromium tests (IPRally, Trello, Settings experiments) also passed. Field verification is still open: after the candidate is installed, retry from Settings → Integrations → IPRally without removing the connection, confirm the provider accepts the registration and shows licensed sign-in, paste the loopback redirect back into Habitat, and verify a read-only MCP search. No live registration, account, or licensed request was made in this run.

## Resolution

### 2026-12-17T12:45:01Z · @issuectl

Verified the shipped v0.1.19 fix with the focused integrations race suite and pinned Pi against a synthetic provider. See result.md for scope and the remaining live-account check.

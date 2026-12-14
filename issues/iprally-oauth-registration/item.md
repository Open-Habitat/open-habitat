---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: open
priority: normal
provenance: chat
source_ref: chat:iprally-client-registration
lane: iprally-login
lane_seq: 1
preparation: ready
---

# IPRally rejects the default metadata URL as an unknown OAuth client

## Description

IPRally rejects the default Pi URL-based client ID before sign-in. Use the supported dynamic registration path for Habitat-managed IPRally where appropriate. Verify first connection and retry after a refused metadata client, preserve valid grants and explicit settings, keep other providers unchanged. Verify with synthetic OAuth and pinned Pi; distinguish reaching sign-in from licensed end-to-end testing.

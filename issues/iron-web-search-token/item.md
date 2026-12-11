---
created: 2026-12-11
updated: 2026-12-11
type: task
reporter: jari
status: open
priority: normal
lane: secret-egress
lane_seq: 8
blocked_by: ['@iron-remove-egress-slice']
preparation: ready
---

# Web search key behind one iron-proxy with per-person proxy tokens

First key behind ADR 0044's iron-proxy: the web search key.

## Done criteria
- The release ships the pinned upstream iron-proxy unpatched, with its notices, and installs one iron service per installation under a system account that is no person (the gateway's unless qualification shows a reason), private state directory, loopback tunnel listener, its own CA.
- Saving the web search key in Settings (and the agent CLI) writes it to iron's key file through the gateway and reloads iron; no read-back. Habitat generates a random per-person proxy token; iron swaps it for the key only for the search provider's host and only over TLS.
- The managed Pi launcher and Taskfleet worker launcher give the tool the token in its normal key place plus `HTTPS_PROXY` and the iron CA; a web search from a Pi conversation and from a Taskfleet worker works, and the real key is in no environment, file or log the person's account can read.
- Another person's token does not reach this person's key. Removing the key stops searches cleanly.
- Operator docs for install and upgrade; full gate green; an end-to-end test with real Pi under systemd.

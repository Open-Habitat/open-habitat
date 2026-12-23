---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:site-api-discovery-omits-proxy
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
---

# Site API discovery does not name the proxy, so an agent can call the service without the key

## Description

## Steps

1. As the administrator, add a site API service.
2. Ask a fresh agent to find the service as the environment guide says and call it.

## Expected

The discovery reply alone is enough for a working call.

## Observed

In one of three fresh attempts the agent read the placeholder from the discovery reply and called the service directly. The service got the placeholder instead of the key. A service that answers 200 to anything hides the mistake. The reply names the hosts, the header and the placeholder; the proxy address and the CA are only in the long guide.

---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: testing
source_ref: taskfleet:01m9pvac8j75ynfkevam250xrr/baseline:live-model-proxy-in-daemon-tests
originating_run: 01m9pvac8j75ynfkevam250xrr
originating_run_kind: spinoff
lane: test-reliability
preparation: ready
closed: 2026-12-14
commits:
- hash: 7d1b722fefef146b64d1ff390dafdeb924a2e1de
  summary: isolate native credentials from installed proxy readiness
---

# Synthetic credential tests consult the installed model-key proxy

## Description

On a development machine that also runs an Open Habitat installation with the model-key proxy active, two synthetic daemon credential tests fail with HTTP 409 `key_kept_by_proxy` while exercising ordinary local-key writes: `TestAgentCredentialsAndIntegrationRoutes` and `TestPiCredentialsNative`. Neither test supplies a proxy observation of its own. `modelKeyBehindIron` sees the installed service's regular `proxy` and `ca.crt` readiness files through the package's default `ironRunDir`, rather than the test's synthetic home.

Run the two tests with `GOFLAGS='-run=^Test(AgentCredentialsAndIntegrationRoutes|PiCredentialsNative)$' ./scripts/test-focused.sh --area go --go-package ./internal/daemon` under `umask 077` on a host where the proxy publishes those files. This is a fixture isolation failure, not evidence that production wrongly refuses a local key. Point `ironRunDir` at an empty per-test directory in the local-key fixtures, restoring it in cleanup; keep the separate proxy-enabled cases that supply synthetic readiness files.

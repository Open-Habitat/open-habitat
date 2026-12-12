---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: testing
source_ref: taskfleet:01m9nx0akvemfgp97vj7b0cftn/baseline:proxy-token-test-outcomes
originating_run: 01m9nx0akvemfgp97vj7b0cftn
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# Two daemon proxy-token tests assert obsolete outcomes

## Description

Two existing synthetic credential tests fail on unmodified `main`. Reproduce with `GOFLAGS='-run=^TestProxyToken(IsPiKeyWithSuffixAndMovesAKey|ForGoogleKeys)$' ./scripts/test-focused.sh --area go --go-package ./internal/daemon` under `umask 077`.

- `TestProxyTokenIsPiKeyWithSuffixAndMovesAKey` treats a nil error as a write. The helper exits its locked mutation before returning `ProviderConflict`, which the Go method now maps to a typed `conflict` outcome. Check both the reported refusal and that the stored subscription is unchanged.
- `TestProxyTokenForGoogleKeys` expects the generic seed helper to reject a provider with an existing key. It answers `already_present` without writing. Check the installed provider policy through the actual site-key route, and test that the generic helper leaves an existing credential unchanged.

The stale assertions turn the daemon test gate red independent of the folder-link change. The failures do not establish that either test wrote a credential it was supposed to leave alone.

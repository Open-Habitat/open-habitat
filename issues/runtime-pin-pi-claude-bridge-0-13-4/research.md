Verdict: needs-work

**The existing patch silently defeats the upstream 5.6 context fix.** All nine
replacements in `runtime/core/bridge-patch.json` applied exactly once to the
published 0.13.4 in scratch via `scripts/core-runtime-build.py --patch-bridge`.
Calling `resolveClaudeCodeRuntimeModel({id}, {})` before and after patching
showed that both Opus and Sonnet 5.6 advertise 1,000,000 tokens in both cases,
but only the unpatched version sends `[1m]` to Claude Code. The last patch
returns the bare ID before upstream's `MEASURED_ONE_M` check. Worse,
`internal/daemon/pi-device-test/bridge-tools.test.mjs` asserts that bare ID.
A green mechanical bump would not establish the advertised window.

Upstream's `diag/CONTEXT-SIZE.md` (#334) measured 200,000 bare versus 1,000,000
with the suffix on Pro and Max in the bridge child environment, with nonessential
traffic disabled. That used SDK 0.3.321, **not** the product's 0.3.354. Prefer
upstream's suffix, verify the window with the shipped SDK and child settings,
and change the two CLI argument expectations, not saved Pi IDs. Keep the
separate missing-row patch: the lock-verified `@earendil-works/pi-ai` 1.10.0
`dist/providers/data/anthropic.json` has both 5.5 rows but neither 5.6 row.
The resolver probe tested argument selection, not provider entitlement.

## Installability and supply chain

Sources: npm [bridge metadata](https://registry.npmjs.org/pi-claude-bridge)
and [session library metadata](https://registry.npmjs.org/cc-session-io),
their `dist.tarball` contents and [registry keys](https://registry.npmjs.org/-/npm/v1/keys).
Compared upstream `gitHead` ranges `a9a9b3a7..d4d0d217` (bridge) and
`9705f0a3..243db700` (session library), including both `CHANGELOG.md` files.

- At 2026-12-22 16:02 UTC the bridge was npm `latest`, published 15:47 UTC
  (about 15 minutes old); the session library's 0.4.2 was also `latest`,
  published 15:09 UTC. Neither deprecated. Very little field exposure.
  Publisher, maintainers and repository unchanged within each pair. Verified
  SHA-512 integrity and both npm signatures on each of the four tarballs
  against the registry key. No `dist.attestations` on any: registry signatures
  do not prove a build from the stated commits.
- No breaking extension interface or entry point change found. Both packages
  still require Node >=20; core pins 22.24.0 (`runtime/core/artifact-lock.json`).
  Pi AI and coding-agent peers >=1.5.1 are satisfied by 1.10.0. Only dependency
  change: `cc-session-io` ^0.4.1 → ^0.4.2, adding optional attachment fields.
  It has no runtime dependencies. MCP SDK range and Claude Agent SDK pin are
  unchanged. Keep the scoped SDK override in both manifests: upstream still
  requests 0.3.321; login and bridge must share the root 0.3.354.
- Both MIT, unchanged LICENSE files, no bundled npm dependencies or new
  third-party licence payload. The added session JS chunk implements the
  attachment change. No install hooks (its `prepack` builds before publication).
  Existing SDK and platform binary licence terms are unaffected.
- On **linux-amd64 and linux-arm64**, the same two architecture-neutral npm
  downloads replace the old ones. Bridge compressed/unpacked bytes:
  251,278/434,799 → 255,899/449,862; session library:
  22,165/172,074 → 22,736/192,521. Combined +5,192 download and +35,510
  unpacked bytes per target, not a measured core archive delta. No new native
  module, target download or change to the SDK's Linux x64/arm64 selection
  (`runtime/core/package-lock.json`).

## Product effects and optional capabilities

- Upstream `src/{index,session-sync,session-transcript,convert,attachments}.ts`
  now avoids resuming at records Claude Code discards, rebuilds on missing
  anchors, skips unreplayable thinking-only tails that caused repeated 400s,
  retains sibling attachments at cuts and preserves rendered `@file` content.
  Matching history can retain cached context across rebuilds when model,
  prompt and working directory agree. These benefit resumed and forked Pi
  conversations directly. Keep the separate malformed-transcript guard in
  `internal/daemon/process-extension.mjs`: missing anchors are not corrupt JSONL.
- `internal/daemon/pi_device_linux.go` and `runtime/core/agent-bin/pi` load the
  extension for conversations and workers. `internal/daemon/pi_models_helper.mjs`
  selects the subscription default; `background-model.mjs`, `recap_linux.go`
  and `workspace_icon_suggest_linux.go` cover background choices and queries.
  The 5.6 change affects context reporting and compaction as well as requests.
- Optional, **not bump scope**: upstream `README.md` and `src/config.ts` add
  `provider.disableAllHooks` (default false; managed hooks remain) and
  `provider.userSettings` (default true; false also skips user plugins, env
  and `apiKeyHelper`). Native `claude-bridge.json` already supports opt-in
  after upgrade. If browser controls are wanted, expose per-user settings
  through a daemon adapter preserving unrelated native values, explain the
  credential impact for Bedrock/Vertex, and test hook suppression and login
  separately. Do not silently change defaults or enable project settings.

## Bump scope and proof still required

1. Update `package.json` in `runtime/core` and `internal/daemon/pi-device-test`;
   regenerate each `package-lock.json` with `npm install --package-lock-only
   --ignore-scripts`. Review root pins, resolved URLs, integrity and the session
   library update; reject unrelated churn or a nested SDK. Update the exact
   bridge version in `internal/host/release_closure_linux.go` and its
   `release_closure_linux_test.go` fixture. No artifact-lock SHA-256, Rust
   crate/licence record, Go notice, browser lock or optional profile pin moves.
2. Remove only the bare-ID exception after checking the shipped SDK. Preserve
   catalog fallback, telemetry suppression, turn-mode WebSearch/WebFetch gate,
   usage warning forwarding and reset timestamps. Run `bash scripts/prepare-pi-test-deps.sh`
   then `node --test internal/daemon/pi-device-test/*.test.mjs` (especially
   bridge tools, transcript, Claude defaults and models). Check 5.6 argv and
   limits, retained 5.5, restricted turns and Pi tool approval. Run
   `./scripts/test-focused.sh --area go --go-package ./internal/daemon` and
   repeat for `./internal/host`. A fake CLI cannot measure the real window.
3. Build fresh core archives natively per target with `scripts/build-core-runtime.sh
   --target TARGET NEW_ABSOLUTE_DIR`. The builder regenerates licence inventory,
   component/file digests and archive descriptors. Run `OH_CORE_ARTIFACT_DIR=DIR
   go test ./internal/host -run TestReleaseClosureBuiltCore` and verify each
   matching integrations/core pair with `runtime-release manifest` for a new
   `release.json` and SHA-256. See `TESTING.md`, `runtime/core/AGENTS.md`,
   `scripts/core-runtime-build.py` and `docs/operations.md` (Build and verify
   runtime archives). No install, product suite or archive build was run for
   this research against repository revision `a123489ca`.

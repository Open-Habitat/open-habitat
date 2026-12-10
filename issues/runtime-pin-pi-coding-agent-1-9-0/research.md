Verdict: safe-to-bump

# Pi 1.5.2 → 1.9.0 runtime research

Assessed on 2026-12-10. This is the 1.8.0 assessment (`runtime-pin-pi-coding-agent-1-8-0/research.md`, which also covers 1.6.0 and 1.7.0 and whose checklist applies unchanged) extended by the 1.8.0 → 1.9.0 delta. The earlier pin issues for 1.6.0 and 1.8.0 are superseded by this one. It is a recommendation for a mechanical update, not release qualification.

## 1.8.0 → 1.9.0 delta

1.9.0 was published 2026-12-09 21:09 UTC (about 15 hours before this assessment), `latest`, not deprecated, MIT, Node >=22.19.0, the same three maintainers and the same repository as 1.8.0. The tarball's SHA-512 matches the registry integrity value and the SLSA v1 attestation subject (tag `v1.9.0`, `build-binaries.yml` on a GitHub-hosted builder, commit `1a6ac0bd5f43`). `npm ci --ignore-scripts` of the resulting core lock installs 224 packages; `npm audit signatures` verifies 222 registry signatures and 53 attestations. No coding-agent install hook exists in either version.

| Upstream 1.9.0 change | Open Habitat consequence |
| --- | --- |
| **Google AI Ultra plan sign-in** (`/login google-ai-ultra`, provider id `google-ai-ultra`, models Gemini 4 Hydrogen/Neon/Carbon and 3.5 Flash-Lite, `google-interactions` API) | New provider; a browser authorization-code flow with a loopback callback and a pasted-URL fallback, DPoP-bound tokens, sign-in ends after 7 days. Needs product work to be usable (separate unit); the bump alone neither exposes nor breaks it. |
| Codemode `api()` lookup, shorter `codemode` description, `codemode.inlineBudget` default 0 | Changes the model-visible tool text and system prompt for conversations using codemode. No product code reads these strings; the process extension's turn-mode dispatch tests cover the tool path. |
| `/model` labels and rank, `pi.getAllTools()` reports `outputSchema` | Interactive-TUI and extension-API additions. The product's model list is its own projection. |
| llama.cpp ordering, MCP wrapper-process and OAuth callback fixes, `pi update` fix, invalid `keybindings.json` warning, exported `ProviderModelConfig` types | No product consumer. |

The distributed `dist/modes/rpc/rpc-types.d.ts` and `dist/modes/json-event.js` are byte-identical between 1.8.0 and 1.9.0, and so are the bundle's dependency declarations apart from the eight Pi packages moving to 1.9.0. The resolved lock delta from 1.8.0 is limited to `ws` 8.23.1 → 8.23.2 (the rest of the 1.5.2 → 1.9.0 lock delta is the 1.8.0 one: `@google/genai` 2.21.0 → 3.6.1, `openai`, `undici`, `minimatch`, `cross-spawn`, a nested `@aws-sdk/credential-provider-node`, eight Pi packages). Licence families are unchanged.

## What the bump covers

The checklist of the 1.8.0 research was followed:

- exact-version acceptors: `runtime/core/package.json` and lock, `internal/daemon/pi-device-test/package.json` and lock, `internal/host/release_closure_linux.go` and its fixture, `internal/daemon/pi_runtime_linux.go` and its test, and the six helpers (`pi_credentials`, `pi_device`, `pi_models`, `context_detail`, `recap_settings`, `session_name`);
- fixtures that mimic the runtime: `test/vm/product-fixture.py`, `contracts/v1/scenarios.json`, `docs/operations.md`;
- `artifact-lock.json`, `browser-lock.json` and `web/package-lock.json` do not change: Node 22.23.5 satisfies the engine, and Pi is not in those locks;
- `runtime/core/bridge-patch.json` belongs to `pi-claude-bridge` 0.12.0, which does not change.

Native checks run for this bump are recorded in the issue's `result.md`. Runtime archives for both architectures are rebuilt natively by the release conductor (`scripts/build-core-runtime.sh`, once per target), and `TestReleaseClosureBuiltCore` / `scripts/test-real-pi-controller.sh` need those archives; none of that is claimed here.

## Verdict

**Safe to bump mechanically.** Limits: 1.9.0 is a day old and has no field-soak evidence; arm64 execution and complete archive sizes are not measured until the native builds.

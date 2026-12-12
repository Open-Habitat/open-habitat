# Pi 1.10.0 and GPT-6.3 Astra

The bundled ChatGPT catalog now offers GPT-6.3 Astra. No model preference is migrated. Both npm locks change only the eight Pi packages and the root requirement. The runtime guards, release target check and synthetic manifests require 1.10.0.

## Decisions for later review

- Keep `pi-claude-bridge` 0.12.0. Its replay rank table treated `model` as a custom section. Rank it before `cwd`, exactly as Pi builds it, then include the replayed model section in Claude's portable prompt after capture succeeds. The existing resolver and web-tool gate are unchanged. Moving to 0.13.x instead would change preset, resume and context accounting behavior. The builder checks each replacement exactly once.
- Keep the existing model-family UI. The pinned `openai-codex` catalog names the model `GPT-6.3 Astra`; `modelPresentation.ts` also formats the bare or qualified ID that way without metadata, and `models.tsx` supplies Astra's Finnish and English descriptions. No separate picker entry or forced default.
- Keep `runtime-release-v3` and refresh the source digest. `RequireCoreRuntime` checks the target when writing a manifest or installing, not when `verify` authenticates a predecessor.
- Bring the mapped-UID proof forward from Pi 0.85.1 rather than substituting a one-user smoke test. Use the built core's patched modules, three activation sockets and current broker, sign-in, stream and continuation protocols. The previous VM tools image was unavailable and its package pins could not be rebuilt. The networkless controller ran with a local Ubuntu runtime-builder image plus `acl` via `OH_PI_CONTROLLER_IMAGE`; no VM boot is claimed.

## Evidence

- Pinned Node 22.23.5, regenerated fixture lock, `node --test internal/daemon/pi-device-test/*.test.mjs`: 184 passed, none skipped. The bridge cases cover owner execution once, participant denial and web-tool suppression, instructions and model on first dispatch, restart with new project guidance and a changed tool loadout, model switch, and rejection of an uncaptured model edit before dispatch. Turn-mode cases include approval and nested calls. Synthetic ChatGPT OAuth without a model-store override lists Astra, rejects `off` and persists a supported selection.
- `scripts/test-focused.sh --area go` passed for `./internal/daemon` with `TestMCPBuiltRuntimeAgent` enabled; `TestTrustedPiRuntime` also passed as container root via the focused runner's Go exec wrapper. Focused host tests passed for closure (including the built core), platform, executable architecture, npm CPU, older core authentication, agent tools and verification source. Both built integrations OAuth paths passed with the two runtime trees laid out as siblings in one generation.
- `python3 scripts/test-profile-runtime-build.py`: 16 passed. Built linux-amd64 core and integrations. Core: 500,863,000 bytes, expanded 1,280,686,080 bytes, 23,286 entries, SHA-256 `922fb5bd9386cb2124cdedcd859838f8e37287a11a17ecd4262e045bc097a56c`. `runtime-release manifest` and `verify` passed for the complete test closure, manifest SHA-256 `9093f8e8b45af354a088443a5a27416380367742a7adf3ed0fb8244123a1ce20` (not a release artifact).
- `scripts/test-real-pi-controller.sh` passed under three mapped UIDs with synthetic OAuth and model service, native Pi history, replay, restart, cross-user denials and four provider calls. Offline VM fixture checks passed except their optional private-input skips. Focused contracts, generated-file check, project view and diff checks passed.
- Critical independent review (Claude Fable 5.2 finder, GPT-6 Astra verifier) and assessment because prompt capture, tool authorization and release checks are involved. Fixed all three findings: VM manifest, verification-contract scope, and stale runtime text and patch retirement guidance. No remaining findings.

## Limits

Arm64 was not built here; build and verify it on the native release path. No live subscription, real Claude Code service, browser journey, systemd guest or full clean gate was exercised. The Claude fixture drives Pi and the patched bridge with a synthetic Claude executable. Catalog presence is not proof of account entitlement.

# Pi 1.11.0

Both npm locks change only the eight Pi packages, `minimatch` 11.0.9 → 11.0.13 and `@isaacs/nonrecursive-glob-match` 1.1.0 → 1.1.9. The runtime guards, the release closure and the synthetic manifests require 1.11.0. No bridge patch, RPC reader or history reader changed.

## What the real package does differently

The same scripted conversation (plain turn, seven tool calls including an image and a missing tool, rename, statistics, model list, thinking change, compaction, turn after compaction) ran against the real 1.10.0 and 1.11.0 command lines and a synthetic model service.

- The RPC event sequence is identical, and so is the set of session entry fields and types (153 of 153), usage records included. The only event differences are zero-valued partial usage that depends on timing, and catalog values.
- A session written by 1.10.0 continues in 1.11.0: its existing bytes stay unchanged, new entries use the same fields, and compaction works. 1.10.0 also opened the continued session, so a rollback keeps the history. Habitat's history reader reads the 1.10.0, 1.11.0 and continued files and projects the same entries.
- One visible text differs: an image read now names its file (`Read image file pic.png [image/png]`). Nothing in Habitat parses that text.
- Habitat's model helper on both versions: Pi drops `gpt-5`, `gpt-5-mini`, `gpt-5-nano`, `gpt-5-pro`, `o3` and `o3-pro` from OpenAI keys, and `glm-4.7`, `glm-5-turbo`, `glm-5.2`, `glm-5.2-highspeed` and `glm-5.3-highspeed` from the GLM plan. It adds Claude Opus and Sonnet 5.6 for Anthropic keys, Gemini Helium, three OpenAI healthcare variants and some MiniMax and Qwen plan rows. ChatGPT and Claude subscription lists are unchanged. The automatic background model for an Anthropic key moves from Sonnet 5.5 to Sonnet 5.6.

## Decisions for later review

- Lock `@isaacs/nonrecursive-glob-match` at 1.1.9, the version the research inspected, not 1.1.10, published the evening of 22 December. A plain lock refresh takes 1.1.10. The locks were resolved with npm's `--before=2026-12-22T00:00:00Z`.
- Accept Pi's removed model rows and say so in the changelog. Alternative: carry the rows ahead of Pi as the bridge patch does. Upstream retires them, and Habitat's schedule and handoff paths already refuse a model missing from the catalog. A native `--model gpt-5` start can match a newer OpenAI model instead of failing; that is Pi's own fuzzy match.
- Keep the bridge's 5.6 rows. They yield to Pi's rows, and the same table still sets the 1M context for those IDs.
- Refresh the verification source digest and keep `runtime-release-v13`: the version requirement qualifies targets when a manifest is written or installed, not what `verify` accepts.

## Evidence

- Companion tests against the real package (`node --test internal/daemon/pi-device-test/*.test.mjs`) in a clean environment: 200 of 200. Inside a Taskfleet worker, `catch-up` and `wait-reminder` each fail one test with both Pi versions, because the worker's own Taskfleet and process variables reach them.
- `./internal/host`, `./internal/daemon/integrations`, `./internal/nativegitlab` and the contracts check pass on the rebased branch. `./internal/daemon` has one failure, `TestScheduleWillNotSendOnSubstitutedPiModel`, which fails the same way without this change and is filed as `schedule-substitution-test-fixture`.
- `TestPiCredentialsAnthropicAndDeepSeekNative` expected Opus 5.5 as the newest Anthropic model. It now expects 5.6, with 5.5 among the older ones. Pi's own first default for an Anthropic key is still Opus 5.5.
- linux-amd64 core built with `scripts/build-core-runtime.sh`: 413,888,428 bytes, SHA-256 `270c3a0a2e5776a8ea51cea9b0b220fb42275823228b7bdf8307c3a0cd17d62f`. `TestReleaseClosureBuiltCore` and `TestMCPBuiltRuntimeAgent` pass on it, and `TestPiOAuthBuiltRuntime` passes with the new integrations profile. `runtime-release manifest` and `verify` pass for the pair.
- `scripts/test-web-search-iron.sh` with that core: search and model keys for Anthropic, OpenAI and MiniMax reach the provider through iron, for a conversation and a worker.
- `scripts/test-real-pi-controller.sh` passes under three mapped UIDs with the new module archive digest. The VM tools image cannot be built any more (`vm-tools-image-stale-pins`), so the run used a disposable Ubuntu 24.04 image with the needed tools through `OH_PI_CONTROLLER_IMAGE`.

## Limits

Arm64 is built at release. The Pi packages are the same files on both targets, and the arm64 Node archive is pinned by digest and available. No live provider, subscription, browser journey or installed host was used.

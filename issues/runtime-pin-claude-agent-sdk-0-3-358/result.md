# Result: Claude Agent SDK 0.3.358

The subscription bridge and sign-in now use Claude Code 2.1.358 from one SDK; people use the same sign-in flow and settings. Both npm locks retain the scoped bridge override and pin the same SDK and optional packages. The Linux npm tarballs matched the lock's SHA-512 integrity and their executables matched the SDK's manifest; the supplied licences were retained. No product UI or bridge patch changed.

The packaged AMD64 executable printed `2.1.358 (Claude Code)`. In an empty home its status was `loggedIn: false` / `authMethod: none`, and `auth login --claudeai` printed an authorization link on stdout that Habitat's strict reader could accept. The opt-in `TestClaudePinnedLoginPrompt` exercises the adapter against a built core and cancels before any code is entered. No real account signed in. The new AMD64 core was 413,994,394 bytes compressed, up 105,593 bytes from 413,888,801; SHA-256 `9ac44ca66b8873b919611a17a42c2d9674209883e3857451f6f4a0e10e4a6b29`. ARM64 inputs were verified, not built or run; the release needs a native ARM64 `core` rebuild.

Post-rebase focused daemon checks passed, including the packaged sign-in prompt and SDK usage reader. The 49 bridge/Pi fixture tests, focused contract checks, verifier source tripwire and Go closure test against the built core passed. The AMD64 core and integrations also passed the combined manifest writer's closure check.

## Decisions for later review

- Use the assessed 0.3.358, still npm `latest` at qualification. Keep the existing link validation rather than widening it: the actual CLI still prints the accepted short-link shape.
- Keep one SDK for the sign-in and the bridge. Removing the override now would let the bridge load an older nested SDK and use a different CLI.
- Refresh the verifier source golden without retiring `runtime-release-v13`: the exact SDK pin is enforced when qualifying a core, not by `runtime-release verify`, which still checks the closure against the artifact's own npm lock.

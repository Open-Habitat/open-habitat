# Result: Claude Opus and Sonnet 5.6

On December 21, 2026, Anthropic's [Models overview](https://platform.claude.com/docs/en/models/overview) listed `claude-opus-5-6` and `claude-sonnet-5-6`, each with a 1,000,000-token context window and a 128,000-token maximum output. Anthropic's [Claude Code model configuration](https://code.claude.com/docs/en/model-config) requires Claude Code 2.1.354 or later for these models and documents native 1M context for their bare IDs.

The bundled subscription bridge supplies both entries until Pi's catalog does. The core and test locks resolve one copy of Claude Agent SDK 0.3.354 (which ships Claude Code 2.1.354), so login and bridge conversations do not use different executables. The Anthropic API-key catalog is still Pi's own. New Claude sign-ins without a saved default initialize Opus 5.6. Automatic recaps and icons on the Claude subscription route pick Sonnet 5.6 through the existing newest-eligible-model rule. No migration rewrites a saved conversation, default or recap choice. The older 5.5 entries remain selectable by exact ID.

## Verification

- The host Go race suite and focused daemon Go race tests passed, including Claude sign-in, model grouping, native recap fallback and core release closure. All 199 Node device tests passed in a clean fixture environment, including the new default, retained settings, both context and output limits, exact bridge model arguments and the carried tool-approval and usage patches.
- On the integrated branch, the Playwright model picker passed three runs with reply jitter and one browser worker, including selecting Opus 5.5 from the older models without changing the saved default. Contract validation, generation drift and the focused runner tests passed.
- Built the linux-amd64 core and verified its archive and inventory with `TestReleaseClosureBuiltCore`. A loopback-only smoke test sent each new and retained 5.5 ID through the built Pi, bridge, SDK and real Claude Code and verified the ID on the synthetic provider's request. The linux-amd64 product archive also passed `scripts/verify-release.sh`.

This was not a signed-in Anthropic test or a deployment, and it does not qualify account-specific entitlement or an arm64 build. On a delivered build, try a first Claude sign-in with no saved default, confirm the recap reports Sonnet 5.6, and open a conversation already pinned to 5.5.

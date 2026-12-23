# MSAL Node 7.2.5

The integrations profile carries MSAL Node 7.2.5 and MSAL Common 16.18.1. The lock changes only those two packages; the Microsoft MCP server still shares the top-level copy. Azure Identity's nested copy, the scope patch and the adapter are unchanged.

The earlier automatic bump (run `01ma995j6c19694vq8c2h76cbf`) had passed its checks. It stopped because it tried to close this chore as `fixed`, which `issuectl` allows only for bugs, and its question about using `done` timed out. Nothing in MSAL was at fault. This change was made again on current main.

## Evidence

- linux-amd64 integrations profile built with all pins of this round: 195,858,549 bytes, SHA-256 `6d84aa002bb55de896d6ab85eb1ac7924306e150405353bf31abf8c8389688b0`. `scripts/test-integrations-runtime.py` passes, and `runtime-release manifest` and `verify` pass with the matching core.
- `microsoft-native.test.mjs` passes on the built profile's own Node: import, reload, rotation, refusal, guest pin, shared mail and folder operations.
- `TestMicrosoftSingleGrantNativeRuntime` and `TestMicrosoftMCPToolsPinnedServer` pass against the built profile.

## Decisions for later review

- No changelog line: the update tightens checks on authorities and discovery answers that Habitat does not vary, so nobody sees a difference.

## Limits

Arm64 is built at release; the npm packages are the same files on both targets. A token cache written by 7.2.4 was not opened with 7.2.5 here; the research found the Node cache serializer unchanged. Microsoft's own sign-in was not exercised.

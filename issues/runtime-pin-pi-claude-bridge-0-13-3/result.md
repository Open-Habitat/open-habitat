# Result

The bundled bridge now forwards Pi's whole system prompt using Pi's own replay. The Context estimate includes all its sections and does not claim that a person has enabled Claude Code's optional extra preset. The Claude Agent SDK stays at the exact 0.3.321 dependency used by the bridge.

The amd64 core build verified the carried patch. Against pinned Pi, the patched bridge and a synthetic Claude Code child, device tests passed for owner and restricted tool dispatch, WebSearch/WebFetch gating, prompt projection and replay after a model switch, structured warnings and reset timestamps, and transcript handling. Context component tests and runtime manifest verification passed. Repeat the native bridge and archive checks on arm64 at release. No real subscription turn was exercised.

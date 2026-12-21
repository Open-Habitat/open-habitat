---
created: 2026-12-20
updated: 2026-12-21
type: feature
reporter: jari
status: testing
preparation: ready
priority: normal
related: ['@antigravity-conversations']
lane: harness-adapters
---

# Sign in to Antigravity from Settings, not a terminal

## Description


Jari (20.12.2026): signing in to Antigravity must happen in Settings, like the other AI sign-ins, not with `agy acp --login` in a terminal.

Expected: Settings › AI models shows Antigravity (when its experiment is on) with signed-in/signed-out state and a *Sign in* action. The daemon runs the official `agy` sign-in flow under the person's own Unix user and relays only what the person needs to complete it in their browser (the sign-in address and any code), exactly as the existing Claude and Google sign-ins relay theirs; the resulting credentials stay in `agy`'s own store and never pass through Habitat. Sign out and re-sign-in from the same place. The Antigravity conversation's signed-out state links to this setting instead of naming a terminal command.

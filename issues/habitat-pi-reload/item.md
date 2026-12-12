---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: done
priority: normal
related: ['@pi-running-skill-catalog-stale']
preparation: ready
provenance: chat
source_ref: chat:2026-12-12/pi-reload
lane: unlaned
closed: 2026-12-12
---

# Offer Pi's /reload in a Habitat conversation

Maintainer 12.12.2026: Habitat should offer Pi's `/reload` in a conversation. In a terminal Pi has `/reload` (reload keybindings, extensions, skills, prompt templates, themes and context files); in Habitat the browser talks to Pi over RPC, where `/reload` is not an RPC command, so a person who has just written or installed a skill, extension or AGENTS.md change cannot bring it into the open conversation.

Background (`pi-running-skill-catalog-stale`, closed): Pi 1.10's full reload is reachable from an extension command (`ExtensionCommandContext.reload()`); it makes a new skill discoverable and invocable in the same process and session, but recreates the extension runtime, which stops live background jobs (pi-processes) even after the turn has settled.

Next action: offer `/reload` in Habitat's composer, as in the terminal; refuse while a turn runs; when background jobs are live, say they will stop and ask before reloading; after reload the / menu shows the new inventory.

## Acceptance Criteria

- [x] Pi lists and invokes a new skill in the same session after reload.
- [x] The composer refuses a running turn and asks before stopping native jobs. Cancelling leaves the jobs running.
- [x] The daemon revalidates managed trust; the native device checks confirm membership and tool approvals survive reload.

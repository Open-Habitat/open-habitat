# Awaiting a skills-only refresh in Pi

Pi 1.10.0's RPC [`get_commands`](https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/docs/rpc-commands.md#get_commands) reads the loaded inventory; it does not rescan. The terminal's built-in `/reload` is not an RPC command. An RPC extension command can call the documented [`ExtensionCommandContext.reload()`](https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/docs/extensions.md#ctxreload), and this does discover and expand a new skill in the same process and session. But the reload shuts down and recreates the extension runtime. Even at an idle turn boundary, it stops a live background job owned by the bundled `pi-processes` extension. Keeping the session ID is not enough to preserve ongoing work. `resources_discover` runs on startup and during full reload; an extension cannot use the hook to request a skill-only refresh.

## Decisions for later review

- Ask Pi for a skill-only refresh. Do not automatically call full reload (on menu open or after a turn): neither timing protects background work, and the menu read must stay observational. The companion also consumes and clears its launch-only membership record path, so rerunning its factory would not restore that path, even if no job were running. Restarting Pi and resuming its history also loses live work. An extension could scan separately and substitute skill text via its `input` hook, but that would bypass Pi's native catalog and model-facing skill inventory and would need to reproduce its package and trust rules.
- Keep the issue open and preparation pending. No Habitat runtime or browser behavior changes in this round.

## Native evidence

`internal/daemon/pi-device-test/turn-modes.test.mjs` drives the pinned Pi 1.10.0 CLI in RPC mode with a synthetic provider and the real pinned process extension. The probe observes the stale catalog and unexpanded command after writing `SKILL.md`, then calls the supported full reload through a test-only extension. It verifies the new catalog and skill body reaching the provider through the same child and session, and that the background job is gone before invoking the new skill.

The full `turn-modes.test.mjs` file passed (21 tests), along with focused Go coverage of the native list-only catalog and process bridge. No web files changed. Focused self-review and an independent reviewer checked the API conclusion, the invocation control and job cleanup; the probe and draft reflect those checks. Logs: `/var/tmp/agent-keep/pi-running-skill-catalog-stale/`.

## Upstream issue draft (not posted)

**Allow a running RPC session to rescan skills without reloading extensions**

An editor or a Pi agent can install or create a skill while a conversation remains open. The RPC client needs the skill to become both discoverable and invocable in that session without stopping unrelated work.

With `@earendil-works/pi-coding-agent` 1.10.0, start `pi --mode rpc` with a disposable `PI_CODING_AGENT_DIR`. Request `get_commands`, create `skills/mid-conversation/SKILL.md` under that directory (valid `name: mid-conversation` and `description` frontmatter), and request `get_commands` again. The new `skill:mid-conversation` is absent. Repeat with a fresh disposable directory and load an extension at startup that registers a command whose handler awaits `ctx.reload()`. Invoke that command via RPC `prompt` after writing the file. `get_commands` now lists the skill and sending `/skill:mid-conversation` expands its body. However, the reload emits `session_shutdown` with reason `reload`. For example, a running `@aliou/pi-processes` job is killed, even though the foreground turn has already settled.

Could Pi provide a supported skill-only rescan for RPC clients, or refresh the skill inventory natively at a safe boundary? The rescan should keep the existing project trust and skill configuration, update the inventory used by `get_commands`, slash expansion and the system prompt's skill list, and leave the process, session, extensions and live jobs running. If requested while Pi is busy, it should defer or report busy, not interrupt the turn. No change to full `/reload` semantics is needed.

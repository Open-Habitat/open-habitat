# Feasibility: typed image input through Pi custom messages

**Verified at the Pi API boundary.** With the runtime pins in `runtime/core/package-lock.json` (`@earendil-works/pi-coding-agent`, `pi-agent-core`, and `pi-ai` all at `1.5.2`), Pi passed a synthetic `oh-participant-message` to an in-process fake vision provider as a model-input `user` message. The caption and PNG arrived as two typed content blocks in their original order, with the same MIME type and base64 data. No owner prompt, attachment URL, or file path was used.

## Local check

- Used the installed runtime packages, checking all three package versions, and the bundled Node 22.23.5. Created a Pi SDK session with `SessionManager.inMemory()`, in-memory settings, a disposable workspace and home, and a scrubbed environment. Bound the extension API in RPC mode with one inline fixture extension, not the Habitat production extension.
- Registered a local `ModelRuntime` fake with an explicit `['text', 'image']` model and a `streamSimple` callback that takes a snapshot of `context.messages` and returns a fixed text reply. From the idle session, called `pi.sendMessage({ customType: 'oh-participant-message', display: true, content }, { triggerTurn: true })`. The content was a text block (`Fixture participant: one pixel.`) and an `{ type: 'image', mimeType: 'image/png', data }` block containing a generated red 1×1 PNG.
- Waited for the turn to finish. Asserted one fake stream invocation on the selected model, one message matching the fixture caption within the captured context, role `user`, deep equality of that message's content to the submitted blocks, and a normal assistant stop. All assertions passed. `strace` was configured to fail `socket` and `connect`; the trace was empty. No live accounts or network/provider requests were used.

This matches the pinned Pi `dist/core/messages.js` conversion: `convertToLlm` maps custom messages to model-input `user` messages and keeps array content. That model-input role is not a change to Habitat participant attribution or permissions.

## Limits

The production participant builder in `internal/daemon/process-extension.mjs` still emits string content. This check did not run or change the production participant path, tool settings, or authorization. It establishes preservation at the fake provider's input, not provider-specific serialization or real model acceptance. It does not cover guest delivery, persisted history, or later text-only turns after a model switch. Those remain unverified; this result alone is not a reason to enable screenshot sending.

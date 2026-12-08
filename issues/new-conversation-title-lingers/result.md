# First-message conversation titles

## Reproduction and cause

In the synthetic browser lab, I opened a workspace front page, used its new-conversation button, and sent “Tarkista retkireitin opasteet”. The fixture held the first reply before Pi's first native history write. At 6,108 ms after starting the Send click, the rail row and header both still showed “Uusi keskustelu”. I released the hold; the first-message title appeared in the header at 6,930 ms and in the rail at 6,931 ms. These are browser observation times in a deliberately held turn, not provider latency measurements.

The rail and header take the same title from the daemon snapshot. Without native history, that snapshot only offered an explicit name or the placeholder, even after Pi had accepted the first prompt. Pi first persists the history once there is an assistant message, so the existing native first-prompt fallback cannot help before then. The generated name waits longer by design: the existing title job starts after the turn settles so it can check and then write the native session name.

## Decisions for later review

- Show the existing bounded first-message fallback from the daemon's accepted prompt when a fresh conversation has no native history yet. Do not copy drafts or unacknowledged sends into titles. This also handles starts that have no browser draft, and no new title store or status is needed.
- Keep explicit names ahead of the provisional title, and let Pi's native name or first-prompt scan take over when either returns text. An empty scan (for example after a large system entry) keeps the fallback from the matching fresh handle instead of flashing the placeholder again. Do not write a provisional `session_info` or move the model call ahead of settlement: either would complicate native name precedence and the model call still would not guarantee prompt display.
- An accepted first message invalidates the title snapshot directly; a command receipt alone refreshes only conversation status. A held message remains cancellable and is not a title until Pi accepts it. Pi's expanded skill/template text may change the fallback at handoff; the daemon does not duplicate that expansion or use provisional text in agent-message attribution.
- Use the common daemon path for the workspace front page, sidebar, link drafts after Send, agent-started conversations, and worktrees. No entry point gets its own optimistic title implementation.

## Verification

The new lab spec passed three runs with one browser worker and reply jitter. It observed the header at 896–1,009 ms and the rail at 897–1,009 ms after starting the Send click, with Pi's first write still held. It also checked that the title survived first persistence when a synthetic system entry put the user message beyond the native title scan.

Focused daemon Go tests with the race detector, web static/unit/component checks, and 28 focused browser cases passed. The browser cases covered the front page, sidebar starts, conversation links, and worktrees. The agent conversation Go test held the first reply and checked the title before persistence. Raw synthetic timing observations are in `/var/tmp/agent-keep/new-conversation-title-lingers/`. No live installation was used.

Independent routine review and finding assessment covered title provenance, snapshot invalidation, and native handoff. The review found two actionable gaps in the initial patch: emit a snapshot invalidation on acceptance and preserve the fallback through an empty native title read. Both are fixed; no authorization, native write, or API shape changed.

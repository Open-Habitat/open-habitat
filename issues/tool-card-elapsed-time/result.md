# Result

Tool cards show their own elapsed time next to the status. The clock uses the daemon journal's `tool.started` and `tool.finished` timestamps for the same call ID. The start in the live tail is also used after a reload; a delayed delivery or update does not restart the clock. The latest output line is not part of this change.

## Verification

- Focused web checks passed: Biome, TypeScript and 2,581 unit/component tests. The timing tests distinguish call formation, tool start, output updates and tool completion, including snapshot reconstruction and history replacement. They also check the clock boundaries and that ticks do not update the polite announcement.
- Host-backed Chromium with synthetic Pi: the held call showed elapsed time before and after reload, and the saved result kept a fixed duration. The spec passed three repetitions with reply jitter. The file-card, tool-header layout and turn-work-row specs also passed (four cases).
- Focused self-review checked both live and history-backed cards, replay and reseed behavior, a finished call whose result is saved during the handoff, and the process row's distinct status. This is a browser presentation change; native sessions, the wire contract, daemon state and authorization are unchanged. No live installation was used.

## Decisions for later review

- Keep the final duration on the card after live work settles. This lets a reader see how long the call took without watching the finish. Keep only the paired timestamps in the bounded, in-memory conversation window; leave older history (including a fresh load after settlement) untimed when there is no event pair. Using the containing message's timestamp could include model or other tool time, and persisting a second history solely for this label is not justified.
- When the live tail has no start event for a call, omit the clock instead of treating the time the browser first saw the call as its true start. A healthy reload uses the host's recorded start; this exception only affects incomplete timing data.
- A background-process card can reuse the call row after the call completes. Once its status refers to the process, omit the call duration rather than make it look like the process's own running clock has stopped.
- Use `m:ss` below an hour and `h:mm:ss` from one hour onward. A polite live region announces the duration when the displayed row starts or finishes, not on clock ticks or when opening old results.

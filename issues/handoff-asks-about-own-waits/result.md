# Result: observing a wait does not give permission to stop its wrapper

## What changed

- Handoff and archive stop a plain `taskfleet run wait` without asking only when its runs are proved to belong to the conversation. The direct grammar accepts `--ignore-context-notices`. Wrapped waits, waits followed by work, and waits without ownership proof must be confirmed. Takeover likewise leaves wrappers running.
- The reminder, the rail and worker rows use the live Taskfleet wait arguments in the process tree, independently of the stop decision. A wrapper with a live wait counts even if it runs more commands afterward. The shell interpreter, script reads, stored verdicts and browser wait-classification field are gone. The companion is within about 65 lines of its size before the shell parser.
- The dialog still names the processes and what may be lost, keeps each command behind a press, and says that the Taskfleet runs move on their own. The guides and wait suggestions use the plain command with `--ignore-context-notices`.

## Limits and decision

- A wrapper that is sleeping before or between waits has no live Taskfleet wait to observe. The scan retries once within its existing budget if a procfs read races a disappearing process; it does not pause or guess what a sleeping script will do next. Restart catch-up that only has history can still recognise direct recorded commands, not a wrapper's former descendants.
- The conductor confirmed that both plain and wrapped exit-notifying waits keep the row in *Running* while live; only the wrapper asks at handoff. No default decision was used.

## Proof

- Rebased after the Taskfleet 0.37.0 pin. All 42 focused Node tests passed, including live shell/script children, direct versus wrapped stop signals, refusal on foreign or missing ownership, and the pinned stderr/stdout replay. The native fixture preserves the Taskfleet argv instead of requiring a shell-command fallback.
- Focused Go checks passed for the daemon, CLI and browser host, including archive, handoff, takeover, the shared wait grammar and native Pi restart catch-up. Contract generation and validation passed (158 schemas, 257 fixtures, 61 scenarios).
- Chromium passed all 24 focused runs (eight cases, three repeats) and six adjacent archive, takeover and handoff cases at 4× CPU throttling with 0–250 ms reply jitter and one worker. An initial run hit a Chromium navigation error before the handoff setup finished; removing the two unnecessary page loads left the assertions and their time budgets unchanged.
- `scripts/test-web-fast.sh` passed the UI reference, lint, type and catalog checks and all 3,237 Vitest tests.

## Changelog

Plain Taskfleet waits for the conversation’s runs stop without a question at handoff or archive. Wrapped waits still count while they are live, but Habitat asks before stopping the wrapper.

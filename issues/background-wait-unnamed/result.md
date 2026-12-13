# What the conversation waits for

The header and rail now name the same live wait. They show a worker’s or helper’s title, a short process command, or counts for multiple waits. The rail’s elapsed time starts with the oldest live wait instead of the conversation’s last change. A scheduled wake shows its time separately and does not, by itself, put an otherwise quiet conversation in Running.

The state comes from the managed Pi’s live process inventory after its reply, not from the finished reply itself. A current-turn waking process can hold the running display. An older ordinary process is shown as a service; a waited Taskfleet run can outlast turns. The daemon’s stricter `reply_wait` fact determines whether a verified wake owns the reply by default. Scheduled wakes and independently working runs are separate observations.

## Decisions for later review

- Add optional `started_at` and `command_preview` to `waiting_on` rather than making the browser join each rail row with a separate process inventory. The daemon already samples the start time and a redacted command preview. Worker titles come from the attributed Taskfleet run, with the resident name as a fallback; scheduled wakes already carry their scheduled time and when they were set.
- Date a wait from when its process started, not when the last reply arrived or when a worker was created. With several live waits, use the oldest remaining start and count distinct worker runs, even if several commands wait for the same run.
- Exclude Taskfleet operands known to have ended, even while their wrapper is still running. A failed read is not proof of completion: keep that operand unnamed until it is observed or the wrapper exits. Keep the existing, stricter reply-ownership check on the full sample. A worker that still works independently can keep the conversation visible in Running without being named as a live wait.
- If a shell command names a helper but the existing live process inventory cannot attribute that command to a run ID, show it as a shortened command. Do not select a helper by matching a name across repositories; that could name the wrong worker.
- Keep an explicit agent or user section choice separate from scheduled wake presentation. A wake alone defaults to Quiet; its time and when it was set are still available without treating it as running work.

## Verification

- The web checks passed all 2,572 tests; the generated contract check and fixture validation passed.
- The full race-enabled daemon package passed. The test binary’s proxy-readiness path was pointed at an empty fixture directory so the installed service could not affect local-key tests. The default-path failures are tracked separately in `@immoderately-ambiguous-lace`.
- The native process test observes a real process-tool exit. The Taskfleet test observes a synthetic run move from running to done and verifies that the wait disappears even while the wrapper is still running; it also checks that an unread operand is not called finished.
- Both touched Chromium specs passed three repeats (21 cases), including the visible process and worker names and wait time, the phone header layout, the ended wait leaving Running, and the wake-only row in Quiet.

## Review evidence

Independent review and assessment are in `/var/tmp/agent-keep/background-wait-unnamed/`. The corrections cover the scheduled-wake header binding, the new timestamp assertion, the phone title’s clearance from the toolbar, and the difference between an unread run and an ended one.

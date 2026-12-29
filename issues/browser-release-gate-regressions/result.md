# Release browser regressions

## Product faults

- **Side answers (`dab026fe7`).** The trace has the Side Ask click followed by a successful main `/steer` containing the side question; no side-answer request left the browser. The composer tied side intent to availability, so a status recheck could make a side draft an ordinary draft at Send. Keep its destination in the tab across reloads, block main send paths and explain temporary unavailability in the field. Only let the person enter side mode after the preceding main send no longer owns text it might return to the same field.
- **Joined opening messages.** Two sends entered the daemon's held batch, then native history showed one prompt with both texts. Its first bubble was replaced by the native row but the second waited for a later status read: 1,775 ms of overlap. Match the exact joined prompt against its posted parts and remove all their waiting copies in that render, without retiring delivery records. The one-alias limit predates both `6f947714f` and `0abd738b8`; two runs before Agent Show graduated passed, so that graduation may expose the timing but does not own the alias logic.
- **Not now (`78cb70eb66`).** The rail's third row was the supposedly quiet one. The native reply settled, Not now succeeded for that exact reply, then the still-pending send acknowledgement cleared the newer mark. Clear only marks from before the acknowledged send.
- **Moved answers (`34a870452`, then `8683c5881a`).** The handoff itself succeeded and moved both questions. A stale tab used the archived address to answer during the successor's next turn, while Pi still owed the prompt receipt. That produced `control_uncertain` both before and after the change from plain send to follow-up. Admission now takes the successor's current state and holds the answer for its queue until the prompt is acknowledged or the turn settles. The same command ID does not add another answer.

## Spec repairs

- A warm return keeps status, recap, history and the event connection warm. Agent Show claims the foreground tab and sends its 1.8 s heartbeat; the administrator's server readings poll across routes every 2 s. The case allows those independently timed reads, not extra conversation reads or a burst of polls.
- The rest case now waits for the new native prompt, not the Running rail mark (the previous worker wait can already set that mark). The failing trace restarted before the tested prompt was admitted, so there was no cut turn to report. The old case also failed before both wait changes: twice at `1b19f16c1` and once in two runs at `066822344`. Neither wait fix is a prerequisite for the failure.
- Simulated browser seconds in the server resources case all landed in one real gateway rate-limit window. The trace shows 429 replies after the fixture switched to silence. The case now supplies its 503 and no-reply outcomes at the browser transport boundary, checks contact timestamps, and still checks recovery against the synthetic host.
- The two continuing-schedule cases use the graduated inert miniature's run list rather than the removed placeholder selector.

## Evidence

- The held-acknowledgement daemon test failed with 409 on both `f8c74bff4` and `004065040` (before `8683c5881a`); the daemon refused a `follow_up` on the former and a `send` on the latter, both in `pending`. It passed with the repair and verified that repeated answers leave one copy in the successor and none in the source.
- Two isolated Chromium repeats of the original selection at `f8c74bff4` failed 24 of 28. Only the side-answer and resources cases passed in both isolated repeats; the original suite traces establish their concrete failures (a main steer and gateway 429 responses, respectively). At `52c14c62d`, just before `6f947714f`, both closed-question cases passed on both sizes and the last-question notice test passed twice. The queued-message overlap failed both times there (2,100 and 2,050 ms), so `6f947714f` did not introduce it.
- At `67c1d1979`, before Server Resources graduated, the warm-return and silence cases passed both repeats. Immediately before Agent Show graduated (`c417a2fef`), warm return failed only on the now-ordinary server poll, with no show-presence read. The four schedule cases passed two repeats before the real miniature replaced the placeholder (`ef2c950f5`).
- The first repaired focused selection passed 15 of 16. The side case exposed a pending main prompt being returned into the same field on reload; after the side-entry guard all three side cases passed. The full affected selection then passed all 48 runs (three repeats, one browser worker, 2× CPU and 0–250 ms reply jitter).
- The turn-mark tests and adjacent handoff checks passed three repeats. The review's negative-acknowledgement case timed out before the second handoff repair and passed all three repeats after it. Generated contracts and the UI reference were clean.
- The final side-answer and handoff selection also passed all eight runs (two repeats under the same stress). `scripts/test-web-fast.sh` passed all 3,239 tests on the final web changes.
- The maintainer chose to keep explicit Cancel as an exit to the ordinary field. Connection changes and reloads do not do that.
- The full lab suite was still held; no lab results were available for this worker to triage.

## Changelog

- Side questions stay separate from the main conversation, even if the connection needs to recover or the page is reloaded.
- Messages that the agent receives together no longer appear twice while the page catches up.
- A late send acknowledgement no longer undoes Not now on a newer reply.
- A stale tab can answer a moved question while the successor's prompt is still being admitted.

# Result

A conversation with an uncovered worker question now goes to **Your turn**. An unopened handoff also surfaces workers that finished or stopped after the offer. The rail leads with the reason so a long worker title clips last; the card names the same reason and says how to continue. Several questions are counted together, with the earliest deadline first.

The existing daemon-wide rest tick checks native Taskfleet ownership, the handoff and Pi's wait inventory without starting Pi. It takes two observations to raise an ordinary episode, or one for a question whose remaining time is shorter. It stays silent while the parent is working or taking a message, the run is covered, the question has been passed on, the owner is archived, a helper is between rounds, or the state is unknown. A transient process-census uncertainty gets one bounded check with the existing pinned-writer proof; unresolved uncertainty still stays quiet.

One in-app notice gives the reason first and the time left. It does not cover the open conversation's message field; sounds still follow the person's existing choices. No operating-system push or turn launch was added. The agent guide now says to leave plain waits running when offering a handoff.

## Checks

- `lab-worker-attention.spec.ts`: real Taskfleet 0.37 shell worker and supervisor in the synthetic browser lab, with the user-manager test stub. Live Pi, stopped Pi, restarted daemon and no handoff passed. The row, one notice and the card appear without launching Pi, and go away after the real worker is answered. Opening the conversation hides the toast. The lab accepts `OH_WORKER_ATTENTION_TASKFLEET` and `OH_WORKER_ATTENTION_SYSTEMD_STUB` (the stub must start `exec` services in the background).
- The first stress run exposed transient unknown writer evidence when Pi was stopped, not a missing Taskfleet question. After reusing the pinned-writer check, all four journeys passed three repeats (12 total) and stopped/restarted passed ten additional repeats each (20 total), with `OH_CPU_THROTTLE=4`, 0–250 ms reply jitter and two browser workers. No extra timeout was needed.
- After rebasing onto the post-freeze main, the four native journeys passed another three repeats under the same load (12 total) and eight existing handoff and attention-sound browser cases passed. The initial Node 22 discovery failure (`@attention-sound-spec-json-import-fails`) was already fixed on main by `0b5bc8300`.
- Axe passed on the new reason in the rail and card; the existing heading-order issue is tracked in `@handoff-card-skips-heading-level`. Eight screenshots, at 1280 and 390 px in both themes, were sent for private review.
- Focused daemon and gateway Go race tests, contract/schema generation and validation, UI reference/catalog checks and `scripts/test-web-fast.sh` (3,252 tests) passed again after the rebase.

## Changelog

- Unanswered workers, and workers that finish or stop behind an unopened handoff, now raise the conversation in **Your turn** without starting Pi. The notice includes any answer deadline.

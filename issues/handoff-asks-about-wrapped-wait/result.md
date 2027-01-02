# Result: a handoff stops a tree that is only waiting

## What changed

A plain Taskfleet wait stops without asking, even if its live process tree cannot be read or a launcher hides the wait's argv. For other commands, handoff and archive read the live process tree at the decision and again at the stop. When everything alive is a Taskfleet wait, the shells blocked waiting for it, a short sleep, or a harmless `tee`/simple-path `jq` reader fed by the wait's pipe, the process stops without a question. The managed process group is frozen before the final classification so a wait cannot begin work during another tree's scan, and every same-group member is included so an orphaned job cannot hide from the group kill. Work groups resume before SIGTERM, and every refusal or failure resumes anything left stopped.

A process doing anything else (a build, a server, a test run, a shell doing builtin work or reading a pipe, a `jq` program that computes) still asks, also when it has a wait beside it. A wrapped wait stopped without a question is named to the successor with its command and directory, and also to the source/person if the continuation fails; a plain wait keeps the existing rule of being named only when its runs do not all move.

The agent guides, the agent skill, the handoff and archive help, and the browser fixtures/specs were updated from the old rule that every wrapped wait asks. No stored data or contract changed.

## Limits and decision

Shell pipe readers (including command substitution such as `result=$(taskfleet run wait ...)`), shell builtin loops, and arbitrary `jq` programs are deliberately conservative and ask: Taskfleet can print notices or progress before exiting, so the tree cannot prove that a shell has not already processed output. A direct wait and a script whose shell is blocked in a direct wait child stop silently; a wrapper that is currently only sleeping with no live wait also asks. For commands other than a plain wait, an unreadable tree, non-managed process group, or unexpected executable still asks.

## Plain-wait regression

`047f99fbe` replaced the plain-command check with process-tree classification in both the listing and the stop. The native restart fixture already presents real Taskfleet-shaped argv through its compiled launcher, so run IDs and wake verification still succeeded. But the launcher's Python child also appears in the process group and does not qualify as a wait. The unchanged native restart test failed on that distinction, and a new PATH-shim test reproduced the same refusal even when no Taskfleet argv could be observed at all. The fix restores the original plain-command rule without changing how run IDs and wakes are verified or relaxing the checks on wrappers.

- The unchanged native restart test passed eight consecutive runs after the repair. All 86 focused Node tests passed, including the shim, missing process evidence, and real process groups with other work beside a wait.
- The focused Go matrix passed 210 daemon and 12 CLI top-level tests with `-race`, including archive, handoff, takeover, rest and resume. Six fixture setup failures passed on rerun with the pinned Python dependencies and a shorter Unix-socket path. The opt-in real Taskfleet worker archive test also passed; the separate distinct-UID container test was not run.
- All 142 selected ordinary Chromium cases passed across archive, handoff, process, takeover and rest, as did the lab handoff-heading spec. The 20 wait and handoff-process cases passed twice more at 4× CPU throttling with up to 250 ms reply jitter (seeds 1729 and 2718), without changing test timeouts. Each run used one browser worker.
- `scripts/test-web-fast.sh` passed the reference check, lint, typecheck and all 3,331 Vitest tests.
- Independent GPT-6 Astra review of the exact patch found no defects; verified receipt: `2027-01-02-llm-review-plain-wait-without-procfs`.

## Proof of the wrapped-wait change

- 30 focused Node tests passed, including real child processes for a plain wait, `sleep N; exec`, a script with work after the wait, a pipe to `jq` (identity, field and index), an independent `jq` file/computation/interpolation case, a wait beside a running build, a shell doing builtin work, a shell reading an unrelated FIFO, a same-group orphan job, a wait released while another tree is classified, and a tree that starts working before stop. The pure-wait suite passed three consecutive repeats.
- Focused Go daemon tests passed for the wrapped-wait stop, stop-time tree change, handoff naming/source reporting, archive, and takeover cases; `internal/cli` focused tests passed.
- Chromium passed the 12 `archive-waits.spec.ts` and 25 `conversation-handoff.spec.ts` runs together after the final code.
- `scripts/test-web-fast.sh` passed: reference check, lint, typecheck and all 3,316 Vitest tests.
- Independent `/llm-review` with GPT-6 Astra ran through the final diff across nine calls, each finding was fixed locally, and the final call returned "No findings." Corpus receipt: `2027-01-02-llm-review-wait-tree-stop-decision`.

## Changelog

Handoff and archive no longer ask before stopping a plain Taskfleet wait, even when a launcher hides it, or a process whose live tree is only waiting for Taskfleet. A process doing other work still asks, and the successor is told the command and directory of any stopped wrapper.

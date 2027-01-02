# Result: a handoff stops a tree that is only waiting

## What changed

Handoff and archive now read the live process tree at the decision and again at the stop. When everything alive is a Taskfleet wait, the shells blocked waiting for it, a short sleep, or a harmless `tee`/simple-path `jq` reader fed by the wait's pipe, the process stops without a question. The managed process group is frozen before the final classification so a wait cannot begin work during another tree's scan, and every same-group member is included so an orphaned job cannot hide from the group kill. Work groups resume before SIGTERM, and every refusal or failure resumes anything left stopped.

A process doing anything else (a build, a server, a test run, a shell doing builtin work or reading a pipe, a `jq` program that computes) still asks, also when it has a wait beside it. A wrapped wait stopped without a question is named to the successor with its command and directory, and also to the source/person if the continuation fails; a plain wait keeps the existing rule of being named only when its runs do not all move.

The agent guides, the agent skill, the handoff and archive help, and the browser fixtures/specs were updated from the old rule that every wrapped wait asks. No stored data or contract changed.

## Limits and decision

Shell pipe readers (including command substitution such as `result=$(taskfleet run wait ...)`), shell builtin loops, and arbitrary `jq` programs are deliberately conservative and ask: Taskfleet can print notices or progress before exiting, so the tree cannot prove that a shell has not already processed output. A direct wait and a script whose shell is blocked in a direct wait child stop silently; a wrapper that is currently only sleeping with no live wait also asks. Any unreadable tree, non-managed process group, or unexpected executable asks.

## Proof

- 30 focused Node tests passed, including real child processes for a plain wait, `sleep N; exec`, a script with work after the wait, a pipe to `jq` (identity, field and index), an independent `jq` file/computation/interpolation case, a wait beside a running build, a shell doing builtin work, a shell reading an unrelated FIFO, a same-group orphan job, a wait released while another tree is classified, and a tree that starts working before stop. The pure-wait suite passed three consecutive repeats.
- Focused Go daemon tests passed for the wrapped-wait stop, stop-time tree change, handoff naming/source reporting, archive, and takeover cases; `internal/cli` focused tests passed.
- Chromium passed the 12 `archive-waits.spec.ts` and 25 `conversation-handoff.spec.ts` runs together after the final code.
- `scripts/test-web-fast.sh` passed: reference check, lint, typecheck and all 3,302 Vitest tests.
- Independent `/llm-review` with GPT-6 Astra ran through the final diff across nine calls, each finding was fixed locally, and the final call returned "No findings." Corpus receipt: `2027-01-02-llm-review-wait-tree-stop-decision`.

## Changelog

Handoff and archive no longer ask before stopping a process whose live process tree is only waiting for Taskfleet, including a wait behind a shell or harmless output filter; a process doing other work still asks, and the successor is told the command and directory of any stopped wrapper.

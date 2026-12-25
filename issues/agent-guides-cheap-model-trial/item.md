---
created: 2026-12-25
updated: 2026-12-25
type: task
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01map682jcs6nmhnrz2eknvkq3/trial
originating_run: 01map682jcs6nmhnrz2eknvkq3
originating_run_kind: spinoff
closed: 2026-12-25
---

# Cheap-model trial: do models follow the rewritten agent guides?

The agent guides were rewritten and shortened, moving details behind pointers
(`open-habitat skill print <name>` and command `--help`). This task runs the
rewritten guides and the guides before `f498ef422` against DeepSeek Flash and
Claude Haiku 5.5 on synthetic scenarios, judging success from the command log
and the reply.

## Acceptance Criteria

- [x] Fourteen scenarios run twice on the new guides and once on the old guides
      for each of the two models.
- [x] Full report, transcripts and harness preserved under
      `~/.local/state/oh-conductor/guide-trial/`.
- [x] `result.md` records the regressions, wording-fix retries and decisions
      for later review.

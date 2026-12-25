---
created: 2026-12-25
updated: 2026-12-25
type: feature
status: in-progress
priority: normal
preparation: ready
lane: worker-handoff
lane_seq: 10
---

# A handed-over worker and its successor show as one piece of work

Taskfleet's next release can hand a worker's unfinished job to a successor (`run create --continue-from`). It adds the status word `handed-over`, `predecessor_run_id` and `successor_run_id`, and the landing method `successor-merged`. Habitat shows an unknown status word as an unknown state today, so this comes with or before the runtime pin that carries it.

Agreed with the maintainer on 24 December: a handed-over worker is not a failure, and the chain is one row.

- [ ] One row per chain: the job's name and which worker is on it ("2. workeri"). Opened, it lists each worker and the message it left.
- [ ] A handed-over worker without a successor says that its work waits for one. It never reads as failed, done or unmerged.
- [ ] The row's state, waits and open question are those of the worker that is active now.
- [ ] A handoff of the conversation moves a handed-over worker that has no successor, together with the running ones, and names it to the new agent. Archiving treats it as unfinished work.
- [ ] An older Taskfleet without these fields shows as today.

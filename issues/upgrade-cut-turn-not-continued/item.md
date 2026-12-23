---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: high
provenance: other
provenance_detail: lab trial of the installed product
source_ref: taskfleet:01majcasx0jj6y5wrk89r8f3tn/lab-finding:upgrade-cut-turn-not-continued
originating_run: 01majcasx0jj6y5wrk89r8f3tn
originating_run_kind: spinoff
---

# A turn cut by an announced upgrade is not continued

## Description

A turn that an announced upgrade cuts is never continued. The person finds the
conversation resting and has to write to it themselves.

## Steps

1. On an installed host, start a conversation and ask the agent to run a long
   foreground command (for example `sleep 900` in its bash tool).
2. As root, run `open-habitat host upgrade --lead-time 2m` to a newer release.
3. Wait for the upgrade to finish and open the conversation again.

## Expected

The conversation wakes by itself shortly after the upgrade and the agent goes
on with the cut turn (the wake reason `turn_cut`).

## Observed

The conversation stays resting ("the agent rests, write to wake it") and the
rail keeps it under running work with the "work was cut off" mark. It had not
woken 25 minutes later. Reproduced on two consecutive upgrades.

Under the upgrade the service journal shows the person's daemon unit stopped
15–30 ms after `Stopping…`, with systemd killing the unit's remaining
processes (Pi, bash, the command) with SIGKILL. The conversation's native
history then has no `oh-restart-stop` entry, which the wake of a cut turn
needs. A plain `systemctl restart` of the same daemon unit took about 5 s,
wrote the entry, and the same kind of turn woke about a minute later.

A conversation that was waiting for a background process did wake after the
upgrade (the wake reason `cut_off`), so only turns cut mid-work are lost.

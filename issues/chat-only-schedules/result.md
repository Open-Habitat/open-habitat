# Result: ADR 0046, schedules

The daemon checks the schedule's resolved pair at create, selection or workspace edits, resume and every start. A chat-only refusal starts no conversation, records the attempted pair and pauses the schedule. The Ajastukset row shows why and lets the person set only that schedule's model. Saving a model or running it once does not resume the schedule. Resume returns to the next normal occurrence, not the missed ones. ADR 0046 is accepted; workers, helpers and broader chat/Settings guidance remain separate.

## Decisions for later review

- **Native selection:** Use the same project trust as a managed Pi launch and carry the concrete pair into startup. Keep using the selected pair if defaults change meanwhile. If scoped or automatic native selection does not yield a verifiable pair without starting Pi, ask for a schedule model rather than simulating a fallback across accounts. A missing credential is a different refusal. A Pi child that reports a substituted pair receives no scheduled prompt.
- **Pause and run records:** Keep the reason that caused the pause even if a model is corrected or Run now later succeeds. A check that finishes after the schedule is corrected or resumed records the old attempt but does not undo the newer change. A refused attempt has a run number but no conversation.
- **Model control:** Use an inline list in the selected schedule, not an edit or create form. Fetch the inherited choice for that workspace when the picker opens, rather than resolving every workspace repeatedly for the rail count. The browser previews from route metadata; the daemon checks the write again.
- **Refusal sentence:** Store one sentence with the attempt, in Finnish when the account explicitly uses Finnish and otherwise in English. A background daemon has no browser locale to consult when the account language is System. The browser and CLI show the daemon's sentence rather than independently reconstructing a reason.

## Verification

- Daemon, CLI and gateway race-enabled package tests passed. The full daemon package ran as the normal user with only the key-proxy socket directory masked in a private mount namespace, so the credential fixtures did not see a live proxy.
- Contract generation and validation passed. Web static and unit checks passed (2,572 tests).
- `scheduled-runs.spec.ts`: all four cases passed. The new case verifies Run now refuses and records the model, saving changes only the schedule, and resume separately restores its next time. It checks Explain mode at 1,440 px in Finnish and 390 px in English, with saving blocked while Explain mode is on.

## Independent review

Critical review for billing and the launch contract. The finder and verifier checked native project trust and the race between a run refusal and a correction/resume. Both findings were assessed and fixed; no follow-up issue. Review and assessment: `/var/tmp/agent-keep/chat-only-schedules/review/`.

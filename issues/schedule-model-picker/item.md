---
created: 2026-12-18
updated: 2026-12-21
type: bug
reporter: jari
status: testing
provenance: chat
preparation: ready
priority: normal
lane: chat-only-limits
---

# Scheduled run model choice: not the shared model picker, and the chosen model is not kept or used

## Description

Observed by Jari on a pilot installation (18.12.2026), in the model choice of a scheduled run:

1. **Wrong component.** The schedule's model choice does not use the shared model picker. The *same* component must be used in Settings (default model), when starting a new conversation, and in a schedule's model setting. (Candidates: `web/src/app/ScheduleModelSetting.tsx` vs `web/src/components/PiModelSelector.tsx` / `NewConversationModelDialog.tsx`.)
2. **The choice does not persist or take effect.** After choosing a model for a schedule, the selection is not kept and the run does not use it.

Expected: one shared picker everywhere; a schedule's chosen model is saved, shown again when the schedule is reopened, and used by the next run (verifiable from the run's conversation). This restores agreed behaviour; no prototype needed.

## Comments

### 2026-12-19T04:00:10Z · @conductor

Pilot check 19.12.2026: a schedule whose model was changed on 18.12. ran its next scheduled run at 05.30 with the chosen model (last_run.model matches the saved model). Saving and applying worked on the installed v0.1.21; the defect was the stale display and the separate picker, both fixed on main.

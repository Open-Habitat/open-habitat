---
created: 2026-12-12
updated: 2026-12-12
type: task
status: untriaged
priority: normal
provenance: other
provenance_detail: Follow-up to the accepted AI provider registry decision
source_ref: taskfleet:01m9mzetdsj19me27whgp03evv/follow-up:interactive-only-model-routes
originating_run: 01m9mzetdsj19me27whgp03evv
originating_run_kind: spinoff
---

# Keep interactive-only model plans out of scheduled runs and workers before offering them

## Description

Kimi Code and Qwen Token Plan are registered but not offered in AI Settings, onboarding or the model picker. Their `interactive_only` flag already excludes them from shared site keys and automated titles, icons and recaps. Scheduled runs and delegated workers can still inherit a Pi or workspace model default. Offering these plans before those paths respect the same restriction could spend an interactive-only subscription on background work.

Before showing either plan, enforce the restriction on both explicit and inherited model choices for schedules and workers. Test a direct conversation as well as an unattended run with the same Pi or workspace default. Keep the routes hidden until that boundary is verified; do not silently substitute a paid model. Verify the supported Qwen Team regions before offering its Singapore route.

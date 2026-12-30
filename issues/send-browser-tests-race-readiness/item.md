---
created: 2026-12-29
updated: 2026-12-30
type: bug
status: in-progress
priority: normal
provenance: other
provenance_detail: Synthetic browser traces from pre-release verification
source_ref: taskfleet:01mb0wth0smt6xgbqz6npfbm50/observed:send-browser-tests-race-readiness
originating_run: 01mb0wth0smt6xgbqz6npfbm50
originating_run_kind: spinoff
---

# Shell and Claude sign-in browser specs can act before sending is ready

## Description

Two synthetic browser specs can fail the release gate when turn-state replies arrive slowly, without observing a refused write:

- `command-cards.spec.ts` waits for the Shell Send button to be visible, not enabled (`4fc4df58d`). The failing trace presses Enter with `aria-disabled=true`, while the status still reports the previous send pending. The button enables after that press and the shell POST never happens. Wait for the enabled control before exercising Enter; do not extend the field-clear timeout.
- `ai-sign-in-window.spec.ts` holds every conversation status read until the edited resend appears in native history (`8d84a7cc1`). Under load that also holds the status needed to settle the previous command and allow the resend. The failed trace shows the sign-in complete, no resend POST, and the post-login status still intercepted. Gate only the status read after the resend starts, so the intended history-versus-status ordering remains tested without blocking the resend itself.

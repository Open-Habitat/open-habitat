---
created: 2026-12-10
updated: 2026-12-10
type: bug
status: obsolete
priority: normal
provenance: other
provenance_detail: Observed upgrade incident
source_ref: taskfleet:01m9g4m0zwmeek6p61ffm5pskk/incident:v011-companion-preservation
originating_run: 01m9g4m0zwmeek6p61ffm5pskk
originating_run_kind: spinoff
closed: 2026-12-10
---

# Published v0.1.11 upgrade can fence on its own companion migration

## Description

On December 10, 2026, a pilot installation upgrading from v0.1.10 to the published v0.1.11 stopped at `verifying` with terminal `recovery_required` and verified closed entry. The original owner and approvals stopped again at `quiescing`. Health and sign-in were unavailable during the fence.

The published v0.1.11 owner verifies the byte-level broker token after its own broker has assigned ADR 0040 companions. Undoing only the new companion UID fields and one ledger/head generation per companion in memory reproduced both the pre-stop broker tree hash and the original proof token exactly. The ledger, Unix account/home mapping, admission and gateway state were verified independently. After preserving private copies, the operator reconciled only the proof token; the same owner then finished its operation, the exact repeat returned `no_change`, and the host and public checks passed. The broker ledger was not edited.

The code fix is already in v0.1.12 (`d46062f4b`, original issue `exorbitantly-gigantic-zebra`). This is an observed incident on the published intermediate, not a claim that the fix failed. For installations still on v0.1.10 with people who do not yet have companions, the v0.1.11 hop needs a qualified route that does not strand a live site on this owner. The recovery was installation-specific, not a supported generic recovery command.

## Comments

### 2026-12-10T18:01:55Z · @conductor

Conductor 10.12.2026: incident record; the code fix is in v0.1.12 and the affected installation was completed on v0.1.14. The operator's upgrade program now installs predecessor chains itself and can skip known-bad intermediates. No product work.

---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: untriaged
priority: normal
provenance: agent
source_ref: taskfleet:01mb9hdpft332jnkrfkax79y42/finding:level-warning-unstyled
originating_run: 01mb9hdpft332jnkrfkax79y42
originating_run_kind: spinoff
---

# The warning under the access levels of a connection has lost its box

## Description

## Description

The warning under the level choice in the Microsoft 365 and Google connection dialogs is drawn without its box. The shield stands alone on one line, and the warning follows as ordinary text below it. The same kind of warning on the page behind the dialog has its warning colours and its icon beside the text.

`LevelWarning` in `web/src/components/Integrations.tsx` still renders a plain `<div className="ig-warn">`. Commit b27be3d84 moved the other warnings to the shared `Callout` and no stylesheet defines `.ig-warn` any more.

### Steps to reproduce

1. Open Settings › Data for agents (*Tiedot agenteille*).
2. Press Connect on Microsoft 365 or Google.
3. Look below the access levels.

### Expected

The warning uses the same `Callout` as the page's own warning.

## Acceptance Criteria

- [ ] The level warning has the shared warning look at 390 and 900 px in both themes.
- [ ] No component renders `ig-warn` without `Callout`.

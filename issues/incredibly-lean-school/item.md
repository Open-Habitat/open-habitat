---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01makfrkf0s5yej0wj2h5ne5et/own-machine-confirm-wide
originating_run: 01makfrkf0s5yej0wj2h5ne5et
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-24
---

# Own machines: the confirm step is wider than its dialog on a phone

## Description

## Description

On a phone, the last step of **Settings › Own machines › Add a machine** ("Confirm") is wider than its dialog. The explanations, the copy button and the "It does not match" button are cut at the dialog's right edge in every language.

## Steps to reproduce

1. Open the wizard at 390 px width with a synthetic Tailscale network, for example with `own-machines.spec.ts` ("the page and the dialog fit a phone").
2. Go to the last step, where the host key's `SHA256:` fingerprint is shown.

The fingerprint (`.om-fp`) is one unbreakable word in monospace and widens the whole dialog content.

## Acceptance Criteria

- [x] The step fits a 390 px wide dialog, with the fingerprint readable in full.

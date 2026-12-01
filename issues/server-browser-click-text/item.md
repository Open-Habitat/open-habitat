---
created: 2026-12-01
updated: 2026-12-01
type: feature
reporter: jari
status: done
priority: normal
provenance: conductor
provenance_detail: Agent friction report relayed by Jari, 1.12.2026
lane: unlaned
closed: 2026-12-01
---

# Server browser: click by visible text

## Problem

Friction report from an agent on a production installation (1.12.2026):
sites with generated CSS class names leave no stable selector for buttons,
so agents using the server browser tag the element through `eval` and then
click the tag. That two-step workaround also leans on `eval`, which issue
`server-browser-eval-reconsider` wants to narrow.

## Proposal

`open-habitat agent browser click --text "<exact label>"` (optionally
`--within dialog`) clicks the one visible button or link whose accessible
name or visible text matches exactly; zero or several matches are refused
with an error that lists the candidates. The same matching for `type`
(a field by its label) is worth considering.

## Acceptance Criteria

- [x] Exact case-sensitive accessible-name or visible-text clicking refuses zero or multiple eligible matches and supports topmost-dialog scoping.
- [x] Argument parsing, native local-page matching and existing pointer refusal tests pass; help and the shipped browser skill describe the command.
- [x] The result records verification limits and the decision to defer field-label typing.

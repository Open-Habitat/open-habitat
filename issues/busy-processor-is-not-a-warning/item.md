---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: unlaned
---

# A busy processor is shown as a warning to stop working

_Source: chat:2026-12-31/cpu-advice_

## Description

The message field shows a yellow notice, "Work is waiting for the processor. Wait before starting another big job", while a few background workers build and test. The maintainer calls it an exaggeration, and it is: the page, the conversation and the agent all worked normally, memory was mostly free, and the advice to wait was wrong.

The rule is kernel CPU pressure (`some avg10`) above 20 % for five minutes (`serverResourcesCPUWaitSetBP` in `internal/gateway/server_resources.go`). That figure counts time when any single task waited for a turn. Ordinary parallel builds on a healthy machine reach it, and it says nothing about whether a person notices anything. A busy processor makes work slower and then passes; running out of memory or disk stops it. Only the latter two justify an instruction.

## Decision

A busy processor is not a warning. It gives no notice beside the message field and no red dot. The Server page still shows processor use and may state the waiting as a plain fact in the present state and the history. Memory and disk keep their warnings.

## Acceptance Criteria

- [ ] Any amount of processor pressure alone gives no notice beside the message field, no dot in the rail or the phone menu, and no accessible warning
- [ ] The Server page shows it as a neutral reading, without advice to wait
- [ ] Memory and disk warnings, alone and together, work as before; processor pressure beside them changes neither their text nor their time
- [ ] Day history written by 0.5.0 with the old reason still reads, and an open page from 0.5.0 survives the upgrade
- [ ] The memory notice is checked for the same fault: what it takes to appear is written down with the reason for the number, and it does not appear when plenty can still be reclaimed

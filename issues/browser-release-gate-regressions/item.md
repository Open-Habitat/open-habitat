---
created: 2026-12-29
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed in the synthetic browser release gate
source_ref: taskfleet:01mb0xkxw4zg3efrk9wkk371sb/browser-release-gate
originating_run: 01mb0xkxw4zg3efrk9wkk371sb
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 3cda641c0
  summary: 'fix(web): keep side drafts out of the main conversation'
- hash: 5d3d8ff3f
  summary: 'fix(web): explain why a side draft cannot send yet'
- hash: c53d6e977
  summary: 'fix(web): tie joined suppression to the native presentation alias'
- hash: fbbac5290
  summary: 'fix(web): retire joined waiting bubbles with native history'
- hash: abc752e0e
  summary: 'fix(web): keep joined prompt matching bounded in the render path'
- hash: d61c8a087
  summary: 'fix(daemon): preserve rail marks set after a send'
- hash: 0ed8a039c
  summary: 'fix(daemon): drain moved answers after a rejected prompt'
- hash: 40e920af8
  summary: 'fix(daemon): accept a moved answer while the successor wakes into its turn'
- hash: cea2da2fe
  summary: 'test(web): control interruption and silence at their own boundaries'
- hash: 3a868199a
  summary: 'test(web): prove recovery after simulated server silence'
- hash: 45a9a72b5
  summary: 'test(web): restart after Pi admits the held fixture turn'
- hash: 498899c4c
  summary: 'fix(web): start side drafting after the main send is owned'
- hash: '613279281'
  summary: 'fix(web): keep a delayed press in its original draft mode'
---

# Release browser checks expose misrouted side questions and duplicate waiting bubbles

## Description

A side question can be sent as a main steer if conversation status becomes stale between selecting Side Ask and pressing Send. The native prompt can also appear alongside one of its original waiting bubbles when Pi accepts a joined batch before the next status read. Both occurred in the release browser suite with synthetic data.

## Resolution

### 2027-01-02T00:06:16Z · @issuectl

Already fixed on main by the recorded product and browser-spec commits; see result.md for the stressed and focused evidence.

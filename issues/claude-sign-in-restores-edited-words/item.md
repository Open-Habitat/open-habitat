---
created: 2026-12-30
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Synthetic browser reproduction and native history
source_ref: taskfleet:01mb2mby1wtnyr3jm8ds994j57/observed:claude-sign-in-restores-edited-words
originating_run: 01mb2mby1wtnyr3jm8ds994j57
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Claude sign-in recovery can resend words the person removed

## Description

When Claude refuses a message, edit the returned draft, leave that conversation, and complete sign-in in another conversation. Reopening the first conversation can put the text edited away back in front of the edited draft and send both. The success notice in that conversation can then name ChatGPT instead of Claude.

The synthetic browser case in `web/tests/ai-sign-in-window.spec.ts` reproduced the issue in three runs with two workers at the pre-freeze checkout. Both the actual resend request and the native user entry contained the old paragraph followed by the replacement. The same browser steps, with only the test's status gate corrected, passed three times on v0.4.0 (`15a8e6cf2`).

The browser can identify one refusal from the live command or from the saved failed reply. In the failing run history won the first race and returned the message, but the live send record was still present and there was no link between the two identities. That outstanding record prevented background recovery. On reopening, an earlier status read showed the same refusal under the command ID; the browser restored the old words again and assigned the wait to the fallback provider. The edited or cleared draft must win regardless of observation order.

# Result

Fixed the test-local synthetic Pi, not the product. Its generic prompt handler
acknowledged `/oh-conversation-recap` and then emitted a normal agent turn.
The real extension finishes its command before acknowledgement without starting
that turn. Archive correctly refused the fictitious running writer. Waiting for
title generation or retrying archive would conceal the fixture defect.

The local fixture now reports a synthetic recap model error before its prompt
reply; the test checks that outcome and that only the two actual messages
reached the turn handler. Other users of the reusable fake are unchanged.

## Evidence

Tested base: `5ace1d7190c701b517b5d60c3b2af89b5ceee21b` plus this commit's
`agent_conversations_linux_test.go` diff.

- Original focused test: 1/1 passed.
- Diagnostic-only one-second pause after the fake recap's `agent_start`:
  1/1 failed with archive `409 writer_conflict`. The pause was removed.
- Fixed test: 20/20 passed under the race detector with one parallel CPU hog.
  Each run used `GOFLAGS='-run=^TestAgentConversationControls$'
  ./scripts/test-focused.sh --area go --go-package ./internal/daemon` under
  `umask 077`, inside a 240-second timeout; the CPU hog had a 230-second timeout.
- Logs: `/var/tmp/agent-keep/gate-flakes-wave-2/agent-{before,delayed-recap,after}.log`.

Focused self-review: the change is confined to this test's fake, preserves
archive refusal coverage and asserts the extension-command boundary. No product,
session ownership or authorization logic changed; independent review is not
required. No live-server behavior is claimed.

## Decisions for later review

Use an explicit synthetic recap failure rather than implement recap generation
inside a control-routing test. Dedicated recap tests own successful persistence;
this test needs a faithful command boundary, not another model fixture.

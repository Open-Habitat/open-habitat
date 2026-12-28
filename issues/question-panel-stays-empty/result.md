# Result

The question panel closes when its last open question goes, both in the
owner's right-hand panel and in a shared conversation's question view. An
answer given on a question's page returns to the list first; answering the
last question closes the panel from the press. The panel stays open while the
person reads a withdrawn question's reason or has unsent text in that question,
and it does not close on a reload, an outage, or an unread history. Closing
focuses the conversation stream rather than the page start or the composer, so
a phone keyboard is not opened.

## Proof

- `web/tests/open-questions.spec.ts` (`@question-panel-close`): desktop and
  phone last-answer closure with focus checked, reload with an unreadable
  history, withdrawn reason with unsent text, unsent text when the agent closes
  the question, agent-closed last question, and a refused answer returning the
  question above the field with its text. All seven cases passed.
- `web/tests/multiplayer.spec.ts`: the invited participant's question view
  returns to the feed and drops its notice when the owner answers the last
  question. Passed.
- The full `web/tests/open-questions.spec.ts` passed (28 cases).
- `scripts/test-web-fast.sh` passed: Biome, TypeScript, UI reference check and
  all 356 unit/component files (3,166 tests).

## Limits

- The lost-connection case relies on the panel's existing gating rather than a
  separate browser case; the browser cases cover reload and unread history.

## Changelog

- The open-questions panel closes when its last question is answered or closed
  by the agent, unless the person is reading a withdrawn question or has
  unsent text in it; closing returns focus to the conversation.

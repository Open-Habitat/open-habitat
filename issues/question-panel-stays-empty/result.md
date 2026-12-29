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

## Independent correction

Automatic close considers unsent text on other question pages as well as the
selected one. When the host removes a drafted question, the draft is still
reachable in the list and copyable on its page. The old answer and
clarification controls do not survive the question. A controlled list with no
selection shows the list, not the last internally selected page. No issue was
found in shared-view closure or focus return.

Browser coverage checks a new question arriving while the last answer is on
its way, and a draft from a different question whose answer controls have
already disappeared. Component tests cover returning to a controlled list
and preserving both text fields without retaining any send action.

### Verification

The 35-case open-question spec and the focused shared-view case passed.
The new-question and other-page draft races passed three repeats each at
2× CPU throttling and 0–100 ms reply jitter. `scripts/test-web-fast.sh`
passed all 3,168 tests and checked the generated references; the separate
focused catalog checks passed 272 tests.

### Changelog

- The question panel keeps unsent text from other pages when the last open
  question is answered. Drafts for questions no longer open can be copied,
  but not sent.

## Desktop focus follow-up

`@composer-loses-focus-to-transcript` supersedes the earlier choice to focus
the transcript when the last answer closes the panel. On desktop, if focus
still belonged to the panel, it goes to the message field. The phone keeps
its previous return target so closing the panel does not open its keyboard.
Explicitly closing the panel still returns to its opener.

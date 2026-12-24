# Result

An agent's sent message is now found from every complete typed
`agent_message_sent` result in a bash tool result, not only the first JSON
object. Other text or JSON objects before or after the send no longer hide
it, and one command that sent several messages leaves each of them quotable;
the history entry and browser card keep the first sent message, with the
contract unchanged. A waiting message (`pending`, `held` or queued) can be
quoted by its `message_id`, whether or not it was delivered.

`quote_not_found` now has its own wording in the CLI and daemon: nothing was
sent, the quoted message ID was not found among the messages this
conversation sent or received on its current branch, a filtered or truncated
result is the usual cause, and the same message can be sent again without
`--quote` with the same key and text. The agent guide, agent skill and
`--quote` help say that a waiting message can be quoted and that the result
must be printed whole and unfiltered (no `jq`, `head` or `grep`). The
`pi-message` contract description and generated contract metadata match.

The remaining multi-send browser gap is filed as
`history-multiple-sent-agent-messages`: when one command sends several
messages, only the first has a history fact and card because the history
contract carries one `sent_agent_message` per tool result.

## Proof

- Before the change these tests failed as expected:
  `TestSentResultsAreFoundAmongOtherOutput` got no result when another JSON
  object came before the send;
  `TestHistoryShowsFirstSentMessageAmongMixedOutput` saw no
  `sent_agent_message`; and
  `TestAgentMessageQuoteFindsCompleteSentResultsInCommandOutput` failed
  because the refusal had the generic `Request could not be completed` text.
- The new daemon tests cover text and another JSON object before/after, a
  pretty-printed result, two sends in one command (both quoted, the second
  one held), and refusal of an unknown ID, a filtered inner result, a cut
  result, a JSON-embedded result and a result left on an abandoned branch.
- `scripts/test-focused.sh --area go --go-package ./internal/daemon` passed
  (full package, 999s), including the new history, quote, guide and skill
  tests. `scripts/test-focused.sh --area go --go-package ./internal/cli`
  passed, and `scripts/test-focused.sh --area contracts` passed with clean
  generated output. `python3 scripts/validate-project-view.py` passed.
- `python3 scripts/generate-ui-reference.py --check` reports stale UI
  reference files that are already on main and untouched by this change.
  Web dependencies are not installed in this worktree, so no web unit run
  was made; no web source changed.

## Limits

- Browser specs were not rerun: the browser reads the same history fact as
  before, and only the daemon reader that fills it changed.
- Filtered, cut and embedded fragments are deliberately not guessed at.
  Filtered results stay the usual reason a quote is not found, now named in
  the refusal text.

## Decisions for later review

- Read complete CLI envelopes wherever they appear in the bash output, and
  skip any candidate that is not a valid typed result. Alternative: scan only
  line-leading JSON or accept the inner `data.result` object from a filtered
  result. Chosen because commands print warnings and other text around
  results, while an inner object without the envelope is a filtered fragment.
- One tool result can carry several sent messages; quote lookup checks all of
  them, the history fact uses the first, and the contract stays as it is.
  Alternative: change `history.schema.json` to hold a list of facts. Chosen
  to keep the contract stable for one bug fix; the remaining browser gap is
  filed as `history-multiple-sent-agent-messages`.
- Review level: self-review only. The change is a bounded parser and error
  wording change in the daemon and CLI, with no authority, session or
  architecture boundary move.

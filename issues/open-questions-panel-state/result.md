# Open questions panel keeps its inner state per conversation

The open questions panel's inner state now belongs to the conversation. The chosen question page, that page's scroll position, which of the answer or clarification fields was open and both unsent texts for every question are kept per identity and conversation in session storage, the same per-tab store and lifetime as the message field's draft. Leaving a conversation and returning by rail, search, browser history or a direct link restores the panel as it was; a reload does too. Another conversation or account never reads those keys, and sign-out clears them with the other identity-scoped keys. Two tabs keep independent texts, as the message field does.

A question answered, closed or withdrawn while away is not reopened on return. Its unsent text stays reachable through the retained draft entry, and a sent answer or clarification clears its draft even if the send settles after leaving; pending sends are part of the saved state so the clear is not lost on unmount. Returning no longer takes focus from the message field: the panel title and question heading are focused only on an explicit open, not on restoring a remembered panel. The panel's own open state continues to use the existing per-conversation panel memory.

## Decision on reload lifetime

`issues/open-question-page-and-thread/result.md` said question drafts did not survive a reload. No source reason required discarding them, so they now use the message field's session-storage lifetime and survive a reload in the same tab; that result was updated accordingly.

## Verification

- New host-backed Chromium spec `web/tests/open-questions-panel-state.spec.ts`: all 9 cases passed against synthetic Pi. They cover two conversations back and forth at 1440 and 390 px through search, rail, Back and a direct link with page, open field, scroll and both drafts restored; returning preserving message-field focus; a question closed, withdrawn or answered while away not reopening while its unsent text stays reachable; sent answers and clarifications leaving no draft across reload; panel scroll across return and reload; two tabs keeping independent drafts and sign-out clearing them.
- Stress repeat of the new spec: 2 repeats × 9 cases passed (18 ordinary-suite runs) with `OH_CPU_THROTTLE=4`, `OH_REPLY_DELAY_MS=250` and two workers; the lab config matches only `lab-*.spec.ts` and reported no tests to run.
- Existing `web/tests/open-questions.spec.ts`: 37 of 42 cases passed together with the new spec. The 5 reload cases were updated because the page and draft now persist across reload; the 3 fixture-send cases now wait for the daemon's settled status in their helper. All 8 affected cases passed on focused reruns.
- `scripts/test-web-fast.sh` passed before the final main rebase: generated UI reference check, Biome, TypeScript and 3,227 unit/component tests. After rebasing onto newer main, the same check had two unrelated source-scan test timeouts under load; both passed on immediate rerun, and the new browser spec passed 9/9 again after the rebase.
- No live installation was touched; host isolation was not retested because only browser session state and question component state changed.

## Changelog

- The open questions panel remembers each conversation's chosen question page, open field, scroll position and unsent answer and clarification texts across conversation switches and reloads, and clears a sent draft.

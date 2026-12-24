# Question pages, linked outputs, and answers during a turn

## Ketju: asking without answering

The question page has a separate clarification field. A request can wait in Pi's normal follow-up queue while the agent works. It neither settles the question nor replaces an answer draft. Each request and reply appears in the conversation, and the question page groups them into exchanges. The page shows a changed recommendation without reordering choices, a withdrawal with its reason, or that a turn finished without replying. A reply received after the decision reaches Pi remains in the conversation. Participants in a shared conversation can read delivered exchanges, not ask or answer from the page.

Independent review found three problems in the initial patch: withdrawals still counted as outstanding decisions, requests could disappear between leaving the queue and becoming native history, and multiple queued requests appeared in reverse order. All three were fixed and checked by focused race-enabled daemon tests. The Pi tool tests, web checks, generated-contract checks and schema validation passed.

The 17 affected host-backed Chromium cases passed, and the five Ketju cases passed again after rebasing. The browser journeys at 1440 and 390 CSS pixels use synthetic Pi. They show a queued request in a second window and after reload, the reply reaching both the page and the conversation, the recommendation moving without reordering choices, a second request sent only after reconnecting, a turn that finishes without an answer, and a final answer sent by choosing an option. A separate shared-conversation case reads the exchange with no ask or answer controls. Explain mode's clarification card fits at both widths in the checked English and Finnish layouts.

The reply screenshots at both widths were compared with *Ketju* by eye. The production page keeps Habitat's shared panel header and uses expandable exchange cards rather than timestamped chat bubbles inside the panel. It keeps the same reading order: explanation, prepared answers, replies, separate asking control, then the decision and the changed recommendation. The examples and their copy differ, so this is not a pixel match. The browser cases produce `ketju-queued-*`, `ketju-reply-*` and `ketju-explain-*` captures. No installation was touched; the conductor tracks the human trial separately.

## Answers during a turn

An answer sent while the agent works uses the ordinary conversation send path. The question shows the answer and says to send a message if you change your mind. There is no edit or take-back on the question. Other questions remain answerable. The host prevents accidental double sends, including from a second tab.

Ordinary queue controls still return plain text to the message field. A clear reply alone does not reopen a question: Pi can report removing an answer it has already selected for delivery. After Pi settles, a question with neither a queued answer nor an answer in native history reopens. If two answers do get through, they both appear in the conversation and the agent is told to follow the later one.

Focused race-enabled daemon tests cover admission, native delivery, Clear/Stop, held messages and history. The queue handoff regression models Pi delivering the very answer listed in its clear response: the answer stays fenced until settlement, then native history closes only the question with a delivered reply. The three Pi question-tool tests, 2,816 web tests and the web static/type and generated-contract checks passed. In the 12-case host-backed browser spec, both desktop and phone show the sent answer across windows and reload, refuse a double answer, restore plain text to the message field, and reopen questions only after the cleared queue and settled run are observed. The same journeys send another choice and a written answer while busy and see both in the transcript. The 1,440 px and 390 px captures show the answer and correction hint, without an editable answer field. Independent review asked for the late-delivery regression and found no product defect in the simplification. The browser uses synthetic Pi; no installed-host trial was run.

## First usable part: question pages and linked outputs

The default-off **Open question pages** experiment adds a question’s own page, a Markdown explanation, answer choices with their effects and recommendation, and up to three prepared answers. The owner can choose an answer from the card or page or write it on the page. Enter inserts a line; it never sends the answer. A question mark prompts a check before sending. Questions without the optional facts still use the old reply path.

The agent can attach up to three view or file offer IDs from the conversation. The card and page make the same open-beside and open-in-tab actions available as the original offer. A reference does not supply an address or title: the UI resolves it against host offer facts, checks the conversation, and shows a missing/unavailable state instead of opening a mismatch. A short question can link a web address without being parsed as Markdown.

## Proof and remaining work

Focused Go and contract checks and the Pi device tool test passed. The web static, type, unit and component checks passed (2,815 tests). The full open-questions browser spec passed (10 tests), and the two question-page cases passed again after rebasing, including the synthetic backup decision at 1440 and 390 CSS pixels: experiment off, related view beside the conversation, file in another tab, foreign and withdrawn offers, reload, a draft surviving an output change, and both answer styles. Explain mode describes the answer press and blocks it while the person explores.

The desktop and phone captures were compared with *Ketju*. The production panel keeps its shared header, and the back-to-list button is at the top of the page body. The explanation and prepared replies stay above the answer section. Unlike the prototype, this slice has no live clarification action to show there.

Independent review checked the native record, experiment masking, reply path and offer resolution. It caught an unmasked duplicate-open result, wrong-typed details hiding the base question, repeatable queued answers, missing send guards, and draft loss on panel changes. Those were addressed in this slice. This earlier proof did not cover live clarifications.

Reopening the panel after following an output or after reload starts from the list. Unsent drafts survive panel changes in the open conversation, but not a reload. A loaded page stays readable offline; no question text or clarification is saved in an offline cache.

## Decisions for later review

- Keep the normalized option labels and the additional facts in the existing native Pi record, rather than a second store or changing legacy labels to objects on the wire. Optional facts are masked when the experiment is off. At most 512 KiB of encoded question detail is sent in any snapshot; on exceptionally large snapshots the summary remains when its detail does not fit.
- Reuse the normal owner reply and offer open paths rather than creating question-specific write or output routes. No participant gained authority to send an answer or fetch the owner’s offers.
- Show a sent answer as answered rather than offering undo or change. A native cancellation receipt would need to distinguish answers Pi selected from answers it actually removed, for a race too rare to justify a new receipt or editable answer state. Reuse the ordinary message field for corrections and queue restoration. Keep the delivery fence until settlement, then trust the native queue and history rather than a browser receipt or a second answer store.
- Keep Ketju under the existing default-off Open question pages experiment rather than making people turn on a second switch for the same page. Questions without page details still use the legacy reply control. A running Pi learns the clarification action at its next managed launch.
- The owner's regular prompt carries a question reference and the send command ID; the tool's native reply entry carries that request ID and its own entry ID. This is recoverable from the current branch after a reload or rewind without a second store. Use follow-up delivery while busy; the clarification must not redirect what the agent is already doing.
- Keep recent withdrawal reasons in withdrawal order for pages already open, but do not count them as outstanding decisions. When exchanges exceed the detail budget, the conversation still holds the full history. A participant sees native exchanges only, not owner drafts, queued prompts, answer receipts, or offer actions.
- Apply the new Pi tool schema and its prompt guidance on a managed Pi launch, not by interrupting live work. The Settings card explains this. The browser and snapshot use the effective preference on their normal refresh paths.
- While a clarification waits, show Pi's queue without its take-back control. Pi clears the whole queue, so that control could not return just the ordinary messages. Stop still has its ordinary conversation-wide meaning.

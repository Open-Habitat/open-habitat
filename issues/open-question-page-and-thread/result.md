# Question pages, linked outputs, and answers during a turn

## Answers during a turn

An answer sent while the agent works uses the ordinary conversation send path. The question shows the answer and says to send a message if you change your mind. There is no edit or take-back on the question. Other questions remain answerable. The host prevents accidental double sends, including from a second tab.

Ordinary queue controls still return plain text to the message field. A clear reply alone does not reopen a question: Pi can report removing an answer it has already selected for delivery. After Pi settles, a question with neither a queued answer nor an answer in native history reopens. If two answers do get through, they both appear in the conversation and the agent is told to follow the later one.

Focused race-enabled daemon tests cover admission, native delivery, Clear/Stop, held messages and history. The queue handoff regression models Pi delivering the very answer listed in its clear response: the answer stays fenced until settlement, then native history closes only the question with a delivered reply. The three Pi question-tool tests, 2,816 web tests and the web static/type and generated-contract checks passed. In the 12-case host-backed browser spec, both desktop and phone show the sent answer across windows and reload, refuse a double answer, restore plain text to the message field, and reopen questions only after the cleared queue and settled run are observed. The same journeys send another choice and a written answer while busy and see both in the transcript. The 1,440 px and 390 px captures show the answer and correction hint, without an editable answer field. Independent review asked for the late-delivery regression and found no product defect in the simplification. The browser uses synthetic Pi; no installed-host trial was run.

Ketju is not implemented in this slice. Keep the issue in `testing`: live clarification requests and replies, their read-only shared view, reply and no-reply states, notifications away from the page, recommendation changes, withdrawal with a reason, and the full Ketju browser scenario still need implementation and verification.

## First usable part: question pages and linked outputs

The default-off **Open question pages** experiment adds a question’s own page, a Markdown explanation, answer choices with their effects and recommendation, and up to three prepared answers. The owner can choose an answer from the card or page or write it on the page. Enter inserts a line; it never sends the answer. A question mark prompts a check before sending. Questions without the optional facts still use the old reply path.

The agent can attach up to three view or file offer IDs from the conversation. The card and page make the same open-beside and open-in-tab actions available as the original offer. A reference does not supply an address or title: the UI resolves it against host offer facts, checks the conversation, and shows a missing/unavailable state instead of opening a mismatch. A short question can link a web address without being parsed as Markdown.

## Proof and remaining work

Focused Go and contract checks and the Pi device tool test passed. The web static, type, unit and component checks passed (2,815 tests). The full open-questions browser spec passed (10 tests), and the two question-page cases passed again after rebasing, including the synthetic backup decision at 1440 and 390 CSS pixels: experiment off, related view beside the conversation, file in another tab, foreign and withdrawn offers, reload, a draft surviving an output change, and both answer styles. Explain mode describes the answer press and blocks it while the person explores.

The desktop and phone captures were compared with *Ketju*. The production panel keeps its shared header, and the back-to-list button is at the top of the page body. The explanation and prepared replies stay above the answer section. Unlike the prototype, this slice has no live clarification action to show there.

Independent review checked the native record, experiment masking, reply path and offer resolution. It caught an unmasked duplicate-open result, wrong-typed details hiding the base question, repeatable queued answers, missing send guards, and draft loss on panel changes. Those were addressed in this slice. Status is `testing` for the first part, not completion of the thread.

The live clarification thread is not in this slice. Remaining: distinct clarification send/reply identities and native transcript projection, queued and no-reply states, notifications away from the page, recommendation changes and withdrawal with a reason, read-only questions for shared participants, and the busy/second-window clarification scenarios. There are no unfinished clarification controls. Reopening the panel after following an output or after reload starts from the list. An unsent answer survives panel changes in the open conversation, but not a reload.

## Decisions for later review

- Keep the normalized option labels and the additional facts in the existing native Pi record, rather than a second store or changing legacy labels to objects on the wire. Optional facts are masked when the experiment is off. At most 512 KiB of encoded question detail is sent in any snapshot; on exceptionally large snapshots the summary remains when its detail does not fit.
- Reuse the normal owner reply and offer open paths rather than creating question-specific write or output routes. No participant gained authority to send an answer or fetch the owner’s offers.
- Show a sent answer as answered rather than offering undo or change. A native cancellation receipt would need to distinguish answers Pi selected from answers it actually removed, for a race too rare to justify a new receipt or editable answer state. Reuse the ordinary message field for corrections and queue restoration. Keep the delivery fence until settlement, then trust the native queue and history rather than a browser receipt or a second answer store.
- Land busy answers without Ketju. The clarification thread needs its own native request/reply projection and end-to-end checks; busy answers can be used and verified without either.
- Apply the new Pi tool schema and its prompt guidance on a managed Pi launch, not by interrupting live work. The Settings card explains this. The browser and snapshot use the effective preference on their normal refresh paths.

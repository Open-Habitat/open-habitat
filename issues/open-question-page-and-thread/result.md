# First usable part: question pages and linked outputs

The default-off **Open question pages** experiment adds a question’s own page, a Markdown explanation, answer choices with their effects and recommendation, and up to three prepared answers. The owner can choose an answer from the card or page or write it on the page. Enter inserts a line; it never sends the answer. A question mark prompts a check before sending. Questions without the optional facts still use the old reply path.

The agent can attach up to three view or file offer IDs from the conversation. The card and page make the same open-beside and open-in-tab actions available as the original offer. A reference does not supply an address or title: the UI resolves it against host offer facts, checks the conversation, and shows a missing/unavailable state instead of opening a mismatch. A short question can link a web address without being parsed as Markdown.

## Proof and remaining work

Native branch/host projection tests, the Pi device tool test, and focused contract checks cover the format, bounds and compatibility. The browser spec covers both desktop and phone with a synthetic backup decision, including experiment-off, linked outputs, a foreign and withdrawn offer, reload, and answer controls. See the run report for executed checks and results.

The live clarification thread is not in this slice. Remaining: distinct clarification send/reply identities and native transcript projection, queued and no-reply states, notifications away from the page, recommendation changes and withdrawal with a reason, read-only questions for shared participants, and the busy/second-window clarification scenarios. There are no unfinished clarification controls. Reopening the panel after following an output or after reload starts from the list. An unsent answer survives panel changes in the open conversation, but not a reload.

## Decisions for later review

- Keep the normalized option labels and the additional facts in the existing native Pi record, rather than a second store or changing legacy labels to objects on the wire. Optional facts are masked when the experiment is off. At most 512 KiB of encoded question detail is sent in any snapshot; on exceptionally large snapshots the summary remains when its detail does not fit.
- Reuse the normal owner reply and offer open paths rather than creating question-specific write or output routes. No participant gained authority to send an answer or fetch the owner’s offers.
- While the agent is busy, the answer can be drafted but not sent from the page in this slice. A queued answer leaves the question open until Pi consumes it; enabling the answer button sooner would let a second press queue a contradictory answer. The next slice should derive the pending answer from the host, including across windows, rather than invent a browser-only receipt.
- Apply the new Pi tool schema and its prompt guidance on a managed Pi launch, not by interrupting live work. The Settings card explains this. The browser and snapshot use the effective preference on their normal refresh paths.

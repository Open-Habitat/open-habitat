# Result

Implemented and landed. In a shared conversation the agent can call `no_reply` alone to end a turn on a message that needs no answer. The person's message stays, no reply row appears, and the turn raises no Your turn, sound or owner decision card. See [analysis.md](analysis.md) for the design and acceptance checks.

## Decisions for later review

| Decision | Alternatives | Why |
| --- | --- | --- |
| Use a terminating Pi tool and native outcome evidence, scoped to one human input in a shared run. | Empty output, stripped text sentinel, or `quiet` section override; permit silence in solo or queued runs too. | The tool signals intent without placeholder text. Narrow scope avoids quietly discarding later input or follow-up work. |
| Show no reply or read mark. | Add a quiet mark to the triggering message. | No receipt is needed to reduce clutter. |
| A silent turn leaves attention exactly as it was: the reply, failure and turn start from before its input stand, so the rail returns to the section it had before the message (Your turn if the agent's last answer to the owner is still there). | Clear reply attention so the row drops to Quiet, as the first draft and analysis.md's "returns to Hiljaiset" sentence did. | Clearing would hide an earlier answer the owner has not seen just because someone else made small talk; silence should neither raise nor erase attention. |
| A participant message ended in silence is no waiting request; the owner's card for the request a participant run is answering appears only after facts read once the run settled. | Show the card during the run as before. | The owner has nothing to continue from before the answer, and a silent end must not flash a card. A real text-only answer shows its card one facts read later. |
| Known bookkeeping may sit inside a silent turn: the rewind checkpoint of kind `snapshot` and `turn-snapshot` start/end records. An edit's checkpoint update or any other entry breaks the proof. | Skip arbitrary custom entries; bind each record to the input's ID. | These records hold file state, not input or work; a fixed list fails closed on anything new. |
| Another agent's letter (`<agent-message`) or a scheduled run (`<scheduled-run`) is never offered silence. | Treat every RPC prompt as the owner's. | They are work handed over, not talk among people. |
| Silence counts as no recap exchange and no recap anchor, for manual and automatic recaps alike; a manual recap still reads the silent messages' text. | Anchor a manual recap to the silent input. | The recap read and generation must name the same latest message, or a fresh recap reads as stale. A manual recap after only a silent tail returns the existing recap. |
| Use the existing settlement event with a `no_reply` state and the covered input's key. | Add a read-receipt channel or overload a settled reply. | The browser can clear provisional work without treating the input key as a reply. |

## Evidence

- Pinned Pi RPC (`internal/daemon/pi-device-test`, 181 tests pass), including an owner turn with the production rewind and turn-snapshot extensions loaded, two silent turns in a row, a participant's silent message raising no waiting request, an agent letter not offered the tool, abort, retry, follow-up and requested continuation. The checkpoint test fails without the bookkeeping fix.
- Go: focused daemon fixtures for checkpoints, the settle snapshot after the mark, an edit checkpoint, rewind, later replies, recovery, recap counting and shared facts; full `./internal/daemon` run via `test-focused.sh`.
- Web unit suite and the multiplayer browser spec (5 tests, `OH_BROWSER_WORKERS=2`).
- Independent review (finder GPT Astra, verifier Claude Fable): two confirmed findings, both fixed in this branch (card flash after a silent settlement; manual recap anchor). No issues filed.
- Logs: `/var/tmp/agent-keep/agent-silent-acknowledge/`.

Live-provider qualification was not run; whether models use the tool well is unmeasured.

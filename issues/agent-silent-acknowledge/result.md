# Decisions for later review

See [analysis.md](analysis.md) for the acceptance checks. The draft is preserved on the worker branch, not landed.

| Decision | Alternatives | Why |
| --- | --- | --- |
| Use a terminating Pi tool and native outcome evidence, scoped to one human input in a shared run. | Empty output, stripped text sentinel, or `quiet` section override; permit silence in solo or queued runs too. | The tool signals intent without placeholder text. Narrow scope avoids quietly discarding later input or follow-up work. |
| Show no reply or read mark; let normal rail rules apply without a new reply. | Add a quiet mark to the triggering message or force the section to Hiljaiset. | No receipt is needed to reduce clutter, and a silent turn shouldn't override independent attention. |
| Don't count silence toward automatic recap eligibility. | Count every settled turn or suppress all recaps after silence. | Silence doesn't add an answer, but neither should it erase an earlier substantive exchange or block manual recap. |
| Require consecutive native input, assistant call, result and marker. | Skip arbitrary entries between the records. | A strict match fails closed over extra input, generated output, or branch changes. |
| Use the existing settlement event with a `no_reply` state and the covered input's key. | Add a read-receipt channel or overload a settled reply. | The browser can clear provisional work without treating the input key as a reply or changing the person's attention preferences. |

## Evidence and remaining gates

**Preserved, not landed.** The harvest rebased the draft and added pinned Pi RPC coverage for abort, provider retry, a later follow-up, and a requested continuation. All five focused RPC cases passed. This fixture does not load the complete production extension stack. Live-provider qualification was not attempted and was not a landing requirement.

The contract validator and generated-contract checks passed. The first web unit run passed (2,487 tests); the later focused run reported one Finnish scan failure. The focused daemon run exposed a recap regression: a metadata append could supersede a manual recap even when no new message arrived. The branch now compares the latest message observation rather than the raw leaf, but the filtered daemon rerun was not completed at handoff. The touched multiplayer spec did not pass: the participant message remained visible and status reached `no_reply`, but its no-reply assertion failed before the sound and reopen assertions. The trace also shows a false owner-action card for the silent participant turn: the shared waiting-request projection still treats that participant message as awaiting permission. The test should compare the pre-turn reply rows, including any existing interim reply, rather than assume exactly one `.ah-turn-reply` wrapper.

## Review assessment and next steps

Routine independent review was required because this changes native session state and journal ordering. The finder reviewed the harvested draft; the final-diff review and full assessment were not completed. Evidence and the finder report are in `/var/tmp/agent-keep/agent-silent-acknowledge/`.

- **Confirmed, fix with care:** The production rewind and turn-snapshot extensions append metadata between the owner's input and the assistant call. The review reproduced a refused solitary owner call with a checkpoint present. Make the native proof tolerate only known bookkeeping without letting it cross input, activity, errors or a branch change; test with the production extension stack.
- **Confirmed, fix with care:** `sharedFactsOf` marks each participant input as waiting, with no case for verified silence. The browser trace shows the resulting owner-action card. Settle only the request covered by the verified marker, and keep the companion's waiting-request scan consistent.
- **Still to verify:** the finder identified possible stale live-tail frames, a metadata append racing the settlement read, and scheduled or agent-letter prompts entering the owner path. Prove these boundaries before landing. The cache impact was not measured; keeping or dropping older silent human messages from automatic recap excerpts and retaining earlier independent reply attention need explicit behavior tests.

No new issues were filed: these are blockers or unverified concerns in the unlanded slice.

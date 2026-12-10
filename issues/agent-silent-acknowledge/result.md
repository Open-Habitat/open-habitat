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

Scripted owner and participant requests through Pi 1.9 RPC verify one model request for a successful solitary call, a matching persisted result and marker, and no marker on empty output, mixed calls, or prose plus a call. Focused extension and contract checks passed. This is not a live-provider qualification. The full daemon package run reached its outer time bound; the independent final-diff review, assessment, and full ordering and recovery acceptance matrix are not established.

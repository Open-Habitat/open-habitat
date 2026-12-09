# Decisions for later review

These are recommendations for implementation, not changes shipped by this analysis. See [analysis.md](analysis.md) for the source trace and acceptance checks.

| Decision | Alternatives | Why |
| --- | --- | --- |
| Use a terminating Pi tool and native outcome evidence, scoped to one human input in a shared run. | Empty output, stripped text sentinel, or `quiet` section override; permit silence in solo or queued runs too. | The tool signals intent without placeholder text. Narrow scope avoids quietly discarding later input or follow-up work. |
| Show no reply or read mark; let normal rail rules apply without a new reply. | Add a quiet mark to the triggering message or force the section to Hiljaiset. | No receipt is needed to reduce clutter, and a silent turn shouldn't override independent attention. |
| Don't count silence toward automatic recap eligibility. | Count every settled turn or suppress all recaps after silence. | Silence doesn't add an answer, but neither should it erase an earlier substantive exchange or block manual recap. |

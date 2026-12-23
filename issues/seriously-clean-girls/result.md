# Result

Verified cleanup now travels in the same list signal as a verified discard. The open Workers panel can remove a stale actionable row even when other observations in that refresh are incomplete. A merged worker with a branch or checkout still present keeps its cleanup row. Missing or unverifiable retained-work evidence is not removal evidence.

The daemon regression follows one run from unmerged and retained to landed and cleaned up under a partial inventory. It also checks a retained branch, a remaining checkout, and missing or unverifiable observations. The existing browser test covers the same removal signal leaving an open panel. No installed candidate was tested; confirm the transition there before closing.

## Decisions for later review

- Reuse `discarded_run_ids` as the positive list-removal signal, rather than adding a second field or treating all missing rows as gone. The browser already handles this signal in both the panel and background strip, and an unrelated inventory error must not clear rows the daemon did not verify.

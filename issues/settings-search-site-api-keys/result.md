# Result

The server Settings search includes Site API keys while an administrator can see that row, including when a site rule pauses an experiment they had enabled. The existing active result and its fragment are unchanged; the row remains absent for non-administrators and when the experiment was not chosen. The account's experiment toggle remains a separate personal search result.

**Evidence.** Before the fix, the new Finnish and English index assertions returned no server result for a paused choice. Browser coverage checks on, off, non-administrator, and the pause case, including that Enter lands on and focuses the actual row. The pause case supplies the preferences response to the real Settings UI; it does not test the daemon's rule calculation. All eleven cases in `settings-search.spec.ts` passed after rebasing. Web static checks, type checking, and all 2,810 unit and component tests passed.

**Decisions for later review.** Reuse the existing row and its localized labels; opt that row into search in the paused state rather than treating every paused experiment as enabled. The UI keeps this row available for viewing or removal, but other experiment-gated rows may disappear completely.

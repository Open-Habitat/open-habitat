# Result: large Taskfleet inventories

The account cited in the decision was already over the original limit. A repeat read of Taskfleet 0.24.0 returned about 4.70 MB for 2,229 runs, in about 0.39 seconds. A `--status pending` read returned about 36 kB in 0.20 seconds. These timings are one local observation, not a performance target. `--output jsonl` does not stream run rows: `run list` puts the entire `data.runs` array in one compact envelope on one line.

## Quick fix

- The daemon reads lists one JSON row at a time, retaining the projected Go records rather than buffering the raw response. Other Taskfleet commands keep a 4 MiB reply bound. Each list record and other individual JSON value has the same bound; a malformed, partial, timed-out, or failed reply is not a successful inventory.
- The snapshot rail and failed-worker attention, conversation inventory, wakes, Pi activity, takeover, workspace deletion, and worktree discovery/cleanup all share that reader. Existing creator and repository filters stay in place. Ended records remain visible when relevant, including for preserved worktrees.
- The Pi companion requests the conversation's creator scope and reads taken-over runs from outside that scope by exact ID. It no longer needs a whole-home inventory for catch-up or wait reminders.

## Verification

Focused daemon tests with the race detector passed, including a synthetic 7,001-run reply of about 8.9 MB with a live worker at the end. Separate cases reject malformed, oversized, truncated and nonzero-exit replies. The companion's catch-up, wait-reminder and process-extension tests passed (28 tests), including takeover catch-up when unfiltered inventory is unavailable. Focused Chromium specs passed for run takeover, worker badges and worktree cleanup. An independent review and targeted verifier checked stream lifetime, the deletion guard and takeover reads; the review's test-deadline finding was fixed without raising the production timeout.

## Lasting options

| Option | Benefit | Cost or limitation |
| --- | --- | --- |
| **Native bounded Taskfleet query (recommended)** | Narrow reads to live/recent/repository/creator evidence as appropriate. Stable cursor pages, or true row streaming with a completion signal, keep client response sizes bounded. | Define stable ordering and concurrent-change semantics, preserve existing output, and optimize server-side selection too. Filtering after projection reduces bytes but still walks the history; naïve pagination can even repeat the scan for each page. |
| Taskfleet archives old runs | Reduces hot storage and scan work across clients. | Needs explicit retention and archive access, and cannot hide ended runs that still own worktrees or are needed for reporting/recovery. Not required to improve the query. |
| Daemon-owned index | Fast repeated rail reads and selective lookups. | Duplicates native knowledge, needs invalidation, rebuild and stale-data semantics, and cannot become the authority for destructive checks. Prefer keeping query optimization with Taskfleet. |

Taskfleet follow-up: `run-list-bounded-inventory` (untriaged intake). Start with an opt-in bounded query and measure bytes, records opened, and wall time on a synthetic several-thousand-run home. Preserve a complete history/worktree query for callers that require it.

## Decisions for later review

- Stream the complete daemon list instead of using a live-only or recent-only cutoff. Terminal runs can still own worktrees or need attention; no supported selector expresses all those cases. An across-the-board cap increase would just move the break point.
- Scope the Pi companion instead of adding a second streaming parser. Its existing ownership rule already narrows the rows it needs; exact-ID reads retain the takeover exception. A single very large creator scope can still hit the companion's reply cap.
- Keep existing daemon command deadlines and fail closed on invalid/incomplete output. Streaming removes the account-wide raw byte cliff but does not bound the CLI's scanning cost or the daemon's projected row count. The upstream query should address those remaining costs.

## Yhteenveto ylläpitäjälle

Pitkä ajohistoria ei enää yksin piilota työntekijöitä tai estä työpuiden tarkistusta: palvelin lukee ajot tietue kerrallaan, ja Pi hakee vain keskustelun omat ja sille siirretyt ajot. Seuraavaksi kannattaa tehdä Taskfleetiin rajattu, sivutettava haku, jotta myös levyn luku ja käsittely pysyvät nopeina historian kasvaessa. Vanhoja ajoja ei tarvitse poistaa tämän vuoksi.

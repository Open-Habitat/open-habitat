# Result

The snapshot groups observed adoptable runs once by owning conversation; worktree discovery still uses the full inventory. Git watch cleanup now uses a complete workspace discovery, not marks shared by concurrent requests. Neither change alters the API or Taskfleet pin.

Five cold/warm pairs per condition on a synthetic fixture of 120 conversations, 36 Git workspaces and 12 ordinary linked places. Header latency medians, cold / warm, in ms:

| Runs | Parallel | Baseline | Group only | Git fix only | Both |
|---:|---:|---:|---:|---:|---:|
| 2,200 | 1 | 1007 / 350 | 832 / 195 | 1054 / 384 | 826 / 187 |
| 2,200 | 4 | 1011 / 622 | 965 / 415 | 1014 / 521 | 832 / 357 |
| 6,000 | 1 | 2162 / 778 | 1711 / 304 | 2191 / 770 | 1695 / 298 |
| 6,000 | 4 | 2279 / 1160 | 1785 / 526 | 2215 / 998 | 1676 / 337 |

Grouping reduced median conversation-row time by 91–98%. On four warm requests the Git fix removed main-workspace reruns: median total Git starts per wave fell from 1260 to 432 at 2,200 runs and from 1284 to 432 at 6,000. Linked-place Git still runs. Cold Taskfleet list starts remained one per request, warm starts zero.

All 400 timed responses matched the reference content for their fixture size after removing per-response IDs, timestamps and cursor identity. None timed out or omitted a Git summary. An injected Taskfleet deadline with four concurrent requests produced the same partial snapshots on baseline and combined builds: 18 places and 124 conversations instead of 12 and 120, no working-run counts, and a fresh list attempt on every warm request. A successful HTTP status was not treated as completeness.

The Git overlap regression reproduced on baseline in 8/8 attempts and passed on the fixed implementation. Focused race and functional tests cover attribution, fresh failure detail, linked-place refs, stale or partial catalogs, overflow, and real watch cleanup. This measures a fresh or warm controller on synthetic data, not a browser, a disk-cold system or a production workload.

# Warm return: product defect

The slash-menu prefetch kept its list and expiry inside the mounted composer. Returning to a retained conversation mounted a new composer and started another `/commands` read even though the previous catalog was fresh. The gate recorded that GET while status and history stayed warm.

The completed catalog and expiry now follow the bounded, identity-owned conversation window, scoped to its workspace. The warm-return case waits for the initial native list to be usable before measuring, and still rejects `/commands` along with unexpected status, history and other reads.

## Decisions for later review

- Retain only successful results, not in-flight work. The mounted composer still cancels work when leaving its source. A cold visit still prefetches, and a return with an expired catalog keeps the old list available until opening the menu, resolving a skill alias, or returning to the tab triggers revalidation. This preserves first-open speed without restoring route-driven reads.
- Reuse the window's existing bounds and lifetime rather than keeping a separate global inventory or adding browser persistence. Eviction or an identity reset drops the catalog with the window.

Evidence: `/var/tmp/agent-keep/warm-return-command-catalog/`.

Harvest logs: `/var/tmp/agent-keep/warm-return-command-catalog/01m9egk4q4sr6kq8fw4qehsych/`.

## Verification

On the harvest branch based on `d3d8b8a82`, the warm-return case passed 3/3 and the ten slash/composer cases passed all three runs with `OH_BROWSER_WORKERS=2`. Focused web passed all 2,476 tests. After rebasing onto `2ecae4ea8`, focused web, the warm-return case, and the ten slash/composer cases passed again. Focused self-review checked the final diff's workspace and identity scoping, eviction, stale catalog revalidation, and abort handling. The change only retains completed reads in browser memory; it does not change sessions, the wire contract, daemon state, or authorization.

On the original worker branch, the warm-return case passed five gate-seed runs and three 4× CPU-throttled runs (250 ms reply jitter), with the worker limit set to two. The ten focused slash/composer cases and focused web (2,476 tests) passed. Local review checked the cache scope, eviction, and late/aborted responses; no session, contract, daemon, or authorization behavior changed.

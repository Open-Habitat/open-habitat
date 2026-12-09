# Result

The worker inventory took retention from `run show`, but omitted an ended run as soon as its work was gone. A partial reply could therefore leave an old actionable row in the browser. The daemon now returns checked failed rows with `state: failed` and `preserved: false`. The Workers panel keeps the row without an attention mark, attention count, or Handle action. The conversation rail also checks recent failures for retained work. Taskfleet still owns the outcome and cleanup.

## Decisions for later review

- Keep recent handled failures alongside other ended workers rather than dropping them. Bound that history separately so it does not fill the existing live and retained work budget. Older runs remain accessible by run ID.
- Treat a missing or unverifiable observation as incomplete rather than proof of cleanup. On the rail, keep the old unseen-failure signal if the fresh detail read is inconclusive; share one short read budget across the snapshot rather than probing every historical failure.
- Use muted styling and an explicit handled label rather than a green success mark. The underlying result is still failure.

Routine independent review checked the read-only projection change and web consumers; no new state or authority. The separate pre-existing partial-read issue for cancelled or completed-but-unmerged workers was filed as `fiercely-unable-trip`.

# Result

A recently created workspace with no conversations now has a row under **New workspaces**, between **Running** and **Quiet**, and a marked button in a new conversation. The row opens the ordinary message field; nothing starts until Send. If the workspace already has a quick button, that button gets the mark without changing the button order. Otherwise the newest has a separate button, and the others come first after the quick choices in **Others**. The phone's waiting count still counts only conversations.

Both places use the same seven-day rule. The snapshot reports a directory's native birth time only when checkout readiness and the workspace's conversation inventory can be accounted for. Archived conversations and worktree conversations count. Old pages don't request the new field and their closed snapshot schema still works. A clone-shaped directory can stay in the ordinary workspace list while Git is fetching; the existing watcher keeps looking for completion without marking it as ready.

## Evidence

- Focused Go race tests covered negotiated and unnegotiated snapshots, native birth versus modified time, unreadable history, missing registered worktrees, archived history, and completion after the watcher's initial grace. The gateway confirmed that only a snapshot requesting the new field receives its opt-in. The contract check passed.
- TypeScript and 292 focused web unit and catalog checks passed. Two focused Chromium specs passed after rebasing onto local main: live clone/rename/removal, ten clones in two open views, stable presses and quick buttons, the compact sidebar, the phone's unchanged waiting count, keyboard focus, both Explain cards, and both marks disappearing after the first message.
- Compared product screenshots with the chosen round at 390, 900 and 1280 px in light and dark. The captures and `compare-*.png` sheets are in `~/.local/state/oh-conductor/day-0102/new-workspace/`, alongside the Finnish Explain cards.
- Astra found three gaps that were fixed in this change: a slow native fetch fell out of observation; a missing registered checkout could be mistaken for an empty history; and a newly arriving clone could take over a pressed composer button.

## Limits

The checks use synthetic homes and local Git, not an installed host or a physical screen reader. The watcher is bounded and Git can look just like a newly made directory before it writes any evidence of cloning. A deliberately indexless checkout doesn't get a mark without positive evidence that it is ready. A pruned, nonstandard worktree with no remaining association to its former parent cannot be reconstructed from a Pi session's path alone.

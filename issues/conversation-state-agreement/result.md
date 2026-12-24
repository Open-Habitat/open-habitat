# Result

The cards on the home and workspace pages now use the same conversation-status projection as the sidebar. The workspace's waiting count uses that projection's Your turn membership, including a read reply that still awaits the person. The home totals also use the sidebar's per-workspace totals. Hidden workspaces keep their own page and status projection without adding sidebar rows or hints.

## Proof and limits

The browser regression uses a real synthetic conversation and a read reply, then reloads with a snapshot that no longer has a current process or command observation. Before the fix the desktop card said its state was unknown while the sidebar still had the read reply. The Playwright regression passed at 1440 and 390 CSS pixels in Chromium, checking the sidebar, workspace card and waiting count, and home card. It does not install or upgrade a live server.

## Decisions for later review

- Reuse the sidebar's existing turn rules, rather than deriving another version from the process state. A read receipt and latest reply may establish whose turn it is even when the daemon can no longer identify the old process.
- Keep status projection separate from archive eligibility. Which controls may write still depends on the underlying process and conversation facts, not on the card's wording.

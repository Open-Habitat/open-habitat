# Ideation handoff

[Ideation](ideation.md) inventories the current UI from source and compares four placements. The issue stays open with preparation pending; no prototype or product change was made.

## Decisions for later review

- **Placement:** Try the affected action first rather than a conversation-wide notice, rail-only mark, or central status panel. At the point of failure, the person already knows what they were trying to do. Test a rail link separately for background visibility.
- **Clearing:** Prefer quiet removal after matching evidence over a permanent warning or always showing a recovery message. Keep the failed action in history, and test whether a brief recovery message helps with background work.
- **Evidence and next action:** Use only the affected scope and the retry or readback that the current owner can establish, rather than assuming global downtime or offering generic replay. Mock explicit throttling for the prototype; production classification is not established by this ideation.

Review: source cross-check and self-review of the documentation-only diff. No session, contract, daemon, or authorization behavior changed; independent code review and runtime testing were not applicable. No live outage was induced.

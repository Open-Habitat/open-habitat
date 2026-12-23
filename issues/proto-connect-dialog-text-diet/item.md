---
created: 2026-12-04
updated: 2026-12-23
type: feature
reporter: jari
status: done
priority: normal
provenance: maintainer
closed: 2026-12-23
lane_seq: 1
preparation: pending
---

# Prototype: connect dialogs without the walls of text (IPRally and the others)

## Description

## Description

Maintainer 4.12.2026 (test installation, IPRally connect dialog): the connect dialogs carry far too much text. The IPRally dialog shows, before one button: what the agents get, how the tab and copy-back works, licence requirements and a legal disclaimer, a whole "if sign-in fails" section with a pasteable request to the company's IPRally administrator that mentions loopback callbacks, ports and Client ID Metadata Documents, and a generic warning that agents can send mail and change calendars, which does not even apply to a read-only patent search. "It cannot be the interface like this. Clean these up, and think what it should look like."

Scope: the account connect dialogs in Settings › Integrations (IPRally, and the same pattern in the other connect dialogs: Microsoft, Google, Atlassian/Trello, Gitea/GitLab where it applies). `web/src/text/iprally.ts`, `integrations.tsx`.

## Quick Test

Opening a connect dialog, a person sees what they are connecting, what the agents get and one button; troubleshooting and administrator detail are reachable only when they are needed.

## Decisions

### 2026-12-04T12:16:57Z · @jari

(via conductor) Maintainer 4.12.2026: once the IPRally dialog is designed, the same philosophy applies to every other dialog in the product that shows walls of text like this, not only the connect dialogs. After the design is chosen: inventory all dialogs with long text and apply it to each.

### 2026-12-06T16:31:32Z · @jari

(via conductor) Make the IPRally connect dialog look as much like the other already-designed dialogs as possible. Reuse their layout, visual style and controls rather than inventing an IPRally-specific pattern. Keep the opening short and clear: what is being connected, what agents can do (read-only), and one primary action to sign in. Show instructions at the step where they are needed; keep troubleshooting and administrator details out of the opening and available on demand or after a failure. Next: use the existing dialogs as the visual reference when preparing the IPRally change.

## Comments

### 2026-12-06T18:32:56Z · @taskfleet-agent

IPRally implementation verified in run 01m969ca6101zvgaqvwprv55r5. Focused web checks passed (Biome, TypeScript, 2,466 Vitest tests). The locked, isolated Chromium run passed all 9 cases across IPRally, Google personal accounts, Atlassian and Trello. IPRally checks covered the opening against the Trello shell at 390 and 1440 px in Finnish and English, light and dark; dismissal and focus return; the intercepted provider tab, paste validation, a simulated missing attempt and restart, provider refusal, and copying the static administrator request without a write. No live IPRally, push, or deployment. Other providers’ dialog redesigns remain out of scope.

### 2026-12-21T21:21:39Z · @audit

Shipped; recommend closing. `yhdista-tili-1` led to the existing shell with help at the relevant step: IPRally `01d7eed87` (`Integrations.tsx`: read-only opening, paste/help later). All five ranked openings in `dialog-inventory.md` followed by v0.1.14: Atlassian/Trello `9c2c0e9bb`, Microsoft/Google `780a052c9`, Google audience `cd9add46a`, Apple `ef7ea4377`, conversation links `44d743416`. Gitea/GitLab already collapsed instructions. This did not deliver same-level consent repair (`proto-mcp-connect-dialog`). Keep the shared card, phone menu and expired-login return path with `integrations-unification` (`integraatiot-1` through `-3`), not another copy round.

### 2026-12-23T19:14:31Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.

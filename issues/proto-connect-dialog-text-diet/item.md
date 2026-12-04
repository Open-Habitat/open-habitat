---
created: 2026-12-04
updated: 2026-12-04
type: feature
reporter: jari
status: open
priority: normal
provenance: maintainer
lane: connect-dialog-diet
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

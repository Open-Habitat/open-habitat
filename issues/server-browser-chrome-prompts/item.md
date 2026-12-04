---
created: 2026-12-04
updated: 2026-12-04
type: bug
reporter: jari
status: testing
priority: normal
provenance: maintainer
lane: server-browser-chrome-policy
lane_seq: 1
preparation: ready
---

# Server browser: Chrome's save-address and other own prompts block the agent; turn them off on every installation

## Description

## Description

Maintainer report (4.12.2026, a pilot installation): the server browser got stuck when an agent typed a postal address into a page. Chrome opened its own bubble offering to save the address to Chrome's autofill data, and the agent could not get past it. Chrome's own offers (save address, save card, save password, translate, notifications, default-browser and sign-in prompts and similar) serve a person at their own desktop, not an agent driving a shared server's browser, and they block the page.

All installations must have them off, existing ones included, so it belongs to what `open-habitat host apply` installs, not to one machine's hand edit. `internal/host/server_browser_linux.go` already installs root-owned files for the browser package (`installPolicy`); `internal/daemon/browser_linux.go` launches Chrome.

## Quick Test

On a host after `host apply`, have the agent fill an address form and a login form in the server browser: no Chrome save/translate bubble appears, and `chrome://policy` shows the policies as managed. `host check` reports a missing or changed policy file.

## Comments

### 2026-12-04T08:19:44Z · @jari

(via conductor) Second anonymized report from a production deployment, 4.12.2026: after the agent filled a registration form with `browser type`, Chrome offered to save the address in the person's view and confused the hand-off. Expected: autofill and password save prompts off by default (already the scope of this issue).

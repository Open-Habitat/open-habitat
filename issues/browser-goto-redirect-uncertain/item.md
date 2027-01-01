---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: open
priority: high
provenance: agent
source_ref: browser-goto-redirect-20270101
lane: unlaned
preparation: ready
---

# Opening a page that redirects to a sign-in fails without naming its tab

## Description

`open-habitat agent browser goto <url>` on a page that redirects by script to an identity provider's sign-in ends in `browser_action_uncertain` ("goto failed or timed out; it may have acted … Runtime.evaluate refused"). The tab did open and ended on the sign-in page. The error does not name the tab, so the agent has to find it through `status` or `tabs`.

Reported, anonymised, from a production installation, on every attempt with a new tab. Seen once more on the maintainer's installation on 2027-01-01 (0.6.0) with a cloud provider's public administration portal, which redirects to its sign-in the same way; that is a reproduction without an account.

Probable cause, not verified: the page navigates between the load event and the read of the page's address and title, so the script's context is gone when `goto` evaluates in it. The browser skill says a failed `goto` names its tab when it can.

## Expected

A redirect during the load is ordinary: `goto` follows it within its time limit and returns the page it ended on. If it cannot tell, the error has the tab's ID.

## Acceptance Criteria

- [ ] `goto` on a page that redirects by script, once or several times, also to another site, succeeds and returns the final address, title and tab.
- [ ] Whenever a tab was opened and the command fails, the error carries its ID.
- [ ] `click`, `text` and `eval` do not fail the same way just after a navigation, or say so with the tab's ID.

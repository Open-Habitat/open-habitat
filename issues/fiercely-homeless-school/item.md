---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mbab9n9551278tmq08th7t4s/phone-plus-over-page-strip
originating_run: 01mbab9n9551278tmq08th7t4s
originating_run_kind: spinoff
---

# The phone's New conversation plus covers a strip shown above the page

## Description

On a phone-width conversation page, the New conversation plus covers the right end of any strip shown above the page, such as the notice that an upgrade is coming.

## Steps to reproduce

1. Open a conversation at 390 px width with the new shell.
2. Have the installation announce an upgrade, so that the page strip ("Habitat päivitetään klo …") is shown.

## What happens

The plus is drawn on top of the strip, over its text or its action, and the conversation header keeps an empty space where the plus should be.

## Cause

`web/src/app/NewConversationTools.css` places `.ncp-phone-plus` with `position: fixed` and a `top` counted from the window. A strip above `.ah-shell-body` moves the header down, but not the plus. Found while the production components were drawn together in the `claude-sign-in-ends-soon` prototype round; the round contains the plus in `main` (`contain: layout`), which puts it back beside the title.

## Acceptance Criteria

- [ ] With a page strip shown at phone width, the plus stands in the conversation header and covers nothing.

---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: fixed
priority: high
provenance: other
provenance_detail: found while preparing a prototype round
source_ref: taskfleet:01map0hx7ka8j3khs91wn7e0f8/phone-drawer
originating_run: 01map0hx7ka8j3khs91wn7e0f8
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-25
---

# Phone: the server browser opens behind the navigation drawer

## Description

On a phone, pressing the server browser's row in the navigation drawer opens the browser, but the drawer stays open over it. The person sees no change except the row's state, and nothing says that the browser is behind the drawer.

Seen in the synthetic lab at 390 × 844: open the drawer, press *Oma selain*, wait. Ten seconds later the `browser-view` panel is in the page and `.ah-mobile-open` is still set. The drawer closes on a navigation, and this row opens a panel without one (`Shell` in `web/src/components/Navigation.tsx`, `useServerBrowserRail` in `web/src/app/ServerBrowser.tsx`).

## Quick Test

On a phone, open the drawer and press the server browser's row. The drawer closes and the browser is in view; Back or closing the browser returns to the page that was there.

Related: @server-browser-hard-to-find

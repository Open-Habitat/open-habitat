---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-B01FE0-warning
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Claude usage-limit warnings still render only inside the collapsed work section

## Description

Seen in a maintainer recording on v0.1.15 (12.12.2026), and still the case on v0.1.16: a non-terminal Claude usage warning ("Claude rate limit warning: 84% used (seven_day)") reaches the browser as an extension notice and renders only inside the collapsed work section as "Laajennuksen ilmoitus". The person learns about it only by opening the work section. The fix in `quota-notice-hidden-in-thinking` lifts only terminal notices (limit reached, quota exceeded) and left approaching-limit warnings unchanged on purpose.

Expected: a usage-limit warning is visible on the turn as a compact, non-alarming notice (it does not stop the turn), live and after reload, with the route and the window it refers to; terminal notices stay as they are. Classify it in both the live path (`extension.visible`, `web/src/app/conversationEvents.ts`) and the saved-history path (`internal/daemon/provider_limit_linux.go`), and cover the other providers' approaching-limit warnings the same way where they exist.

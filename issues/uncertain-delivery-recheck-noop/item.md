---
created: 2026-11-29
updated: 2026-11-29
type: bug
reporter: jari
status: testing
priority: high
provenance: chat
source_ref: chat:conductor-2911/recheck-noop
lane: unlaned
preparation: ready
---

# Uncertain-delivery notice: 'Tarkista keskustelun tila' does nothing

## Description

A person on a pilot installation (v0.1.9) reports that pressing **Tarkista keskustelun tila** does nothing. The notice above the composer read:

> Ei tiedossa, saiko agentti viestin
> Tarkistettu klo 20.05.42: viesti ei näy keskustelussa, eikä ole varmistunut, ettei agentti saanut sitä.

The button (`txt.recheck`, `web/src/app/BrowserConversation.tsx` around the uncertain-delivery notice) shows focus when pressed, but nothing visible changes: the timestamp does not move, no progress is shown, and the notice stays. Expected: the press starts a fresh check of the conversation's state, shows that it is checking, and then either resolves the notice (the message is in the history, or confirmed not received with a way to resend) or updates the "Tarkistettu klo" time.

Reported by the maintainer on 29.11.2026 from a household member's use; screenshot not committed.

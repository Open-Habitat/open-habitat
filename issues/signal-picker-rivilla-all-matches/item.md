---
created: 2026-12-15
updated: 2026-12-15
type: feature
reporter: jari
status: testing
priority: normal
related: ['@signal-chat-picker-numbers-no-names']
provenance: chat
preparation: ready
lane: signal-picker
lane_seq: 1
collision: [web/src/components/MessagingSettings.tsx, web/src/app/messagingSettings.ts]
commits:
- hash: c295748ac
  summary: Disambiguate Signal chats and select the current matches
---

# Signal chat picker: Rivillä disambiguation and select all matches

# Signal chat picker: Rivillä disambiguation and select all matches

## Description

Implementation of two selected Signal chat picker refinements on top of the shipped Viimeisimmät picker (`signal-chat-picker-numbers-no-names`, in testing).

- **Rivillä** (direction 1 of `design-system/prototypes/rounds/2026-12-15-signal-nimihaku-snt8gg`): the list stays plain; only same-named and unnamed rows get a second line (number, Signal profile name, shared group, or "Tunnista numerosta"). Names synced from the phone while picking rename rows in place (marks "uusi nimi", "ennen +358 …"), and a status line says which selected number got a name. Selection never changes because of sync. Chips and the saved card show same-named contacts with the number's tail (`Aino Esimerkki ·0122`). Search matches name, Signal name and at least three digits of the number.
- **Kaikki osumat** (direction 3 of `design-system/prototypes/rounds/2026-12-15-signal-valinnat-m8kh66`, Jari 15.12.2026: "tehdään se"): a count and a bulk "select all matches" appear only when a search or time filter is active. It selects exactly the current matches, never future matches. Hidden and earlier selections are kept, exceptions can be removed and the bulk action undone, and nothing is granted before an explicit save. Unknown activity is not treated as inactivity.

The prototypes are the visual reference. The real-device sync check remains a separate trial.

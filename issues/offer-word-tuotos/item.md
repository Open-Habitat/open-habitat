---
created: 2026-12-21
updated: 2026-12-21
type: improvement
status: testing
priority: normal
lane: offer-word-tuotos
preparation: ready
---

# Finnish UI: call file and view offers 'tuotos' instead of 'tarjous'

## Description

Wherever the Finnish interface, its help texts, the `open-habitat-ui` skill or the Finnish site rules call a file or view offer a "tarjous" (tiedostotarjous, näkymätarjous, tarjouskortti, tarjousraja), use "tuotos" instead: "tuotos", "tuotoskortti", "tuotosten kokoraja". The interface already calls the conversation's collection "Tuotokset", and "tarjous" reads as a sales offer.

Maintainer decision 21.12.2026: "tuotos" is the word.

Scope: user-visible Finnish text, the Finnish parts of shipped skills and guides, and tests and stories that assert those strings. English UI text, CLI commands (`agent view offer`, `agent file offer`), JSON fields and code identifiers stay as they are.

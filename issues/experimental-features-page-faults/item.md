---
created: 2026-12-29
updated: 2026-12-29
type: bug
reporter: jari
status: in-progress
priority: normal
provenance: conductor
source_ref: taskfleet:01mazzvw6q06md174snm0te850/experimental-features-page-faults
originating_run: 01mazzvw6q06md174snm0te850
originating_run_kind: spinoff
---

# Experimental features page: hide withheld features and require an example for every shown card

## Description

# Experimental features page: withheld features shown and cards without examples

The maintainer looked at Settings › Kokeelliset ominaisuudet on the test server (29.12.2026, main `74481f592`):

1. An example picture was an empty dark box on a shown card. Every card shown to a person must have a drawn example; a test over the catalogue must make a missing example fail.
2. *Sivuvastaus* and *Jatkuvat ajastukset* stood on the page with "Ei käytettävissä tässä versiossa", and he had to ask what they were.

A feature this version withholds (`landed: false`) must not appear on the page, must not be found by settings search, and must not be named to a person in the interface's own explanations. The catalogue, the server's checks and the administrator's rules keep knowing it as now, except that the rules page hides it from an administrator's choices when choosing it would do nothing. When no experiment can be shown to a person, the page and its settings entry say so in one line or are absent, whichever is simplest.

`Agentti näyttää` (`agent-show`) is graduated under @graduate-agent-show; `Palvelimen tila` is left to the Server state graduation.

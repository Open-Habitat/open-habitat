---
created: 2026-12-16
updated: 2026-12-25
type: task
status: deferred
priority: normal
provenance: other
provenance_detail: conductor brief
source_ref: taskfleet:01m9zn6zszrgxg1q0bak8ts2at/brief:proto-function-home-pages
originating_run: 01m9zn6zszrgxg1q0bak8ts2at
originating_run_kind: spinoff
preparation: pending
---

# Prototype richer home pages for an organisation's functions

## Description

Organisations that roll Habitat out to everyone (20–30 people, mostly not
software developers) need richer home pages tailored to each of their
functions: finance, sales, customer projects, HR and administration,
management reporting, product development. Today a signed-in person sees the
conversation list and a workspace's static *Aloita tästä* page, which says
nothing about their own work. Organisations also want a visual directory of
their ready-made tools and reports, so that onboarding can be handed over and a
new person manages without a guide.

This item carries the prototype rounds that compare what such a page is and
how it comes about: who defines it (the function, an administrator or the
person), where it lives (the shared repository or the person's own space), and
which states a person actually meets (fresh, stale, missing connection, new
user without history, the agent still assembling). Personal figures never go
into the shared repository.

Prototype only; no production changes. The chosen direction becomes the spec
for a later implementation item.

## Sources

- Round 1: `design-system/prototypes/rounds/2026-12-16-toimintojen-etusivut-1/`
  (build with `node design-system/prototypes/build-round.mjs rounds/2026-12-16-toimintojen-etusivut-1`).
- Result and questions: `result.md` in this directory.

## Comments

### 2026-12-22T12:29:13Z · @conductor

Jari 22.12.2026: deferred. Nobody has yet worked out who the function home pages are for and why; reopen only when a real user need names that.

### 2026-12-25T07:03:40Z · @conductor

A users' meeting on 22.12.2026 named two needs. A new person wants to look around at their own pace. An organisation wants quick access to its own documentation, for example a readable list of its repositories and what each is for. The second works today: the introduction of a workspace's start page (.agents/start-page.md) is Markdown and shows a link to an outside address. Whether that place is enough, or the home page needs links of the organisation's own, is for the maintainer; the first-look round (first-conversation-hard-to-find) covers part of the first. Still deferred.

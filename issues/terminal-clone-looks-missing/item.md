---
created: 2026-12-31
updated: 2027-01-02
type: improvement
reporter: jari
status: testing
priority: low
preparation: ready
lane: unlaned
---

# A repository cloned in the terminal looks missing

_Source: chat:2026-12-31/first-own-site-setup_

## Description

A repository cloned in the terminal appeared under *Workspaces* but not in the sidebar, because the sidebar lists conversations and it had none. In a guided setup this looked like a failed clone.

## Acceptance Criteria

- [ ] A person who has just cloned a repository in the terminal finds it from where they are looking, for example among the quick workspaces of a new conversation, without knowing that the sidebar lists conversations only

## Decisions

### 2027-01-02T04:24:59Z · @jari

(via conductor) 2.1.2027 on round 1, translated: "Is it somehow excluded that this has both the sidebar and its own tab under the new conversation?" It is not: both directions follow from one rule, so both are built: Sivupalkki, and the marked workspace button of Keskustelu in a new conversation.

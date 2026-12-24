---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01makfrkf0s5yej0wj2h5ne5et/share-search-unspaced-names
originating_run: 01makfrkf0s5yej0wj2h5ne5et
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-24
---

# Sharing search does not find a given name written without a space

## Description

## Description

The person search in **Selected people** (sharing an output within the server) matches only the beginnings of words, and words are split at spaces and hyphens. A Japanese or Chinese name written without a space, such as 山田花子 or 林晓雨, is therefore found by its family name but not by its given name (花子, 晓雨).

The settings search already matches unspaced scripts at any place (`web/src/app/settingsIndex.ts`); `sharePersonMatches` in `web/src/components/ViewSharingMenu.tsx` does not.

## Acceptance Criteria

- [x] A query in an unspaced script finds a name that contains it at any place; Latin names keep matching at the beginning of a word.

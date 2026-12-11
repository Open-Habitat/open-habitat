# Multiplayer on the conversation row (Kasvot), implemented

Direction 1 *Kasvot* of round C2, no extra row. The people stand as initials at
the row's end, before the age; the status mark stays the agent's.

- `components/RowFaces.tsx` / `.css`: a face per person, at most three, the
  rest as "+n". Order: who writes (three dots, green dot), who is here (green
  dot), who is invited (dashed outline), and when nobody is here the people
  hollow, so a shared row is told from a private one. Narrow rail: one face on
  the cell's corner (the most immediate; hollow people show nothing there).
  Phone drawer: the same row as wide.
- The faces are decorative; the row's description (tooltip and hidden text, the
  narrow cell's text too) says it in Finnish and English: "Moninpeli · Eero
  kirjoittaa · Ville paikalla · Kaisa kutsuttu, ei vielä liittynyt", "Multiplayer · …
  is typing". Text in `text/multiplayer.ts` (`row`).
- Data: the owner's record and facts the browser already reads for the open
  conversation (`useSharedOwner`), handed to the rail through
  `components/rowPeople.ts` (`publishRowPeople`, `useRowPeople`) by
  `useRowPeopleOf`. Nothing new is read; the host and the contract are
  unchanged.
- The archive/rename buttons that take the age's place on hover also hide the
  faces, so the two never overlap.

## Verification

Under `umask 077`, logs in `/var/tmp/agent-scratch/faces-*.log`:

- `./scripts/test-focused.sh --area web`: biome, tsc, **294 files / 2,519 tests
  passed**, including `RowFaces.test.tsx` (ordering, three at most, words in
  both languages, hollow, narrow cell, clearing) and the type-scale guard.
- Browser, `OH_BROWSER_WORKERS=2`: the new host-backed spec `multiplayer.spec.ts`
  `@rail-faces` (owner invites a real second user who joins: face with green dot
  at 1280, narrow rail cell 40×40 with one face, phone drawer row one line high
  40–56 px; row height unchanged by the faces) plus the rest of
  `multiplayer.spec.ts`, `rail-groups`, `rail-now`, `rail-archive`,
  `rail-hover-marks`, `worker-badges`: 19 passed. The whole suite was not run.
- Contrast: the initial is the page colour on the hue; computed 5.9–6.7 (Päivä),
  9.1–11.1 (Yö) and 13.0–14.6 (Korkea kontrasti), all over 4.5.
- Not done: a screenshot review of the faces in the three themes, and the
  Explain-mode card for the faces.

## Review

Focused self-review. UI-only: no session, contract, daemon state or
authorization change, so no `/llm-review` plus `/assess-findings`.

## Decisions for later review

- **Faces only on the open conversation's row.** The browser holds other
  people's data for that one conversation only; no rail-wide fact exists. Rows
  of other shared conversations look private until it does. Alternative: poll
  every row's members (N reads per poll, most for private conversations). Filed
  as an intake item for the host fact (a contract and daemon change, so it
  needs a recommendation first).
- **No count of new messages, no second line.** No per-row unread fact exists
  and Jari ruled out extra rows; the round's count and the narrow cell's count
  fallback are left out.
- **Colours are the round's four hues** (`--ah-glyph-1, 2, 5, 6`) as fills,
  chosen by hashing the subject; production's avatar uses all seven as a ring.
  Why: the round's choice was checked for the initial's contrast.
- **Invitations show to the owner** whoever else is here, as in the round; a
  participant's own shared rows are not in the ordinary rail yet.
- **Hover hides the faces** with the age, rather than shrinking the title.

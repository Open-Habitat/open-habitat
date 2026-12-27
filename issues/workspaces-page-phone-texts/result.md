# Texts on the Workspaces page stay whole on a phone

## What changed

- The Workspaces heading keeps its word whole. The header gives the title its
  min-content width and lets its actions wrap under it; the page title overrides
  the global `main h1` wrapping for its Latin and CJK words, so `Workspaces`,
  `Työtilat`, `ワークスペース`, `工作区` and `工作區` no longer break inside a
  word at 320, 390 or 430 px.
- The archive search field uses shorter placeholders (`Hae…`, `Search…`,
  `検索…`, `搜索…`, `搜尋…`) that fit beside the workspace filter at the phone
  widths; the accessible name remains `Hae keskusteluista` /
  `Search conversations` / the language's full label.
- A workspace wait badge uses an ordinary space between the count and its word
  (also in Japanese), with `white-space: nowrap` and a small `word-spacing` so
  the two stay visibly apart for the eye and the screen reader reads a word
  break. `newShellText.test.ts` records the ordinary space.

## Other places at 320 px (checked; not repaired)

- New conversation: heading, workspace lead and picker fit; long workspace
  names ellipsize in the picker as designed.
- A conversation's head: long titles still break inside words in the narrow
  title column at 320 px (the header controls leave roughly 57 px on the
  tightest rows). Repairing that needs a header layout decision, so it is left
  here.
- The phone waiting list: its toggle and rows fit at 320 px; Japanese and
  Chinese keep their idiomatic no-space count wording (`3件が返答待ち`,
  `3个对话等待你回应`).
- Outputs, Schedules and Settings' first page: headings, summaries, empty
  states and the settings search hint fit whole at 320 px.

## Proof

- `web/src/app/newShellText.test.ts` and `web/src/i18n/catalogs.test.ts`:
  259 tests passed.
- `web/tests/lab-workspaces-page.spec.ts` (`@new-shell`): 8 passed, including
  the new measurement test across fi, en-US, en-GB, zh-CN, zh-TW and ja at
  320, 390 and 430 px: no heading word breaks, search placeholder fits its
  content box, aria-label stays non-empty, wait badge has an ordinary space and
  at least 3 px visual gap, and no horizontal page overflow. The screenshot
  test captured all 36 language × theme × width pictures.
- Pictures inspected: `/var/tmp/agent-keep/workspaces-page-phone-texts/`
  (36 PNGs, not committed).
- `npx tsc --noEmit` and biome check on the changed files passed.

## Changelog

The Workspaces page's heading, archive search hint and workspace wait counts
now fit whole on a phone in every shipped language.

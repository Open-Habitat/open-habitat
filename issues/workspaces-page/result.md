# The page of workspaces: what waits, the workspaces and one archive

Implemented behind one experimental switch (`new-shell`) shared by the shell
changes. With the switch off nothing changes.

## What changed

- **Switch and strip.** `new-shell` in the experimental catalog and settings,
  with the light strip of places (`Työtilat`, `Tuotokset`, `Ajastukset`,
  `Selain`, `Käytössä`, `Haku`) at the rail's edge on desktop, in the
  collapsed rail and as rows in the phone drawer. The strip uses production
  controls and the short labels of the new shell. The present rail rows stay
  for the pieces that have not landed yet.
- **The page.** `/workspaces` shows the waiting rows (a press opens the
  conversation; nothing is handled on the page), every visible workspace in
  name order with its state and plus, hidden workspaces with restore, and add
  workspace. A waiting row says its question, the recap's next step, or the
  first line of the last reply from `last_reply.first_line` (the snapshot
  request sends `X-Open-Habitat-Reply-Line: 1`).
- **The archive.** Below the workspaces, one archive for all workspaces, by
  day inside this week, last week, earlier this month and month headings, with
  a workspace filter and the product's own search in the field (the same
  `rankGroups`/`/api/v1/search` path as Ctrl+K). Rows are drawn sixty at a
  time and the page's place (scroll, query, filter, loaded count and a
  restored row) comes back from a conversation. An unreadable archive
  (annotation or `pi_history` unconfirmed) says so inside the archive with
  `Lue uudelleen`, and the rest of the page works. Only archived rows in sight
  read their recap, and the reads are cached per conversation/revision.
- **Workspace page link.** The workspace's own page replaces its old archive
  details with `Arkisto · N` linking to
  `/workspaces?archive=<workspace_id>`, which opens the shared archive with
  that workspace chosen.

## Proof

- `web/src/app/workspacesPageState.test.ts`: day/week/month grouping, order,
  ages and the page's saved place/reset.
- `web/tests/lab-workspaces-page.spec.ts` (`@new-shell`): ten waiting rows
  fully in sight at 1280 × 800 and 900 × 800, including a question, a recap's
  next step and the last reply's first line (and the snapshot request carries
  `X-Open-Habitat-Reply-Line: 1`); strip on desktop, collapsed and
  phone drawer; 15 workspaces plus hidden; 400 archived rows drawn 60 at a
  time with no recap read for out-of-sight rows (and far rows never read);
  last week's conversation found by browsing and by a word; workspace filter
  and workspace-page link; unreadable archive notice while waiting rows and
  search still work; restoring a browser conversation yields an enabled
  message field and going back restores the filter, scroll position and the
  restored row marked `Palautettu, taas avoimissa`; axe clean; light/dark at
  1440 and 390; switch off keeps the old front page/rail.
- `./scripts/test-focused.sh --area web` passed after rebasing onto main
  (340 files, 3015 tests); `./scripts/test-focused.sh --area contracts`
  passed (148 schemas); focused browser spec
  (`lab-workspaces-page.spec.ts`) and `settings-experimental.spec.ts` passed
  with `OH_BROWSER_WORKERS=1`/`2`. One earlier full web run under heavy host
  load timed out in `FileViewer.test.tsx`; that test passed alone and the
  full rerun passed.
- Screenshots: `~/.local/state/oh-conductor/shots/workspaces-page/` (1440 and
  390 px, fi and en, light and dark).

## Limits

Left out because the host does not send the fact in this version:

- who archived a conversation (*Agentti arkistoi*), the output's name,
  *Jatkuu keskustelussa* and *Työ odottaa haarassa* on archive rows;
- archived conversations of a removed workspace (they are not opened from the
  browser catalogue);
- searching one workspace on the host: the archive passes the query to the
  product search (at most 50 conversations) and filters its result to the
  chosen workspace, so a narrowed search can be shorter than a full one.

As the brief says, the plus itself and where one arrives are not part of this
issue: with the switch on the present ways to start a conversation stay, and
`/` remains the present front page while `/workspaces` is the page of
workspaces.

## Decisions for later review

- **Place strip keeps the production rail lists.** Choice: the strip sits
  beside the existing rail; the old workspace list and conversation sections
  remain until the plus/arrival pieces land. Alternative: hide the old rail
  workspace list and pull it onto the page only. Why: the brief keeps the
  present ways to start a conversation and the present front page until they
  land, and other workers are changing rail marks at the same time.
- **Waiting rows read recaps.** Choice: each waiting row reads its recap
  (cached by conversation revision) when it has no question. Alternative: a
  single batch recap route. Why: the batch route does not exist yet, and the
  waiting list is small; the archive respects the visibility rule instead.
- **Search filter stays client-side.** Choice: reuse `/api/v1/search` and
  filter its result to the selected workspace. Alternative: send the
  workspace to the host. Why: the issue explicitly leaves host-side workspace
  search out of this version; the limitation is recorded above.
- **Switch id `new-shell`.** Choice: `new-shell` in the experimental catalog
  and account preferences, on by confirmed preference only. Alternative:
  separate switches per shell piece. Why: the issue requires one switch that
  the later plus and arrival work reuse.
- **View memory in the tab.** Choice: keep the page's view in tab memory,
  reset it when `Työtilat` is pressed, and remember a restored row only for
  that visit. Alternative: URL query/history state for every control. Why:
  the brief asks to come back to the same place and to start fresh from
  `Työtilat`; history state for every field would add URL noise beyond the
  workspace-archive link.

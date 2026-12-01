# Selvitys: design-säännöt vakiokomponenteiksi ja muut refaktoroinnit

Vaihe 4 issuesta `design-instructions-quality`. Selvitys ei muuta
tuotekoodia. Luvut on mitattu puusta 1.12.2026 `grep`illä (`web/src` ilman
testejä ja storyja, `design-system/prototypes`); ne ovat suuruusluokkia,
eivät tarkkoja inventaarioita.

## Suositus

Tee nämä kolme ensin, tässä järjestyksessä:

1. **Sivuraidan esto testinä** (ehdotus 1). Sääntö rikkoutuu nyt sekä
   tuotannossa (8 kohtaa) että prototyypeissä (84 tiedostoa), eikä mikään
   tarkistus huomaa sitä. Testi on pieni, ei tuo riippuvuutta ja kattaa
   kierrokset heti, koska ne rakennetaan samasta puusta.
2. **Pinta ja korostus yhtenä primitiivinä: `Surface` ja `Callout`**
   (ehdotus 2). Raita syntyy, kun tekijä tarvitsee korostetun laatikon eikä
   valmista ole: tuotannossa on 44 omaa korttiluokkaa ja noin 40 omaa
   varoitus- ja huomautusluokkaa, kierroksissa 373 `-card`- ja 166
   `-note`-sääntöä. Kun korostettu pinta on komponentti, jolla on vain
   sallitut sävyt, raita ei ole enää helpoin tie.
3. **Kierrosten yhteinen rakennus ja tarkistus** (ehdotus 3). 239
   kierroksella on oma, käsin kopioitu `build.mjs` (yhteensä noin 10 100
   riviä, jokainen erilainen) ja 234:llä oma `check.mjs`. Yksi yhteinen
   rakennus on paikka, jossa kohdan 1 tarkistus ja tulevat säännöt ajetaan
   jokaiselle kierrokselle ilman, että worker muistaa niitä.

Painikkeet ovat jo kunnossa: `ControlButton` kantaa roolin, pinnan,
vihjetekstin ja estetyn tilan, ja sitä käytetään 597 kertaa 139 tiedostossa.
Se on malli muille: sääntö, jota ei tarvitse muistaa, koska komponentti tekee
sen. Loput ehdotukset (4–10) laajentavat samaa otetta dialogeihin,
avattaviin, siruihin, tyhjiin tiloihin, riveihin ja aikoihin.

## Mitä mittaus kertoo

- Säännöt, joilla on komponentti, pitävät. Säännöt, jotka ovat vain
  proosaa `design.md`:ssä, rikkoutuvat myös tuotannossa, eivät vain
  prototyypeissä.
- Useampi yhteinen primitiivi on olemassa mutta käyttämättä, koska sen API
  ei sovi todelliseen käyttöön: `Dialog` (1 tuotantokäyttäjä, 37 tiedostoa
  kokoaa modaalin itse), `AlertDialog` (0), `Disclosure` (1), `ListRow` (2),
  `ActionRow` (0), `Badge` (9 tiedostoa, vieressä 40 omaa siruluokkaa).
- Prototyyppikierrokset ovat suurin toiston lähde: 278 kierrosta, 44 673
  riviä kierros-CSS:ää. 201 kierrosta rakennetaan tuotantokomponenteista
  (`round.tsx`), joten tuotannon primitiivi auttaa niitä suoraan; silti
  niissä on 992 raakaa `<button>`ia 974 `ControlButton`in rinnalla.

## Ehdotukset arvojärjestyksessä

### 1. Sivuraidan esto testinä

**Rule carried.** `design.md` › Ilme ja luettavuus: no coloured side stripe
for emphasis, selection or state (no widened `border-left`, no `inset`
shadow on one side). Neutral 1 px dividers, the grey quote line and the turn
timeline are allowed.

**Broken today in production** (`web/src`):

| File | Selector | What |
| --- | --- | --- |
| `components/Settings.css:1147` | `[data-settings-row][data-hit]` | `inset 3px 0 0` accent, search hit |
| `components/Switcher.css:186` | `[role="option"][aria-selected]` | `inset 3px 0 0` accent, selection |
| `components/ServerBrowser.css:126` | `.sb-card[data-state="control"]` | `inset 3px 0 0` accent, state |
| `components/Multiplayer.css:44` | `.ah-mp-message` | `border-left: 3px` per-person hue |
| `components/RiskyFeatures.css:48` | `.rk-member[data-on] .rk-allows` | `border-left: 3px` error line |
| `components/InstructionsEditor.css:66` | `.ie-added` | `border-left: 3px` ok line |
| `app/StorageBreakdown.css:275` | `.ah-sb-tag-live` | `inset 2px 0 0` source colour |
| `components/AgentNoteStep.css:31` | `.an-thread blockquote` | quote line in accent colour, not grey |

Allowed and to be allowlisted with a reason: the three quote lines
(`components.css:3148`, `:4183`, `ScheduledWake.css:28`),
`YamlPreview.css:34` (neutral nesting guide), the meter ticks in
`StorageBreakdown.css:135,152`, and all 1 px neutral dividers (15 places).

**In prototypes:** 84 files under `design-system/prototypes/rounds` match;
the last three days alone have 12 rounds with an accent stripe on a card,
row or note (`ajastetut-ajot-2/3/4`, `moninpeli-3`,
`tyontekijoiden-siirto-1`, `palvelinselain-kehys-3`,
`entra-organisaatiot`, …).

**Proposal.** A vitest test in the fast web checks, shaped like
`src/i18n/finnishScan.test.ts`: read every `.css` under `web/src` and
`design-system/prototypes/{lib,rounds}`, fail on

- `border-left` / `border-inline-start` (and the right/end pair) wider than
  1 px or in a non-neutral colour (anything but `--ah-line*`),
- `box-shadow` with an `inset <n>px 0 0` one-sided layer,
- a `::before`/`::after` 2–4 px wide absolutely positioned bar with a state
  colour (heuristic; start with the first two),

with a short allowlist of `file: selector → reason`. Rounds already in the
tree get a dated cut-off (only rounds newer than the day the test lands are
checked), since closed rounds are frozen and pruned anyway.

**Replaces.** The reminder in prose; `design.md` keeps the rule and its
reason, loses nothing. No stylelint: the repository lints with Biome only,
and one text test avoids a new dependency.

**Size and risk.** Small (one test file, about 100 lines, plus fixing the 8
production places, each a visual change of a few lines that needs the
view's owner to pick the replacement: soft background plus full 1 px state
border per the rule). Risk low; the fixes are user-visible and belong in a
separate change from the test, which can land first with the 8 places
temporarily allowlisted.

### 2. `Surface` ja `Callout`: pinta ja korostettu laatikko

**Rules carried.** Borders separate surfaces, shadows only on floating
things; emphasis is a soft background plus a full 1 px state line
(`--ah-*-line`); tone is shown by mark, word and colour; radius and padding
come from tokens.

**Duplicated today.** `border: 1px solid var(--ah-line*)` 223 times in 71
CSS files; 44 distinct `*-card`/`-panel`/`-box` class families (24 named
`*-card`); about 40 own warning/notice/problem classes (`.ig-warn`,
`.rk-alert`, `.om-notice`, `.ap-warn`, `.si-warn`, `.ws-warn`, …) beside the
shared `InlineNotice` (16 files) and `WarningBanner` (18 files); 70 distinct
`*-note` classes. In rounds: 373 `-card`, 166 `-note` rule heads; 235 of 278
`round.css` files define their own bordered card.

**API.**

```tsx
<Surface as="section" level="card|sunken|floating" pad="row|card|none">…</Surface>
<Callout tone="neutral|info|ok|warning|danger" icon? title? action?>…</Callout>
```

`Surface` sets background, 1 px line, radius and (for `floating` only) the
shadow token; it accepts no `style` and no border props. `Callout` is the
in-flow sibling of `WarningBanner` (which stays the single top-of-view or
above-composer warning): soft tone background, full tone line, round icon
mark, at most one action. Both are thin CSS-module components like
`Controls.module.css`, so a round importing them gets the same look.

**Replaces.** Own card and warning classes view by view; `InlineNotice`
folds into `Callout` (same props, `problem` kept). `SectionCard`
(`ServerSection.tsx`) and `.s-card` (42 uses in 21 files) become `Surface`
underneath without changing their API.

**Size and risk.** Medium. The components are small; the migration is wide
(71 CSS files) and should go area by area with the lab comparison, starting
with the 8 stripe places from proposal 1 and new work. Risk: visual drift in
migrated views; padding differences between today's cards are real and some
are deliberate, so `pad` needs the two or three values actually in use, not
one.

### 3. Kierrosten yhteinen rakennus ja tarkistus

**Rules carried.** Every round goes through the picker check, the stripe
check and whatever lint comes next, without the worker wiring it.

**Duplicated today.** 239 per-round `build.mjs` (about 41 lines each, 10 100
lines in total, every file different by hash because the round name, title
and small fixes are inlined) and 234 per-round `check.mjs`. The shared
`prototypes/build.mjs` only builds the older `round.mjs`/`round.js` rounds
(54); the 201 `round.tsx` rounds each carry their own esbuild script with
the same three plugins (`raw-picker`, `vite-url`, `exact-case`).

**Proposal.** `node build-round.mjs rounds/<name>` in
`design-system/prototypes/`: reads the title from the round (an exported
constant in `round.tsx`), holds the esbuild setup once, writes
`offline.html`/`index.html`/`build-inputs.json` as today, and runs the CSS
checks of proposal 1 on `round.css` before building. `check.mjs` likewise
takes the round and its click list as arguments. A round directory then
holds `round.tsx`, `round.css` and `NOTES.md`.

**Replaces.** The copied scripts in new rounds; existing rounds are left as
they are and disappear through pruning.

**Size and risk.** Small to medium (one script, `prototypes/AGENTS.md`
updated; the `/prototype` skill text that tells a worker to write its own
build must agree). Risk low: nothing shipped depends on it.

### 4. Dialogi ja arkki: `ModalDialog` ja `ConfirmDialog`

**Rules carried.** Shadow from the dialog token; focus on the heading or,
for a confirmation, on the safe button; Escape and outside click close
unless blocked, and a blocked close says why; actions in one row, primary
last, danger red; on a phone the dialog is a bottom sheet.

**Duplicated today.** 37 files assemble `ModalOverlay` + `Modal` +
`AriaDialog` by hand (94 lines), 23 files write their own
`.ah-dialog-actions` row (35 uses), 10 raw `role="alertdialog"`, 20
dialog/modal/sheet class families (`.ig-dlg`, `.rk-modal`, `.om-modal`,
`.mo-modal`, `.ah-trash-modal`, `.ah-git-sheet`, `.ah-attachment-sheet`,
`.ah-feedback-sheet`, `.ah-rewind-sheet`, …). The shared `Dialog` has one
production user and `AlertDialog` none, because both render their own
trigger button and a fixed Close; `Dialog` also carries a hard-coded
`data-testid="rename-dialog"`.

**API.**

```tsx
<ModalDialog title isOpen onClose size="sm|md|wide" sheetOnPhone
  closeAvailability? footer={<DialogActions>…</DialogActions>}>…</ModalDialog>
<ConfirmDialog title body actionLabel tone="default|danger"
  onConfirm onCancel actionAvailability? />
```

Controlled (no built-in trigger), so it fits the 37 call sites.

**Replaces.** The hand-assembled overlays and their per-view modal CSS;
the current `Dialog`/`AlertDialog` are removed.

**Size and risk.** Medium to large; high value for accessibility
consistency. Risk medium: focus return, nested popovers and the explain
mode's dialog detection (`[role="dialog"]` selectors in `ExplainMode.tsx`,
`SwitcherHost.tsx`, `Composer.tsx`) depend on today's markup, and many
dialogs have browser specs keyed on test ids. Migrate in batches of five or
so with their specs.

### 5. Avattava: yksi `Disclosure`

**Rules carried.** Native `<details>` gets the sidebar chevron instead of
the browser triangle; the chevron is the same one as on tool rows; the
toggle is a button with `aria-expanded`; a closed-by-the-user section stays
closed.

**Duplicated today.** `<details>` in 20 files (27 uses) with summary reset
CSS in 13 CSS files (116 matching lines); 52 hand-written `aria-expanded`
toggles outside the primitives; `Disclosure` (1 user) and
`DisclosureButton` (3 users) exist but are too narrow (string label only, no
count, no controlled/uncontrolled choice).

**API.**

```tsx
<Disclosure summary={node} count? defaultOpen? open? onToggle? size="row|inline">…</Disclosure>
```

Renders native `<details>` (find-in-page and no-JS behaviour stay), draws
the chevron, and owns the summary reset once.

**Replaces.** The 13 summary resets and most of the 52 manual toggles.
Tool-row and turn-thread toggles keep their own component (they carry
streaming state) but take the chevron from here.

**Size and risk.** Medium, low risk; mostly mechanical.

### 6. Sirut ja tilarivit: `Chip` ja `StatusLine`

**Rules carried.** State is mark, word, colour, in that order; pills are
fully round; read-only is a dashed tag; a chip's size comes from the
`inline` role; a status line is announced once (`role="status"`) and an
error is `role="alert"` next to its control.

**Duplicated today.** 40 distinct chip/pill/tag/badge class families
(`.ah-goal-chip`, `.ah-ctx-chip`, `.ah-gs-chip`, `.sa-chip`, `.omc-tag`,
`.ah-tc-tag`, `.dl-badge`, …) beside `Badge` (15 uses in 9 files);
`role="status"` on 212 lines in 102 files with 94 distinct class names,
`role="alert"` on 151 lines in 68 files with 59; 14 `*-error`, 16 `*-hint`,
7 `*-reason` paragraph classes. In rounds: 267 `-chip`, 65 `-tag`, 34
`-pill` rule heads.

**API.**

```tsx
<Chip tone? mark? icon? dashed? onPress? onRemove?>label</Chip>
<StatusLine tone="progress|ok|warning|danger|muted" mark?>text</StatusLine>   // role=status
<FieldError>text</FieldError>                                                  // role=alert
```

`StatusMark` stays the mark; `Badge` becomes `Chip`.

**Replaces.** Static chips and the per-view status and error paragraphs.
Chips that are really controls with their own popover (`GoalChip`,
`WakeChip`, context ring, model chip) keep their components and take only
the shape from `Chip`'s class.

**Size and risk.** Medium to large because of the count; do it for new work
and for the settings and integration views first (they hold most of the
`role="alert"` paragraphs). Risk low per site; explain-mode parts are keyed
on some of these class names (`explainParts.ts`), which the migration must
keep or update together.

### 7. Rivit ja otsakkeet: `Row`, `RowButton`, `SectionHeader`

**Rules carried.** The whole row is the hit target when the row is a
choice; row actions are `row`-role controls in one named group, delete last
and apart; the current item has a neutral surface, hover deepens the tint
(never a stripe); a section header is name, count and actions on one line.

**Duplicated today.** 77 distinct `*-row`/`-item`/`-line` class families
and 106 heading-like families (`-head`, `-header`, `-title`, `-subhead`) in
CSS; `<h2>`/`<h3>`/`<h4>` with own classes in 34/33/8 files; 108 raw
`<button>` in 49 files, most of them a clickable row (`ar-row`, `sh-row`,
`ah-tc-file`, `ah-quiet-tile`) or a text link (`ah-explain-link`,
`ig-link`, `ar-link`, `ah-rewind-link`) that `ControlButton` does not
cover; `ListRow` has 2 users and `ActionRow` none. `.s-row` is used 69
times in 28 files as a bare class. In rounds: 432 `-row`, 205 `-head`, 96
`-actions` rule heads.

**API.**

```tsx
<SectionHeader level={2|3} title count? actions? lead? />
<Row leading? title meta? trailing? actions? current? />          // static
<RowButton … onPress />  <RowLink … href />                        // whole row is the target
<LinkButton onPress>text</LinkButton>                              // button that reads as a link
```

**Replaces.** `ListRow`/`ActionRow` (removed), `.s-row` markup, the raw row
buttons; `SectionRow`/`PeopleRow` in `ServerSection.tsx` build on `Row`.

**Size and risk.** Large if done everywhere; start with `LinkButton` and
`RowButton` (they remove most raw `<button>`s, after which a lint can
forbid raw `<button>` outside the primitives, see refactor R3). The rail
and the conversation rows are tuned by hand and should be left for last or
left alone.

### 8. Tyhjä tila: `EmptyState`

**Rules carried.** Calm, direct language, no exclamation marks or praise;
an empty state says what is empty and, when there is one, offers the single
primary action; unknown is not shown as empty.

**Duplicated today.** 28 distinct `*-empty`/`-none` classes in CSS, each a
muted paragraph with its own padding (`.ah-switcher-empty`,
`.ah-trash-empty`, `.ah-rail-empty`, `.ah-bell-empty`, `.ie-empty`, …); 75
`-empty` rule heads in rounds.

**API.** `<EmptyState size="inline|panel" action?>text</EmptyState>` and a
sibling `<UnknownState>` so that "could not be read" never borrows the
empty look.

**Size and risk.** Small, low risk. Good first migration to prove the
pattern.

### 9. Ajat: yksi `time`-moduuli ja `<Time>`

**Rules carried.** Clock time today, weekday and time within a week, date
and time after that (`design.md`, scheduled wake); ages are relative and
short; all of it through `formatDate()` and catalog words, never a fixed
locale; the exact time is available as the element's `datetime` and
tooltip.

**Duplicated today.** About 18 helpers in 14 files, several with the same
name and different rules: `changeAge` (`Navigation.tsx`), `daysAgo` twice
(`ConversationArchive.tsx`, `app/switcherModel.ts`), `archiveWhen`,
`relativeRecapAge` (`RecapCard.tsx`), `fiDate` twice (`app/ownMachines.ts`,
`app/gitlab.ts`), `seenAgo`, `keyDate` (`app/accountKeys.ts`), `clockTime`
and `syncedTime` (`app/integrations.ts`), `fullDate`
(`app/SharesPage.tsx`), `messageClock` (`conversationTimes.ts`),
`wakeTime.ts`, `releaseWhen`, plus the elapsed clocks (`WorkClock`,
`stageElapsed`, `Elapsed`, `DictationTime`). `<time>` is used in 16 files.

**API.** `src/i18n/time.ts`: `clock(at)`, `nearDate(at, now)` (the
today/week/later rule), `age(at, now)`, `elapsed(ms)`, `fullDate(at)`; and
`<Time at format="near|age|clock|full" />`, which renders `<time
datetime>` with the full date as tooltip. Schedule wording for the coming
scheduled-runs work (repeat rules, next run) belongs in the same module
from the start.

**Replaces.** The helpers above; their tests move with them.

**Size and risk.** Medium. Risk: wording changes where two helpers disagree
today (for example whether yesterday is a word or a weekday); each such
difference is a small product decision and should be listed in the change.

### 10. Asetusrivi: `SettingRow`

**Rules carried.** Server sections follow the one norm (lead above the
card, name–description–value rows); helper text says what the person can
do, not how it is implemented; a blocked control keeps its place and shows
the reason.

**Duplicated today.** Server administration has `ServerSection` parts (7
files use `SectionCard`), personal settings use bare `.s-card` (42 uses, 21
files) and `.s-row` (69 uses, 28 files) with markup repeated per view;
integrations have their own `.ig-card`/`.ig-row`. `Settings.css` (1163
lines) and `Integrations.css` (936) are the two largest view sheets.

**API.** Generalise `SectionCard`/`SectionRow` out of `ServerSection.tsx`
into `SettingsCard`/`SettingRow({ id, name, description?, value?, control?,
reason? })`; `id` feeds the settings search index and its hit highlight
(which then is a background, fixing `Settings.css:1147`).

**Size and risk.** Medium to large; depends on 2 and 7. Do after them.

## Muut refaktoroinnit

**R1. Määrittelemättömät tokenit.** Six names are used with a fallback but
defined nowhere, so the fallback is always what renders and the theme
cannot change it: `--ah-warn-ink` (4 files), `--ah-warning`, `--ah-ink-3`,
`--ah-font-mono`, `--ah-size-h3`, `--ah-accent-on`. A test can compare
`var(--ah-…)` uses against `tokens/*.css` plus the names set from
TypeScript. Small.

**R2. Käyttämättömät tokenit.** `--ah-shadow-app` (0 uses),
`--ah-rail-move-ms`, `--ah-rail-edge-ms`, `--ah-rail-flight-ms` (defined in
`motion.css`, no reader found in `web/src`; `RailStateMotion.tsx` reads
only `--ah-rail-move-ease`). Confirm and remove, or wire up. Small. The
same test as R1 can report them.

**R3. Raaka `<button>` ja näkymän omat painikemitat.** After `LinkButton`
and `RowButton` exist (7), forbid raw `<button>` outside
`components/ControlElements.tsx` and an allowlist (Biome
`noRestrictedElements`-style rule or the same text test). Separately, 21
view sheets address `.ah-button`/`[data-ah-primitive]` (77 lines) and 27 of
those rules set height, padding or font size, which `design.md` rules out
("the view picks a role, not a height"); a test can fail on those three
properties under those selectors. Medium (the 27 need looking at).

**R4. Kirjaimelliset mitat tokenien ohi.** Font sizes: 73 × `12px`, 41 ×
`11px`, 36 × `13px`, 35 × `11.5px`, 33 × `12.5px` beside 318 ×
`--ah-size-meta`; the type scale has no step below `meta`, which is why
these exist. Add the one or two missing steps (a decision for the
designer), then lint literals. Radii: about 130 literal values (`8px` 17,
`4px` 17, `6px` 14, `10px` 11, `7px` 7, `999px` 9) in 34 files against
tokens that already cover them. Spacing: 1 219 declarations use literal px
against 1 256 using `--ah-s*`. Lint new code first; mass rewrite only where
a view is touched anyway. Medium, low value per line.

**R5. Katkaisukohdat.** Phone layout breaks at `800px` in 54 rules but
also at `760px` (19), `600px` (18), `640px` (9), `700px` (4), `440px` (6).
The control tokens switch at 800, so a view breaking at 760 or 600 shows
phone-size controls in a desktop layout between the two. CSS cannot put a
custom property in a media query, so the remedy is a lint that allows only
the named widths, after deciding which ones are real. Medium; needs a
visual pass.

**R6. Liikkeen kestot.** 66 transition/animation declarations carry a
literal duration, none uses a duration token, although `motion.css` has
`--ah-transition`, `--ah-fade`, `--ah-appear`, `--ah-expand`. Reduced
motion is handled in 39 separate places. Use the tokens and reset them
once under `prefers-reduced-motion`. Small to medium.

**R7. `components.css`.** 5 601 lines and about 950 rule heads in one
file, beside 100 per-component sheets. New rules keep landing in it
because it is the default place. Split by the component that owns the
markup as those components are touched; no big-bang. Medium, ongoing.

**R8. Kuolleet primitiivit.** Remove or replace per proposals 4, 5, 7:
`AlertDialog`, `ActionRow` (0 users), `Dialog`, `Disclosure` (1 each),
`ListRow` (2), and `Button.tsx` (a two-line re-export). Small.

**R9. Kierros-CSS:n tuotantosäännöt.** Once 2, 6, 7 and 8 exist, a round's
`round.css` should hold layout for the thing under study only. The shared
build (3) can report how many rule heads in a round end in `-card`,
`-chip`, `-row`, `-note`, `-empty` as a hint, not a failure.

## Ohjeteksti, jonka testi voi korvata

| Rule today in prose | Where | Enforced instead by |
| --- | --- | --- |
| No side stripe | `design.md` › Ilme | proposal 1 |
| View sets no height, padding or font size on a button | `design.md` › Painikkeet | R3 |
| Values are not repeated in view code; no hard colours | `design-system/AGENTS.md` | already close (14 literal colours in 12 files); extend the token test of R1 |
| Icon-only control has an accessible name and a tooltip | `design.md` › Ilme | already carried by `ControlButton`; R3 closes the raw-button gap |
| Every new control gets its explain card | `web/AGENTS.md` | `tests/explain-coverage.ts` exists; keep |
| Delete is last and `--ah-s4` apart; controls `--ah-control-gap` apart | `design.md` › Pienet painikkeet | `tests/control-spacing.ts` exists; an `ActionGroup` wrapper could make it structural |
| Shadows only on floating surfaces | `design.md` › Ilme | `Surface level` (2), then a lint on `box-shadow` outside the tokens |

The rule and its reason stay in `design.md`; what goes is the expectation
that a worker remembers it.

## Mitä ei kannata tehdä

- **Ei yleistä layout-kirjastoa** (`Stack`, `Grid`, `Box`).
  `design-system/AGENTS.md` rules out library surface without a journey
  behind it, and the duplication measured here is in surfaces, rows and
  states, not in flex wrappers.
- **Ei keskustelunäkymän palasten yleistämistä.** Turn thread, tool cards,
  composer and rail rows are single-purpose and tuned; they already are
  their own components.
- **Ei stylelintiä.** A second linter and its plugin set is a dependency
  decision; two or three text tests in vitest cover the rules above.
- **Ei vanhojen kierrosten siivousta.** They are frozen and pruned when
  their feature lands.

## Avoimet päätökset Jarille

1. Mikä korvaa raidan kahdeksassa tuotannon kohdassa, erityisesti
   moninpelin viestissä (`Multiplayer.css:44`), jossa raita kantaa henkilön
   värin, ja vaihtajan valinnassa (`Switcher.css:186`).
2. Lisätäänkö kirjasinasteikkoon askel `meta`n alle (11–12 px), vai
   nostetaanko nuo tekstit `meta`an.
3. Mitkä katkaisukohdat ovat oikeita 800 px:n lisäksi.

## Decisions for later review

Kirjattu tähän eikä `result.md`:hen, koska saman issuen muut vaiheet
kirjoittavat sitä rinnakkain.

- **Tarkistus vitest-testinä, ei stylelint-sääntönä.** Vaihtoehto oli
  stylelint tai Biomen lisäosa. Testi ei tuo uutta riippuvuutta, ja sama
  muoto on jo käytössä (`finnishScan.test.ts`).
- **Vanhat kierrokset jätetään tarkistuksen ulkopuolelle päivärajalla.**
  Vaihtoehto oli korjata 84 tiedostoa tai luetella ne poikkeuksina.
  Kierrokset ovat jäädytettyjä ja poistuvat karsinnassa.
- **Järjestys on arvon mukaan arvioitu, ei mitattu työmäärästä.** Koot
  (pieni, keskikokoinen, suuri) ovat arvioita tiedostomääristä.
- **Sallituiksi raidoiksi on tulkittu** lainausviivat, YAML-esikatselun
  sisennysviiva ja tallennusmittarin merkit; `AgentNoteStep`in
  aksenttivärinen lainausviiva on luettu rikkomukseksi, koska sääntö sallii
  vain harmaan viivan.

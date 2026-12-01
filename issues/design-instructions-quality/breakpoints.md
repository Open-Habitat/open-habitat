# Katkaisukohdat: ikkunan sijasta käytettävissä oleva tila

## Tiivistelmä Jarille

**Suositus: pidetään 800 px sovelluskehyksen rajana, mutta ei tehdä sen
rinnalle tabletin, kannettavan ja ison näytön omia tiloja.** Näkymän sisäinen
asettelu ratkaistaan sen oman palstan leveydestä. Neljä yhteistä nimeä riittää
lähtökohdaksi: `shell-compact` (800 px), `viewport-short` (600 px korkeus),
`content-stack` (520 px sisältöpalsta) ja `content-columns` (760 px
sisältöpalsta). Paneelien rinnakkaisuus lasketaan niiden tarvitsemasta tilasta,
ei uudesta koko sovelluksen katkaisukohdasta. Tämä on ehdotus, ei hyväksytty
uusi designpäätös tai toteutus.

- **Aiempi työ on jo löytänyt oikean suunnan.** Kirjoituskenttä mittaa,
  mahtuvatko sen omat painikkeet. Työpöydän otsakekin lyhenee nykyisin
  mitatun tarpeen mukaan. Vanhan issuen 80rem / kaksi riviä -ratkaisu ei enää
  ole tuotannon otsake. Katso aiemman työn vertailu alla.
- **800 px ei yksin suojaa kannettavaa.** Esimerkiksi 1024 px ikkunassa
  avoin 296 px navigaatio jättää vain 728 px sisällölle. Tavallinen näkymäpaneeli
  ja keskustelu voivat juuri sopia, mutta editorin nykyinen mitoitustavoite
  (560 + 320 px) ei. Tarvitaan paneelin oma sääntö, ei uusi ”tablet”-tila.
- **Siivotaan merkitykset, ei vain numerot.** 700 px tilivalikolle ja 760 px
  muille koko näytön valikoille kannattaa sovittaa kehyksen 800 px rajaan.
  Lomakerivien ja korttien 600/640/700/760 px säännöt taas eivät kuulu
  automaattisesti siihen: niiden pitäisi katsoa omaa sisältötilaansa.
- **Ennen toteutusta näytetään vaikeat kohdat.** Erityisesti 801–1100 px,
  puhelin vaakasuunnassa sekä editori auki ovat tärkeämpiä kuin uusi tasaluku.
  Alla on rajattu prototyyppi- ja testiehdotus. Tässä tutkimuksessa ei ajettu
  selainta eikä väitetä uusia mitattuja rikkoutumisrajoja.

Paikalliset lähteet on tarkistettu revisiosta `7372bc485` 1.12.2026.
Liite on tämän revision inventaario, ei pysyvästi ylläpidettävä designohje.
Lähdeviitteet ovat tiedostopolkuja ja rivinumeroita; ulkoiset ensisijaiset
lähteet on nimetty kohdassa Sources. Tuotantokoodia ei muutettu.

## 1. Earlier thinking, checked against today's implementation

Read both `item.md` and `result.md` for all four requested issues. Historical
results establish the reasoning and the checks reported by their authors;
those checks were not rerun here.

| Earlier work | What it established | What survives now |
| --- | --- | --- |
| `issues/desktop-header-title-squeezed/` | At a laptop width, rail + state chips + actions could leave the title no room. Its result used an 80rem header container threshold, two rows below it and a title-share floor. | **The diagnosis survives; the layout does not.** `web/src/components/HeaderShortening.tsx:15–125` now measures a single row, reserves up to 40% for the title and progressively moves secondary information/actions into the menu. `components.css:3667` gates desktop styling at 801px. Commit `13522bbdc` introduced the one-row approach. There is no 80rem query in current `web/src`. Do not restore it as an established token. |
| `issues/phone-header-too-tall/` | Contradictory 800px rules and a large inset made the header consume too much height. The first fix reduced five layers to two (reported 191 → 97px), using 800px deliberately so tablets shared it. | `design-system/design.md`, “Puhelimen yläpalkki”, now specifies an approximately 56px title/facts block, with panels/actions in ⋯; `PhoneHeaderFacts.css:5` implements the compact branch. Commit `fa593e4c5` superseded the old two-row arrangement. The old 97px result is not today's target or a new measurement. |
| `issues/account-menu-phone/` | The chosen bottom sheet preserves the drawer underneath, feedback above, Back dismissal and draft protection. Its result deliberately chose the existing 700px sheet threshold rather than the drawer's 800px. | `Account.tsx:84,175` still imports `usePhone` from `GitStatus.tsx:125–142`, where it means ≤700px. Thus 701–800px currently has the drawer but a popover account menu. This is a recorded choice, not proof of a bug; unifying it requires design approval. |
| `issues/composer-actions-overlap-panel/` | A 440px **viewport** rule missed a narrow conversation beside a file. The required label width changes with language, model and work state. | `composer/rowFit.ts` measures overflow, resets the labelled state before each measurement, then collapses aids together. Keep this intrinsic rule; a new fixed 520/600px threshold would lose the content-sensitive fix. Its result also records unresolved control-size/gap alignment as separate work. |

`design-system/design.md` gives the priorities: conversation first, an adaptive
rail that yields space, one shared reading column, reachable actions and long
text/zoom without overlap. It does **not** specify a global device ladder.
`web/AGENTS.md` adds the state constraints: responsive layout must not discard
an editor buffer, replace a live engine under the user, or turn browser layout
into an owner of host/session state. These remain constraints on any proposal.

The earlier `study.md` R5 correctly spots inconsistent viewport thresholds,
but its counts are not an argument for merging every number. The current scan
finds **185 media rules and 20 container rules**, including non-size media
features and the CSS embedded in `DocumentPreview.tsx`. Their full locations
are in Appendix A; JavaScript queries and intrinsic rules are separate there.

## 2. Five viewpoints, and where they disagree

### Devices and available space

Treat the following as a **proposed test matrix**, not audience analytics or
claims about particular device models. No product usage distribution was
available. CSS viewport width, not physical screen pixels, is the useful input;
responsive design guidance specifically discourages device-brand breakpoints
[S1].

| Situation to exercise | Representative CSS viewport | What matters here |
| --- | --- | --- |
| Narrow phone, portrait | 320×568, 360×740, 390×844, 430×932 | One reading column; composer controls and bottom sheets remain reachable. Test 320px independently of whether it is common: the reflow criterion uses it [S2]. |
| Phone, landscape | 740×360, 844×390, 932×430 | Width can cross 800 while height is scarce. A width-only “desktop” classification must not imply mouse input, enough height for stacked panes, or hover-only actions. |
| Tablet or split-screen window | 768×1024, 820×1180, 1024×768 | The sharp 800px shell transition is visible here. Above it, the full rail can leave a narrow content column; this is the crucial boundary to review. |
| Laptop, panels open | 1280×800, 1366×768, 1440×900 | Opening or dragging a panel changes the conversation width without changing the viewport. Test full rail, compact rail and widest/narrowest permitted panels. |
| Large display | 1920×1080, 2560×1440 | Keep the reading-column cap; give useful spare space to panels rather than stretch prose or invent extra navigation tiers. |
| Zoom and large text | 1280px at 400% zoom; 200% zoom and enlarged default text | Reflow, focus and access to controls matter more than keeping simultaneous columns. W3C equates 1280px at 400% to 320 CSS px for reflow [S2]. |

Touch capability and available width are different axes. `pointer`/`hover`
queries describe pointing-device capabilities, not a phone/tablet identity or
the presence of a keyboard [S3]. Preserve capability rules, including visible
alternatives to hover, rather than relabelling them as breakpoints. A touch
laptop or landscape phone must not lose actions above 800px.

Height is also independent. Keep the existing 600px short-height rail rule as
a named policy, but do not claim it solves the on-screen keyboard:
`Navigation.tsx:126–160` already observes `visualViewport` and distinguishes
keyboard shrinkage from a width change. Safe-area insets, dynamic viewport
height and focus visibility still need actual mobile-browser checks. A short
viewport is not by itself permission to change a person's navigation mode.

### Content first: where each view runs out of room

These are source-grounded constraints and candidate transitions, **not newly
measured failure widths**.

| View | Existing limiting content | Recommendation |
| --- | --- | --- |
| Rail | Width is 296–356px, compact strip 52px; height allocation already measures lists (`AdaptiveRail.css`, `AdaptiveRail.tsx`, `railAllocation.ts`). | Keep the width clamp and measured height allocation. At ≤800px use the drawer. Above it, protect the active content before widening the rail; evaluate a reversible compact-rail fallback when opening a pane, without overwriting the user's preference. No tablet-specific rail. |
| Conversation and header | Long title, model, Git counts and tools compete; prose already caps at 780px (`design-system/tokens/spacing.css:34`). | Retain measured header shortening and the compact title/facts design. Retain the prose cap. Code/tables may scroll locally; the surrounding conversation and actions should reflow [S2]. No 1280/1440/1920 header breakpoint. |
| Composer | Labels and work controls vary, and panel dragging shrinks its own row. | Keep `useRowFit`; audit remaining 440/760px presentation rules one by one. Keep names/help available when labels collapse. Validate work-start, dictation, fonts and language changes at constant width, not just resizing. |
| View, guide, browser and file side panels | A view needs 320px plus a 360px conversation; the editor's width allocator aims for 560px plus 320px (`app/ViewHost.tsx:154–160`, `app/editor.ts:110–127`). | Use each split's available width and its own minimums. A view overlays below its current 680px threshold; derive the editor's equivalent from its different budget, not from 800px. Prototype the compact editor behavior before replacing its current vertical stack. |
| Settings | Section navigation, close/bell controls, label/value rows, sliders and people lists compete. `Settings.css` already mixes 800px navigation, 1400px rail suppression and several container queries. | Preserve list/detail navigation at the shell transition initially. Use `settings-main` for row stacking (520px starting point), intrinsic grids for sound choices, and actual settings-space budgets for the rail exception. Keep people-list exceptions until their real row content is checked. |
| Workspace/home | Long names, Git state and actions sit above one/two columns of conversation summaries. Workspace page already has a 760px container rule as well as a 700px media rule. | Standardize the card area's own one/two-column rule at 760px initially; keep a maximum of two for readable recaps. Give workspace headers a named container. Remove the older viewport rule only once home, workspace and embedded variants have coverage. |

### Panel arithmetic: why one more viewport number is not enough

For a split, let `A` be its actual content-box width, `R` the space occupied
by the rail, and `G` any divider/border/gutter footprint. The rule is:

```text
A = viewport − R − other occupied horizontal space
side-by-side is permitted only when A ≥ conversation minimum + panel minimum + G
```

This is a layout budget, not a device classification. The current adaptive
rail is `clamp(296px, viewport − 814px, 356px)`; the conversation route removes
main padding (`AdaptiveRail.css:9–19`, `components.css:1249–1252`). The following
arithmetic assumes that route and full adaptive rail, and deliberately leaves
out small border/divider costs. It is not a browser measurement.

| Viewport | Rail | Available split A | View budget 680 | Editor budget 880 |
| ---: | ---: | ---: | --- | --- |
| 801 | 296 | 505 | no | no |
| 844 | 296 | 548 | no | no |
| 1024 | 296 | 728 | little spare room | no |
| 1100 | 296 | 804 | yes | no |
| 1280 | 356 | 924 | yes | little spare room |
| 1440 | 356 | 1084 | yes | yes |
| 1920 | 356 | 1564 | yes | yes |

A manually compacted 52px rail makes a very different result: at 1024px,
`A ≈ 972px`, enough for either minimum budget before small overheads. Below
800px the rail is a drawer and does not subtract a permanent column. This
explains why content can become **narrower when the viewport grows past 800**.
It argues for measuring available space, not moving the phone boundary upward
until every possible combination fits.

There is an implementation mismatch worth addressing in the follow-up:
`ViewPanel.css:158` uses the real `view-split` width for its 680px overlay,
but `app/ViewHost.tsx:214,573` bounds panel dragging using `window.innerWidth`.
`app/WorkspaceEditor.tsx:134,263` likewise feeds viewport width to its allocator.
Consequently these minimums are allocator intentions, not proof that both
rendered columns retain them next to the rail. The follow-up should first
reproduce this with maximum dragging, then make the allocator and CSS use
the **same containing box**. Do not copy 680 or 880 into an unrelated viewport
query. Include any real divider cost after measuring it.

Opening another tool must not multiply minimum-width claims without a fit
policy. Prefer one active auxiliary surface, or a full-area surface with an
explicit return to conversation, when a split does not fit. Retain mounted
conversation/editor state and scroll anchors. A narrow editor currently
stacks panes at 800px with minimum heights 235 + 330px (`EditorSplit.css:188`);
that is especially worth comparing with a single-surface alternative on a
short landscape screen. This report does not authorize changing that behavior.

### Container queries versus viewport queries

Use viewport queries for shell navigation and viewport-anchored overlays.
Use named inline-size containers for content that can live beside a panel,
in settings, or in a narrower parent. A query selects an eligible **ancestor**,
not the queried element itself; container names constrain which ancestor is
used [S4]. Thus put the container on a stable wrapper and style its children.
Prefer named containers over anonymous ones when nested settings cards could
otherwise silently change the target.

Use intrinsic flex/grid layout where no distinct state is needed. Use measured
fit only where arbitrary live content decides which actions move or lose
labels: the header and composer already demonstrate that requirement. Do not
replace those with a guessed container width, and do not add observers to
every card just to avoid writing a query.

CSS cannot dismiss a sheet's history layer, preserve a focused control that
was unmounted, or decide whether a live editor may change engines. Any CSS/JS
mode transition must use the same boundary and preserve those existing owners
(`Account.tsx`, `web/AGENTS.md`). Responsive refactoring is not permission to
replace browser/editor state machinery.

### Maintainability versus perfect fit

The competing approaches are real:

1. **A device ladder** (phone/tablet/laptop/wide) is easy to explain but cannot
   represent the same laptop with and without a wide panel. Reject it.
2. **One 800px rule everywhere** minimizes numbers but cannot fit settings rows
   and composer controls in sub-800px columns on a desktop. Reject it.
3. **A bespoke breakpoint for every row** captures local fit but accumulates
   unrelated numbers. Keep exceptions only for an observable content need.
4. **Small shell vocabulary + component-sized rules + measured variable rows**
   preserves the successful prior fixes with fewer global states. Recommend it.

## 3. Proposed vocabulary and changes

Names below are semantic design tokens, not claims that `--custom-properties`
can be interpolated into all query syntaxes. Values remain in CSS px initially
so consolidation does not silently alter current behavior with different font
settings. Text enlargement still belongs in the validation matrix.

| Name | Scope and initial condition | Intended effect |
| --- | --- | --- |
| `shell-compact` | viewport width ≤800px; complement >800px | Drawer, compact header, settings list/detail mode and viewport sheets. Bring account/Git 700px and viewport-sheet 760px branches here after design approval; update CSS and JS together. |
| `viewport-short` | viewport height ≤600px; complement >600px | Existing whole-rail scrolling instead of independently allocated rail regions; keep close/actions reachable in short overlays. Not a substitute for keyboard/visual-viewport logic. |
| `content-stack` | named content container inline-size ≤520px | Default label/value or complex control row becomes vertical. Start with the existing settings/AIOffer pattern, not a wholesale replacement of every 600px rule. |
| `content-columns` | named card-area container inline-size ≤760px: one column; >760px: at most two | Workspace/home recaps and comparable two-column content. A named setting/onboarding container can reuse the value where its content actually fits. |

Two **derived split constraints**, not additional global breakpoints:

- `view-split-min = view-panel-min + view-conversation-min + G`:
  current 320 + 360 ≈ 680px. Retain the existing strict `<680px` overlay while
  checking the exact border footprint.
- `editor-split-min = editor-panel-min + editor-conversation-min + G`:
  current allocator targets 560 + 320 ≈ 880px. This is a candidate for the
  editor's own split container, **not an existing CSS breakpoint** and not a
  proven usability floor. Prototype how it falls back before adopting it.

Keep the rail and prose dimensions as dimensions, not “breakpoint tokens”.
There is no need for a global `wide=1400` or `xl=1920`. The existing 1400px
settings exception should remain until an available-space replacement has
been validated; deleting it immediately could restore the squeeze it prevents.

### Concrete cleanup, in order

1. **Separate semantic modes without changing behavior.** Name the shell and
   short-height queries and their JavaScript counterparts. Give the 700px
   Git/account hook a name that says what it controls instead of the misleading
   generic `usePhone`. Inventory native/portal uses before converting them.
2. **Approve overlay alignment.** Compare account, model chooser, context,
   process and Git panels at 700/760/800 boundaries. Move viewport-attached
   sheet choices to `shell-compact`; do not move a local form collapse merely
   because it has the same old number. Back, drafts and focus restoration must
   continue through a resize while open.
3. **Unify split measurement.** Reuse the actual split box in width bounds and
   presentation. Test full/compact/no rail, widest drag, expanded panel,
   settings/place layers and any supported combination of open tools. Keep
   editor-state transitions out of a pure CSS cleanup.
4. **Move content rules to content.** Workspace/home grids and sound tiles are
   the clearest candidates. Replace SoundSettings' 600/900/1100 viewport
   column ladder with an intrinsic tile grid whose minimum is checked with
   the longest label. Test whether 520px row stacking and 760px two-column
   transitions are sufficient before widening their adoption.
5. **Keep justified exceptions local.** `people-list` 559/399/379,
   `settings-admin` 460 and model-name 400 represent different row contents.
   Inspect them with long names, values and action groups before consolidating;
   round-number elegance is not evidence. Likewise keep guide-image or document
   preview thresholds local when their embedded viewport is intentional.
6. **Remove redundant legacy rules after comparison.** WorkspacePage's 700px
   viewport grid rule overlaps its 760px container rule. Composer 440px rules
   may include real small-screen details as well as obsolete label decisions;
   retain those details while removing competing fit decisions. Consolidate
   repeated shell rules by owner rather than creating another final override
   at the bottom of `components.css`.

For shared names, recommend one small build-time breakpoint definition in the
design-token area, consumed by a generated TypeScript query module and CSS
query expansion/checking. Avoid adding a styling framework for four names.
An incremental alternative is a shared TS constant plus explicitly named CSS
literals with a drift check; choose that if generation would be more machinery
than the migration saves. Ordinary `var()` substitution is not a viewport
media-query parameter [S5]; do not propose invalid
`@media (max-width: var(--shell-compact))` as the implementation. Container-query
custom-property evaluation appears in the current conditional-rules draft
[S4], but adopting it is not necessary for this plan and would need target
browser verification.

Use complementary range predicates (`width <= 800px` / `width > 800px`) or a
base layout plus one override instead of 800/801 pairs. Fractional viewport
widths can occur, and disjoint integer min/max pairs leave a gap [S3]. Apply
the same correction to 600/601 and 760/761 where they express one boundary;
this is not a claim that every rule bearing those numbers is paired.

## 4. What to validate before implementation is accepted

A small prototype should compare **current versus proposed behavior**, not a
new visual theme: 820/1024px full rail with a pane, 844×390 landscape editor,
700–800px account/model sheets, and settings/workspace at identical container
widths inside different viewport widths. Preserve the accepted title/facts,
header-shortening and composer-fit behavior in both versions.

After approval, extend existing focused specs rather than start another full
browser suite: `lab-desktop-header`, `lab-phone-header`,
`lab-composer-narrow-row`, `lab-phone-account-sheet`, `lab-browser-editor`,
`agent-views` and the relevant settings/workspace cases (names under
`web/tests/`). Check:

- Boundary minus one, exactly boundary and plus one for both **viewport and
  container** thresholds; include fractional CSS container widths where possible.
- 320px reflow, long synthetic workspace/model/branch names, Finnish and English,
  enlarged text, all three themes, pointer and keyboard access.
- No page-level horizontal overflow, no intersecting controls, visible focus
  rings, reachable close/send controls, and a usable title/model indication.
  Intentional horizontal code/table scrolling stays within its own surface [S2].
- Opening and dragging panels without resize; transition across a boundary with
  an open sheet, feedback draft or unsaved editor; a working agent, queue,
  dictation and font-load changes without remounting the conversation.
- Short height plus simulated keyboard, then a physical mobile-browser check
  for visual viewport/safe-area behavior. Synthetic resizing alone does not
  establish keyboard behavior (also noted in the earlier phone-header result).

**Research verification:** source inventory, historical/current comparison,
external primary-source reading, focused self-review, documentation validator
and whitespace check. No browser run, captures, deployment, full suite or
clean gate is part of this research result. Exact passed checks are recorded
in the accompanying `result.md` section. The recommended 520/760 vocabulary
and editor fallback remain proposals awaiting visual/content validation.

## 5. Follow-up proposals

These are suggestions for the conductor's `spinoff_proposals`, not newly filed
or scheduled issues.

1. **Prototype compact-shell sheets and insufficient-width editor layouts.**
   Compare the few discontinuities above, especially 701–800px and landscape;
   obtain a design choice before changing established menu/stack behavior.
2. **Align split sizing with the available container.** Reproduce the
   viewport-based allocator mismatch, then use one box and explicit minimum
   budgets for CSS mode and dragging. Preserve mounted state and reading position.
3. **Consolidate breakpoint ownership and content layout rules.** After the
   prototype choice, introduce shared shell queries, container-sized workspace
   grids/settings rows and intrinsic sound tiles; remove only superseded rules
   with focused regression checks. Keep exceptions with demonstrated fit needs.

## Sources

Local references above refer to `7372bc485`; paths without a `web/src` prefix
in implementation discussion mean the named file under `web/src/components/`
unless an explicit `app/` or `design-system/` path is given. Historical issue
paths are plain references so pruning finished issues does not create broken
Markdown links. These sources were read, not rerun as tests.

External primary sources consulted 1 December 2026:

- **[S1] Google web.dev, Responsive web design basics**, “How to choose
  breakpoints”: content-driven rather than product/device-driven boundaries.
  `https://web.dev/articles/responsive-web-design-basics`
- **[S2] W3C WAI, Understanding SC 1.4.10 Reflow**: 320 CSS px, zoom equivalence
  and the limited exception for inherently two-dimensional content.
  `https://www.w3.org/WAI/WCAG22/Understanding/reflow`
- **[S3] W3C Media Queries Level 4**, §§1.3, 2.4.3, 7: units, fractional-width boundary
  gaps and input-capability queries. Candidate Recommendation Draft,
  19 February 2026; cited for query semantics, not an adoption guarantee.
  `https://www.w3.org/TR/mediaqueries-4/`
- **[S4] W3C CSS Conditional Rules Level 5**, §§5.4, 6.1: container selection
  and size queries. Working Draft, 30 October 2025; the source itself marks it
  work in progress. Existing inline-size queries are the proposed mechanism;
  no new draft feature is required.
  `https://www.w3.org/TR/css-conditional-5/`
- **[S5] W3C CSS Custom Properties Level 1**, §3: ordinary `var()` substitution
  is defined for property values, not arbitrary CSS syntax.
  `https://www.w3.org/TR/css-variables-1/`

## Appendix A. Complete query inventory

Scope: all `.css`, `.ts` and `.tsx` files below `web/src`, including embedded
CSS; scan `@(media|container)` through its opening brace, normalize whitespace,
then group exact query conditions. Cross-check with `rg -n
'@media|@container|matchMedia' web/src`. This is a source inventory, not computed
cascade evaluation. It records occurrences even if a later rule overrides them.
All paths in the tables below are relative to **`web/src/`**; comma-separated
line numbers are separate occurrences in the same file.

Numeric values, without conflating different axes or scopes:

- Viewport width: **440, 480, 520, 600, 601, 640, 700, 760, 761, 800,
  801, 900, 1100, 1400px; 40rem**. The rem threshold is intentionally retained
  as its own authored value (640px only under a 16px initial font size [S3]).
- Viewport height: **600, 601px**.
- Container width: **379, 399, 400, 460, 520, 559, 600, 640, 680, 760px**.
- **No current 80rem query.** The historical header threshold is not part of
  this inventory. 880px in this report is a derived editor proposal, not a
  current query.

### A1. Every dimensional CSS query (32 distinct conditions)

| Exact condition | Locations |
| --- | --- |
| `@media (max-width: 1100px)` | `app/SoundSettings.css:209` |
| `@media (max-width: 900px)` | `app/SoundSettings.css:214` |
| `@media (max-width: 600px)` | `app/SoundSettings.css:219`; `app/StorageBreakdown.css:299`; `components/AgentNoteStep.css:112`; `components/ConversationLink.css:77`; `components/DeviceLink.css:271`; `components/GoogleGuide.css:26`; `components/InstructionsEditor.css:152`; `components/Integrations.css:778`; `components/RiskyFeatures.css:104`; `components/ServerBrowser.css:588`; `components/Settings.css:575`; `components/SkillInvocation.css:37`; `components/StartHere.css:70`; `components/WakeChip.css:64`; `components/WorkspaceTrash.css:318`; `components/WorktreeAttention.css:209`; `components/YamlPreview.css:108`; `components/components.css:5580` |
| `@container (max-width: 760px)` | `app/WorkspaceHeader.css:130`; `app/WorkspacePage.css:160`; `components/OnboardingSettings.css:544` |
| `@media (max-width: 800px)` | `app/WorkspaceHeader.css:216`; `app/WorkspacePage.css:182`; `components/AgentResources.css:100,330,409`; `components/BackgroundStrip.css:533`; `components/BrowserEditor.css:448`; `components/CapacityRefusal.css:118`; `components/ClonePage.css:566`; `components/Controls.module.css:297,377,417,444`; `components/EditorSplit.css:188`; `components/ExplainMode.css:112,215,382`; `components/GoalGuide.css:141`; `components/NextWaitingRow.css:84`; `components/OnboardingSettings.css:550`; `components/PhoneHeaderFacts.css:5`; `components/PlaceHeader.css:19`; `components/QuietSection.css:296`; `components/RiskyFeatures.css:112`; `components/Settings.css:250,333,361,844,877`; `components/SiteKeySettings.css:112`; `components/Spinoffs.css:313`; `components/StatusBell.css:155`; `components/TurnChanges.css:426`; `components/UnsavedChangesDialog.css:19`; `components/WarningBanner.css:97`; `components/WorkspaceIcon.css:130`; `components/WorkspaceIconPicker.css:206`; `components/WorkspaceIconSuggestions.css:203`; `components/WorkspaceStrip.css:508`; `components/components.css:746,1182,1535,1564,1698,1851,2033,2175,2358,2396,2455,2466,4033,4476,4974` |
| `@media (max-width: 700px)` | `app/WorkspacePage.css:87`; `components/GitStatus.css:353`; `components/HomeWorkspaces.css:196`; `components/Switcher.css:322` |
| `@container (max-width: 520px)` | `components/AIOfferList.css:141`; `components/Settings.css:955` |
| `@media (max-width: 760px)` | `components/AccountKeys.css:245`; `components/ChoiceMenu.css:46`; `components/ContextPage.css:341`; `components/ContextRing.css:82`; `components/ContextView.css:230`; `components/ConversationArchive.css:104,192`; `components/ExperimentalFeatures.css:146`; `components/ModelPicker.css:128,160`; `components/NumberControls.css:135`; `components/ProcessTray.css:239`; `components/Settings.css:795,983,1149`; `components/Shares.css:253`; `components/TerminalPanel.css:582,635`; `components/composer/composer.css:847` |
| `@media (min-width: 801px)` | `components/AdaptiveRail.css:9`; `components/components.css:3667` |
| `@media (min-height: 601px)` | `components/AdaptiveRail.css:23` |
| `@media (max-width: 520px)` | `components/BackgroundStrip.css:491` |
| `@media (max-width: 640px)` | `components/DocumentPreview.tsx:273`; `components/GoogleConnectHelp.css:78`; `components/MicrosoftLevels.css:146,418,632,724`; `components/MicrosoftOrganisations.css:141`; `components/OwnMachines.css:314`; `components/SSHConfigMachines.css:95`; `components/components.css:4773` |
| `@media (max-width: 40rem)` | `components/GitHubRepoChooser.module.css:97` |
| `@container (max-width: 600px)` | `components/Integrations.css:404,755`; `components/WorkspaceStrip.css:458` |
| `@container si-step (max-width: 760px)` | `components/MicrosoftLevels.css:523` |
| `@media (max-width: 440px)` | `components/ModelPicker.css:236,264`; `components/components.css:3370`; `components/composer/composer.css:981,1492,1549` |
| `@container (max-width: 680px)` | `components/OnboardingFrame.module.css:133` |
| `@media (hover: hover) and (min-width: 801px)` | `components/Rewind.css:17` |
| `@media (min-width: 601px)` | `components/Rewind.css:146` |
| `@container si-step (max-width: 640px)` | `components/ServerIntegrations.css:273` |
| `@container people-list (max-width: 559px)` | `components/ServerSection.css:184` |
| `@container people-list (max-width: 399px)` | `components/ServerSection.css:228` |
| `@container people-list (max-width: 379px)` | `components/ServerSection.css:235` |
| `@container settings-admin (max-width: 460px)` | `components/Settings.css:293` |
| `@container settings-main (max-width: 520px)` | `components/Settings.css:408,460,680` |
| `@container settings-main (max-width: 400px)` | `components/Settings.css:823` |
| `@media (min-width: 801px) and (max-width: 1400px)` | `components/Settings.css:909` |
| `@media (width <= 800px)` | `components/Spinoffs.css:274` |
| `@container view-split (width < 680px)` | `components/ViewPanel.css:158` |
| `@media (max-height: 600px)` | `components/components.css:1518,5245` |
| `@media (max-width: 480px)` | `components/components.css:3098` |
| `@media (min-width: 761px)` | `components/composer/composer.css:1043` |

### A2. Non-dimensional media queries (not breakpoint tokens)

Included so the full media/container scan is accounted for. These six
conditions plus A1's 32 make **38 distinct conditions / 205 occurrences**.

| Exact condition | Locations |
| --- | --- |
| `@media (prefers-reduced-motion: reduce)` | `components/AccountKeys.css:297`; `components/AccountSheet.css:21`; `components/ClonePage.css:518`; `components/ContextRing.css:90`; `components/ContextView.css:106`; `components/DeviceLink.css:89`; `components/EditorSplit.css:161`; `components/ExplainMode.css:182,405,587`; `components/GitStatus.css:383`; `components/HabitatMark.css:381`; `components/Integrations.css:198`; `components/Landing.css:147`; `components/Settings.css:673`; `components/ShotBand.css:34`; `components/SoundEmblem.css:103`; `components/Spinoffs.css:153`; `components/StatusBell.css:51`; `components/TerminalPanel.css:205`; `components/WorkspaceIconPicker.css:228`; `components/WorkspaceIconSuggestions.css:217`; `components/WorkspaceTrash.css:51`; `components/components.css:1235,1366,2851,3088,3630,3789,3884,3961,4156`; `components/composer/composer.css:882,969,1027,1582` |
| `@media (prefers-reduced-motion: no-preference)` | `components/AdaptiveRail.css:175`; `components/BackgroundStrip.css:502`; `components/BrowserEditor.css:223` |
| `@media (hover: none)` | `components/ConversationAssets.css:134`; `components/ExplainMode.css:371,620`; `components/OfferCard.css:208,253,424`; `components/TerminalPanel.css:171`; `components/components.css:4330` |
| `@media (forced-colors: active)` | `components/HabitatMark.css:408`; `components/components.css:5436` |
| `@media (hover: hover)` | `components/NameEditor.css:75,85`; `components/OfferCard.css:96`; `components/QuietSection.css:290`; `components/components.css:3783,4342` |
| `@media (pointer: coarse)` | `components/Switcher.css:344`; `components/TerminalPanel.css:548`; `components/components.css:5123`; `components/composer/composer.css:94` |

### A3. JavaScript width queries

These affect behavior as well as appearance. The two variable-held queries
(`phone` and `q`) are included; test mocks are not production branches.

| Condition | Locations / use |
| --- | --- |
| `max-width: 640px` | `app/OwnMachines.tsx:55`; `components/ShotBand.tsx:92–97` (`useNarrow`, consumed by guide/illustration components) |
| `max-width: 700px` | `components/GitStatus.tsx:129,133` (`usePhone`, also imported by `Account.tsx:84,175`); `components/WorkspaceGitLayer.tsx:32,36` |
| `max-width: 760px` | `app/SharesPage.tsx:125,128`; `components/Terminal.tsx:151` |
| `max-width: 800px` | `app/AgentResourcesPage.tsx:34–38`; `app/App.tsx:429,432,512`; `app/BrowserConversation.tsx:3161`; `app/ViewHost.tsx:766`; `app/goalGuide.ts:282`; `components/Navigation.tsx:167,173`; `components/Account.tsx:553,629` |
| `min-width: 801px` | `components/HeaderShortening.tsx:52` |

Non-size JS queries are also separate from layout thresholds: color scheme in
`theme.ts:9` and `Terminal.tsx:438`, contrast in `theme.ts:10`, reduced motion
in `app/attentionSound.ts:246`, `app/BrowserConversation.tsx:3694`,
`RailStateMotion.tsx:80` and `ExplainMode.tsx:614`, hover in
`ExplainMode.tsx:661`, coarse pointer in `composer/Composer.tsx:108`.
Component paths in this paragraph use the same `components/` base as above.

### A4. Related dimensions and measured rules, not CSS breakpoints

| Source | Rule relevant to this study |
| --- | --- |
| `design-system/tokens/spacing.css:25–34,95` (outside `web/src`) | Rail 296px, adaptive maximum 356px with an 814px main-space target while growing, compact 52px, conversation cap 780px; control tokens switch at ≤800px. This external stylesheet must be included in any shell-boundary migration. |
| `components/AdaptiveRail.css:9–30`, `components/AdaptiveRail.tsx`, `components/railAllocation.ts` | Fluid rail width; content/height-based list allocation; short-height CSS override. |
| `components/HeaderShortening.tsx:15–125` | Seven measured shortening steps; title target is its full text or 40% of row, whichever is smaller. No fixed header-container width. |
| `components/composer/rowFit.ts` | Measure row and child overflow on render, resize and font readiness; collapse aids as a group. No numeric fit breakpoint. |
| `app/ViewHost.tsx:154–160,214–215,573–576` | Panel minimum 320px, conversation minimum 360px, guide default 400px; allocator currently receives viewport width. |
| `app/editor.ts:110–127`, `app/WorkspaceEditor.tsx:134–138,263` | Conversation minimum 320px, editor target minimum 560px; default conversation width clamps 30% of viewport to 440–640px. |
| `components/EditorSplit.css:188–230` | At ≤800px a vertical layout: editor 40% with 235px minimum height, conversation 60% with 330px minimum; collapsed strip is horizontal. |
| `app/WorkspacePage.css:1–8`, `components/Settings.css:909` | Workspace max-width 860px is a content cap; settings' 801–1400px rule suppresses the app rail. These are different kinds of constraint. |
| `components/Navigation.tsx:126–160` | Visual viewport observer; a height loss over 150px is treated as keyboard shrinkage after accounting for a width change. This heuristic is not a CSS height breakpoint. |

The inventory does not count ordinary `width`, `max-width`, `clamp()`, SVG
coordinates or test viewport fixtures as media breakpoints. A4 records the
layout dimensions needed to understand the main views rather than pretending
to enumerate every pixel value in the product.

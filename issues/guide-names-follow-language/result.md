# Implementation result

The agent guides are rewritten to the approved texts, and agents now learn the
person's interface language and rail section names at launch.

## What changed

- Placed the approved host context, fragments, agent skill and four companions
  (`workers`, `connections`, `machines`, `mac-notes-reminders`) in the product.
  Corrected the skill's shared-posture count from "five" to "four", matching the
  four paragraphs it shares word for word with the environment guide.
- `open-habitat skill print` prints the four companions wherever it prints the
  agent skill. `skill install agent` installs them beside `SKILL.md` in all
  three native layouts after checking every file for no-clobber; help and
  `skill list` name them, and the embedded binary carries them.
- Each Pi launch ends with `## The person's interface`: the stored interface
  language and the web interface's own names for `yours`, `running` and `quiet`
  in Finnish, English (US/UK and legacy `en`), Simplified Chinese, Traditional
  Chinese and Japanese. Names are read from the stored language preference at
  each launch, so a change takes effect at the next launch. Without a stored
  language it says the language is not known and gives the English names
  without claiming they are the person's names.
- Command help and the browser and start-page skills use the English interface
  names. `wake create --help` now gives one consistent rule: a reply that leaves
  only a pending wake goes to Quiet, a result the person needs from such a turn
  calls for `yours`, and a reply with no pending wake left goes to Your turn.
- Tests now cover launch-text composition and order, every guide's `skill print`
  targets, every section and command a guide names (including line-wrapped
  examples), identical shared posture paragraphs, the web catalogs' section
  names in every shipped language, unknown-language wording, and the absence of
  Finnish interface names from the English guides and command help.
- Updated `[Unreleased]`, the two related ADRs and `CONFORMANCE.md`.

### Text corrections and brief conflict

- The approved skill said "The five paragraphs that follow are, word for word,
  the posture of the Open Habitat environment guide"; only four are in both
  documents, so it now says four.
- The brief asked for `wake create --help` to say "a reply to a wake alone goes
  to Quiet". That contradicts the repository decision in `wake-only-goes-quiet`
  and the rail code: a reply to a fired wake rises to Your turn like any reply;
  Quiet applies when the reply leaves only a pending wake. The help and skill
  state the repository behavior instead.
- An unknown stored language does not mean English: the browser resolves the
  site default or browser language. That branch therefore says the language is
  not known and gives the English names without instructing the agent to use
  them for the person.

## Proof

- `scripts/test-focused.sh --area go --go-package ./internal/cli` passed.
- `scripts/test-focused.sh --area go --go-package ./internal/daemon` passed.
- `scripts/test-focused.sh --area contracts` passed.
- `python3 scripts/validate-project-view.py` passed.
- Independent Claude review of the diff found five issues: wake reply placement,
  unknown-language overclaim, text help not listing printable names, line-wrapped
  guide commands skipped by the parser, and a test-only `launchContext`. All five
  were corrected and the focused checks rerun.
- Launch word count with every conditional feature on: **6587 words before,
  5307 after** with a stored Finnish or English language (5308 with en-US, 5306
  with Japanese; 5307 when unknown). Before includes the old host guide, five
  old fragments and old handoff text; after includes the new host guide, five
  new fragments, handoff text and the interface part.

## Limits

- `python3 scripts/generate-ui-reference.py --check` still reports stale
  `components--BrowserEditor.tsx.md`, `components--FileViewer.tsx.md` and
  `index.md`; those are unrelated to this change and were not regenerated.
- No live installation or human browser trial was part of this change; the
  tests exercise the Go, CLI and catalog contracts directly.

## Decisions for later review

- **Unknown language reporting.** Choice: report unknown and show English names
  without asserting they are the person's interface. Alternative: teach the
  daemon the resolved language (site default or browser), which is a product and
  wire change. Why: the stored value is empty for `system`, and the daemon
  cannot see the resolved browser or site language, so asserting English names
  would repeat the original bug for a Finnish site or browser.
- **Names remain in the daemon's Go table, checked against the web catalogs.**
  Choice: a small table with a test reading `navigation.ts`, `quietRail.ts` and
  every locale. Alternative: runtime parsing or generated web data. Why: the
  launch path reads plain Go strings without a Node build, and the test fails
  if any shipped language drifts.
- **Wake help wording follows the rail decision, not the brief's paraphrase.**
  Choice: state pending-wake Quiet and wake-fired Your turn separately.
  Alternative: keep the brief's "reply to a wake alone goes to Quiet". Why: the
  alternative is false against the current rail and the closed
  `wake-only-goes-quiet` decision.
- **Companions install with the agent skill, not as standalone install names.**
  Choice: `skill print` accepts the four companion names; `skill install`
  accepts `operator`, `agent` and `browser`, with `agent` carrying its
  companions in every layout. Alternative: make companions separately
  installable skills. Why: they are companion files of the agent skill, not
  standalone skills; installing them separately would create a skill tree with
  no `SKILL.md`.

# Result

Sorted the seven findings from the v0.1.27 trial.

## Fixed

- **Tool refusal invented a recommendation.** `open_questions` with
  `action: "open"`, choices and `recommended: null` was refused by
  `questionDetailsError` even though the tool schema accepts `null` for no
  recommendation; the refusal told the agent to use an index, so it sent `0`.
  `null` now records no recommendation. Added a test in
  `internal/daemon/pi-device-test/open-questions.test.mjs`; I ran it against
  the previous `process-extension.mjs` and saw `not ok 7` (the call returned
  `isError: true`), and it passes now.
- **Workspace editor preview did not resolve `../` links and images.** A
  workspace preview's document path is workspace-relative, and
  `resolveDocumentRef` returned null for any path not `~/` or absolute.
  `fileRefs.ts` now resolves relative destinations against a workspace path
  without crossing above its root; `BrowserEditor` supplies the file document
  context and reads images through `readEditorImage`, so relative Markdown
  links open in the editor and images load from the workspace. Backtick inline
  code stays workspace-root-relative as before. Added
  `BrowserEditor.test.tsx` and extended `MarkdownRenderer.test.tsx` and
  `fileRefs.test.ts`; I ran them against the previous three source files and
  saw 6 tests fail, then they passed after the fix.
- **Wording, in every shipped language.** The moved-runs line now says worker
  in Finnish and uses singular/plural (and uses the established worker term in
  Simplified/Traditional Chinese); the browser rail's idle state now says the
  agent is in control, matching its panel, in Finnish, US/UK English, Japanese,
  Simplified Chinese and Traditional Chinese. A resting conversation whose
  cut-off wait is a still-running worker now says it wakes when the work ends,
  both in the rest card and in the composer placeholder, in every shipped
  language, and only when the wake rule really will wake it (`wakes_itself` in
  the rest report). Updated the
  existing `run-takeover.spec.ts` expectations for the singular line. Locale
  source records and the generated UI reference were updated.

## Left, and why

- **Recap contradicted the open question.** Seen once on v0.1.26; the recap is
  model-written text and no server-side rule produced the sentence. Left as a
  model output oddity; not reproduced.
- **Agent stopped a person's server because of the upgrade notice and said
  nothing.** The notice tells the agent to stop processes it started if they
  cannot finish in time; it does not ask it to stop the person's own services.
  Left as model behaviour; not reproduced, and no product rule was changed.
- **A reminder due during the upgrade notice was woken with it, and the reply
  spoke only of the notice.** Not reproduced. Scheduled wakes are not delivered
  into a busy turn (the daemon retries while the Pi is busy), and the notice
  says no answer is needed; the model's single reply focusing on the notice is
  not a product failure on this evidence. Left.
- **A rest card returned after a wake with *odotus katkesi* and the wake named
  *Viestisi*.** Not reproduced separately. The automatic-wake wording above is
  fixed; the returned card/wake attribution needs a live reproduction to avoid
  guessing at rest/wake races.

## Proof and checks

- `scripts/test-focused.sh --area web` passed (biome, typecheck, 334 files,
  2942 tests), including the new editor-preview and Markdown preview tests.
- Node companion tests passed in full (`node --test
  internal/daemon/pi-device-test/*.test.mjs`, 223 tests).
- Focused Go daemon tests and `scripts/test-focused.sh --area contracts`
  passed; full suites run on main after landing.

- Independent review: covered by the same Claude Fable 5.2 review
  (assessment receipt
  `2026-12-25-llm-review-rule-refusal-and-trial-findings`); it found the
  rest-report and wording defects, which were fixed. The `@run-takeover`
  browser cases (1440 and 390 px, Finnish and English) passed after the moved
  wording change; a later rerun that would have written screenshots under
  `~/.local/state/oh-conductor/shots/trial-0127-small-findings/` timed out
  waiting for another worktree's whole browser suite lock, so no screenshot
  files were written.

## Decisions for later review

- **Workspace-relative document resolution.** Choice: extend
  `resolveDocumentRef` to normalize against a workspace-relative document path
  and have `BrowserEditor` provide `FileDocumentContext`. Alternative: give the
  editor an absolute home path for the document. Why: workspace links must stay
  workspace-relative for the editor, while the read-only viewer's home paths
  keep their existing form.
- **Automatic wake wording keyed on reports `wakes_itself`.** Choice: keep
  `waited` as the cut-off wait fact and add `wakes_itself` to the rest report
  under the wake rule (not after an old rest/branch, person stop, recent
  automatic wake or a person-stopped wait). Alternative: always say the agent
  may wake on its own. Why: only an eligible waited cut-off run brings an
  automatic wake, and `waited` still selects fresh runs for the report and
  says *odotus katkesi* on the card.

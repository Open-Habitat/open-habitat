# Three web unit tests that time out under load

## What changed

- `web/src/app/SpinoffConversation.test.tsx` imports `timelineItems` from
  `HistoryView` once with the test file instead of dynamically importing the
  whole `HistoryView` module graph inside the worker-view test's 5 s timeout.
  The fake timers were not blocking that import: moving it before
  `vi.useFakeTimers()` still timed out at 5005 ms. With the static import the
  test body runs in about 0.6 s alone and under load.
- `web/src/components/FileViewer.test.tsx` loads the lazy
  `DocumentPreviewFrame` and `MarkdownRenderer` modules with the test file,
  and the Markdown-preview case awaits an async `act` around the first render
  instead of polling for the heading through `findByRole`'s 1 s wait. Under
  load the lazy preview had not resolved before that wait expired.
- `web/src/app/HistoryView.test.tsx` loads the three locale chunks
  (`ja`, `zh-CN`, `zh-TW`) with the test file. `loadLanguage` still runs in
  the hook and validates the catalogs, but the hook no longer performs the
  ~750-module transform inside its 10 s default hook timeout. The hook was
  measured at 5.8 s under eight stress processes and timed out at 10 s when
  CPU was constrained.
- `web/src/components/DocumentPreviewFrame.test.tsx` had the same lazy-wait
  failure in a loaded full-suite run (the lazy `StartPagePreview` was not
  found within `findByTestId`'s 1 s). It now preloads `StartPagePreview` and
  `MarkdownRenderer` with the test file and flushes the first render in an
  async `act`. This fourth test was not named in the issue but failed in the
  same loaded full-suite run with the same cause.

## Proof

Seen failing before the fix:

- `SpinoffConversation.test.tsx` alone: the worker-view test timed out at
  5000 ms inside `await import("./HistoryView")`; with the static import it
  passed in 598 ms. Moving the import before fake timers still timed out at
  5005 ms.
- `FileViewer.test.tsx` under eight CPU load processes: the Markdown heading
  case failed with `Unable to find role="heading" and name "Otsikko"` before
  the fix; after preloading it passed under the same load (that case 731 ms).
- `HistoryView.test.tsx` pinned beside two CPU load processes:
  `Hook timed out in 10000ms` in the `beforeAll` language loading; after
  preloading the locale chunks that same constrained run passed all 50 tests.
- `DocumentPreviewFrame.test.tsx` in the loaded full-suite pre-fix run:
  `Unable to find an element by: [data-testid="start-page-preview"]` while
  the lazy preview rendered its Suspense fallback.

After rebasing onto `main` (`78be3b757`) as commit `5d538fd3b`:

- Whole web unit suite three times with `OH_WEB_WORKERS=4 npx vitest run`
  while four `timeout 360 bash -c 'while :; do :; done'` load processes ran
  (host load average 13-24, also carrying other agents' work): each run
  passed 352 files / 3091 tests (154.52 s, 216.22 s, 156.38 s), no failure.
- `./scripts/test-focused.sh --area web` passed biome check (2680 files),
  typecheck, and 352 files / 3091 tests (170.72 s).

## Limits

- Under heavier host load (load average over 40 with eight extra stress
  processes), unrelated 5 s unit tests timed out in an exploratory run; the
  three loaded proof runs above at load average 13-24 were clean.
- No external review was commissioned; the independent review is the
  conductor's on the landed change.
- The fixes are in tests only; the product's lazy Markdown/preview chunks are
  intentional and were not made eager.

## Decisions for later review

- **Preload locale chunks in `HistoryView.test.tsx` instead of raising the
  hook timeout.** The three language chunks are module loading the test
  needs, and a 30 s hook timeout would also have been allowed. Preloading
  removes the timed work from the hook entirely, matching the existing
  `MarkdownRenderer` preload in that file. Alternative: `beforeAll(..., 30_000)`
  as in `StartHere.test.tsx`/`WorkspaceIntro.test.tsx`.
- **Static test-file imports for the lazy preview modules plus async `act`,
  not a longer `findBy` timeout.** The wait was for React's lazy promise, not
  for network or data; preloading makes the module evaluation happen with the
  test file, and `act` flushes the suspension before asserting.
- **Stabilized `DocumentPreviewFrame.test.tsx` too.** It is the same
  lazy-preview wait class and blocked the "whole suite three times under load"
  proof. Alternative: leave it as a separate intake item; it was not one of
  the three named cases.

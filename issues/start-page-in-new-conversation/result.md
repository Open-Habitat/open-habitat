# Result: the whole start page above the new conversation's workspace name

Implements the chosen *Koko sivu* direction of @proto-start-page-in-new-conversation (round `2026-12-27-aloitussivu-1`). The start page of the chosen workspace now fills the empty area above the workspace name and buttons in a new conversation, and scrolls in the conversation stream by itself. It is an ordinary feature; no experimental switch was added.

## What changed

- `web/src/app/NewConversationStartPage.tsx` is the one component that shows the authored page, its goals, its folded line and the add-to-end question. It reads the workspace's `.agents/start-page.md` with the same `readStartPage` reader as the workspace page and renders the content with `WorkspaceIntro`.
- The message field and workspace place stay outside the scrolling stream, so changing workspace or folding the page moves neither the field nor typed text. A read for a departed workspace is aborted and its late answer discarded; switching workspace clears the old content at once, while loading or a missing page shows nothing.
- A goal resolves its skill first as before. With an empty field it prepares the editable draft (`goalDraft`) and selects a placeholder; it never sends, including goals marked `start: immediate`. With existing text it asks before changing anything: **Lisää loppuun** appends the request (not a `/skill:` invocation mid-text), keeps attachment references and selects any placeholder; **Peru** or typing cancels without changing the text. The goal's name, guide and model are kept for the conversation the first send creates (`App.tsx` `startFromHome`).
- The full page starts at the top of the stream and scrolls there; while the field has text it folds behind the *Aloitussivu* line with the goal count, and returns when the field is empty. The line can be opened and closed by keyboard. The heading *Mitä haluat tehdä?* keeps its larger top margin above the show-all button.
- `web/src/text/newConversationStart.ts` carries the new catalog in Finnish, US/UK English and the Japanese, Simplified Chinese and Traditional Chinese locale files; the new controls have Explain cards A06–A10 in `explainParts.ts` / `explainMode.ts`, and the generated UI reference was refreshed. The heading/card selectors A01/A02 also cover the new conversation component.
- `useReadingPosition.ts` was not changed in the end: the component carries `data-reading-intro`, which the existing reading-position code already treats as an intro rather than a transcript tail.

## Verification

All browser evidence is from the synthetic lab (`web/tests/lab-new-conversation-start-page.spec.ts`), not a live installation:

- `./scripts/test-focused.sh --area browser --spec lab-new-conversation-start-page.spec.ts`: **10 passed**. Covers 1440 and 390 px in light and dark, 1280 and 900 px with the sidebar open, axe audits, keyboard goal/line/confirm use, empty-goal editing without sending, immediate goals waiting to be sent, add-to-end confirmation with typing cancel, 1440/390 geometry and workspace switching with text preserved and field position unchanged, a workspace without a page, a short window and a long injected start page scrolling in the stream without moving the field, slow/failed reads never blocking typing/sending and retry, and name/model preservation.
- Repeats under load: the same spec with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=start-page-final OH_TIMEOUT_SCALE=4 OH_BROWSER_WORKERS=2 --repeat-each 3` (Playwright lab config, under the browser suite lock): **30 passed** (4.3 min). This exercises the late read/workspace-change and slow-read paths with CPU throttling and reply jitter.
- Existing affected browser specs passed: `new-conversation-plus.spec.ts` and `start-here.spec.ts` / `start-page-goal-model.spec.ts` (36 passed), and `lab-workspace-landing.spec.ts`, `lab-start-page-goal.spec.ts`, `lab-conversation-name.spec.ts` (12 passed).
- `./scripts/test-web-fast.sh`: biome, typecheck and **3159** unit/component tests passed; includes `NewConversationStartPage.test.tsx` (6 tests), `StartHere.test.tsx` goal append cases, `StartPageRead.test.tsx`, `WorkspaceIntro.test.tsx`, and 310 catalog/start-page tests in the focused run.
- `python3 scripts/generate-ui-reference.py --check` passed after regeneration. `node web/scripts/catalog-translate.mjs --stale ja` reports 0 untranslated and the new keys are recorded in `.source.json` for ja/zh-CN/zh-TW.
- Screenshots (PNG plus static HTML pairs) are in `/var/tmp/agent-keep/start-page-in-new-conversation/` (`new-start-1440-{light,dark}` and `new-start-390-{light,dark}`), captured with `OH_VISUAL_CAPTURE=1 OH_CAPTURE_DIR=...`; I inspected all four: the page fills the area above the workspace name, the field and heading spacing read cleanly, and light/dark contrast holds.

Not run: the whole browser suite, Go suites, the clean gate, release packaging, or any live installation/deployment. The browser spec is host-backed synthetic evidence only.

## A chosen goal given up

A goal chosen in the new conversation's field lasts only while the field still holds it: its `/skill:` invocation or its request words in order (`draftKeepsGoal` in `goalGuide.ts`). Emptying the field or replacing its request clears the guide, so `App.tsx` `startFromHome` no longer takes the goal's name or model; an edited request, a goal appended to one's own text, and switching workspace and back keep it. A model the goal brings is shown in the composer's model control before sending, and a model the person picks in the picker still wins. A reload forgets the tab-memory guide as before.

- `./scripts/test-focused.sh --area browser --spec lab-start-page-goal-given-up.spec.ts`: **7 passed**. Covers emptying and select-all replacement, switching workspace away and back (both keeping the goal and giving it up), an edited request, a goal appended to own text, the person's own model pick winning, and a reload.
- Repeats under load: the same spec with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=start-page-goal-given-up OH_TIMEOUT_SCALE=4 OH_BROWSER_WORKERS=2 --repeat-each 3` (Playwright lab config, under the browser suite lock): **21 passed** (2.8 min).
- Existing affected browser specs passed: `lab-new-conversation-start-page.spec.ts`, `lab-start-page-goal.spec.ts`, `start-page-goal-model.spec.ts`, `new-conversation-plus.spec.ts` and `start-here.spec.ts` (**55 passed**: 19 lab + 36 ordinary).
- `./scripts/test-web-fast.sh`: biome, typecheck and **3160** unit/component tests passed, including the new `draftKeepsGoal` cases.
- `python3 scripts/generate-ui-reference.py --check` passed.

## Changelog

The chosen workspace's start page now fills the empty area above the workspace name and buttons in a new conversation, and folds behind a line while you write.

A goal chosen on a new conversation's start page now shows its model before sending, and is given up when its field text is emptied or replaced.

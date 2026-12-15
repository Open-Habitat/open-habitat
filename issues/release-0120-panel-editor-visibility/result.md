# Focused verification

At the release-gate baseline, focused Chromium reproduced both editor cases and the context case; the lab reproduced the editor measurement failure. The 390px panel-memory case passed in focused runs despite failing in the full gate.

| Case | Expected and observed | Cause and correction |
| --- | --- | --- |
| `agent-views.spec.ts`, 390px | The phone drawer should expose conversation A's link from B. The gate found the link hidden during that initial switch, before opening either test panel. The fixed test used the real drawer and link, then Back/Forward, and verified no panel inheritance and each resident's restoration. | The test used the new address as its readiness signal, though the drawer is tied to the committed route and closes on route changes. It now waits for B's rendered offer and checks that the drawer opened before following A's link. The exact timing of the gate-only hide was not reproduced in isolation. |
| `browser-editor.spec.ts`, vanished workspace | Refreshing an absent workspace should show the warning, retain the dirty document, keep Save enabled and open no discard dialog. The warning existed but was hidden; all four expectations now pass. | The panel key fell back to the workspace scope when the selected workspace vanished from the snapshot, even though the conversation route had not changed. The scope now follows the URL, leaving the editor bound to its retained document. |
| `browser-editor.spec.ts`, directory links at 390px | Directory browsing still keeps the dirty document without changing the address or history. After Back, no editor carries over; Forward restores this conversation's editor. On the phone, its Conversation button brings the composer back without navigating. | The old last assertion expected the composer to show immediately after Forward, but the remembered editor intentionally covers it at this width. The test now checks the restored panel and the return path. On desktop both remain visible. |
| `conversation-context-view.spec.ts` | The context address should still show the compacted context on phone reload. The editor previously covered it. The fixed case verifies the context fits, the editor still appears beside it on desktop and on Back at phone width, and Forward or a deliberate panel open from context works. | An explicitly addressed context page takes precedence over a remembered overlay in a narrow split. Visiting it does not change the conversation's saved selection. |
| `lab-editor-syntax.spec.ts` | The measurement should open and mount a fresh editor document for each of seven samples. Returning to the conversation restored its already-open panel, hid the direct header toggle in the narrower column and prevented further samples. All seven fresh mounts now complete. | The test explicitly closes the editor after each sample and opens it through the responsive header control. It still checks document mount and syntax in every sample. |

## Commands and results

With `OH_BROWSER_WORKERS=2`:

```sh
./scripts/test-focused.sh --area browser --spec agent-views.spec.ts --spec browser-editor.spec.ts --spec conversation-context-view.spec.ts --tag 'each conversation restores its own panel \(390\)|vanished workspace observation cannot discard|directory links reveal files without navigation or buffer loss 390|lists what fills the context'
# 4 passed
./scripts/test-focused.sh --area browser --lab --spec lab-editor-syntax.spec.ts --tag 'editor opening measurement'
# 1 passed, 7 opening and mount measurements
./scripts/test-focused.sh --area browser --spec server-browser.spec.ts --tag 'leaving a conversation gives the browser back and returning only looks'
# 1 passed: browser control returns to the agent; phone context does not restore a hidden viewer, and the rail can open it deliberately.
```

The phone and desktop panel-memory cases and the desktop directory case also passed three times each before the live browser follow-up:

```sh
(cd web && ./node_modules/.bin/playwright test tests/agent-views.spec.ts tests/browser-editor.spec.ts --grep 'each conversation restores its own panel|directory links reveal files without navigation or buffer loss 1366' --repeat-each=3)
# 9 passed
npm run typecheck --prefix web
npm test --prefix web -- src/app/ViewHost.test.tsx src/app/WorkspaceEditor.test.tsx src/components/ViewSplit.test.tsx
# 16 passed
```

The worker did not run the full gate, push, cut a release or install anything on a pilot. The release driver owns the held-VM rerun and release decision.

# Result

The four lab keyboard/layout variants and two ordinary browser preference
cases expected VS Code while running on a synthetic host without a managed
editor. The tests now opt into the existing stand-in only where they need an
available VS Code choice. The lab also tests the no-editor host: the unavailable
message is visible, CodeMirror is selected and enabled, and VS Code is absent.
No production code changed.

## Verification

Before the fix, the four lab variants and both ordinary preference tests failed
locally because `segment-vscode` was absent. With the fixture, all five lab
cases and both ordinary cases passed three repeats each in Chromium with one
worker. After rebasing onto the editor pause changes, the same selections
passed again (5 lab, 2 ordinary). The final rebase picked up only an unrelated
experiments spec and its issue notes; the tested inputs did not change.

The ordinary cases still check preference persistence across browser contexts
and identities, no engine load in settings, and that refreshing the saved
preference leaves a dirty CodeMirror document intact.

```sh
OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser --spec lab-editor-settings.spec.ts
OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser --spec browser-editor.spec.ts \
  --tag 'editor preference follows|a refreshed host preference'
```

This is synthetic browser evidence, not a full gate or real code-server test.
The held-VM rerun remains pending.

## Decisions for later review

- Use the existing synthetic editor in the cases that need both choices, rather
  than reintroduce a disabled option, stub the editor status response, or enable
  VS Code for every test. The tests exercise the real availability path, and the
  default fixture stays unchanged for the other CodeMirror tests.
- Keep a separate no-editor lab case rather than infer fallback behavior from
  the success path. It waits for the unavailable message so the absence check
  cannot pass before the editor-status probe finishes.

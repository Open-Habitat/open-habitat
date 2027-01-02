# Result

`web/src/components/BrowserEditor.test.tsx` now preloads the lazy preview frame
(`DocumentPreviewFrame`) and the lazy Markdown renderer with the test file, the
same way `FileViewer.test.tsx` and `DocumentPreviewFrame.test.tsx` already do.
The test no longer spends its `findByRole` wait waiting for two dynamic imports
that a busy host can delay; the preview assertions are unchanged.

## Proof

The test passed 20 repeats with one Vitest worker pinned to one core alongside
eight CPU load processes. No product code or assertion was changed.

## Limits

This is a component-level proof. It exercises the test's fixture scheduling,
not a real browser or a production preview failure.

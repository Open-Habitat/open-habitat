# Result: answer a Pi editor question

A Pi extension’s `editor` request opens a prefilled multiline field in the conversation. Send (also Ctrl/Cmd+Enter) returns the whole text, including an intentional empty answer. Cancel or Escape from the field returns no value. The reply uses the existing one-shot request ID; a late answer cannot be applied to the next question. The title and draft are plain text.

## Verification

- `TestEditorQuestionThroughPinnedPi` launched Pi 1.10.0 with a synthetic extension calling `ctx.ui.editor()` and a loopback model. The real daemon round-tripped edited multiline and empty answers, delivered cancellation, and refused a late answer after extension-driven expiry and native settlement. It also checked the truncation boundary and validated the emitted question events against the schema.
- Focused daemon race checks passed, including question retirement, snapshot validation and guest payload redaction. Contract and generated-reference checks passed.
- The focused Chromium spec passed all 24 runs (eight cases, three repeats, two workers). It used a synthetic host with controlled question status and reply ordering to exercise both send shortcuts, Escape, late refusal and retirement, an unsendable truncated draft, touch and accessibility, and Explain mode. Inspected Finnish and English Explain at 1440 and 390 CSS pixels; paired synthetic evidence is under `/var/tmp/agent-keep/extension-editor-request/`.
- Focused web lint, typecheck, unit and component checks passed (2,556 tests).
- Self-review plus targeted independent daemon review checked payload boundaries, guest redaction, answer typing, and the lifetime path. The review caught that a visible prefix could be sent as a complete replacement; both UI and daemon now prevent it. The pre-existing Stop issue was independently checked against the pinned source and filed unlaned as `pi-stop-pending-dialog`. The separately reproduced slash-command receipt deadlock was filed unlaned as `pi-slash-command-dialog-timeout`; neither changes under this fix.

## Decisions for later review

- Cap the prefill at 8,192 UTF-8 bytes without splitting a code point. Larger requests show a read-only prefix and allow only cancel. Raising the cap would increase repeated status/snapshot payloads, and accepting edits to a prefix could lose the unseen tail.
- Use Pi’s title and prefill, with a localized field label rather than a made-up placeholder. The pinned RPC editor has no placeholder or timeout argument. Keep ordinary question retirement at native settlement instead of adding a browser deadline or interpreting the write as a Pi acknowledgement.

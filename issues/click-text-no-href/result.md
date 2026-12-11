# Result

`click --text` candidates are now built by one `controls()` helper in
`internal/cli/browser_text_linux.go`: buttons, all `<a>` (with or without
`href`), summary, button/link/tab/menuitem roles, `[onclick]`, focusable
`[tabindex]`, and the outermost element of a `cursor:pointer` region. A wrapper
whose text equals that of a descendant candidate is dropped so one control does
not look ambiguous. Hidden, disabled or inert copies were already excluded from
matching; a refusal now also reports how many such copies carry the label.

A CSS selector matching several elements uses the single visible one; with
none or several visible it refuses with "N visible, M hidden" counts
(`selectorPick` in `browser_actions_linux.go`; applies to click and type).
The candidate list in the error is unchanged. Browser skill and help text updated.

## Verification

- `OH_BROWSER_ACTION_CHROME=/usr/bin/google-chrome ./scripts/test-focused.sh --area go --go-package ./internal/cli`: passes, including the native text-click fixture (SPA nav with href-less anchors, hidden mobile duplicate, pointer/tabindex/onclick controls, hidden-only and twin selectors).
  Caveat: on this host's Chrome, `TestBrowserActionsNative` first fails at the download-artifact check ("Unconfirmed … .crdownload", before any text-click code). It is unrelated; to reach the click tests the check was tolerated temporarily and reverted before commit.
- `./internal/cli` and `./internal/daemon` focused Go checks pass; `scripts/check-generated.sh` clean.

## Decisions for later review

- `cursor:pointer` counts as a control only on the outermost element of a pointer region (cursor inherits). Alternative: all pointer elements, which floods the candidate list.
- Selector disambiguation by visibility also applies to `type`. Alternative: click only; same helper is simpler and equally safe (a hidden element is never typed into).
- Hidden matches are reported on refusal only, not on success.
- Review: self-review only; no change to what the agent can reach (same page, same visibility and hit-test guards).

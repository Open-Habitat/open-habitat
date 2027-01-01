# The warning under the access levels has its box again

`LevelWarning` in `web/src/components/Integrations.tsx` now renders the shared
`Callout` in the warning tone, with the shield mark, for both the regular and
MCP branches. The regular warning keeps its lead sentence as the callout title
and the remaining warning text below it; the MCP branch keeps its summary text.
Both keep `data-testid="integration-level-warning"`.

Commit b27be3d84 moved the page warnings (`GrantLimits` and `AgentWarning`) to
`Callout` and removed the `.ig-warn` styles, but missed the two plain `<div
className="ig-warn">` returns in `LevelWarning`. Those were the only remaining
production `.ig-warn` elements outside `Callout`; no other component lost the
same style.

The connection browser test now asserts the level warning has the shared
`ah-callout` class and warning tone, a 1 px border and an opaque background, so
unboxed text would fail it.

## Proof

- Synthetic lab before/after screenshots with HTML twins, at 390 and 900 px in
  light and dark themes for Microsoft 365 and Google, are under
  `~/.local/state/oh-conductor/day-0101/level-warning/` (`before/` and
  `after/`). The capture script is `web/lab/capture-level-warning.mjs`.
- Focused browser test `./scripts/test-focused.sh --area browser --spec
  integrations.spec.ts --tag "the no-send level connects"` passed (1 test).
- `tsc --noEmit` and the focused component test
  `web/src/components/Integrations.test.tsx` passed (39 tests).
- Biome format and lint passed on the changed test and capture script.

## Limits

- The proof uses the synthetic lab and browser host, not live Microsoft 365 or
  Google accounts. The MCP warning branch is currently not shown by the
  connection dialog because those providers either lack levels or show their
  approval help instead; it is migrated for consistency.

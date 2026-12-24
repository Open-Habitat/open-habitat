# Language menu assertions follow the catalog

`1f68c8e18` is already on main. Only `web/tests/settings-selectors.spec.ts` changed; the product was right.

- The language menu must offer the system choice and then every selectable
  language, in catalog order. At present that is six entries, both Chinese
  options included.
- End then Enter must choose the catalog's last language, now `zh-TW`, and the
  reopened menu must show it checked.
- The four-entry theme assertion, the five widths, and the axe, focus,
  keyboard and touch checks are unchanged.

## Proof

- `OH_BROWSER_WORKERS=1 scripts/test-focused.sh --area browser --spec settings-selectors.spec.ts`:
  2 passed, the `fi-FI` and `en-US` cases, on the change rebased onto
  `a069cd1e9`.
- Before the rebase: `biome check` on the spec, `tsc --noEmit`, and
  `src/i18n/languages.test.tsx` (8 passed).

Two earlier attempts stopped before any test ran: the script takes the spec
name without the `tests/` prefix, and a fresh worktree first needs
`scripts/prepare-pi-test-deps.sh`.

## Limits

The full gate was not run. Closure relies on the existing focused browser evidence and the same fix being present on main.

## Decisions for later review

- **Expect what `selectableLanguages` lists.** The alternative was a literal
  list of six. The menu is built from the same catalog, so this test cannot
  notice a language missing from the catalog itself; `languages.test.tsx`
  does, by comparing it with the contract's enum. In return, adding a language
  does not break the browser test again.

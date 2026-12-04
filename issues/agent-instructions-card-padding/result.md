# Settings agent instructions card: inset like the other cards

The card's container (`.ai-settings`) now takes the same inner padding as the other Settings cards' blocks: it joins the existing `.s-card > section` / `.s-card > .ah-account-panel` rule in `web/src/components/Settings.css` (`--ah-s4` vertical, `--ah-s5` horizontal, the same tokens as `.s-row` and `Surface pad="card"`). No new value. The padding sits on the content element rather than on the Surface, so the settings-search landing highlight still fills the card edge to edge, as it does on rows. Both states inside the card get it: the editor (lead, tabs, preview, file line, button) and the note conversation opened with "Kirjoita / Muokkaa agentin kanssa".

Onboarding does not use the instructions editor: its last step renders only the note conversation inside the onboarding frame, which pads itself, and the administrator's onboarding preview puts the same step in `.ob-pv-card`. Neither is inside `.s-card`, so neither changes.

## Verification

- New case in `web/tests/agent-instructions.spec.ts`: at 1440 and 390 px, every visible part of the instructions card stays at least the account card row's own padding away from the card's inner border on all four sides. The reference is read from the account row on the same page, not a copied token value. It failed without the CSS line (left inset 0 against an expected 13.5+) and passes with it.
- `./scripts/test-focused.sh --area browser --spec agent-instructions.spec.ts` with `OH_BROWSER_WORKERS=2`: 4/4 passed, three runs in a row.
- `./scripts/test-focused.sh --area web`: 283 files / 2441 tests passed.
- Captures, synthetic host only, in `/var/tmp/agent-keep/agent-instructions-card-padding/`: `settings-{1440,390}-{light,dark}.png` and `settings-with-agent-{1440,390}-{light,dark}.png`, plus the run logs. Inspected 1440 light, 390 dark and the 390 note conversation.

Review: a focused self-review, which fits a one-selector CSS change with no session, contract, daemon or authorization surface.

## Decisions for later review

- **Padding on `.ai-settings`, not `Surface pad="card"`.** `pad="card"` gives the same values, but the settings-search landing highlight would then stop at the padding instead of filling the card the way it does on rows.

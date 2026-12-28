# Result

A Claude subscription default that Habitat sets at sign-in now follows a newer model in the same family. The browser shows one account-wide notice for the move until it is dismissed or undone. Undo restores the previous model as the person's own choice. Selecting the current default again in Settings or through `agent model update` also makes it personal.

A saved default without that provenance, including one from before this change, is left in place. If the newer model is available on the person's subscription, the browser offers it with one button. Dismissing an offer keeps it from returning for that version. A custom model list does not hide the offer. Where the list has room, the new default is added without removing or reordering its entries.

The account default stays in Pi's settings. The mark, the move and its notice are published together under Pi's settings lock. A move requires the model in both the bundled catalog and the native Claude Code subscription catalog, without a model call. A failed or older catalog does not erase the mark or move backwards. Existing conversations, workspace defaults and pinned schedule choices are not rewritten. Schedules set to inherit the default still resolve it when they start.

The native stale write in `@ridiculously-tidy-boats` can still replace the scoped list or per-model levels after Habitat saves. It cannot restore Habitat's mark or replace a personally chosen account default through those fields. The saved default thinking level also preserves the new default's effort if the stale write drops its per-model entry. The underlying list defect is unchanged.

## Verification

- The 24 focused pinned Pi and Claude SDK tests and the scoped daemon, gateway and CLI Go race tests passed. They exercised sign-in provenance, competing readers and undo requests, personal and legacy defaults, dismissal, a full list, lost replies, a failed atomic rename, native stale writes and exact subscription availability, including a future release with a newer model the account could not use. The native tests also checked file permissions and that conversation, workspace and schedule files were untouched.
- Fifteen focused Chromium and lab cases passed, and the three browser update cases passed on all three repeats at 4× CPU throttling with reply jitter up to 250 ms. The Explain-mode lab at 1440 and 390 CSS pixels in Finnish and English checked that the card fits and explains the intended control, that pressing it does not apply the change in Explain mode, and that Axe finds no violations on the notice.
- Web static and unit checks (3,168 tests after rebase), the Storybook build, contract fixtures and generated reference checks passed. The pinned real Claude Code binary also returned the expected SDK catalog shape with a disposable signed-out home, which did not qualify an account for a change.

No change under `runtime/`. No installation, signed-in provider account, release or deployment was touched.

## Changelog

- Habitat keeps its own Claude default up to date without changing your chosen default. You can undo an automatic update or switch to an offered version in one press.

# Result

A Claude subscription default that Habitat sets at sign-in now follows a newer model in the same family. The browser shows one account-wide notice for the move until it is dismissed or undone. Undo restores the previous model as the person's own choice. Selecting the current default again in Settings or through `agent model update` also makes it personal.

A saved default without that provenance, including one from before this change, is left in place. If the newer model is available on the person's subscription, the browser offers it with one button. Dismissing an offer keeps it from returning for that version. A custom model list does not hide the offer. Where the list has room, the new default is added without removing or reordering its entries.

The account default stays in Pi's settings. The mark, the move and its notice are published together under Pi's settings lock. A move requires the model in both the bundled catalog and the native Claude Code subscription catalog, without a model call. A failed or older catalog does not erase the mark or move backwards. Existing conversations, workspace defaults and pinned schedule choices are not rewritten. Schedules set to inherit the default still resolve it when they start.

The native stale write in `@ridiculously-tidy-boats` can still replace the scoped list or per-model levels after Habitat saves. It cannot restore Habitat's mark or replace a personally chosen account default through those fields. The saved default thinking level also preserves the new default's effort if the stale write drops its per-model entry. The underlying list defect is unchanged.

## Verification of the original change

- The 24 focused pinned Pi and Claude SDK tests and the scoped daemon, gateway and CLI Go race tests passed. They exercised sign-in provenance, competing readers and undo requests, personal and legacy defaults, dismissal, a full list, lost replies, a failed atomic rename, native stale writes and exact subscription availability, including a future release with a newer model the account could not use. The native tests also checked file permissions and that conversation, workspace and schedule files were untouched.
- Fifteen focused Chromium and lab cases passed, and the three browser update cases passed on all three repeats at 4× CPU throttling with reply jitter up to 250 ms. The Explain-mode lab at 1440 and 390 CSS pixels in Finnish and English checked that the card fits and explains the intended control, that pressing it does not apply the change in Explain mode, and that Axe finds no violations on the notice.
- Web static and unit checks (3,168 tests after rebase), the Storybook build, contract fixtures and generated reference checks passed. The pinned real Claude Code binary also returned the expected SDK catalog shape with a disposable signed-out home, which did not qualify an account for a change.

No change under `runtime/`. No installation, signed-in provider account, release or deployment was touched.

## Follow-up: keep the check off the start page

A new conversation uses the saved default without waiting for Claude. A catalog read returns without the subscription probe. Only a plausible successor in the bundled catalog can trigger one; concurrent tabs and later reads share the answer for those credentials, that default and the daemon's bundled release. An unknown answer allows one retry, on a later read at least 30 seconds after the first attempt. Nothing is written to a new state file.

A read that could miss a pending result asks the visible page to read again after one second. Normal focus or picker reads still work, but once the result arrives the page stops this polling. An unanswered offer makes no further provider calls. Accept rechecks the subscription; dismiss and undo check native settings and do not call Claude. The background probe can be cancelled at shutdown; a local commit already underway finishes under Pi's settings lock before exit.

### Catalog timing

`BenchmarkClaudeDefaultCatalog`, median of three batches of six calls to the daemon's HTTP catalog handler with pinned Pi and a synthetic Claude: auth status sleeps 600 ms, the SDK handshake sleeps 350 ms. Call counts are per batch (auth/SDK). Each batch uses a fresh home and daemon state. The clock stops when the reads finish, not when the background check finishes.

| Code | No bundled successor | Personal default with a successor |
| --- | ---: | ---: |
| Before `b15cec8bd` (`b15cec8bd^`) | 1.163 s (0/0) | 1.146 s (0/0) |
| `bf5e4a92f` | 1.837 s (6/0) | 2.180 s (6/6) |
| Background check | 1.168 s (0/0) | 1.248 s (1/1) |

The Go race tests counted zero Claude calls on default startup, one check across concurrent catalogs and repeated offer reads, a fresh check for accept, and none for undo or dismiss. They also covered a settings change during the probe, login replacement, cancellation of a running SDK child, and the retry limit. The 24 focused native tests, generated contracts, UI reference and `scripts/test-web-fast.sh` passed.

The browser specs check the initial catalog and then the notice as separate outcomes, without changing any timeouts. The three update scenarios passed three repeats each with two workers, 4× CPU throttling and reply jitter up to 250 ms. The focused run also covered the context catalog and the four Explain-mode lab cases.

## Changelog

- Habitat keeps its own Claude default up to date without changing your chosen default. You can undo an automatic update or switch to an offered version in one press.
- Habitat checks for newer Claude defaults in the background. Starting a conversation or opening the model picker no longer waits for the check; the open page shows any offer or automatic update when it is ready.

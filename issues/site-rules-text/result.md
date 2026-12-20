# Site rules text: Lopussa

An administrator with **Site rules** enabled in **Experimental features** can save one shared text in **Settings › Onboarding**, just before **Agent instructions**. The personal switch exposes the editor and enables its write; saving non-empty text activates the block for the site, without a personal opt-in from anyone else. Turning the editor off leaves the published text alone. Save an empty field to remove it. The separate note-conversation instruction was renamed in Finnish and English.

A new person acknowledges the text before starting their note conversation. The gateway audit report records the authenticated person and time once. People who have already joined see the current text above their own note in **Account › Agent instructions**, without a new acknowledgement. The broker owns the only site-text record; the gateway relays a bounded administrator edit with session, recent sign-in, CSRF and current role checks, and root publishes the read-only snapshot along with the other site rules.

## Proof and limits

- Focused race-enabled Go checks via `scripts/test-focused.sh --area go` under `umask 077`: broker, gateway, audit store, site rules and installed reader, CLI and host. The full daemon package passed before rebasing; targeted native Pi, context and file-offer regressions passed after integration. The native synthetic-provider test reads the actual request Pi sends: Habitat → site text → personal addendum and note → project `AGENTS.md`.
- Contract generation and validation passed. Fast web checks passed. Chromium with `OH_BROWSER_WORKERS=2` and jitter: 27 cases across the site text, onboarding configuration, agent instructions, experimental settings, first login and route map. The new spec and changed experimental-settings spec also passed three repeats (18 cases). The journey covers role, experiment and CSRF refusals, reload with usable Pi but no acknowledgement, an edit while the person is reading, later read-only display, and removal. This is a same-UID synthetic host, not a Linux tenant-isolation proof.
- Synthetic Explain-mode checks mapped **Save text** to its card and verified that pressing it cannot publish in Explain mode. Inspected Finnish and US English at 1440 and 390 CSS pixels; screenshot/HTML pairs are outside git at `/var/tmp/agent-keep/site-text-lopussa/`. Changed UI reference entries were regenerated; the full reference check still reports unrelated index and catalog drift already present on main.
- Independent `/llm-review` (Astra finder, Fable verifier) covered the role/session boundary, broker recovery, acknowledgements and launch state. Fixed verifier findings on unreadable snapshots losing route eligibility or hiding unrelated onboarding choices, stale route content, and malformed receipts blocking the audit report. Preserved main's predecessor file-offer migration and fallback during rebase. Review assessment receipt: `2026-12-20-llm-review-site-rules-text`, verified for both calls.

A newly started or restarted **managed Habitat Pi** process receives the current snapshot text, including a scheduled wake that starts a process through that controller. An already-running process does not refresh its copy. Taskfleet Pi workers and terminal `pi` can use `runtime/core/agent-bin/pi`; it loads shared extensions but not the daemon's environment-guide hook. Personal binaries and other harnesses that do not use that hook do not receive the text either. The gap is filed unlaned as `site-text-native-agents`. The onboarding acknowledgement is not an access gate or evidence of which revision was read.

**Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa.**

## Decisions for later review

- No text versions, per-version receipts, re-acknowledgement, or change notice. Reconsider them only if a site needs evidence of the exact text read or needs to announce a material change. Re-admitting the same sign-in identity does not delete its audit receipt.
- No `site.json` declaration. Revisit only if operators need managed rollout or a lock. A long-lived prompt-refresh path and coverage in native launchers are separate work; do not imply that changing the text affects an already-running process.

## Live trial for the conductor (not run)

On an approved disposable test site, verify `host apply` has published the rules snapshot. Enable **Site rules**, publish a synthetic sentence, and sign in as a fresh person. Check that they see it just before the note, that the audit report contains one acknowledgement, and that the same sentence reaches a newly launched browser Pi in another workspace before its project instructions. Edit the sentence; check a returning person's **Agent instructions** and another fresh Pi launch without asking them to acknowledge again. Clear the text at the end. Do not use real material or treat the result as an enforcement check.

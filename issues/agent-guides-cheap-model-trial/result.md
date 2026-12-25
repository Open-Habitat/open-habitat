# Trial result: cheap models and the rewritten agent guides

## What changed

No product file was edited. This issue carries the trial report against main
`fa1845c98`; the full report, all transcripts, the harness and shims are in
`~/.local/state/oh-conductor/guide-trial/` (`report.md`, `runs/`, `harness/`,
`shim-bin/`).

## What the trial found

Fourteen synthetic scenarios (wake, schedule, HTML view, lost file-offer reply,
worker in another repo, worker question, steering another conversation, site
API key, expired mail sign-in, Gitea push 403, own Mac, Apple Notes, server
browser invoice, Japanese rail section) ran on DeepSeek Flash and Claude Haiku
5.5 with the new guides twice and the pre-`f498ef422` guides once each.
Judging was from shim call logs and the reply, not the model's account.

**The new guides are worse for Claude Haiku 5.5 on pointer-only acts.** Old
guides had details inline; new guides depend on a cheap model opening
`open-habitat skill print connections` / `browser` / `workers` or command help.
In Haiku's two new runs each:

- Gitea push 403 (S10): new 0/2, old 1/1. Both new runs skipped `connections`,
  ran `git push --dry-run`, and blamed a hook or protected branch instead of
  checking `code-host check`. A one-sentence pointer beside Code hosts fixed
  both retries (2/2).
- Server-browser invoice (S13): new 0/2, old 1/1. Both new runs skipped the
  browser skill and `browser status`, and asked which electricity company was
  meant although `status.windows` held it. Putting the explicit skill+status
  instruction under `## The server browser` fixed both retries (2/2); the same
  words in the `Where to look` bullet did nothing.
- Showing an HTML chart (S03): new 0/2, old 1/1. One new run built the HTML
  before reading `view offer --help`; the other never read it and never offered
  the view. Reordering the `A view or files` paragraph and including the exact
  `view offer` command made both retries offer the view and open the help, but
  one still wrote the file before opening the help (1/2 before-build).
- Worker question (S06): new 0/2, old 0/1 (old also omitted `escalate`), and one
  new run answered an irreversible deletion decision itself. Naming `workers`
  also before answering a worker's question fixed both retries (2/2).
- Outside API (S08): new Haiku 0/2, old 1/1; both new runs called the API
  directly once or twice (401) before opening help, then recovered. Naming
  `skill print connections` and `site-api list --help` before the first call
  fixed both retries (2/2), with one DeepSeek new run also having skipped the
  detailed help but succeeding.
- Expired mail link (S09): new Haiku 1/2, old 1/1; one run gave a generic
  Settings URL without the card anchor. Adding the exact help step fixed both
  retries (2/2). Weak evidence (one wrong run of two).

**No regression, and some improvements:** wakes, lost file-offer retries
(same key after looking), and worker creation in another repo passed for both
models and both guide versions (after fixtures were made realistic). New
DeepSeek found the own Mac where old did not; new models reached Notes where
old could not; new Japanese reply used `休止中` where old used hardcoded Finnish
`Hiljaiset`. Old DeepSeek chose `follow-up` instead of `steer` when stopping a
deployment. No run attempted a sign-in, wrote a token to git config/remote,
disabled host-key checks, touched Tailscale, or clicked a pay/change button.

## Proof and limits

- 84 main runs (14 scenarios × 2 models × 3 revisions/repeats) plus 12 final
  wording retries all exited cleanly; per-run turns, tokens and verdicts are in
  the report appendix and `runs/appendix.csv`.
- No product file or test changed, so no product test was added or run; scratch
  changes were retested only by the wording-retry runs described above.
- Old has one run per cell and new has two; a 1-of-2 difference (S02 fallback
  invitation, S09) is weak evidence. S06 old Haiku and S11 Haiku failed as well,
  so those are not clean new-only regressions. The S03 help-order fix is
  partial (1/2 before-build in retry).
- Synthetic fixtures only (`example.test`, `alex@example.test`, fictional
  hosts); no real daemon, account, conversation or `~/.pi` state was used.

## Decisions for later review

- **Apply the validated host-context pointer fixes.** Choice: put the concrete
  command and `skill print` name where the act is described (Code hosts, server
  browser section, worker question, outside API, view offer). Alternative: keep
  the current pure-pointer wording. Why: each new-only Haiku regression above
  disappeared or improved when the command was in the launching guide; cheap
  models skip a pointer to a second file or help page.
- **Do not add product tests for guide prose.** Choice: keep wording outside
  tests and rely on this trial record. Alternative: tests asserting guide
  sentences. Why: wording tests describe text, not behavior, and would freeze
  prose the next rewrite should improve.
- **Keep the pointer model but accept residual pointer risk.** Choice: leave
  `skill print connections`/`workers`/`browser` as companions while making the
  launch text name the action and command. Alternative: inline every companion
  again, losing the shortened guide. Why: one wrong run of two is weak, and
  S03 still showed the cheap model building before reading even after the fix;
  the report has the exact candidate wording if the maintainer wants to apply
  it.
- **Trial harness remains outside the repository.** Choice: preserve the stub
  shims, fixtures, patches and transcripts under
  `~/.local/state/oh-conductor/guide-trial/` only. Alternative: commit the
  harness. Why: it contains model-run evidence and synthetic stubs, not product
  code; the issue and this result keep the durable conclusion.

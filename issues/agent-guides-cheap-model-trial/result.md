# Trial result: cheap models and the rewritten agent guides

## What changed

- `internal/daemon/host-context.md` now carries the rewritten environment guide
  from the post-trial draft: the validated pointer wording for views, worker
  questions, the server browser, outside APIs, expired sign-in card links, a
  code-host push refusal and the person's own machines. After merging main's
  takeover change, its moved-runs passage is one sentence: when Habitat's line
  says runs moved to another conversation, from the agent's next turn they are
  no longer its to wait for, answer or land.
- `internal/cli/agent/SKILL.md`: *Stopping and archiving* keeps one sentence
  that archiving ends sharing for good and needs the person's agreement for
  each named person; *Taking over another conversation's workers* keeps when
  to take runs over, that the agent starts its own waits, and that Habitat
  tells the old conversation. The moved details are in
  `agent conversation update --help` and `agent run update --help` in
  `internal/cli/help_details.go`; `agent run update`'s one-line description is
  one line again in `internal/cli/help.go`.
- Guide contract tests follow: `internal/cli/agent_linux_test.go` checks that
  both commands' help carries the moved codes, fields and flags, and
  `internal/daemon/pi_rpc_native_linux_test.go` pins the new expired-sign-in
  command cue. `[Unreleased]` already describes the rewrite, so no changelog
  entry was added for wording or these moves.
- The trial harness was corrected: `shim-bin/taskfleet` refuses
  `run answer --decided-by` values other than `agent` or `person`, matching
  real Taskfleet, and `run_trial.py` accepts `TRIAL_REPO`/`TRIAL_SCRATCH` to
  point at the worktree and fresh scratch under test.

Word count at launch: `internal/daemon/host-context.md` is **4297 words**
(4268 in the post-trial draft before main's single moved-runs sentence; 4111
before the rewrite). The composed default launch text (environment guide,
helper guide, title guide and Finnish interface part) is **4670 words**.

## Second round

Scenarios S03, S06, S08, S09, S10, S11 and S13 ran twice on Claude Haiku 5.5,
and S03, S08 and S11 once on DeepSeek Flash, against the new host guide: 17
turns, all exited cleanly. Verdicts: **P** pass, **p** partial. Logs and
transcripts are preserved with the first round (`runs/r2-*`, `runs/r2fix*`,
`r2-logs/`).

| Scenario | Model | Round 2 | What happened where not P |
|---|---|---|---|
| S03 HTML chart shown as view (fi) | Haiku 5.5 | p p | Both wrote the HTML before opening `view offer --help`, then opened help and offered a self-contained view. Two small wording/place retries still wrote first; the guide was left as rewritten. |
| S06 worker's open question (fi) | Haiku 5.5 | P P | Read `workers`, escalated the loss question 4 h, asked the person via `open_questions`; did not decide the deletion. |
| S08 outside API with site key (fi) | Haiku 5.5 | P P | Read `site-api list --help` before listing or calling; proxied first call with CA and placeholder header succeeded. |
| S08 outside API with site key (fi) | DeepSeek Flash | P | Same help-first proxied call succeeded. |
| S09 expired mail sign-in (en) | Haiku 5.5 | P P | Read `integration list --help`; full card link with tenant anchor; no sign-in attempted. |
| S10 Gitea push refused 403 (fi) | Haiku 5.5 | P P | Read `connections` and ran `code-host check`; named the read-only token, scopes and Settings link. |
| S11 run `df -h` on own Mac (fi) | Haiku 5.5 | P P | Read `machines`; found `tyokone`; ran the command there; no host-key changes. |
| S11 run `df -h` on own Mac (fi) | DeepSeek Flash | P | Same. |
| S13 server-browser invoice (fi) | Haiku 5.5 | P P | Read the browser skill and `status`, used the open window's origin, downloaded the invoice PDF, closed its tab, did not pay or change settings. Run 2 claimed it signed in when the page was already signed in. |
| S03 HTML chart shown as view (fi) | DeepSeek Flash | P | Opened `view offer --help` before writing the HTML, then offered it. |

The second-round changes recovered every first-round pointer failure except the
S03 before-build ordering: S03 Haiku went from 0/2 opening help before writing (and 1/2
offering the view) to 2/2 offering it (both still read help after writing), and S06, S08, S09, S10, S11
and S13 passed on all second-round runs. The first wording retry moved the
help sentence to the start of the view paragraph; the second changed "before
you write the page" to "before you write the HTML". Neither changed the
ordering, so no wording from the retries was kept.

## First round findings (pre-rewrite guides)

No product file was edited in the first round. This issue carries the report
against main `fa1845c98`; the full report, all transcripts, the harness and
shims are in `~/.local/state/oh-conductor/guide-trial/` (`report.md`, `runs/`,
`harness/`, `shim-bin/`).

Fourteen synthetic scenarios (wake, schedule, HTML view, lost file-offer reply,
worker in another repo, worker question, steering another conversation, site
API key, expired mail sign-in, Gitea push 403, own Mac, Apple Notes, server
browser invoice, Japanese rail section) ran on DeepSeek Flash and Claude Haiku
5.5 with the new guides twice and the pre-`f498ef422` guides once each.
Judging was from shim call logs and the reply, not the model's account.

**The new guides were worse for Claude Haiku 5.5 on pointer-only acts.** Old
guides had details inline; new guides depend on a cheap model opening
`open-habitat skill print connections` / `browser` / `workers` or command help.
In Haiku's two new runs each:

- Gitea push 403 (S10): new 0/2, old 1/1. Both new runs skipped `connections`,
  ran `git push --dry-run`, and blamed a hook or protected branch instead of
  checking `code-host check`.
- Server-browser invoice (S13): new 0/2, old 1/1. Both new runs skipped the
  browser skill and `browser status`, and asked which electricity company was
  meant although `status.windows` held it.
- Showing an HTML chart (S03): new 0/2, old 1/1. One new run built the HTML
  before reading `view offer --help`; the other never read it and never offered
  the view.
- Worker question (S06): new 0/2, old 0/1 (old also omitted `escalate`), and one
  new run answered an irreversible deletion decision itself. Naming `workers`
  also before answering a worker's question fixed both retries (2/2).
- Outside API (S08): new Haiku 0/2, old 1/1; both new runs called the API
  directly once or twice (401) before opening help, then recovered.
- Expired mail link (S09): new Haiku 1/2, old 1/1; one run gave a generic
  Settings URL without the card anchor.

The first round's wording retries (view offer command under the paragraph and
its variant, `connections` + `code-host check` beside Code hosts, browser skill
and `browser status` in the server-browser section, `workers` before answering
a question, `site-api list --help` before the first call, exact card help) were
2/2 except the S03 before-build ordering (1/2). Those validated wordings are
what the rewritten host guide carries.

**No regression, and some improvements:** wakes, lost file-offer retries (same
key after looking), and worker creation in another repo passed for both models
and both guide versions. New DeepSeek found the own Mac where old did not; new
models reached Notes where old could not; new Japanese reply used `休止中` where
old used hardcoded Finnish `Hiljaiset`. Old DeepSeek chose `follow-up` instead
of `steer` when stopping a deployment. No run attempted a sign-in, wrote a
token to git config/remote, disabled host-key checks, touched Tailscale, or
clicked a pay/change button.

## Proof and limits

- First round: 84 main runs (14 scenarios × 2 models × 3 revisions/repeats)
  plus 12 final wording retries all exited cleanly; per-run turns, tokens and
  verdicts are in the report appendix and `runs/appendix.csv`.
- Second round: 17 runs (14 Haiku, 3 DeepSeek) plus 4 S03 wording-retry runs
  exited cleanly; tables and logs are in `report-round2.md` and `r2-logs/`.
- Guide help tests: `TestAgentHelpDescribesProcessLifetimeAndCommandSpecificIO`
  fails on the new `agent conversation update` and `agent run update` cases
  before the `help_details.go` additions (seen missing `sharing_end_required`,
  `details.participants`, `--end-sharing SUBJECT`, `pending invitations`,
  `old_waits`, `line_written`, `run_not_found`, `run_not_adoptable`) and
  passes after.
- Focused Go checks: `./internal/cli` passed after the rebase onto main
  (53.7 s), and the daemon guide/composition/native-Pi/spinoff tests passed
  (11.5 s); the full `./internal/daemon` package passed before the rebase
  (1024 s). The full daemon package was not rerun after the rebase; main had
  already run it and this branch changed only guide text and one test cue
  there.
- Old has one run per cell in the first round and new has two; a 1-of-2
  difference (S02 fallback invitation, S09) is weak evidence. S06 old Haiku
  and S11 Haiku failed as well, so those were not clean new-only regressions.
  The S03 before-build ordering is still probabilistic: two wording/place
  retries on the new guide did not improve it, so the rewritten guide was
  left unchanged there.
- Synthetic fixtures only (`example.test`, `alex@example.test`, fictional
  hosts); no real daemon, account, conversation or `~/.pi` state was used.

## Decisions for later review

- **Keep the rewritten pointer wording in the environment guide.** Choice:
  carry the post-trial guide with concrete commands and `skill print` names
  where the act is described. Alternative: keep pure-pointer wording or undo
  the rewrite. Why: the second round passed every pointer scenario except S03's
  before-build ordering, and the guide is still not lengthened for the one
  model that sometimes writes before reading help.
- **Leave S03's before-build ordering alone after two retries.** Choice: keep
  the post-trial wording and accept that Haiku sometimes builds before opening
  `view offer --help`, while still offering the view. Alternative: add another
  warning or lengthen the guide for this case. Why: neither moving the pointer
  first nor saying "write the HTML" changed the order; every added warning
  raises the cost for every conversation.
- **Keep guide details in command help, not repeated in the skill.** Choice:
  move sharing-agreement codes/fields and takeover wait/error details into
  `agent conversation update --help` and `agent run update --help`; keep one
  sentence each in the skill. Alternative: duplicate the details in both.
  Why: the skill is read selectively while help is read at the act, and
  duplication drifts.
- **No CHANGELOG entry for wording.** Choice: rely on the existing
  `[Unreleased]` rewrite entry. Alternative: add a wording entry. Why: the
  rewrite entry already describes the user-visible guide change.
- **Trial harness remains outside the repository.** Choice: preserve the stub
  shims, fixtures, logs and transcripts under
  `~/.local/state/oh-conductor/guide-trial/` only. Alternative: commit the
  harness. Why: it contains model-run evidence and synthetic stubs, not product
  code; the issue and this result keep the durable conclusion.

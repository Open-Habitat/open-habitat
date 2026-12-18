# Codex, OpenCode Go and Antigravity slices

The existing **Subscription usage** experiment now shows all four providers in
**Settings › Usage** and in the account menu. A full window or a projected
run-out takes precedence over calm readings. The whole run-out arc is amber;
the elapsed-time hairline keeps its muted colour. Failed reads settle separately
from successful ones and are not displayed as 0%. No new route, schema, socket,
unit, runtime artifact or Habitat credential store.

| Provider | Read path | Limit of this slice |
| --- | --- | --- |
| Codex | [Codex App Server](https://learn.chatgpt.com/docs/app-server), stdio `account/rateLimits/read` after `account/read` confirms native ChatGPT sign-in | Uses the daemon account's default native Codex login, not Pi's separate ChatGPT login. Reads quota buckets, not credits, spend, token activity or guessed per-model mappings. |
| OpenCode Go | [Go Usage](https://opencode.ai/docs/console/go#usage), GET `/inference/go/v1/usage` | Uses the person's literal OpenCode Go key saved natively by Pi `/login` (`opencode-go`); no ambient/site key, shell key command, OpenCode OAuth import or new key storage. The billing-month start is not reported, so that meter has no pace estimate. |
| Antigravity | [Antigravity CLI usage](https://antigravity.google/docs/cli/commands/usage/), `agy usage --json` (1.5.22 or later) | Reads percentage buckets for named 5-hour and weekly groups, not counts, per-model placeholders or Gemini API key usage. No invented reset for an unstarted window. The structured report shape still needs checking with a live subscription. |

## Decisions for later review

- Fresh observations only for the three new probes. Codex and Antigravity own
  their login lifecycle; Habitat does not inspect their credentials to decide
  whether it may show old figures. Claude keeps its credential-bound fallback.
- Probe only from the existing usage view lifecycle (no background polling or
  model turn). Child processes run as the mapped person outside the workspace
  with bounded output and time; provider reads run concurrently so an unavailable
  provider does not prevent the others from reporting. Replies contain only
  meter facts and state, never native errors, account IDs or credentials.
- Keep both CLI installations optional. This change needs no installation-side unit or
  product packaging change. For the live trial, the installation side must make native `codex`
  and `agy` available to the actual pilot account if not already present (the
  pilot's `~/.local/bin` or system install); use fleet-managed tooling for a
  persistent install. OpenCode Go needs no separate `opencode` binary.

## Live trial for the conductor

1. Use a disposable test-server account that has its **own** provider sign-ins.
   Check the chosen binaries work as that account before the browser check.
   Sign in natively to ChatGPT in `codex` and to a personal Google account in
   `agy`; use Pi `/login` for the subscriber's OpenCode Go key. Do not copy
   credentials, real provider responses or live screenshots into the issue.
2. With the experiment off, verify the Usage entry is absent. Switch it on,
   open Usage from the desktop account menu and the phone sheet, and compare
   percentages, provider groups, and reset times with Codex `/status`, the Go
   Console (or OpenCode `/usage` for the same key's subscription), and `agy usage`.
   Antigravity reports *remaining*; Habitat displays *used*.
3. Refresh after changing a native sign-in or removing a key. Verify only that
   provider changes state, old figures do not reappear, no model turn starts,
   and a second signed-in Habitat user does not see the first user's figures.
   No need to consume quota deliberately: the synthetic browser spec exercises
   amber, calm and full states and compares the hairline across changes.

## Evidence

Codex CLI 0.156.1 accepted the stdio initialization and `account/read` against
an empty synthetic home. No paid Codex, OpenCode Go or Antigravity read was made.
Each successful shape has a recorded synthetic fixture under
`internal/daemon/testdata/subscription-usage/`; these are invented, not captures
of an installation. They cover Codex's multi-bucket and legacy envelopes,
OpenCode's documented meters, fixed HTTPS request construction and redirect
refusal, and the Antigravity command envelope and fraction conversion. The
fixtures do not qualify native sign-in, provider entitlement, real provider
TLS, or installed-host isolation.

Checks on the implementation (initially `ea067afa2` and `c70473b0b`,
rebased as `f51a240dc` and `8f5c1663c` onto `86cf0c22b`):

- Usage-focused daemon and gateway race tests through `scripts/test-focused.sh
  --area go` with `GOFLAGS=-run=Usage` and `umask 077`; passed. A real HTTP test
  connection returned a fresh report after the ordinary socket write timeout
  would have expired. Contract generation and schema/fixture validation passed.
- Full focused web check (Biome, TypeScript, 312 Vitest files / 2,710 tests)
  passed. The focused lab spec passed on desktop and phone; the locked
  `--repeat-each 3` run passed 6/6. Reviewed synthetic light-theme captures of
  the menu and Usage page; PNG and offline HTML pairs are in disposable scratch
  at `/var/tmp/agent-scratch/quota-check.yVKeMm/visual/`. The Explain card's
  existing mapping is unchanged; only the wording was updated. Refreshed the
  two relevant UI reference modules; unrelated pre-existing drift was left out.
  The daemon/gateway, full web and focused lab checks passed again after
  resolving the adjacent Tailscale route wiring on the new base.
- Astra and Fable reviewed the daemon boundary. The verifier's stderr pipe
  finding was addressed; the suspected read-deadline truncation was refuted
  against Go 1.27.1 and the new HTTP test. Production packaging verification
  was not needed: no unit, socket or packaging behavior changed.
- `git diff --check` passed. The issue is in `testing`. `issuectl doctor`
  reported an existing dangling relation on an unrelated experiment-graduation
  issue. Project View passed before the rebase; the new base already has a
  missing local issue link in `issues/browser-hardening-headers/result.md`.
  Neither validator identified a problem in this slice.

# Claude slice: test-server check

Use a test-server account with its own Claude subscription sign-in. Do not copy credentials, provider replies or screenshots of a real account into the issue.

1. With **Settings › Experimental features › Subscription usage** off, open the account menu on desktop and on a phone. There should be no **Usage** item or Settings section. `/settings/usage` should return to Settings without asking the provider.
2. Turn the experiment on. In the account menu, check the 24 px Claude ring beside **Usage**. On desktop, hover the ring for the figures; on a phone, open it from the bottom sheet. Both should lead to **Settings › Usage › Subscriptions**. There is no ring on the name outside the menu.
3. Check labels, row order, percentages and renewal times against Claude Code’s own `/usage` for the same signed-in account. After the displayed minute changes, click **Refresh** and check the measured time updates. The first cold read should complete without a model turn; also try an established account with long histories and one whose access token needs renewal.
4. A period that will run out at the measured pace should have an amber arc/bar and a projected time in words. 'Full' is red; a high usage percentage that is keeping pace is calm. Compare the hairline in all three themes: its colour and width stay the same as the arc changes. No hairline appears for a full period, a period that just started, or a meter whose start is not known. Use the synthetic browser spec for states unavailable on the test account; do not spend quota just to make a warning.
5. Open Usage, make the Claude provider unavailable once, and refresh. An earlier measurement from the same native login should be marked old, with its original time; no earlier measurement means unknown, not zero. Reconnect or switch the native Claude account and refresh; the previous account's figures must not reappear. A second Habitat user with no Claude sign-in must never see the first user's meters.
6. With Usage open, an existing Claude quota warning or limit hit should wake the report read without changing the existing conversation notice. Close Usage, then hide the browser tab; there should be no periodic usage requests. Turn the experiment off again and check the menu and page disappear.

Local evidence: the daemon and gateway race tests exercised the pinned SDK with a synthetic Claude Code peer, credential replacement, stale fallback, experiment gating and the existing limit notices. Generated contracts and fixtures checked cleanly. The focused web tests and synthetic desktop and phone browser specs passed. Astra and Fable reviewed the daemon and contract independently. The broader Go run hit its timeout; this is not a full-gate result or a live provider check.

Only Claude is wired in this slice. The SDK's report supplies the meters, measured percentages and reset times. Habitat uses the fixed duration of its named 5-hour and weekly windows, and omits the pace marker for an unrecognised window without a start. Provider plan names, add-on spend and per-subscription menu options are not shown in this slice.

# Prototype round 8: the warning case

Round: `design-system/prototypes/rounds/2026-12-17-kaytto-8-qnh0x/`.
Built page (untracked): `design-system/prototypes/dist/2026-12-17-kaytto-8-qnh0x/offline.html`.
Rebuild from `design-system/prototypes` with
`node build-round.mjs rounds/2026-12-17-kaytto-8-qnh0x`.

Round 7 chose **Hiusviiva** (a 1 px muted line at the elapsed-time
position). Every direction keeps it, and everything from rounds 5–7 stays.
The axis is **how the warning case reads**: use runs so far ahead of time
that the window fills before it renews. Calm states stay calm.

## What was the wrong way round in round 7

1. It opened on the calm case: "Reilusti jäljessä" was the default, the
   first state button and the first sample row.
2. The hairline was crisp on empty track in the calm states and vanished
   under the dark arc exactly when use was ahead of time.
3. Amber came from 80 % or "far ahead": "Loppupää" (86 % used, 90 % of the
   time gone, so behind pace) was amber, while "Edellä" (58 % / 46 %, runs
   out on Saturday) was grey and looked like "Tahdissa".
4. "Jäljessä" sounds bad and "edellä" good, but here behind is good and
   ahead is bad.

Round 8 opens on the Näyte view and the state "Loppuu ennen uusiutumista"
(Fable week 92 % used, 76 % of the time gone, runs out tonight around 23.10,
renews on Saturday at 4.00). States and samples list the warnings first.
Amber means one thing only: at this pace the window fills before it renews
(more than 5 points ahead of time). Words say the direction: "kuluu ajan
tahtia nopeammin", "loppuu …", "riittää hyvin".

## Directions

| # | Direction | Warning in the ring and bar | Its cost |
| --- | --- | --- | --- |
| 1 | Ylitys | Only the part of the arc past the line is amber; the line is the colour boundary. | The most urgent case looks weakest: late in the window the part past the line is short, so "runs out tonight" is less amber than "runs out tomorrow". |
| 2 | Ohitus | The whole arc turns amber, and the line flips into a cut through the arc with a longer amber flag outside the ring (and above and below the bar). | Says that it runs out, not how soon; the second row says when. |
| 3 | Ennuste | A faint continuation shows where use ends up at reset; amber and closing the ring when it runs out. | Calm states gain a grey continuation, and on pace closes the ring in grey. The most to learn. |
| 4 | Kellonaika | The whole arc turns amber and the moment it runs out is written under the ring ("23.10", "huom.", "la") and under the bar's percentage. | The Käyttö item grows a line while warning, and the time repeats the second row. |

## Recommendation

**Ohitus (2).** It is Jari's sentence drawn: the arc has passed the line,
and that is when the line becomes visible (cut and amber flag) instead of
disappearing under the arc. The ring is amber only when the quota runs out
before it renews, so calm states stay grey however high they are. The time
is in the second row as words. Kellonaika is the choice if the time belongs
on the ring itself.

## Host facts the view assumes

As in round 7: each window's length and reset time from the same snapshot.

## Checks

`check-round` passed: light and dark, 1440 and 390 px, every direction's
interactions (menu in wide and narrow rail and as the phone sheet, the
warning, calm, full, just-started, stale and signed-out states, Tahti
seuraa, the name mark, Päivitä, Kirjaudu uudelleen), clean console. High
contrast checked by eye in the Näyte view. Screenshots are outside git
under `/var/tmp/agent-scratch/kaytto-8/` and expire with scratch.

## Questions for Jari

1. Which warning: the amber excess, the line flipping, the projection, or
   the time under the ring?
2. Is "more than 5 points ahead of time" the right threshold for amber, or
   should a smaller lead that still runs out before reset count too?

# Result: the agent can show a place

ADR 0056 bounds the new, off-by-default **Agent can show places** experiment. A direct owner turn can use `agent place show --current --target …` once. The Browser opens for viewing without starting Chrome, taking focus or taking control; a named button can get a held explanation. The reply retains **Näytä / Show**. A late live delivery is discarded instead of following the person to another view.

## Proof and limits

- Saw the focused browser regression fail before the UI was wired: the synthetic reply had no Show button. The setup was then unchanged for the green check.
- Six focused browser cases passed: a Show button stays on reload; an attachment explanation holds and its Explain-mode card points to Show in Finnish and English at 1440 and 390 px; an active window opens the Browser panel without starting Chrome; a late offer cannot follow navigation. The browser cases use a synthetic delivery and transcript fixture.
- The Pi companion test exercises a staged owner prompt, a wake, another conversation, an unlisted target, non-foreground ancestry, duplicate offers and expiry at turn settlement. A pinned-Pi test runs the real bash tool and companion bridge. It caught the native system patch before the owner message: the button now anchors to the owner message, not that patch. Go tests also cover the agent and schedule transports that use native prompt RPC, the off switch, tab election and active-branch history.
- Current contracts validate, including negative selector and extra-field cases. A native Show record has no old history projection; live delivery uses a new route, not a new event kind on the shared stream.
- The conductor's independent review found a focus and input leak when another window already controlled the Browser, and an ancestry check that both admitted detached sessions and refused ordinary wrappers. Saw the Chromium read-only assertion and the pinned-Pi detached-shell assertion fail before the fixes. Both now pass: the composer keeps focus and keystrokes, the view is read-only until the person acts there, a detached session is refused, and a foreground wrapper under `timeout` is accepted.
- The bridge does not have a daemon-only caller identity on its existing same-UID socket; this is recorded in ADR 0056, not claimed as cross-process isolation. A trial with an installed browser plus a live agent remains open. No installation was changed.

## Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| Require an admitted owner prompt and an invocation ticket checked against the live Bash root, session and kernel-reported caller ancestry | Reuse a running turn or accept a fixed number of process parents | Some wakes and participant turns can use tools. A fixed depth cannot tell a detached child from an ordinary wrapper. |
| Native Show marker, separate opt-in browser routes, existing invalidation | Add a field and event to the ordinary v1 history and stream | Already-open pages validate closed schemas. The native marker is durable but has no legacy history projection. |
| Elect one recent window server-side and recheck in the browser | Broadcast, or treat a presence report as proof of display | Reports can race navigation or lost focus. A missed one falls back to the same reply's button. |
| Open the Browser as a read-only preview without focusing or starting it | Piggyback on the rail action or infer input permission from global browser control | The person may already be driving in another window. This window must not intercept their words or release that control just because the preview closes. |

Review first: whether every prompt origin stays distinct through queueing and native start, whether stale ancestry or a late tab can get automatic delivery, and whether old pages continue to receive exactly the old history and event shapes. Check the phone UI and what happens when the named control is missing.

## Landing hold

The conductor held this for after the release and requested the review repairs above. The follow-up for permission to land expired without an answer; the original worker left the reviewed branch intact.

## Integration after v0.2.0

The Show experiment is available and off by default. Side answer remains withheld. The change is under Unreleased. Show uses separate browser routes, so a v0.2.0 page does not opt in even if it already sends `X-Open-Habitat-Wire-Additions: 1`. The ordinary snapshot, history and event schemas did not change for Show. No reviewed Show behavior changed during integration.

Focused daemon tests passed under the race detector, including real Pi, opening-message recovery, and snapshot opt-in. The CLI, gateway and transport package tests, contract validation and generation, all 3,132 web tests, type and UI reference checks, and all 13 cases across the Show and experiment-settings browser specs passed. A separate full daemon run reached its time limit; the focused run is the daemon evidence for this landing.

Live trial: Enable Agent can show places and ask a live owner-turn agent to show the Browser. Try it while staying in the conversation, then while moving away before the offer. Confirm the preview neither starts Chrome nor takes focus or control, and that Show is still on the reply on return. Ask where to attach a file and confirm the explanation holds on the named control.

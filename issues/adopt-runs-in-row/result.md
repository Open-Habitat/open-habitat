# Worker takeover and Jatkumo verification

**Ready for live acceptance.** Both paths were already implemented in the source branch: explicit takeover by full run ID (`7fbdbabb7`, `84733f6df`), the default-off Jatkumo experiment (`a569e65bd`), and the later active-worker transfer during Jatkumo (`b0fd79c1d`, @handoff-moves-workers). The December 14 note that active workers are deferred is historical. This run changed only `web/tests/run-takeover.spec.ts` and the issue record.

- **Explicit takeover:** `open-habitat agent run update --current --run <full-run-id> --json` changes which conversation shows the worker. The strengthened browser case keeps both tabs open: the pill appears and opens the worker in the new conversation, and disappears from the original without either tab reloading. The test drives the live-launch-validated daemon path via the browser fixture; it does not invoke the CLI parser.
- **Jatkumo:** The confirmed successor stays in the same workspace, with fresh context, links to its predecessor and original asset groups. The open desktop panel stays mounted and a draft is not sent. Active workers are named in the successor's opening; ownership moves after native proof of that opening. The open question keeps its identity and deadline; new questions follow the worker. A due one-shot wake is held during the switch and delivered once at its original scheduled time. A bound process still blocks continuation; a failed or uncertain opening is not blindly replayed.

## Proof and limits

Tested `fb027f8134df7c2bd1a1560705c58479eacd83b6` (tree `68d4b7a13a6f6acf4704cd19611994878d853912`; the combined browser run preceded a whitespace-only formatting correction, and the changed spec was rerun afterward):

- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec run-takeover.spec.ts --spec conversation-handoff.spec.ts`: 14 passed in Chromium with focused request jitter. Covered phone and desktop handoff, competing starts, native start refusal and retry, uncertain confirmation, retained material, wake transfer, open and subsequent worker questions, and refusal with a bound process. Takeover also passed three Playwright repetitions under the browser suite lock.
- `umask 077; timeout 280 env GOFLAGS='-run=Test(Handoff|RunTakeover|ProcessCatchUpLogic)' ./scripts/test-focused.sh --area go --go-package ./internal/daemon`: passed the focused race-enabled tests on the unchanged daemon.
- `./scripts/test-focused.sh --area web`: lint, typecheck and full Vitest passed (312 files, 2,710 tests). `python3 scripts/validate-project-view.py` and `git diff --check` passed. `issuectl doctor --json` exited 1 on existing issue debt outside this change (one broken related reference, legacy notes and unknown `superseded_by` fields); it reported no finding on this issue.

This is synthetic gateway/daemon/browser evidence with fake Pi and Taskfleet, not model initiative, a real Taskfleet wait, distinct-UID isolation, or an installed-host trial. A previous pilot report (@handoff-offer-lifetime-and-opening) records a real offer, but not that it was unprompted on the current build. No new UI, production session/state code, contracts, headers, units, packaging or sockets changed. Independent model review and release verification were not triggered; no installation work or design screenshots are needed for this test-only change.

## Decisions for later review

- Keep Taskfleet creator provenance unchanged. Habitat shows the responsible conversation, so `taskfleet run list --creator-session current` is not an inventory of adopted runs. Do not add a greyed-out duplicate pill in the old conversation.
- Do not interpret Habitat ownership as native control over another live agent. The old agent can still run native wait or answer commands by ID. For Jatkumo, the source agent stops only its own waits before offering and the successor establishes new waits; no worker process or question is killed, restarted, or answered by the transfer.

## Live trial for the conductor

1. **Initiative first:** Enable Conversation handoff for a test account and open a fresh Sol conversation so the agent receives the guide. Give it a two-phase task with a natural pause, for example to inspect a small fixture repository, report findings, and leave the implementation for a later round. Do not mention handoff or ask for an offer. Record whether it offers on its own and whether the prepared opening gives the next agent enough to continue. No offer is an initiative result, not a broken button.
2. **Click separately:** Use an available offer (explicitly request one in a separate trial if needed). Leave a panel open on desktop, type an unsent draft and continue with one click. On a disposable worker/wake trial, verify the same full run ID appears only in the successor's row, an open question is still open, the successor starts its own wait, and a one-shot wake arrives only once. Confirm the predecessor remains reachable. Keep live captures and identifiers out of the public issue.

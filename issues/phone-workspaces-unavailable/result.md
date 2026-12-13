## Triage analysis

**Verdict:** Confirmed product defect that reproduces the reported failure. A new page can get HTTP 200 yet be unable to open the workspaces while a long tool call is streaming. The pilot logs confirm the same failure class; they do not contain the rejected field or identify the device, so the exact payload from the phone's attempt remains unverified.

**Severity:** High when it occurs. First load is blocked for the whole account on that page, even though a tab with an earlier accepted snapshot can still show its rail and receive live events. The workspaces are not lost. The failure is not specific to a narrow viewport.

**What the pilot established:** The gateway received ongoing `client_load_failed` reports for `read=snapshot`, `phase=landing`, `reason=invalid`, `status=200` in about 3.4 seconds. It also received live refresh failures with the same status and reason, some of which later recovered. The supported read-only agent workspace list returned a present, nonempty catalog.

The daemon typically took about 2.3 seconds on a successful snapshot, nearly all before response headers. A daemon `client_canceled` line records upstream context cancellation and handler duration, not a phone timeout; even its 200 does not establish that a body reached the page. The inspected v0.1.16 bundle allows 60 seconds for the initial load and 20 seconds once onboarding has been checked; the gateway allows 60 seconds. There were no event-stream entries in the report window; its request logger omits fast successful streams, so absence is not evidence that the stream never opened.

The service worker can return a cached shell on navigation but does not cache or intercept API reads. The shipping rail does not mount without an accepted snapshot. The landing error (rather than the drawer's unknown-source message) fits the gateway's `phase=landing` diagnostic. No production browser session or settings were touched.

The reporter later confirmed the phone recovered without a device or host change. Successful daemon snapshots still averaged about 2.2–2.3 seconds around recovery, and a cancellation was still observed. This separates the intermittent failure from absolute snapshot duration; the logs cannot tie a particular successful request to the phone. The intermittent recovery is also consistent with a live tail being replaced when a turn settles, but does not prove which turn or field was involved.

**Cause and fix:** The daemon sends bounded tool-call arguments and shell-output chunks on the event stream. It also joins consecutive chunks to keep the snapshot's live tail compact. That join checked the encoded frame size, not the smaller 4,096-character payload limit for `assistant.toolcall.delta` and `bash.output`. Two legal 3,000-character chunks became one illegal 6,000-character frame inside an otherwise valid snapshot.

The browser validates the whole snapshot, including other active conversations' tails, before showing any workspaces. This explains how an already-open tab can keep working while a new one fails, and why retrying can work when the turn ends. Stop coalescing those two kinds at the stream's 4,096-byte chunk bound; retain valid fragments in order and leave stream publication, identity pairing and validation unchanged.

## Decisions for later review

- Fix the invalid producer, not the timeout or the renderer. Accepting an invalid partial snapshot would hide a daemon contract violation, and longer timeouts would not make a 200 response valid.
- Keep ordinary assistant-text coalescing and the existing per-tail count and byte caps. Use the existing byte bound for tool and shell fragments, which is conservatively within the schema's character limit and preserves intact UTF-8 fragments.
- File aggregate snapshot latency separately as `reduce-workspace-snapshot-latency` (untriaged). Taskfleet, Git and process phases contributed to the wait but are not evidence of why the browser rejected HTTP 200.

## Live check

After deploying a build with this fix, leave a conversation streaming a long tool call on one device. While it is still running, open a fresh tab of the same account on a phone, open the workspace drawer and select a workspace. The list should appear without waiting for the turn to finish or needing another reload. If it does not, record the exact message and time and check the gateway's `client_load_failed` classification for that load. Do not clear browser data to run the check. The pilot was not upgraded to this patch by the investigation; deployment and the physical phone check are pending.

## Verification

- The Go regression failed for both delta kinds before the patch: each produced a single 6,000-character snapshot frame.
- The 390 × 844 touch-browser lab case starts a real daemon and gateway with synthetic Pi. It waits until the snapshot carries both tool-argument chunks, then opens a second page with the same account. With only the production fix removed through a Go build overlay, the new page showed “Työtiloja ei saatu luettua” instead of mounting the workspace drawer. No API interception or browser throttling was needed. With the fix, the second phone-sized page opened the drawer and showed its workspace in all three final repeats.
- `loading-landing.spec.ts`: all 11 cases passed, including settlement of a held healthy read after 8 seconds, automatic retries, and recovery on return online. The phone drawer spec also passed.
- `./scripts/test-focused.sh --area web`: lint, type checking and 2,589 tests passed.
- A broad race-enabled daemon run on the original branch base reported only the two pre-existing credential-fixture failures tracked in `immoderately-ambiguous-lace`. Those fixtures consult the installed proxy before they switch to synthetic inputs; current main already isolates them. The snapshot fix does not touch that path. The follow-up run passed 45 selected race-enabled tests covering snapshots, the journal, the event stream and guest views; this count includes the two credential checks run with the fixture-only changes from main.

Routine independent review checked retained event bounds, ordering and overflow, and whether a second tab must use a fresh snapshot. The assessment found nothing to fix or file. The patch changes no locks, authorization, persistent state or wire format.

Evidence is retained outside git under `/var/tmp/agent-keep/phone-workspaces-unavailable/`.

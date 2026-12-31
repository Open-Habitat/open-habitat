# Keep the opened conversation steady on its first send

On the 390 px baseline, the final reply was already drawn when the composer stack grew from 141 to 282.765625 CSS px. A controlled lab replay identified the child: `.ah-notice-stack` went from 0 to 132.765625 px when it showed `conversation-stale`, and the stack added its 9 px gap. The journal's pending-send event marked the old status stale and started a status read. The warning's existing 800 ms settle elapsed before that read returned, even though native history had already supplied the reply. A fresh status cleared the stale state and removed the notice. This did not involve the retained reading spacer from `26573a924`.

The 41 px stack change was separate: the composer initially drew a 32 px blank worker row plus a 9 px gap while the inventory read was pending. The empty inventory then removed the row. The view now skips that blank reservation in an opened empty conversation, as it already did in a draft. Actual workers and assets still render when reported.

A routine send re-read of the initial empty status no longer makes a warning, on either first-send path. Failed reads still take the normal warning path, unknown outcomes are still shown, and status still guards writes immediately. Neither the warning timer nor the 0.05 shift budget changed.

## What the initial matrix failures were

- **Opened, 4× CPU:** 4 of 40 attempts exceeded the budget. All four started recording while the view was still loading. The stack stayed at 100 px in all 40; the largest shifts were about 0.668.
- **Opened, ordinary CPU:** 28 of 40 attempts began while the view was still loading and failed: 20 on shift and 8 on a second bubble mount. The stack stayed at 100 px. The original fixture treated an enabled Send as proof of readiness, but the loading shell also accepts a press and keeps the message until opening finishes. This distinct pre-existing jump (and the bubble remount within its handoff) is filed as @loading-conversation-first-send-jump. The ready-send fixture now waits for the opened view before typing; it still measures the entire send.
- **Draft, 4× CPU:** 1 of 4 attempts, the 390 px draft without a start page, scored 0.09577. After the final reply, the stack went from 100 to 241.765625 px and back, the same 141.765625 px warning footprint. The first patch had only guarded the already-opened path. A controlled component test that draws the first reply before recheck completion fails on that first patch: the draft still shows `conversation-stale`. The final patch applies the same guard to both paths.
- No initial matrix failure was a case timeout or screenshot timeout. The composer-gap and next-waiting runs passed.

## Verification

The unrepaired `7f1f2c58e` was run with the same CPU settings, reply jitter, worker counts and original fixture. At 4× CPU it passed 17/40: ten reds were loading-shell transitions, and the other thirteen had the 41 px blank-row removal on top of the ordinary reply shift (total 0.05126–0.05457). At ordinary CPU it passed 11/40: all 29 reds included the opening transition, including one where its paint reached the observer just after the first DOM sample. The four throttled draft cases passed in that sample; the brief warning is intermittent. All ten neighboring lab cases and all 21 next-waiting cases passed on the baseline.

The controlled 390 px Chromium replay reproduced both stack changes at 4× CPU with the status and inventory replies held across the turn. After the fix the stack stayed at 100 px through the reply and both reads. The worker-row and opened-empty warning regressions failed without their corresponding guards; the draft version failed with the earlier opened-only guard. The warning tests also verify a failed status read still shows the warning.

| Final synthetic Chromium run | Result | Largest measured shift |
| --- | ---: | ---: |
| `390 opened`, 4× CPU, up to 250 ms reply jitter | 40/40 | 0.04412 |
| `390 opened`, ordinary CPU, up to 250 ms reply jitter | 40/40 | 0.02462 |
| Draft first sends at both widths and with/without a start page, 4× CPU, up to 250 ms reply jitter | 4/4 | 0.03438 |
| Whole first-send lab spec plus `lab-composer-stack-gaps`, ordinary CPU, up to 60 ms reply jitter | 10/10 | 0.01397 on the first-send spec |
| `next-waiting-row`, ordinary CPU, up to 60 ms reply jitter | 21/21 | — |

Every measured 390 px ready-send stack stayed at 100 px and the first user bubble mounted once. The seed from the initial draft failure (`e6ced7d60aae3539`) also passed six replays each on the unrepaired and final bundles at 4× CPU. The seed controls reply jitter, not the scheduling that makes the warning intermittent; the controlled component test supplies the failing comparison for that path. `./scripts/test-web-fast.sh` passed static checks, typecheck and all 3,257 tests. This is focused synthetic evidence, not a clean gate or live-device check.

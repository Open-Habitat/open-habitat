# Keep the opened conversation steady on its first send

On the 390 px baseline, the final reply was already drawn when the composer stack grew from 141 to 282.765625 CSS px. A controlled lab replay identified the child: `.ah-notice-stack` went from 0 to 132.765625 px when it showed `conversation-stale`, and the stack added its 9 px gap. The journal's pending-send event marked the old status stale and started a status read. The warning's existing 800 ms settle elapsed before that read returned, even though native history had already supplied the reply. A fresh status cleared the stale state and removed the notice. This did not involve the retained reading spacer from `26573a924`.

The 41 px stack change was separate: the composer initially drew a 32 px blank worker row plus a 9 px gap while the inventory read was pending. The empty inventory then removed the row. The original 0.718 sample did not identify all its shift sources.

The view no longer warns about a routine pending send re-read of the opened conversation's initial empty status. Failed reads still take the normal warning path, unknown send outcomes are still shown, and status still guards writes immediately. Opened empty conversations also skip the blank worker reservation, like conversations created in the view. Actual workers and assets still render when reported. No timer or shift budget changed.

## Verification

- The two new component regressions failed without their respective guards. The status case draws the first reply before the read finishes and checks that a failed read still shows the warning.
- The controlled 390 px Chromium replay, at 4× CPU throttling and with status and inventory replies held across the turn, reproduced the exact 142 px spike and the 41 px worker-row change before the repair. Afterward the stack stayed at 100 CSS px from the empty view through the reply and both reads.
- `./scripts/test-web-fast.sh`: all 3,256 tests passed, with static checks and typecheck.
- The requested repeated browser matrix and neighboring specs are queued behind the existing whole-suite run. This is not yet a browser pass or a clean gate.

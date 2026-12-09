# Result: runtime pin watch publication block

The scanner matched the bundled V8 version on line 15 of the Node 22.24.0 assessment, not an IP address. The product now carries the assessment with the version written as `v12.4.254.21`. No pin, scanner rule, or exception changed.

## Resume the watch

After the corrected product `main` is published, run these as the watch service's user on the watch host:

1. Run `systemctl --user stop oh-runtime-pin-watch.timer`. Wait for any active watch cycle and its research or bump workers to finish. Recovery requires a clean, idle watch checkout on `main`.
2. Use `systemctl --user cat oh-runtime-pin-watch.service` to find the deployed `pin_watch.py` path. Run `/usr/bin/python3 -I "$WATCH_SCRIPT" recover --branch pin-watch/ipv4-20261209`, with `WATCH_SCRIPT` set to that path. Use a fresh name if the branch already exists at a different commit. Recovery preserves the old unpublished tip on that local branch and reconciles the checkout and watch state against published `main`. Do not push the preservation branch.
3. After recovery succeeds, run `systemctl --user start oh-runtime-pin-watch.timer` and confirm that the next cycle can publish. Review any other unpublished work on the preservation branch separately.

## Verification

The publication scanner's blob check reproduced `ipv4` on the original assessment and returned no findings on the corrected file. `git diff --check`, `issuectl doctor --json`, and `python3 scripts/validate-project-view.py` passed on the change based on `1d10f9cd4`. Review was a direct diff and content review: only issue Markdown changed, with no executable behavior, contract, session, or authorization changes. The optional whole-tree scan of the original watch commit did not finish in its time budget; the scoped check tested the exact reported input. No live recovery, push, or publication was run by this worker.

## Decisions for later review

- Product `main` contained the Node issue but not its assessment, so the corrected assessment was copied from the watch's unpublished commit without bringing over any watch history or other changes. Leaving it for a new research run would repeat completed work; importing the original commit would retain the finding in outgoing history.
- The version prefix preserves all four components without an exception to scanner policy. Removing the version would lose useful upstream evidence.

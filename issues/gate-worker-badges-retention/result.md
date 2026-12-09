# Result

**Test defect.** The fixture supplied `state: failed, preserved: false` but expected a red failure mark. That contradicts the retention decision in @discarded-failed-run-stays-red and commit `9417239ca`: the Workers panel keeps the failure in history without asking the person to handle discarded work.

The spec now checks both kinds of failure. A discarded failure has a muted label and `unmerged` mark; a retained failure has an error label and the panel's red `unfinished` mark. The attention count includes the retained failure, not the discarded one. Neither case is shown as a successful merge.

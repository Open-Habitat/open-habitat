# Result

Completed the dictation spec's atomic geometry checks for desktop as well as
phone. This is the same sampling defect addressed for the phone case earlier
in this run, not a second product layout fix.

A working chip survives a stale status while `BrowserConversation` removes its
`onInterrupt`, hence Stop. The old desktop and phone assertions combined boxes
read in separate browser tasks, sometimes including one saved before dictation
started. A later Stop/aids rectangle need not belong to the layout in which the
chip was measured. `toBeVisible` before that sequence cannot freeze the layout.

Both working and dictating states now read the chip, Stop, mic/Done, Send and
bar together. Assertions retry the whole read during a missing-control refresh,
retain exact slot and non-overlap requirements and add direct chip/Stop and
Stop/Done separation checks. The already changed helper holds the fake turn
until test-host teardown; a wall-clock slow turn cannot expire mid-measurement.
No product code changed and no actual same-frame overlap was observed.

## Evidence

Base: `346e43477` plus this commit's desktop assertion diff.

- Whole `dictation-bar.spec.ts --repeat-each=5`: 25/25 passed (2.6 min),
  two workers, CPU throttle 4x, 0–250 ms request jitter and one CPU hog.
  This covers desktop geometry, both phone widths, axe, keyboard acceptance,
  silent cancellation and aids. Batch limit 480 s, hog limit 470 s;
  umask 077 and leased scratch TMPDIR.
- `timeout 240 ./scripts/test-focused.sh --area web`: passed static checks
  and all 2,430 tests in 282 files on the final spec.
- Logs: `/var/tmp/agent-keep/gate-flakes-wave-2/dictation-final.log` and
  `web-final.log`. Earlier phone stress evidence, including a failed finite-turn
  diagnostic and six passing 12x CPU cases after holding it, is in the same
  directory and described in `dictation-phone-geometry-flake/result.md`.
- The historical exact mixed-box failure was not reproduced during this run;
  the unsafe cross-task sampling and finite-turn lifetime were identified from
  source and the latter also failed under the heavier diagnostic load.

## Decisions for later review

Keep the original pixel tolerances; synchronize the test's observations instead
of changing CSS or allowing overlap. Self-review verified each comparison uses
one layout, with prior-state boxes used only for the intentional fixed-slot
invariant. Test-only risk; no independent session/daemon/auth review required.

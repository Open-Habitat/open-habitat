# Script-started waits count as background work

Pi ran the nested `process` call and pi-processes listed its live process, but Pi saved only a nested-call summary, not the native result the companion used to look up notifications. The pinned-runtime regression test first failed with the live process present and its wake policy unknown.

The companion now reads the exit-notification policy from the live pi-processes registry. It saves only the required start and successful stop facts from nested calls in the native Pi branch, where the reminder’s repeat suppression and both restart readers can find them. Archive, handoff and idle-stop already read the live inventory. Their rules are unchanged: a direct Taskfleet wait remains distinct from a shell wrapper that might do work after the wait.

The pinned-runtime restart fixture starts one process directly and a Taskfleet wait inside codemode, then deliberately fails the script. It checks that only the other worker is named in the reminder, the nested wait qualifies for *Running*, and idle-stop, archive and handoff see it. After restarting the daemon, both the tray and the resumed agent see the cut-off wait; a direct wait rearmed by the agent wakes it on completion. Focused companion tests cover a one-sided wake policy, a returned nested wait rearming the reminder, and the difference between a failed stop and a successful one.

Seven focused Go tests, 40 companion tests and the generated-contract check passed after rebasing. Astra found no actionable defects. The Linux core build emitted the archive and manifest before its wrapper timed out. The archive digest matched the manifest, and the archived process-bridge patch matched the one used in the pinned-runtime tests.

The change does not reconstruct older nested results that Pi never saved. The checks use synthetic sessions, a loopback model endpoint and a Taskfleet stand-in; no live deployment was tested.

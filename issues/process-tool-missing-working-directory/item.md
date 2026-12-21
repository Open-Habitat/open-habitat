---
created: 2026-12-17
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Pilot report investigated with a synthetic reproduction
source_ref: taskfleet:01ma27vt1zp7a227ekswqe4j99/pilot-report:process-tool-spawn-enoent
originating_run: 01ma27vt1zp7a227ekswqe4j99
originating_run_kind: spinoff
closed: 2026-12-21
---

# Process start can report success when its working directory is missing

## Description

The Pi `process` tool can say it started a background command, then record `spawn /bin/bash ENOENT` in stderr even though Bash is installed. A missing working directory produces exactly that error. The original report involved a browser driver; the working directory in that report was not known.

## Reproduction

In a synthetic conversation, start a long-lived command with `process` and set `cwd` to an absolute path that does not exist. Before the fix, start reports success, then the process exits without starting. Use the same command with `cwd` omitted from a valid workspace, or set it to an existing directory, and it starts. The failure occurs before Bash reads the command, so changing the command or its PATH is not a remedy for this case.

A local loopback driver fixture confirmed both outcomes with the pinned Pi runtime from main and in a disposable service with the test server's daemon filesystem settings. Pi 1.10.0 and `@aliou/pi-processes` 0.10.9 were in use. The v0.1.9 and v0.1.10 release locks already pinned the same process extension, and the same two outcomes were observed with the older Pi 1.5.2 runtime. No earlier fix was identified. A failure from a valid workspace did not reproduce.

## Fix

Open Habitat checks the directory before passing `process start` to the native extension. It asks the agent to supply an existing directory rather than reporting a start that cannot happen. It never silently runs in a different directory. The working-directory check has a regression test, and the synthetic conversation probe verified that the invalid call leaves no process record while the valid call still starts the driver. This addresses the reproduced failure, not every possible cause of the original report.

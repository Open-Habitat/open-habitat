# Read tool misses files its shell wrote: fixed

## Cause

The read tool and the shell are not divergent. Both run in the same Pi
process, in the same mount namespace and with the same rights. The read
fails because it runs before the shell has written the file.

A model often sends the command that writes a file and the read of that file
in one assistant message, as Claude does when it renders an image and looks
at it. Pinned Pi 1.5.2 runs the tool calls of one message in parallel unless
a called tool is marked `executionMode: "sequential"`
(`pi-agent-core` `executeToolCalls`), and its built-in bash, edit and write
are not marked. The read finishes in milliseconds and returns ENOENT. The
shell then writes the file, its own `ls` shows it, and the same read a message
later succeeds. That is why only freshly written or copied files fail, and
why attachments the person uploaded earlier read fine.

The evidence came from an operator's own Pi histories, scanned with scripts
kept outside the repository. The scan found 49
read ENOENTs on a path an earlier bash command named. 42 of them were in the
same assistant message as that bash call. The rest were traced to the same
pattern on inspection. In the two cases checked in detail, bash and the reads
were recorded within the same millisecond. Repeating the read in the next
message succeeded. The scan scripts are in
`/var/tmp/agent-keep/read-tool-misses-shell-written-files/`; their output
names private paths and is not committed.

## Fix

`internal/daemon/tool-order-extension.mjs` is loaded into every
daemon-launched Pi, alongside the other release extensions in `piArgs`. At
the first run after each session start, it re-registers Pi's own built-in
bash, edit and write with `executionMode: "sequential"`. It builds each one
with Pi's exported factory, from Pi's effective settings (`pi.getSettings()`),
so a batch that contains any of them runs in the model's order. This is
Claude Code's own rule: a tool that changes files never runs concurrently
with another call. Reads, searches and listings among themselves still run in
parallel.

Nothing about the tools' reach changes: the definitions are Pi's own,
running as the person. A tool the person's own extension overrides by the
first run is left alone. So is a tool the launch excludes or leaves inactive.

The cause is upstream in Pi: its built-in file-changing tools run in parallel
with reads. Because the fix works on our side, the agent guide needs no
workaround.

## Verification

- `TestNativeReadSeesFilesItsShellWroteInTheSameMessage` (native pinned Pi
  with a scripted model) sends one message: a bash call that pauses, then
  writes a text file and a PNG under the workspace's output directory and
  under `~/attachments`, followed by four reads by relative, absolute and `~`
  paths.
  - With the extension, all four reads succeed. The text matches what the
    shell wrote under the person's `shellCommandPrefix`, and each image comes
    back as a PNG image block.
  - Without the extension, the same message reproduces the reported ENOENT
    for all four reads.
- `TestNativeToolOrderLeavesThePersonsOwnOverride`: a person's extension
  that registers its own bash in its `session_start` keeps it. A mutation run
  without the built-in check fails this test.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon`: the
  whole package passed (830 s) with `PYTHON` set to a private venv built from
  `requirements-ci.txt`.
  - The shared cached venv cannot import `rpds`, which is the already-accepted
    arch-cache defect. A first run that used it failed the schema tests, and
    the workspace-delete tests returned `workspace_busy` until a clone test
    hung at the 20-minute limit.
  - The workspace-delete tests and the clone test passed on clean `main` with
    a working venv, and again on this branch. The complete rerun was green.

## Review

The change alters how the agent's tools run, so it received an independent
`/llm-review`: gpt-6-astra as finder, plus one focused false-negative call to
claude-fable-5-2 as verifier. `/assess-findings` then triaged the results.

- Two findings were confirmed and fixed:
  - Registering in `session_start` could shadow a person's override that is
    also registered in `session_start`.
  - Rereading settings from disk could lose Pi's last good settings after a
    failed reload.
- One confirmed limit was dropped as rare (Rule 1b) and is documented in the
  extension: an override the person registers only after the first run has
  started is shadowed. Pi 1.5.2 has no unregister and no other sequential
  switch.

## Decisions for later review

- **Which tools are sequential.**
  - Chosen: bash, edit and write, the file-changing built-ins. This matches
    Claude Code and also orders two shell commands in one message.
  - Alternatives: mark only read sequential (one override, but a shell write
    followed by ls, grep or find in the same message still races), or make
    the whole agent sequential (Pi exposes no setting for that to an
    extension, and reads would lose their parallelism).
- **Fix on our side rather than patching Pi.**
  - Chosen: an extension using Pi's documented override mechanism.
  - Alternative: a release patch to Pi's tool definitions. That would also
    close the late-registration limit, but it is a patch on pinned Pi to
    carry through every upgrade. Worth proposing upstream: Pi's built-in
    bash, edit and write should be `executionMode: "sequential"`.
- **Not covered by a test:** the Claude bridge path end to end, with a stand-in
  Claude Code sending bash and read in one message. The bridge hands those
  calls to the same Pi agent loop the native test drives.

# Result

`open-habitat agent browser upload --tab <id> --selector <css> --file <path>...`
sets local files on exactly one `input[type=file]`, searched in the main
document and every iframe of the tab, cross-site (out-of-process) iframes
included, and fires the `input` and `change` events a file chooser fires. It
never submits.

## Route chosen for the bytes

The server browser runs as the person, but not necessarily in the agent's
mount namespace: the daemon has a private `/tmp`, while a surviving browser
runs in the person's systemd user manager and sees the host `/tmp`. A path the
agent names could therefore resolve to a different file where Chrome runs,
in a world-writable directory possibly another user's. A per-request staging
copy does not work either: Chrome reads a path-backed `File` lazily, so a copy
removed after the action fails with `NotFoundError` when the page reads it
(checked against Chrome 158).

So the CLI opens and reads each file itself, as the person and in its own
namespace, before connecting to the browser, and hands over only the bytes,
the base name, a MIME type from the extension and the modification time.
They travel in 2 MiB CDP chunks into an isolated world of the frame that owns
the input, where `File` objects are assigned through `DataTransfer` (what
Playwright does for in-memory payloads). The browser process gains no file
access, nothing is staged on disk and nothing needs removing. Page scripts do
not see the helper code. The events are untrusted (`isTrusted` false), as with
any script-set file list.

## Refusals and bounds

All are definite, none "uncertain":

- `invalid_arguments` before the browser is contacted: no `--file`, an empty
  path, a missing file, a dangling symlink or a symlink loop, a file the person
  cannot read, a directory (also through a symlink), a FIFO, device or other
  non-regular file (opened non-blocking so a FIFO cannot hang), more than 32
  files, a file over 32 MiB, or more than 64 MiB in total.
- `browser_action_refused`, with the input left unchanged: a selector matching
  zero or several elements across all frames, an invalid selector, an element
  that is not a file input, a disabled one (its own attribute, a disabled
  fieldset or an inert subtree), several files for an input without
  `multiple`, and an input the page re-rendered or moved during the transfer.

Symlinks are followed with the person's own rights, so anything reachable
is something they can already read.

## Evidence

- Unit: `TestBrowserUploadReadsFilesAsThePerson`,
  `TestBrowserUploadRefusesBeforeConnecting` (`internal/cli`).
- Native Chrome (`OH_BROWSER_ACTION_CHROME`, `TestBrowserActionsNative`, three
  passing runs): a multi-file input in a dialog in a same-origin iframe gets a
  5 MiB multi-chunk file and a non-ASCII-named text file; the page's own change
  listener reports names, types, sizes, mtimes and SHA-256 of what it got. The
  same is done for a cross-site iframe, and the test asserts that Chrome ran it
  as a separate target. Disabling child-session discovery makes that case fail
  with "matches: 0". The test also covers every page-side refusal, a
  continuously re-rendering input, and a single-file main-document input.
- Turn record: an upload shows in the browser card's actions with the file
  names (never paths); covered in `turnBrowserVisits.test.ts`.
- Review: `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2)
  found two confirmed should-fix defects, a guard that missed fieldset-disabled
  inputs and success on a detached input after a re-render. Both are fixed
  in this change and covered by native cases.

Not evidence of: an installed distinct-UID host, or the systemd user-manager
namespace split itself. The route avoids that split rather than testing it.

## Decisions for later review

- **Bytes through CDP instead of `DOM.setFileInputFiles` with paths.** The
  alternatives were direct paths (wrong file across mount namespaces, plus a
  check-then-use race) and a staged copy (cannot be removed after the action,
  so it needs a lifecycle and consumes the runtime tmpfs). Chosen because it
  needs no new file access, no lifecycle and works in every deployment. The
  cost is untrusted events and that the bytes are sent once more than with
  paths.
- **Limits: 32 files, 32 MiB each, 64 MiB in total.** These match the
  download command's 64 MiB bound, and portals usually limit attachments
  below that. Raising them would mean larger CDP messages and renderer memory.
- **The selector is searched across all frames and must match once in total.**
  There is no `--frame` flag. Ambiguity refuses and reports the count, so the
  agent can make the selector more specific.
- **The `accept` attribute is not enforced**, as with a path-based upload. The
  site's own validation decides.

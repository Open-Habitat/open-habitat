# Result

All agent JSONL exports accept `--output -`: workspace, conversation, worktree,
Trash, repository and clone lists, history list, history-block show, and process
list/show. Stdout contains the same records as a file export, without a trailing
result envelope, including with `--json`. File exports keep their no-clobber
and incomplete-file cleanup behavior. Refusals now name the normal stdout route.
Help and the shipped agent skill explain the formats and partial-stream errors.

## Verification

Tested the implementation in this issue's accompanying commit, based on
`7ea5ace7e4758c2d6e452927a16f548aca3e5366`:

- `umask 077; timeout 180 ./scripts/test-focused.sh --area go --go-package ./internal/cli` — passed.
- `timeout 30 python3 scripts/validate-project-view.py` — passed.
- `issuectl --root . doctor --json` — passed.
- `git diff --check` — passed.

Regressions cover every JSONL parser family, file/stdout pagination parity,
empty lists, workspace metadata handling, conversation rows, writer failures,
text/JSON stdout dispatch without an envelope, revision-change failures on
stderr after partial stdout, and binary-attachment refusal. Existing file
no-clobber, cleanup and binary-byte tests remain green. One new test initially
expected the JSON error code in text-mode stderr; its assertion was corrected
and the final package run passed.

Focused self-review of the final diff: low-risk CLI export/formatting change;
no daemon state, session lifecycle, browser/host schema or authorization change.
Checked parser coverage, deferred writer lifetime, no-clobber cleanup, error
channel separation and the workspace metadata type assertion. No outstanding
findings. No independent model review was required for this scope.

No deployment or live-server verification was performed. Browser tests, native
browser fixtures and the full gate are outside this CLI-only change.

## Decisions for later review

- Keep binary attachment downloads file-only, rather than emit binary bytes or
  invent a JSONL encoding. Their existing contract explicitly forbids inline
  bytes; `--output -` now gives a clear refusal rather than creating a file
  named `-`.
- Stream the existing JSONL records without a success envelope, rather than
  introduce a new wrapper. This keeps file/pipe consumers identical. Errors go
  to stderr with a failing exit status; stdout already written cannot be undone.

## Live check

After deployment, run as a normal agent user:

1. `open-habitat agent conversation list --output - --json`: each line is a
   conversation record with `schema_version`, with no trailing path/count or
   success envelope.
2. Omit `--output`: the existing `data.result.sessions` envelope remains.
3. Use `--output /dev/stdout`: the refusal points to omitting `--output`.
4. Export to a fresh `.jsonl` file, then repeat: the second command refuses to
   overwrite it and names the stdout alternatives.

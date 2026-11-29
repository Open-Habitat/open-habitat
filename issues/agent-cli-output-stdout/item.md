---
created: 2026-11-29
updated: 2026-11-29
type: improvement
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: chat:conductor-2911/cli-output-stdout
lane: unlaned
preparation: ready
---

# Agent CLI: --output - prints JSONL to stdout, and the refusal names the stdout route

## Description

An agent on a pilot installation reported (via the maintainer, 29.11.2026): `open-habitat agent conversation list --output /dev/stdout --json` fails with `invalid_arguments: --output requires a new FILE.jsonl`, so it believed it had to create and delete a temporary file just to read the list.

In fact the command without `--output` already prints the list (`data.result.sessions`) on stdout; the agent did not find that out. Fix: accept `--output -` as JSONL rows on stdout (the common convention), and make the refusal for an existing or special path say that omitting `--output` prints the result to stdout. Check the other agent commands that take `--output` for the same shape.

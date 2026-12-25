# Result: agent command help carries the details of each act

Implemented on top of main and rebased onto it before landing.

## What changed

- Command help supports optional details under short, fixed headings: Input,
  Reply, If the reply is lost, Refusals. In text they are wrapped and printed
  after flags and the example; in `--json` help the same details are the array
  fields `input`, `reply`, `if_reply_lost` and `refusals` (always arrays, empty
  when absent). Long first lines were shortened, and every `--dry-run` flag now
  states whether it previews or is refused with `dry_run_unsupported`.
- Single-command details from `act-details.md`, `connections.md` and the main
  agent skill were moved into the relevant command help, including input
  fields, reply states, lost-reply recovery, refusals, offer/view facts,
  exports' observation first line and the code-host, Slack, sign-in and site
  API facts. Capability sentences, choices and judgment stay in the skill.
- Added `open-habitat agent site-api list`, read-only over the site's local
  discovery socket. It lists proxy address, CA file and each service's name,
  purpose, hosts, header, prefix and placeholder, never handles a key, and its
  help explains routing through the proxy and all six
  `X-Open-Habitat-Refusal` values.
- Fixed `agent notice list`, `view list`, `file list` and `wake list` to accept
  `--output -`; a notice stream omits `has_more`, while the file reply keeps
  it. Fixed `agent recap-settings update --help` to state the contract's
  levels (including `off`) and 60–3600 second delay bound.
- Added tests for details in text and JSON, dry-run classification, protected
  JSON fields driven from the parsers' shared allowlist tables, contract
  values and bounds, stdout streaming of the four lists, and the site API
  command (including non-200 discovery responses). Added `[Unreleased]`
  changelog entries.
- Wrote the private working file `help-moved.md` mapping every paragraph of
  the two draft files and the main draft skill to the help that carries it or
  why it stays. `internal/cli/agent/SKILL.md` and
  `internal/daemon/host-context.md` were not edited.

## Verification

- `scripts/test-focused.sh --area go --go-package ./internal/cli` passed under
  `umask 077` after the final code commit.
- Saw `TestAgentListsAcceptStdoutJSONL` fail when the four `--output -`
  parsers were temporarily restored to the old validation, and
  `TestRecapSettingsHelpMatchesContract` fail when the old recap bounds and
  missing `off`/model refusal text were restored. Both pass after restoring the
  fixes.
- Independent review used Claude Fable 5.2 through the `assess-models`
  review-quality wrapper: finder, verifier and final verification calls all
  returned, six findings were checked locally and fixed, and the final diff
  review found no remaining must-fix or should-fix defect. Assessment receipt:
  `2026-12-25-llm-review-agent-help-details`.
- `git diff --check` passed.

## Limits

- Only the focused `./internal/cli` Go package was run; the full Go suite, web,
  browser and contract areas were not run, and no live installation or real
  daemon discovery socket was exercised (site API tests use a synthetic Unix
  socket).
- Help prose was reviewed against source and schemas, but not every
  behavioural sentence was live-tested, and no terminal screenshots were
  taken.
- The two related filed defects are fixed in code and commit trailers, but
  their issues remain `untriaged`: that state cannot transition through the
  development flow without triage.
- The independent review used Claude as instructed because OpenAI allowance was
  unavailable.

## Decisions for later review

- Four fixed headings (`Input`, `Reply`, `If the reply is lost`, `Refusals`)
  and fixed JSON field names were chosen over free-form per-command sections.
  Alternative: arbitrary heading maps; rejected to keep help quick to scan and
  machine-readable with one shape.
- `agent site-api list` follows the existing `resource verb` naming, and its
  help documents all six refusal header values rather than only the four in
  `connections.md`. Alternative: keep the two `unavailable`/`removed` values out
  as the draft did; rejected because a caller holding a valid placeholder can
  still receive them and needs to know whether retrying helps.
- `notice list --output -` omits `has_more`. Alternative: add a metadata row or
  reject `-`; omitting keeps every streamed line a notice row like the other
  lists, while the file reply still reports `has_more`.
- The parser allowlists are now package tables shared by the decoders and the
  help tests; recap settings bounds and closed values are tested against
  `contracts/v1/recap-settings.schema.json` rather than a second shared table.
  Alternative: duplicate tables in tests; rejected because they would drift.
  The daemon's own recap validation table remains separate from the contract.

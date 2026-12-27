---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
lane: unlaned
preparation: ready
---

# Interactive Taskfleet run with a named profile is refused as invalid_model_request

Anonymized report from a production deployment.

`taskfleet run create --kind spinoff --interactive --headless --profile <a Claude Code profile>` fails with `invalid_model_request`, "Invalid Taskfleet model resolver request; use the supported Taskfleet protocol." The same command without `--interactive` starts the worker. Observed on 0.1.23 and reproduced against the 0.2.0 resolver.

Taskfleet's word for the lifecycle of a run created with `--interactive` is `explicit-interactive`. Habitat's resolver accepted only `interactive` and `autonomous`, so every interactive run was refused, whatever its profile or workspace.

## Next action

None: the resolver accepts `explicit-interactive`, and a refusal names the field it did not accept, never its value.

## Acceptance Criteria

- [x] A request with `explicit-interactive` resolves its model like an autonomous one.
- [x] A malformed request is refused with the name of the field.
- [ ] An interactive run starts on an installed release.

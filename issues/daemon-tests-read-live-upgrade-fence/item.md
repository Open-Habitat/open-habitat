---
created: 2026-12-18
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed during two sequential focused daemon race runs
source_ref: taskfleet:01ma3w4dszb6mx9ta4mq8tztyr/daemon-tests-read-live-upgrade-fence
originating_run: 01ma3w4dszb6mx9ta4mq8tztyr
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-21
---

# Synthetic daemon route tests read the installed upgrade fence

## Description

Four synthetic daemon tests read the installed host's entry fence instead of
fixture state. During maintenance they fail with `503 host_maintenance` /
`upgrade_closed` even though their homes, sockets, and requests are synthetic.
A full race run observed this in `TestAgentConversationControls`,
`TestAgentExperimentalPreferences`, `TestAgentCredentialsAndIntegrationRoutes`,
and `TestAgentCurrentFencesAndDefaultDeny` after a full pass on identical daemon
source. All four passed when retried after both marker names were absent. This
can turn ordinary focused tests red during an unrelated installation.

## Reproduction

On a disposable Linux host, arrange a closed agent-upgrade fence using synthetic
fixture state. Run the daemon package with
`scripts/test-focused.sh --area go --go-package ./internal/daemon` under
`umask 077`. The tested listeners serve synthetic data, but
`agentHandlerWithLogins` reads `entryfence.AgentUpgradePath`, the constant
installed path, before handling non-GET/HEAD requests. Do not manipulate live
upgrade markers to reproduce a test failure.

## Expected behaviour

Synthetic route fixtures do not depend on the machine's installed maintenance
state. Keep the production default and close-only semantics unchanged, and
exercise refusal separately against a fixture-controlled closed fence.

## Quick Test

Check the four focused race cases with a synthetic installed fence present in a
disposable namespace. Their ordinary mutation assertions still pass; a dedicated
test of closed fixture state still returns `503 host_maintenance` and refuses
the mutation.

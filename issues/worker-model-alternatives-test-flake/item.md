---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while running focused daemon race checks
source_ref: taskfleet:01mak16whrydqxab5e4vzywp9w/observed:worker-model-alternatives-test-flake
originating_run: 01mak16whrydqxab5e4vzywp9w
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-24
commits:
- hash: b24339d656c6bc195abbc70e643f4a622fca2670
  summary: 'test(daemon): make worker model alternatives deterministic'
---

# Worker model resolver test flakes when optional alternatives are unavailable

## Description

The focused daemon race check intermittently fails `TestWorkerModelResolver`: it gets the expected `model_interactive_only` code and actual refused route, but `detail.alternatives` is empty where the test expects the fixture's eligible Anthropic model. The same test passed on a retry without changes to the resolver or model fixture. The assertion has failed at different refusal cases while other checks were running.

`workerModelAlternatives` deliberately treats its two-second native catalog lookup as best effort. A failed, late or non-cached read may yield no suggestions without weakening the refusal. The full-catalog assertion cannot distinguish that optional lookup going unavailable from incorrect filtering or wrong refusal facts.

Check the failure with the focused daemon race runner on a busy development host. Make the test for full alternatives deterministic and keep a separate assertion that an unavailable catalog still yields the correct refusal. Do not loosen launch admission or change the production lookup budget just to turn a fixture green.

# Worker model alternatives test is deterministic

`TestWorkerModelResolver` no longer asks the real native catalog helper for its optional alternatives suggestions. Its `worker-catalog` action is answered by a fast fixture script returning synthetic Anthropic (eligible) and Kimi Coding (interactive-only) entries, so the full alternatives assertion checks filtering without depending on the two-second lookup budget on a loaded host. Every other helper action still goes to the pinned Pi fixture.

`TestWorkerModelResolverKeepsRefusalWithoutCatalog` covers a catalog reported as unavailable and a failed catalog read. Both still produce the same structured `model_interactive_only` refusal with its source, reason and Finnish fresh-key message, and with an empty, non-null alternatives list.

The native default and project-trust cases moved to `TestWorkerModelResolverNativeDefaults` with the same assertions, leaving the resolver test fast enough to repeat while still exercising real Pi schedule-default resolution.

## Proof

- Without the deterministic catalog fixture, returning no alternatives makes `TestWorkerModelResolver` fail at the structured refusal assertion with an empty `alternatives` list.
- `TestWorkerModelResolver` passed 200 repeats with `-race` through `scripts/test-focused.sh --area go --go-package ./internal/daemon` while 16 background load processes ran on the 16-core host (load average about 16.1; 200 runs, 200 passes, 23.5s).
- `TestWorkerModelResolver`, `TestWorkerModelResolverNativeDefaults` and `TestWorkerModelResolverKeepsRefusalWithoutCatalog` passed together under the focused race runner.

## Limits

No production code changed: the two-second optional alternatives budget and launch admission are untouched. The unavailable test simulates a non-cached catalog and a failed helper read rather than waiting out the two-second timeout, and the pinned Taskfleet binary integration case was not run because it is opt-in and outside this fixture.

## Decisions for later review

- Fixture only the optional `worker-catalog` action. Alternative: add a production test seam or raise the lookup budget; rejected because the budget is deliberate and the issue asks for test-code-only repair.
- Split native-default cases into their own test. Alternative: keep them in the repeated test; rejected because each real Pi helper startup took about 0.7s, making 200 repeats close to the test timeout and more prone to load. The same assertions still run in the package suite.
- Cover both unavailable catalog status and failed catalog read. Alternative: cover only the status response; both are cheap deterministic scripts and exercise the two failure shapes `workerModelAlternatives` handles.

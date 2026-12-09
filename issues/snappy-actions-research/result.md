# Research handoff

See [research.md](research.md) for the action inventory, source traces, evidence and follow-up units. There are no product changes or newly filed issues. The timing probe and its baseline and loaded measurements are retained in `/var/tmp/agent-keep/snappy-actions-research/` (synthetic data only).

## Decisions for later review

- Set `preparation: reviewing`, not `ready`: the research is delivered, but the conductor has not approved any particular implementation unit. The issue stays open and unlaned.
- Treat the helper read as the first target for archive latency. Optimizing snapshot construction or React rendering first would not remove the wait shown by the call order. Measure the helper read's native and Taskfleet phases on representative histories before choosing which to optimize.
- Recommend reusing the existing pending-mutation path, not creating a new command service. Prototype changes to what the person sees, especially before the helper decision; do not skip the decision based on an empty rail count. No parent decision was needed for these research recommendations.

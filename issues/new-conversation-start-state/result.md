# Investigation handoff

The diagnosis, five lab timelines and proposed fix are in [analysis.md](analysis.md). Synthetic evidence (per-path JSON samples, focused-run logs and disposable probe sources) is under `/var/tmp/agent-keep/new-conversation-start-state/`. The first run timed out waiting for the shared browser lock; the next completed the four browser starts but the CLI probe inherited the invoking agent's launch context and was refused. Running the isolated CLI probe with an explicit fixture-only environment resolved that harness error. The final focused run passed all five cases, with one worker. This did not verify an installed host or its socket activation. No live installation was used.

## Decisions for later review

- Recommend one versioned daemon projection over more rail polling or colour overrides: the lab saw mismatches in both directions, and a long run kept the correct working ring despite tail loss. Leave truly unobserved activity unknown rather than presenting it as idle or working.
- Keep draft-only launches unnamed rather than deriving a title from text the person has not sent. Use the existing goal name when provided and build on the first-message title work for other starts, rather than adding a second naming algorithm. The maintainer still needs to approve the wider projection and its rollout.
- Review level: source/trace cross-check and self-review of the documentation-only diff. No sessions, contract, daemon behaviour or authorization boundary change lands here; independent code review belongs to the implementation.
